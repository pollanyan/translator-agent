/**
 * 站点翻译偏好的**旧载体**已退役（2026-11-25 · ALIGNMENT F-075）。
 *
 * 旧机制：`site-preference:get` / `site-preference:set` 消息 + 独立存储
 * `immersiveTranslateSitePreferences`（hostname → always/never/default）。
 *
 * 原版机制：顶层配置 `translationUrlPattern`
 * （`matches` = 总是翻译的网站、`excludeMatches` = 从不翻译的网站），
 * 写入走 popup `H(he)`（`popup-entry-auto/popup.js:93838-93852`），
 * 判定走 `hk()`（:82142-82147）/ 内容脚本 `Dot()`（`content_main/entry.js:64378`）。
 *
 * 本文件固定「旧消息不再被协议接受」这一事实，防止误用旧载体。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from '../entry/mock-env.ts'

let installed: Installed
let state: MockState

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

const SENDER = { tab: { id: 3, url: 'https://example.com/a' } }

before(async () => {
  installed = installChromeMock()
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

function dispatch(message: unknown, sender: unknown = SENDER): Promise<Reply> {
  return new Promise((resolve, reject) => {
    let settled = false
    for (const listener of state.messageListeners) {
      const result = listener(message, sender, (response: unknown) => {
        if (!settled) {
          settled = true
          resolve(response as Reply)
        }
      }) as unknown
      if (result instanceof Promise) result.catch(reject)
    }
    setTimeout(() => {
      if (!settled) reject(new Error('no sendResponse'))
    }, 1000)
  })
}

describe('site-preference 消息（2026-11-25 已退役，改用 translationUrlPattern）', () => {
  it('site-preference:set 已被协议层拒绝（invalid_message）', async () => {
    const reply = await dispatch({
      type: 'site-preference:set',
      payload: { hostname: 'example.com', mode: 'always' },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_message')
  })

  it('site-preference:get 已被协议层拒绝（invalid_message）', async () => {
    const reply = await dispatch({
      type: 'site-preference:get',
      payload: { hostname: 'example.com' },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_message')
  })

  it('新载体 translationUrlPattern 走通用 config:set / config:get', async () => {
    const set = await dispatch({
      type: 'config:set',
      payload: {
        patch: { translationUrlPattern: { matches: ['example.com'], excludeMatches: [] } },
      },
    })
    assert.ok(set.ok, JSON.stringify(set))
    const get = await dispatch({ type: 'config:get', payload: {} })
    assert.ok(get.ok)
    const pattern = get.data?.value?.translationUrlPattern
    assert.deepEqual(pattern?.matches, ['example.com'])
    assert.deepEqual(pattern?.excludeMatches, [])
  })
})
