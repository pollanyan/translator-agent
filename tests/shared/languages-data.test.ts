/**
 * `LANGUAGE_NAME_DATA`（128 个语言码 × 6 套本地化名 + `<all>`，**自动生成**）。
 *
 * 此前**零覆盖**（`tests/shared/languages.test.ts` 测的是 `languageLabel()`，
 * 不直接 import 这张表）。它一旦生成错，全站语言名都会错 ——
 * 而「生成脚本跑过但没校验产物」正是最容易漏的地方。
 *
 * 对照证据（模块头注释）：语言码表 `Yi.js` 的 `Jr`、语言名 `lo.js` 的
 * `JY`/`x4`/`S4`/`C4`/`w4`/`M4`，合成规则 `Ht()`（`options/nn.js:28-58`）。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { LANGUAGE_NAME_DATA } from '../../src/shared/languages-data.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

describe('LANGUAGE_NAME_DATA 的数据完整性', () => {
  it('条数为 129（128 语言码 + `<all>`）', () => {
    assert.equal(LANGUAGE_NAME_DATA.length, 129, `实测 ${LANGUAGE_NAME_DATA.length}`)
  })

  it('语言码唯一（无重复）', () => {
    const codes = LANGUAGE_NAME_DATA.map((e) => e.code)
    assert.equal(new Set(codes).size, codes.length, '语言码有重复')
  })

  it('每条都有 6 套名称字段且非空（除 `<all>`）', () => {
    for (const entry of LANGUAGE_NAME_DATA) {
      if (entry.code === '<all>') continue
      for (const field of ['native', 'en', 'zhCN', 'zhTW', 'ja', 'ko'] as const) {
        assert.ok(
          typeof entry[field] === 'string' && entry[field].length > 0,
          `${entry.code} 的 ${field} 为空`,
        )
      }
    }
  })

  it('常用语言码存在（zh-CN / en / ja / ko / auto / <all>）', () => {
    const codes = new Set(LANGUAGE_NAME_DATA.map((e) => e.code))
    for (const c of ['zh-CN', 'en', 'ja', 'ko', 'auto', '<all>']) {
      assert.ok(codes.has(c), `缺少语言码 ${c}`)
    }
  })

  it('本地化名与代码不混淆：zhCN 字段是中文、en 字段是 ASCII', () => {
    const zh = LANGUAGE_NAME_DATA.find((e) => e.code === 'zh-CN')!
    assert.match(zh.zhCN, /[\u4e00-\u9fff]/, 'zhCN 名应含中文')
    assert.match(zh.en, /^[A-Za-z\s()]+$/, 'en 名应是 ASCII')
    const en = LANGUAGE_NAME_DATA.find((e) => e.code === 'en')!
    assert.match(en.zhCN, /[\u4e00-\u9fff]/, 'en 的中文名也应是中文')
  })

  it('与原版语言码表逐条对齐（缺解包产物时 skip）', () => {
    const yiPath = join(root, 'recovery-v1.35.4-unpack', 'wakaru-unpack', 'content_main', 'Yi.js')
    if (!existsSync(yiPath)) return
    const text = readFileSync(yiPath, 'utf8')
    // 原版 `Jr` 是语言码数组；取所有形如 "xx" / "xx-YY" 的短字符串
    // ⚠️ 原版码表含 `pt-br`（小写地区）、`yue`（3 字母）、`ber-Latn`（书写系统）
    //   等形态 ⇒ 正则不能只认 `[a-z]{2}(-[A-Z]{2})?`（实测漏判 20 条）。
    const codes = new Set([...text.matchAll(/"([a-z]{2,3}(?:-[A-Za-z]{2,4})*)"/g)].map((m) => m[1]))
    const mine = new Set(LANGUAGE_NAME_DATA.map((e) => e.code))
    // 我们有的码，原版也应有（允许原版因取法不同漏掉少数）
    const missing = [...mine].filter((c) => !c.startsWith('<') && c !== 'auto' && !codes.has(c))
    assert.ok(
      missing.length <= 5,
      `${missing.length} 个语言码在原版 Yi.js 里找不到：${missing.slice(0, 6).join(', ')}`,
    )
  })
})
