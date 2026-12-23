/**
 * `LANGUAGE_NAME_DATA` 与原版 v1.36.5 语言码表 / 6 套语言名基线逐项一致。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`）：
 * 基线位于动态生成的 `.cache/align/original-languages.json`（`npm run test:align` 前自动生成，不入库），日常 `npm test` 不运行。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

import { LANGUAGE_NAME_DATA } from '../../src/shared/languages-data.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

describe('LANGUAGE_NAME_DATA 与原版基线对齐', () => {
  it('与原版 v1.36.5 语言码表/6 套语言名逐项一致（.cache/align 动态基线）', () => {
    const baselinePath = join(root, '.cache', 'align', 'original-languages.json')
    assert.ok(existsSync(baselinePath), `缺少对齐基线：${baselinePath}`)
    const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
    assert.deepEqual(baseline, [...LANGUAGE_NAME_DATA])
  })
})
