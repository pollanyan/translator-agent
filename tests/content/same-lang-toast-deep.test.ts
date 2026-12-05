/**
 * same-lang-toast 的 showSameLangToast 分支补齐（已有 same-lang-toast.test.ts
 * 只覆盖了文案函数 sameLangToastMessage）。
 *
 * 重点是纯 DOM 的边界：幂等移除、body/documentElement 回退、可选链短路、
 * rAF / 双层 setTimeout 回调、以及 document 未就绪时的静默 catch。
 */

import assert from 'node:assert/strict'
import { describe, it, afterEach } from 'node:test'
import { JSDOM } from 'jsdom'

import { sameLangToastMessage, showSameLangToast } from '../../src/content/same-lang-toast.ts'

// ⚠️ 2026-12-05：toast 已泛化成通用通道（toast.ts），id 统一为 imt-toast
// （此前是单一用途的 imt-same-lang-toast）。这里跟随新协议。
const TOAST_ID = 'imt-toast'
const MOCKED_KEYS = ['requestAnimationFrame', 'setTimeout'] as const

interface Timer {
  cb: () => void
  ms: number
}

let snapshot: Record<string, PropertyDescriptor | undefined> | null = null
let rafQueue: (() => void)[] = []
let timerQueue: Timer[] = []

/** 装受控的 rAF / setTimeout：只登记回调，不真的等 4s；afterEach 还原。 */
function installGlobals(): void {
  snapshot = {}
  for (const key of MOCKED_KEYS) {
    snapshot[key] = Object.getOwnPropertyDescriptor(globalThis, key)
  }
  rafQueue = []
  timerQueue = []
  const globals = globalThis as Record<string, unknown>
  globals.requestAnimationFrame = (cb: () => void): number => {
    rafQueue.push(cb)
    return rafQueue.length
  }
  globals.setTimeout = (cb: () => void, ms?: number): number => {
    timerQueue.push({ cb, ms: ms ?? 0 })
    return timerQueue.length
  }
}

afterEach(() => {
  if (!snapshot) return
  for (const key of MOCKED_KEYS) {
    const descriptor = snapshot[key]
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else Reflect.deleteProperty(globalThis, key)
  }
  snapshot = null
})

function newDocument(): Document {
  return new JSDOM('<!doctype html><html><body></body></html>').window
    .document as unknown as Document
}

describe('showSameLangToast · 正常 DOM 路径与定时回调', () => {
  it('创建提示条、淡入、到时淡出并移除', () => {
    installGlobals()
    const doc = newDocument()
    showSameLangToast('en', 'zh-CN', doc)

    const el = doc.getElementById(TOAST_ID) as unknown as HTMLElement
    assert.ok(el, '应把提示条 append 到 body')
    assert.equal(el.textContent, sameLangToastMessage('en', 'zh-CN'))
    assert.ok(el.style.cssText.includes('fixed'), '应带绝对定位样式')
    assert.equal(doc.getElementById(TOAST_ID), el)

    assert.equal(rafQueue.length, 1, '应登记一帧淡入')
    assert.equal(timerQueue.length, 1)
    assert.equal(timerQueue[0].ms, 4000)

    rafQueue[0]()
    assert.equal(el.style.opacity, '1', '下一帧淡入')

    timerQueue[0].cb()
    assert.equal(el.style.opacity, '0', '到时淡出')
    assert.equal(timerQueue.length, 2, '淡出后登记 250ms 的移除')
    assert.equal(timerQueue[1].ms, 250)

    assert.ok(el.parentNode)
    timerQueue[1].cb()
    assert.equal(el.parentNode, null, '淡出后从 DOM 移除')
  })

  it('幂等：已存在同 id 提示条时先移除旧的', () => {
    installGlobals()
    const doc = newDocument()
    const old = doc.createElement('div')
    old.id = TOAST_ID
    old.setAttribute('data-old', '1')
    doc.body.appendChild(old)

    showSameLangToast('en', 'zh-CN', doc)

    const all = doc.querySelectorAll(`#${TOAST_ID}`)
    assert.equal(all.length, 1, '页面里只应有一个提示条')
    assert.equal(all[0].getAttribute('data-old'), null, '旧提示条已被移除')
  })
})

describe('showSameLangToast · 容器降级与异常输入', () => {
  it('body 为 null → 回退到 documentElement.appendChild', () => {
    installGlobals()
    const doc = newDocument()
    Object.defineProperty(doc, 'body', { configurable: true, value: null })

    showSameLangToast('en', 'zh-CN', doc)

    const el = doc.documentElement.querySelector(`#${TOAST_ID}`)
    assert.ok(el, '应把提示条 append 到 documentElement')
  })

  it('body 与 documentElement 都为 null → 可选链短路，不抛错且仍登记回调', () => {
    installGlobals()
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    const el = dom.window.document.createElement('div')
    const fakeDoc = {
      getElementById: () => null,
      createElement: () => el,
      body: null,
      documentElement: null,
    } as unknown as Document

    assert.doesNotThrow(() => showSameLangToast('en', 'zh-CN', fakeDoc))
    assert.equal(rafQueue.length, 1, 'appendChild 短路后仍走到 rAF')
    assert.equal(timerQueue.length, 1)
  })

  it('getElementById 抛错（document 未就绪）→ catch 静默忽略', () => {
    installGlobals()
    const badDoc = {
      getElementById: () => {
        throw new Error('document not ready')
      },
    } as unknown as Document

    assert.doesNotThrow(() => showSameLangToast('en', 'zh-CN', badDoc))
    assert.equal(rafQueue.length, 0, '异常发生在 try 开头，rAF 未登记')
    assert.equal(timerQueue.length, 0)
  })

  it('appendChild 抛错 → catch 静默忽略', () => {
    installGlobals()
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    const el = dom.window.document.createElement('div')
    const doc = {
      getElementById: () => null,
      createElement: () => el,
      body: {
        appendChild: () => {
          throw new Error('closed document')
        },
      },
      documentElement: null,
    } as unknown as Document

    assert.doesNotThrow(() => showSameLangToast('en', 'zh-CN', doc))
    assert.equal(rafQueue.length, 0)
  })
})
