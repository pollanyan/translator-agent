/**
 * 「取消翻译」必须还原页面（原版 `Uc()` @2368435）。
 *
 * 背景：此前 `translate:cancel` 只在 background 里 abort 会话，content 没有
 * 消息分支 ⇒ popup 点「取消翻译」后，译文 / 标题 / loading 全部留在页面上。
 * 本测试锁定「成对操作必须全部撤销」，并保留一条旧实现的反例。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  clearPageStateAttributes,
  resetSessionState,
  type CancelDeps,
  type CancelableSessionState,
} from '../../src/content/cancel.ts'

interface FakeRender {
  id: number
  restored: boolean
}

function fixture() {
  const state: CancelableSessionState<FakeRender> & { paragraphs: FakeRender[] } = {
    pending: new Set([1, 2]),
    inFlight: 2,
    translated: new Set([3, 4, 5]),
    sessionActive: true,
    paragraphs: [
      { id: 1, restored: false },
      { id: 2, restored: false },
    ],
    errorCount: 1,
    controller: null,
    originalTitle: 'Original Title',
    renders: new Map<number, FakeRender>([
      [1, { id: 1, restored: false }],
      [2, { id: 2, restored: false }],
    ]),
  }
  const aborts: unknown[] = []
  state.controller = {
    abort: (reason?: unknown) => {
      aborts.push(reason)
    },
  }
  const calls = { restoreRender: 0, restoreTitle: 0, clearTransientUi: 0, clearDedup: 0 }
  const titles: string[] = []
  const deps: CancelDeps<FakeRender> = {
    restoreRender: (render) => {
      calls.restoreRender += 1
      render.restored = true
    },
    restoreTitle: (title) => {
      calls.restoreTitle += 1
      titles.push(title)
    },
    clearTransientUi: () => {
      calls.clearTransientUi += 1
    },
    clearDedup: () => {
      calls.clearDedup += 1
    },
  }
  return { state, deps, calls, titles, aborts }
}

describe('resetSessionState', () => {
  it('取消时把在途、译文、标题、瞬态 UI 与去重状态全部撤销', () => {
    const { state, deps, calls, titles, aborts } = fixture()
    const renders = [...state.renders.values()]

    resetSessionState(state, deps)

    assert.deepEqual(aborts, ['cancelled'])
    assert.equal(state.controller, null)
    assert.ok(
      renders.every((render) => render.restored),
      '每个 render 都要被还原',
    )
    assert.equal(state.renders.size, 0)
    assert.deepEqual(titles, ['Original Title'])
    assert.equal(state.originalTitle, null)
    assert.deepEqual(calls, {
      restoreRender: 2,
      restoreTitle: 1,
      clearTransientUi: 1,
      clearDedup: 1,
    })
    assert.equal(state.pending.size, 0)
    assert.equal(state.inFlight, 0)
    assert.equal(state.translated.size, 0)
    assert.equal(
      state.sessionActive,
      false,
      '还原后页面状态回到 Original（原版 $d() 的 Mo("Original")）',
    )
    assert.equal(state.paragraphs.length, 0)
    assert.equal(state.errorCount, 0)
  })

  it('幂等：第二次调用不重复还原 / abort / 改标题', () => {
    const { state, deps, calls, titles, aborts } = fixture()
    resetSessionState(state, deps)
    resetSessionState(state, deps)
    assert.deepEqual(aborts, ['cancelled'])
    assert.equal(calls.restoreRender, 2)
    assert.deepEqual(titles, ['Original Title'])
    assert.equal(calls.clearTransientUi, 2, '瞬态 UI 清理是幂等的，重复调用无副作用')
  })

  it('未翻译状态（空 renders / 无标题）调用也安全', () => {
    const { state, deps, calls, titles } = fixture()
    state.renders.clear()
    state.originalTitle = null
    resetSessionState(state, deps)
    assert.equal(calls.restoreRender, 0)
    assert.deepEqual(titles, [])
    assert.equal(state.translated.size, 0)
    assert.equal(calls.clearTransientUi, 1)
  })

  it('反例：模拟旧实现「只 abort 后台会话」→ 译文状态残留', () => {
    const { state } = fixture()
    state.controller?.abort('cancelled')
    // background 的 status 已变，但 content 的 state 原封不动
    assert.equal(state.translated.size, 3, '旧实现下 reportStatus 仍会报 translated=true')
    assert.equal(state.renders.size, 2, '旧实现下 DOM 里的译文 wrapper 仍在')
    assert.equal(state.originalTitle, 'Original Title', '旧实现下标题译文仍在')
  })
})

describe('clearPageStateAttributes', () => {
  it('移除 imt-state / imt-trans-position，保留其它属性', () => {
    const dom = new JSDOM(
      '<!doctype html><html imt-state="dual" imt-trans-position="after" lang="en"><body></body></html>',
    )
    const root = dom.window.document.documentElement
    clearPageStateAttributes(root, 'imt-state', 'imt-trans-position')
    assert.equal(root.hasAttribute('imt-state'), false)
    assert.equal(root.hasAttribute('imt-trans-position'), false)
    assert.equal(root.getAttribute('lang'), 'en')
  })
})
