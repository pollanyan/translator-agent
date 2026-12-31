/**
 * F-385：有道公开词典 / 语音代理（`youdao:fetch`）。
 *
 * 原版 `dIt()` @content_main.js:3305170 用 `dict.youdao.com/dictvoice?audio=...&type=2`
 * 播放美音，`jsonapi` 查 usphone/ukphone；内容脚本受目标站 CORS 限制，
 * 原版由 background `fetchStream` 端口代理。这里以单条消息等价收口，
 * 并守住：URL 白名单、英文单词校验、type=1 英音 / type=2 美音。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed } from './mock-env.ts'

let installed: Installed
let fetchCalls: { url: string; init?: RequestInit }[]
let youdaoOnly: { url: string; init?: RequestInit }[]

function dispatch(type: string, payload: Record<string, unknown>) {
  const listener = installed.state.messageListeners.find((l) => typeof l === 'function')
  if (!listener) throw new Error('background 未注册 onMessage')
  return new Promise<{ ok: boolean; data?: Record<string, unknown>; error?: { code: string } }>(
    (resolve) => {
      void listener({ type, payload }, { tab: { id: 1 } }, (response: unknown) =>
        resolve(
          response as { ok: boolean; data?: Record<string, unknown>; error?: { code: string } },
        ),
      )
    },
  )
}

before(async () => {
  installed = installChromeMock({
    fetchImpl: (url, init) => {
      if (url.includes('dict.youdao.com')) youdaoOnly.push({ url, init })
      if (url.includes('/jsonapi?')) {
        return new Response(
          JSON.stringify({
            ec: { word: { usphone: 'həˈloʊ', ukphone: 'həˈləʊ' } },
          }),
          { status: 200 },
        )
      }
      if (url.includes('dictvoice')) {
        return new Response(Uint8Array.from([0x49, 0x44, 0x33, 0x01]).buffer, {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        })
      }
      return new Response('{}', { status: 200 })
    },
  })
  youdaoOnly = []
  fetchCalls = youdaoOnly
  await import('../../src/background/index.ts')
  await flush(6)
})

after(() => installed.restore())

describe('youdao:fetch（有道词典/语音后台代理）', () => {
  it('phonetics 返回美/英音标（GET jsonapi）', async () => {
    fetchCalls.length = 0
    const offset = fetchCalls.length
    const res = await dispatch('youdao:fetch', { kind: 'phonetics', text: 'hello' })
    assert.equal(res.ok, true, JSON.stringify(res))
    const phonetics = res.data?.phonetics as
      { us_phonetic?: string; uk_phonetic?: string } | undefined
    assert.equal(phonetics?.us_phonetic, 'US /həˈloʊ/')
    assert.equal(phonetics?.uk_phonetic, 'UK /həˈləʊ/')
    const calls = fetchCalls.slice(offset)
    assert.ok(calls.length >= 1)
    const relevant = calls.filter((c) => c.url.includes('/jsonapi?'))
    assert.equal(relevant.length, 1)
    assert.ok(relevant[0].url.startsWith('https://dict.youdao.com/jsonapi?'))
    assert.equal(relevant[0].init?.method, undefined)
  })

  it('audio-us / audio-uk 命中 type=2 / type=1 且返回 base64 MP3', async () => {
    fetchCalls.length = 0
    const offset = fetchCalls.length
    const us = await dispatch('youdao:fetch', { kind: 'audio-us', text: 'Hello!' })
    assert.equal(us.ok, true)
    assert.equal(us.data?.base64, 'SUQzAQ==')
    assert.equal(us.data?.mimeType, 'audio/mpeg')
    const usCalls = fetchCalls.slice(offset).filter((c) => c.url.includes('audio=Hello&type=2'))
    assert.equal(usCalls.length, 1)

    const uk = await dispatch('youdao:fetch', { kind: 'audio-uk', text: 'hello' })
    assert.equal(uk.ok, true)
    const ukCalls = fetchCalls.slice(offset).filter((c) => c.url.includes('audio=hello&type=1'))
    assert.equal(ukCalls.length, 1)
  })

  it('非英文单词拒绝，不发任何网络请求', async () => {
    fetchCalls.length = 0
    const res = await dispatch('youdao:fetch', { kind: 'audio-us', text: '你好 world' })
    assert.equal(res.ok, false)
    assert.equal(res.error?.code, 'invalid_text')
    assert.equal(fetchCalls.length, 0)
  })
})
