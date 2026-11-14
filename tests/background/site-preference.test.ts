/**
 * 站点翻译偏好（`always` / `never`）的存储与协议测试（2026-11-14）。
 *
 * 覆盖：
 *  ① ConfigStore 的读写与清除（`default` ⇒ 删除该 hostname）；
 *  ② 非法值被过滤（只接受 `always` / `never`）；
 *  ③ background 的 `site-preference:get` / `site-preference:set` 消息分支。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed, type MockState } from '../entry/mock-env.ts'

let installed: Installed
let state: MockState

interface Reply {
  ok: boolean
  data?: any
  error?: { code: string; message: string }
}

const SENDER = { tab: { id: 3, url: 'https://example.com/a' } }

before(async () => {
  installed = installChromeMock()
  state = installed.state
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

function dispatch(message: unknown, sender: unknown = SENDER): Promise<Reply> {
  return new Promise((resolve, reject) => {
    let settled = false
    for (const listener of state.messageListeners) {
      const result = listener(message, sender, (response: unknown) => {
        if (!settled) {
          settled = true
          resolve(response as Reply)
        }
      }) as unknown
      if (result instanceof Promise) result.catch(reject)
    }
    setTimeout(() => {
      if (!settled) reject(new Error('no sendResponse'))
    }, 1000)
  })
}

describe('site-preference 消息', () => {
  it('set always → get 能读回该 hostname 的偏好', async () => {
    const set = await dispatch({
      type: 'site-preference:set',
      payload: { hostname: 'example.com', mode: 'always' },
    })
    assert.ok(set.ok, JSON.stringify(set))
    const get = await dispatch({
      type: 'site-preference:get',
      payload: { hostname: 'example.com' },
    })
    assert.ok(get.ok)
    assert.equal(get.data.current, 'always')
  })

  it('set never 覆盖 always', async () => {
    await dispatch({
      type: 'site-preference:set',
      payload: { hostname: 'example.com', mode: 'never' },
    })
    const get = await dispatch({
      type: 'site-preference:get',
      payload: { hostname: 'example.com' },
    })
    assert.equal(get.data.current, 'never')
  })

  it('set default ⇒ 清除该 hostname 的偏好', async () => {
    await dispatch({
      type: 'site-preference:set',
      payload: { hostname: 'example.com', mode: 'default' },
    })
    const get = await dispatch({
      type: 'site-preference:get',
      payload: { hostname: 'example.com' },
    })
    assert.equal(get.data.current, null)
  })

  it('未设置过的 hostname ⇒ current 为 null', async () => {
    const get = await dispatch({
      type: 'site-preference:get',
      payload: { hostname: 'never-seen.example' },
    })
    assert.ok(get.ok)
    assert.equal(get.data.current, null)
  })

  it('非法 mode 被协议层拒绝（invalid_message）', async () => {
    const reply = await dispatch({
      type: 'site-preference:set',
      payload: { hostname: 'example.com', mode: 'bogus' },
    })
    assert.equal(reply.ok, false)
    assert.equal(reply.error?.code, 'invalid_message')
  })
})
