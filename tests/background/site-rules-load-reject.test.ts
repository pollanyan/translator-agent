/**
 * `src/background/site-rules.ts` · 首次 fetch 失败 → 降级为空规则
 *
 * ⚠️ **每个场景必须独立成文件**：该模块有**模块级 `cached` 缓存**，第一次
 * `loadSiteRules()` 之后永不再 fetch ⇒ 同一进程内无法再测「首次加载失败」。
 * 而拆成多个文件后，每个文件是**独立进程** ⇒ 各自拿到独立模块实例。
 *
 * ⚠️ **不要用 `?scenario=N` 造多个实例**：Node 原生覆盖率对**不同 URL 的
 * 同名模块**只保留其中一条（不合并），会把其它实例的覆盖数据丢掉。
 * 实测：同 URL 跨进程会正确合并；带 query 的变体不会。
 * 因此本目录下这一族文件统一用**同一 URL**（普通 import）⇒ 覆盖率正确合并。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import type { UserSettings } from '../../src/shared/schema/user-settings.ts'

import {
  applySiteRules,
  matchSiteRuleIds,
  matchSiteRules,
} from '../../src/background/site-rules.ts'

type ChromeStub = { runtime: { getURL: (path: string) => string } }

const g = globalThis as unknown as { chrome?: ChromeStub }
const originalChrome = g.chrome
const originalFetch = globalThis.fetch

const settings = { generalRule: { selectors: ['original'] } } as unknown as UserSettings

afterEach(() => {
  if (originalChrome === undefined) delete g.chrome
  else g.chrome = originalChrome
  globalThis.fetch = originalFetch
})

describe('site-rules.ts · fetch reject', () => {
  it('网络异常 → 空规则；cached 后不再重试（fetch / getURL 各仅一次）', async () => {
    const fetchCalls = { n: 0 }
    const getUrlCalls = { n: 0 }
    g.chrome = {
      runtime: {
        getURL: (path: string) => {
          getUrlCalls.n += 1
          return `chrome-extension://test/${path}`
        },
      },
    }
    globalThis.fetch = (async () => {
      fetchCalls.n += 1
      throw new Error('network down')
    }) as typeof fetch

    assert.deepEqual(await matchSiteRules(undefined), {
      total: 0,
      matched: [],
      translationMode: null,
    })
    // cached=[]（truthy）后，后续调用直接返回，不再 fetch / getURL
    assert.deepEqual(await matchSiteRuleIds('https://en.wikipedia.org/wiki/Foo'), [])
    assert.equal(await applySiteRules(settings, 'https://en.wikipedia.org/wiki/Foo'), settings)
    assert.equal(fetchCalls.n, 1)
    assert.equal(getUrlCalls.n, 1)
  })
})
