/**
 * content 侧语言包载入（F-263）。
 *
 * content script 是独立 bundle，没有 `src/ui/i18n.ts` 的模块状态，
 * 也没有 DOM 可 `applyI18n()`。它自己 `fetch _locales/<dir>/messages.json`。
 */

import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { loadContentLocale, resetContentLocaleCache } from '../../src/content/locale-messages.ts'

interface Globals {
  chrome?: unknown
  fetch?: unknown
}
const g = globalThis as unknown as Globals

describe('content 语言包载入', () => {
  let prevChrome: unknown
  let prevFetch: unknown

  beforeEach(() => {
    prevChrome = g.chrome
    prevFetch = g.fetch
    resetContentLocaleCache()
  })

  function restore(): void {
    g.chrome = prevChrome
    g.fetch = prevFetch
  }

  test('连字符语言码转下划线目录（zh-TW → zh_TW）', async () => {
    let seen = ''
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async (url: string) => {
      seen = url
      return { json: async () => ({}) }
    }
    try {
      await loadContentLocale('zh-TW')
      assert.ok(seen.includes('_locales/zh_TW/messages.json'), seen)
    } finally {
      restore()
    }
  })

  test('扁平化成 键 → 文案，忽略非字符串值', async () => {
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async () => ({
      json: async () => ({
        a: { message: 'A' },
        b: { message: 42 },
        c: {},
        d: { message: '' },
      }),
    })
    try {
      const m = await loadContentLocale('en')
      assert.equal(m.get('a'), 'A')
      assert.equal(m.has('b'), false)
      assert.equal(m.has('c'), false)
      assert.equal(m.has('d'), false)
    } finally {
      restore()
    }
  })

  test('同一语言只请求一次（进程内缓存）', async () => {
    let calls = 0
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async () => {
      calls += 1
      return { json: async () => ({ k: { message: 'v' } }) }
    }
    try {
      await loadContentLocale('ja')
      await loadContentLocale('ja')
      assert.equal(calls, 1)
    } finally {
      restore()
    }
  })

  test('fetch 抛错 ⇒ 空表，不抛', async () => {
    g.chrome = { runtime: { getURL: (p: string) => `chrome-extension://x/${p}` } }
    g.fetch = async () => {
      throw new Error('offline')
    }
    try {
      const m = await loadContentLocale('de')
      assert.equal(m.size, 0)
    } finally {
      restore()
    }
  })

  test('无 chrome.runtime.getURL ⇒ 空表（jsdom / 单测安全）', async () => {
    g.chrome = undefined
    try {
      const m = await loadContentLocale('en')
      assert.equal(m.size, 0)
    } finally {
      restore()
    }
  })

  test('空语言码 ⇒ 空表，不发请求', async () => {
    let called = false
    g.fetch = async () => {
      called = true
      return { json: async () => ({}) }
    }
    try {
      const m = await loadContentLocale('')
      assert.equal(m.size, 0)
      assert.equal(called, false)
    } finally {
      restore()
    }
  })
})
