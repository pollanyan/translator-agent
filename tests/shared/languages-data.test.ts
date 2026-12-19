/**
 * `LANGUAGE_NAME_DATA`（128 个语言码 × 6 套本地化名 + `<all>`，**自动生成**）。
 *
 * 此前**零覆盖**（`tests/shared/languages.test.ts` 测的是 `languageLabel()`，
 * 不直接 import 这张表）。它一旦生成错，全站语言名都会错 ——
 * 而「生成脚本跑过但没校验产物」正是最容易漏的地方。
 *
 * 对照证据（模块头注释）：`recovery-v1.36.5-unpack/original-1365/content_main.js` 的
 * 语言码表 `bi`、语言名 `nx`/`Hge`/`rx`/`ix`/`ox`/`ax`，合成规则 `Ht()`
 * （原版 options；历史基线 v1.35.4 坐标已迁到 v1.36.5）。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { LANGUAGE_NAME_DATA } from '../../src/shared/languages-data.ts'
// @ts-expect-error 生成脚本为 .mjs（无类型声明），测试只调用其纯函数
import { buildLanguageData } from '../../scripts/gen-languages-data.mjs'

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

  it('与原版 v1.36.5 语言码表/6 套语言名逐项一致（缺解包产物时 skip）', () => {
    const source = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'content_main.js')
    if (!existsSync(source)) return
    assert.deepEqual(buildLanguageData(), [...LANGUAGE_NAME_DATA])
  })
})
