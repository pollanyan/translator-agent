/**
 * 页面初始化门禁（批 4 / 批 5）。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:113494-113498
 *       （domready 竞速）、112683-112710（`H9e()` 主框架文本门槛）、
 *       112544-112677（`EH` 重试执行器）、110609-110610（开翻前初始等待）、
 *       25355-25365（`ZQe()` 换页延迟重翻）、25372（`Tge()` 的 `enableUrlChange`）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  delay,
  domReadyPromise,
  meetsMainFrameThreshold,
  retryUntil,
  waitForDomReady,
  waitForMainFrameText,
  waitForSelectors,
} from '../../src/content/page-init-gate.ts'
import { shouldRestartAfterUrlChange, urlChangeEnabled } from '../../src/content/url-rule-watch.ts'

describe('domReadyPromise / waitForDomReady', () => {
  it('readyState 已是 interactive/complete ⇒ 立即 resolve（原版 `iv("domready")`）', async () => {
    const doc = { readyState: 'complete' } as unknown as Document
    await domReadyPromise(doc)
    await waitForDomReady(doc, 5000)
  })

  it('readyState = loading ⇒ 等 DOMContentLoaded', async () => {
    const holder: { cb: (() => void) | null } = { cb: null }
    const doc = {
      readyState: 'loading',
      addEventListener: (_type: string, cb: () => void) => {
        holder.cb = cb
      },
    } as unknown as Document
    const pending = domReadyPromise(doc)
    // 未触发前不 resolve
    let settled = false
    void pending.then(() => {
      settled = true
    })
    await delay(5)
    assert.equal(settled, false)
    holder.cb?.()
    await pending
    assert.equal(settled, true)
  })

  it('超时也能结束（竞速的另一半）', async () => {
    const doc = {
      readyState: 'loading',
      addEventListener: () => {},
    } as unknown as Document
    const start = Date.now()
    await waitForDomReady(doc, 20)
    assert.ok(Date.now() - start >= 15, '至少等到超时')
  })
})

describe('meetsMainFrameThreshold（原版 F0 口径）', () => {
  it('ASCII 文本按字符数判定', () => {
    const t = { mainFrameMinTextCount: 50, mainFrameMinWordCount: 5 }
    assert.equal(meetsMainFrameThreshold('a'.repeat(50), t), true)
    assert.equal(meetsMainFrameThreshold('a'.repeat(49), t), false)
  })

  it('非 ASCII 文本按 `minWordCount` 与**字符长度**比较（原版 `F0`）', () => {
    // 原版 `F0(e, t, n)`：`!Nee(r) && r.length >= n || r.length >= t`
    // ⇒ 非 ASCII 时比的是**长度**与 `n`（不是词数）。
    const t = { mainFrameMinTextCount: 50, mainFrameMinWordCount: 5 }
    assert.equal(meetsMainFrameThreshold('一二三四五', t), true)
    assert.equal(meetsMainFrameThreshold('一二三四', t), false)
  })

  it('空文本不达标', () => {
    assert.equal(
      meetsMainFrameThreshold('', { mainFrameMinTextCount: 50, mainFrameMinWordCount: 5 }),
      false,
    )
  })
})

describe('retryUntil（原版 EH 重试执行器）', () => {
  it('第一次立即执行；返回 false ⇒ 等 interval 后重试', async () => {
    let calls = 0
    const result = await retryUntil(
      () => {
        calls += 1
        return calls >= 3
      },
      { interval: 5, timeout: 1000 },
    )
    assert.equal(result, true)
    assert.equal(calls, 3)
  })

  it('抛错 ⇒ 记为 lastError 并重试', async () => {
    let calls = 0
    const result = await retryUntil(
      () => {
        calls += 1
        if (calls < 2) throw new Error('boom')
        return 'ok'
      },
      { interval: 5, timeout: 1000 },
    )
    assert.equal(result, 'ok')
    assert.equal(calls, 2)
  })

  it('超过 timeout ⇒ 拒绝（抛最后一次的错误）', async () => {
    await assert.rejects(
      retryUntil(
        () => {
          throw new Error('always fails')
        },
        { interval: 5, timeout: 20 },
      ),
      /always fails/,
    )
  })

  it('timeout = 0 ⇒ 第一次立即跑，之后约一个 interval 就放弃', async () => {
    let calls = 0
    const start = Date.now()
    await assert.rejects(
      retryUntil(
        () => {
          calls += 1
          throw new Error('nope')
        },
        { interval: 20, timeout: 0 },
      ),
    )
    assert.equal(calls, 1, '只跑第一次')
    assert.ok(Date.now() - start >= 15, '约一个 interval 后放弃')
  })
})

describe('waitForMainFrameText（原版 H9e）', () => {
  const thresholds = { mainFrameMinTextCount: 50, mainFrameMinWordCount: 5 }

  it('文本达标 ⇒ 立即通过', async () => {
    let calls = 0
    const ok = await waitForMainFrameText({
      thresholds,
      timeout: 1000,
      readText: () => {
        calls += 1
        return 'a'.repeat(60)
      },
      isFrame: false,
    })
    assert.equal(ok, true)
    assert.equal(calls, 1)
  })

  it('文本不足 ⇒ 重试；达标后通过', async () => {
    let calls = 0
    const ok = await waitForMainFrameText({
      thresholds,
      timeout: 1000,
      readText: () => {
        calls += 1
        return calls >= 2 ? 'a'.repeat(60) : ''
      },
      isFrame: false,
    })
    assert.equal(ok, true)
    assert.ok(calls >= 2)
  })

  it('超时 ⇒ 顶层页面**继续翻**（原版 `return true`）', async () => {
    const ok = await waitForMainFrameText({
      thresholds,
      timeout: 20,
      readText: () => '',
      isFrame: false,
    })
    assert.equal(ok, true)
  })

  it('超时 ⇒ iframe **不翻**（原版 `if (Xe()) throw error`）', async () => {
    const ok = await waitForMainFrameText({
      thresholds,
      timeout: 20,
      readText: () => '',
      isFrame: true,
    })
    assert.equal(ok, false)
  })
})

describe('urlChangeEnabled / shouldRestartAfterUrlChange（原版 ZQe）', () => {
  it('出厂未设置 ⇒ false（原版 mutationConfig 只有 5 个字段）', () => {
    assert.equal(urlChangeEnabled(undefined), false)
    assert.equal(urlChangeEnabled({}), false)
    assert.equal(urlChangeEnabled({ enableObserver: true }), false)
  })

  it('站点规则 `mutationConfig.add` 置 true ⇒ 生效', () => {
    assert.equal(urlChangeEnabled({ enableUrlChange: true }), true)
    assert.equal(urlChangeEnabled({ enableUrlChange: false }), false)
    assert.equal(urlChangeEnabled({ enableUrlChange: 'true' }), false)
  })

  it('延迟 ≤ 0 ⇒ 不重翻（原版 `urlChangeDelay <= 0`）', () => {
    assert.equal(shouldRestartAfterUrlChange({ urlChangeDelay: 0, hasTranslation: true }), false)
    assert.equal(
      shouldRestartAfterUrlChange({ urlChangeDelay: undefined, hasTranslation: true }),
      false,
    )
  })

  it('页面还没有译文 ⇒ 不重翻（原版 `translateState == "original"`）', () => {
    assert.equal(shouldRestartAfterUrlChange({ urlChangeDelay: 50, hasTranslation: false }), false)
  })

  it('有译文 + 延迟 > 0 ⇒ 重翻', () => {
    assert.equal(shouldRestartAfterUrlChange({ urlChangeDelay: 50, hasTranslation: true }), true)
  })
})

describe('waitForSelectors（原版 `qvt`）', () => {
  /** 造一个只认给定选择器的 `ParentNode` 桩。 */
  function stubRoot(present: Set<string>) {
    const querySelector = (selection: string): Element | null =>
      present.has(selection) ? ({} as Element) : null
    return { querySelector } as unknown as ParentNode
  }

  it('选择器全部存在 ⇒ resolve null（不超时）', async () => {
    const root = stubRoot(new Set(['#a', '#b']))
    const result = await waitForSelectors(['#a', '#b'], 5000, root)
    assert.equal(result, null)
  })

  it('超时 ⇒ resolve 一个 Error("timeout")，**不是 reject**', async () => {
    const root = stubRoot(new Set(['#a']))
    const result = await waitForSelectors(['#a', '#missing'], 80, root)
    assert.ok(result instanceof Error, '超时应 resolve Error 而不是抛错')
    assert.equal((result as Error).message, 'timeout')
  })

  it('超时后选择器才出现 ⇒ 仍是 timeout（不回头成功）', async () => {
    const present = new Set<string>()
    const root = stubRoot(present)
    const pending = waitForSelectors(['#late'], 60, root)
    await delay(120)
    present.add('#late')
    const result = await pending
    assert.ok(result instanceof Error)
  })

  it('轮询期间出现 ⇒ 立即通过（不等满超时）', async () => {
    const present = new Set<string>()
    const root = stubRoot(present)
    const start = Date.now()
    const pending = waitForSelectors(['#x'], 5000, root)
    setTimeout(() => present.add('#x'), 60)
    const result = await pending
    assert.equal(result, null)
    const elapsed = Date.now() - start
    assert.ok(elapsed < 1000, `应在选择器出现后很快通过，实际 ${elapsed}ms`)
  })

  it('空选择器数组 ⇒ every 恒真 ⇒ 第一次轮询就通过', async () => {
    const root = stubRoot(new Set())
    const result = await waitForSelectors([], 5000, root)
    assert.equal(result, null)
  })

  it('timeoutMs = 0 ⇒ 不设超时，只等选择器出现', async () => {
    const present = new Set<string>()
    const root = stubRoot(present)
    const pending = waitForSelectors(['#never'], 0, root)
    let settled = false
    void pending.then(() => {
      settled = true
    })
    await delay(200)
    assert.equal(settled, false, 'timeoutMs=0 时不应因超时 settle')
    present.add('#never')
    assert.equal(await pending, null)
  })
})
