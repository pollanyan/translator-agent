/**
 * 原版插件副本路径解析的**对齐路径**用例：解析到仓库内 v1.36.5 取证副本。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`）：
 * 取证副本不入库，日常 `npm test` 不运行本用例；其余口径测试保留在
 * `tests/tools/original-plugin-path.test.ts`。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { REPO_ORIGINAL_DIR, resolveOriginalPluginDir } from '../../tools/lib/original-plugin.mjs'

test('解析到仓库内的基线副本', () => {
  assert.ok(
    existsSync(join(REPO_ORIGINAL_DIR, 'manifest.json')),
    `缺少原版 v1.36.5 取证副本：${REPO_ORIGINAL_DIR}\n` +
      '请按 CONTRIBUTING.md「原版基线与同步」准备 recovery-v1.36.5-unpack/original-1365/。',
  )
  const dir = resolveOriginalPluginDir({ env: {} })
  assert.equal(dir, REPO_ORIGINAL_DIR)
})
