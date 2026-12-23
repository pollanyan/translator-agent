/**
 * E2E 顶层钩子门控（F-379 回归守卫）。
 *
 * `tests/e2e/*.test.ts` 约定：只有 `MT_E2E=1` 才启动真浏览器。
 * 但 `describeE2E = MT_E2E === '1' ? describe : describe.skip` 只跳过用例本身，
 * 顶层 `before()` 仍会执行 —— 一旦其中启动 Edge 并等待 service worker，
 * `npm test` / `npm run check` 就会白等 30s 超时并挂死（v0.0.497 实测）。
 *
 * 静态检查每个 E2E 文件不得出现无门控的顶层 `before(` / `after(`
 * （门控钩子统一命名为 `beforeE2E` / `afterE2E`）；
 * 把 `beforeE2E` 改回 `before` 即可触发本用例，无需真浏览器。
 */

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const e2eDir = new URL('../../tests/e2e/', import.meta.url)

describe('E2E 顶层钩子受 MT_E2E 门控', () => {
  const files = readdirSync(e2eDir)
    .filter((f) => f.endsWith('.test.ts'))
    .sort()

  for (const file of files) {
    it(file, () => {
      const src = readFileSync(new URL(file, e2eDir), 'utf8')
      const bareHooks = [...src.matchAll(/^(before|after)\s*\(/gm)].map((m) => m[1])
      assert.deepEqual(
        bareHooks,
        [],
        `${file} 有无门控的顶层 ${bareHooks.join('/')} 钩子，必须改用 beforeE2E/afterE2E（否则 npm test 会启动真浏览器）`,
      )
    })
  }
})
