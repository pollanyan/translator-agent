/**
 * AI 服务请求头凭据注入单元测试（2026-11-13）。
 *
 * 用户实测断链根因之二：三个 AI 服务类的请求头**从不携带 API 密钥**，
 * 即使服务选择打通也会 401。本文件锁定三种协议的头语义：
 *   OpenAI 兼容 → `Authorization: Bearer <key>`
 *   Anthropic   → `x-api-key: <key>`
 *   Gemini      → `x-goog-api-key: <key>`
 * 无凭据时一律不注入（免费网关场景），且不影响既有 headerConfigs。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  AiTranslationService,
  ClaudeTranslationService,
} from '../../../src/background/services/ai.ts'
import { GeminiTranslationService } from '../../../src/background/services/gemini.ts'
import type { ServiceConfig } from '../../../src/background/services/base.ts'

/** 暴露 protected 方法供断言（不改变生产行为）。 */
class TestAi extends AiTranslationService {
  headers(): Record<string, string> {
    return this.buildHeaders()
  }
}

class TestClaude extends ClaudeTranslationService {
  headers(): Record<string, string> {
    return this.buildHeaders()
  }
}

class TestGemini extends GeminiTranslationService {
  headers(): Record<string, string> {
    return this.buildHeaders()
  }
}

function openai(config: Partial<ServiceConfig> = {}): TestAi {
  return new TestAi({ apiUrl: 'https://api.example.com/v1', ...config })
}

function claude(config: Partial<ServiceConfig> = {}): TestClaude {
  return new TestClaude({ apiUrl: 'https://api.example.com', ...config })
}

function gemini(config: Partial<ServiceConfig> = {}): TestGemini {
  return new TestGemini({ apiUrl: 'https://g.example/v1beta/models', ...config })
}

describe('AI 服务凭据注入（请求头）', () => {
  it('OpenAI 兼容：apiKey → Authorization: Bearer', () => {
    const headers = openai({ apiKey: 'sk-test' }).headers()
    assert.equal(headers.Authorization, 'Bearer sk-test')
    assert.equal(headers['Content-Type'], 'application/json')
  })

  it('OpenAI 兼容：无 apiKey 时不带 Authorization', () => {
    assert.equal(openai().headers().Authorization, undefined)
  })

  it('OpenAI 兼容：headerConfigs 与凭据共存', () => {
    const headers = openai({ apiKey: 'sk', headerConfigs: { 'X-Custom': '1' } }).headers()
    assert.equal(headers['X-Custom'], '1')
    assert.equal(headers.Authorization, 'Bearer sk')
  })

  it('Anthropic：apiKey → x-api-key（而非 Authorization）', () => {
    const headers = claude({ apiKey: 'sk-cl' }).headers()
    assert.equal(headers['x-api-key'], 'sk-cl')
    assert.equal(headers.Authorization, undefined)
    assert.equal(headers['anthropic-version'], '2023-06-01')
  })

  it('Anthropic：无 apiKey 时不带 x-api-key', () => {
    assert.equal(claude().headers()['x-api-key'], undefined)
  })

  it('Gemini：apiKey → x-goog-api-key', () => {
    assert.equal(gemini({ apiKey: 'g-key' }).headers()['x-goog-api-key'], 'g-key')
  })

  it('Gemini：无 apiKey 时不带 x-goog-api-key', () => {
    assert.equal(gemini().headers()['x-goog-api-key'], undefined)
  })

  it('Gemini：headerConfigs 与凭据共存', () => {
    const headers = gemini({ apiKey: 'g', headerConfigs: { 'X-Extra': 'y' } }).headers()
    assert.equal(headers['X-Extra'], 'y')
    assert.equal(headers['x-goog-api-key'], 'g')
  })
})
