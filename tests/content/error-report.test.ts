/**
 * 错误频控 —— 原版 `sb()` 的语义契约（`content_main/entry.js`）。
 *
 * ```js
 * function sb(e, t, toastErrorMinTimes, r = false) {
 *   if (e.suppressAutoShow) return false
 *   return r || t === (e.immediateShow ? 1 : toastErrorMinTimes)
 * }
 * ```
 *
 * 出厂 `generalRule.toastErrorMinTimes = 20` ⇒ 连续失败攒到第 20 次才弹一次窗。
 * 这不是「敏感度」参数，是**抗刷屏**参数。
 */

import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { createErrorReporter, shouldShowErrorModal } from '../../src/content/error-report.ts'

describe('shouldShowErrorModal（原版 sb() 逐字对应）', () => {
  const base = { message: 'x' }
  const THRESHOLD = 20

  test('suppressAutoShow ⇒ 永不弹（任何次数、任何 force）', () => {
    const cfg = { ...base, suppressAutoShow: true }
    assert.equal(shouldShowErrorModal(cfg, 1, THRESHOLD), false)
    assert.equal(shouldShowErrorModal(cfg, THRESHOLD, THRESHOLD), false)
    assert.equal(shouldShowErrorModal(cfg, 999, THRESHOLD), false)
    // 原版 `suppressAutoShow` 先于 `r ||` 判定 ⇒ force 也压不过
    assert.equal(shouldShowErrorModal(cfg, THRESHOLD, THRESHOLD, true), false)
  })

  test('immediateShow ⇒ 第 1 次就弹，之后不再弹', () => {
    const cfg = { ...base, immediateShow: true }
    assert.equal(shouldShowErrorModal(cfg, 1, THRESHOLD), true)
    assert.equal(shouldShowErrorModal(cfg, 2, THRESHOLD), false)
    assert.equal(shouldShowErrorModal(cfg, THRESHOLD, THRESHOLD), false)
  })

  test('默认 ⇒ 第 N 次（toastErrorMinTimes）才弹，前 N-1 次静默', () => {
    for (let i = 1; i < THRESHOLD; i++) {
      assert.equal(shouldShowErrorModal(base, i, THRESHOLD), false, `第 ${i} 次不该弹`)
    }
    assert.equal(shouldShowErrorModal(base, THRESHOLD, THRESHOLD), true, `第 ${THRESHOLD} 次应弹`)
    // 第 N+1 次不弹（不是「每 N 次弹一次」，而是「刚好第 N 次」）
    assert.equal(shouldShowErrorModal(base, THRESHOLD + 1, THRESHOLD), false)
  })

  test('force ⇒ 绕过计数直接弹（原版批量末条）', () => {
    assert.equal(shouldShowErrorModal(base, 3, THRESHOLD, true), true)
    assert.equal(shouldShowErrorModal(base, 1, THRESHOLD, true), true)
  })

  test('阈值随配置变化（不是硬编码 20）', () => {
    assert.equal(shouldShowErrorModal(base, 3, 3), true)
    assert.equal(shouldShowErrorModal(base, 2, 3), false)
  })
})

describe('createErrorReporter（原版 gE 计数 + Bv() 重置）', () => {
  test('连续失败到阈值才弹，且只弹一次', () => {
    const shown: string[] = []
    const reporter = createErrorReporter(
      () => 3,
      (cfg) => shown.push(cfg.message),
    )
    reporter.report({ message: 'a' })
    reporter.report({ message: 'b' })
    assert.deepEqual(shown, [], '前两次不该弹')
    reporter.report({ message: 'c' })
    assert.deepEqual(shown, ['c'], '第三次应弹，且内容是最后一次')
    reporter.report({ message: 'd' })
    assert.deepEqual(shown, ['c'], '第四次不该再弹')
    assert.equal(reporter.count(), 4)
  })

  test('reset() 清零（成功一次即重置，原版 Bv()）', () => {
    const shown: string[] = []
    const reporter = createErrorReporter(
      () => 2,
      (cfg) => shown.push(cfg.message),
    )
    reporter.report({ message: 'a' })
    reporter.reset()
    reporter.report({ message: 'b' })
    assert.deepEqual(shown, [], 'reset 后重新从 1 计，只有 2 次才弹')
    reporter.report({ message: 'c' })
    assert.deepEqual(shown, ['c'])
  })

  test('suppressAutoShow 的错误不计入计数', () => {
    const shown: string[] = []
    const reporter = createErrorReporter(
      () => 2,
      (cfg) => shown.push(cfg.message),
    )
    reporter.report({ message: 'x', suppressAutoShow: true })
    assert.equal(reporter.count(), 0, '被抑制的错误不计数（原版提前 return）')
    reporter.report({ message: 'y' })
    reporter.report({ message: 'z' })
    assert.deepEqual(shown, ['z'], '计数从 1 开始，第 2 次弹')
  })

  test('force 参数绕过阈值', () => {
    const shown: string[] = []
    const reporter = createErrorReporter(
      () => 20,
      (cfg) => shown.push(cfg.message),
    )
    reporter.report({ message: 'a' }, { force: true })
    assert.deepEqual(shown, ['a'])
  })

  test('阈值每次现取（配置变更即时生效）', () => {
    const shown: string[] = []
    let threshold = 5
    const reporter = createErrorReporter(
      () => threshold,
      (cfg) => shown.push(cfg.message),
    )
    reporter.report({ message: 'a' })
    threshold = 2
    reporter.report({ message: 'b' })
    assert.deepEqual(shown, ['b'], '阈值改成 2 后，第 2 次即弹')
  })
})
