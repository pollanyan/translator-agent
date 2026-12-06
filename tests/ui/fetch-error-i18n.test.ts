/**
 * 模型拉取失败提示的本地化（F-264）。
 *
 * Service Worker 读不到 `_locales` 的多语言表 ⇒ `classifyFetchError()` 返回
 * `{ code, params?, fallback }`，UI 侧（有 `t()`）按 `code` 渲染。
 *
 * 这里验证「后台返回的每个 code 都有 UI 键」—— 漏一个就意味着英文用户
 * 看到中文 fallback。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const root = new URL('../../', import.meta.url)
const bg = readFileSync(new URL('src/background/provider-models.ts', root), 'utf8')
const ui = readFileSync(new URL('src/ui/options/index.ts', root), 'utf8')

/** 后台 `FetchErrorInfo['code']` 的全部取值。 */
function backgroundCodes(): string[] {
  const m = /export interface FetchErrorInfo \{[\s\S]*?code:\s*([\s\S]*?)\n\s*\/\*\* 插值参数/.exec(
    bg,
  )
  assert.ok(m, '找不到 FetchErrorInfo.code 定义')
  return [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1])
}

/** UI 侧 `FETCH_ERROR_KEYS` 映射的键。 */
function mappedCodes(): Record<string, string> {
  const m = /const FETCH_ERROR_KEYS: Record<string, string> = \{([\s\S]*?)\n\}/.exec(ui)
  assert.ok(m, '找不到 FETCH_ERROR_KEYS')
  const out: Record<string, string> = {}
  for (const x of m[1].matchAll(/([a-z_]+):\s*'(ui_[0-9a-f]{8})'/g)) out[x[1]] = x[2]
  return out
}

describe('模型错误提示的 code 覆盖', () => {
  it('后台的每个 code 都有 i18n 映射（含插值分支）', () => {
    const codes = backgroundCodes()
    assert.ok(codes.length >= 7, `code 太少：${codes.join(',')}`)
    const mapped = mappedCodes()
    // `server_error` / `generic` 不在这张表里 —— 它们要插值，由 if 分支处理。
    const interpolated = ['server_error', 'generic']
    const missing = codes.filter((c) => !mapped[c] && !interpolated.includes(c))
    assert.deepEqual(missing, [], `这些 code 没有 UI 文案：${missing.join(',')}`)
  })

  it('插值分支用的是 {1} 占位符（t() 的约定）', () => {
    assert.ok(ui.includes("t('ui_0ae52314'"), 'server_error 分支缺失')
    assert.ok(ui.includes("t('ui_c9694d0a'"), 'generic 分支缺失')
    const src = readFileSync(new URL('tools/i18n-source.json', root), 'utf8')
    const pack = JSON.parse(src) as Record<string, { zh: string }>
    // 这两条中文必须是 {1} 而不是 {n}（t() 只替换 {1}..{9}）
    assert.match(pack['ui_0ae52314'].zh, /\{1\}/)
    assert.match(pack['ui_c9694d0a'].zh, /\{1\}/)
  })

  it('映射到的是真实存在的 i18n 键（不得指向不存在的键）', () => {
    const pack = JSON.parse(
      readFileSync(new URL('tools/i18n-source.json', root), 'utf8'),
    ) as Record<string, unknown>
    const mapped = mappedCodes()
    const dangling = Object.entries(mapped).filter(([, key]) => !pack[key])
    assert.deepEqual(dangling, [], `指向不存在的键：${JSON.stringify(dangling)}`)
  })

  it('fail() 分支仍返回中文 fallback（向后兼容非 UI 调用方）', () => {
    // `classifyFetchError` 的每个分支都必须带 fallback —— 否则日志/测试拿不到文案
    const branches = [...bg.matchAll(/return \{[^}]*code:\s*'([a-z_]+)'/g)].map((x) => x[1])
    assert.ok(branches.length >= 5, `分类分支太少：${branches.length}`)
    assert.match(bg, /fallback:/)
  })
})
