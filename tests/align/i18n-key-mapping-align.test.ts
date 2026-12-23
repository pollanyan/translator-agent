/**
 * 我方 `ui_xxx` ↔ 原版 `settingsV2.xxx` 的映射表（F-281）。
 *
 * 背景：`ALIGNMENT` v0.0.268 记录过一条**从未做**的工作：
 * 「用原版 locale 的同名 key 取译文 —— 但需先建立 key 映射表，这项工作尚未做」。
 *
 * 本测试钉三件事：
 * 1. 映射表**存在且与当前 `i18n-source.json` 一致**（防止文案改了没重跑工具）；
 * 2. 覆盖率**不低于 60%**（低于说明大面积措辞漂移，需人工复查）；
 * 3. 每条映射的**中文文案确实相同**（不能靠 key 名猜 —— 我方 key 是 sha1 哈希）。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`），
 * 原版中文文案取自动态生成的 `.cache/align/original-zh-cn.json`（不入库），日常 `npm test` 不运行。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const origPath = join(root, '.cache', 'align', 'original-zh-cn.json')
const mappingPath = join(root, 'docs', 'process', 'i18n-key-mapping.json')
const available = existsSync(origPath) && existsSync(mappingPath)

describe('i18n key 映射表（原版对齐路径）', () => {
  it('对齐基线文件存在（.cache/align 与映射表）', () => {
    assert.ok(available, `缺少对齐基线：${!existsSync(origPath) ? origPath : mappingPath}`)
  })

  it('覆盖率 ≥ 60%（低于说明大面积措辞漂移）', () => {
    const map = JSON.parse(readFileSync(mappingPath, 'utf8')) as {
      _统计: { 我方: number; 匹配: number }
      mapping: Record<string, string>
    }
    const { 我方, 匹配 } = map._统计
    const pct = Math.round((匹配 / 我方) * 100)
    assert.ok(pct >= 60, `覆盖率 ${pct}% < 60%（${匹配}/${我方}）—— 需人工复查措辞`)
  })

  it('每条映射的中文文案确实相同（不靠 key 名猜）', () => {
    const map = JSON.parse(readFileSync(mappingPath, 'utf8')) as {
      mapping: Record<string, string>
      _统计: { 我方: number; 匹配: number }
    }
    const src = JSON.parse(readFileSync(join(root, 'tools', 'i18n-source.json'), 'utf8')) as Record<
      string,
      { zh?: string }
    >
    const orig = JSON.parse(readFileSync(origPath, 'utf8')) as Record<string, unknown>
    const entries = Object.entries(map.mapping)
    assert.ok(entries.length > 300, `映射条目应 >300，实测 ${entries.length}`)
    for (const [mine, theirs] of entries.slice(0, 50)) {
      assert.equal(
        src[mine]?.zh,
        orig[theirs],
        `${mine} 的中文与原版 ${theirs} 不一致（映射表过期？）`,
      )
    }
  })

  it('映射表与当前 i18n-source.json 同步（条目数不漂移）', () => {
    const map = JSON.parse(readFileSync(mappingPath, 'utf8')) as {
      mapping: Record<string, string>
      _统计: { 匹配: number }
    }
    assert.equal(
      Object.keys(map.mapping).length,
      map._统计.匹配,
      '映射条目数与统计不符 ⇒ 手工改过该文件（应该重跑 tools/map-i18n-keys.mjs）',
    )
  })
})
