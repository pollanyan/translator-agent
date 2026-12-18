/**
 * 内容脚本：页面级源语言缓存边界（历史遗留修复）。
 *
 * `resolvePageLevelLanguage()` 的缓存键必须覆盖页面语言检测的全部输入：
 * - 命中规则 `ruleIds`；
 * - 当前 URL（SPA 路由切换后要重新检测）；
 * - `translationService`（影响本地语言判定）；
 * - `generalRule.pageLangDetectWeight` / `bodyRule.bodySelector`（投票与正文容器）。
 *
 * 旧实现只缓存 `ruleIds.join('|')` ⇒ 同一页切路由或设置页改投票权重后仍复用旧结果。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Page language cache</title></head>
  <body>
    <main>
      <h1>Page level language cache</h1>
      <p>Ceci est un paragraphe assez long pour servir a la detection de langue.</p>
      <p>Voici un autre paragraphe avec suffisamment de mots pour etre traduit.</p>
    </main>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let settings = parseUserSettings({
  targetLanguage: 'zh-CN',
  sourceLanguage: 'auto',
  translationService: 'bing',
  generalRule: { pageLangDetectWeight: { html: 1, body: 1 } },
}).settings
let detectedLang = 'fr'
const statusLanguages: string[] = []
const storageListeners: Array<(changes: Record<string, unknown>, areaName: string) => void> = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  switch (msg.type) {
    case 'config:get':
      return {
        ok: true,
        data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
      }
    case 'translate:with-service': {
      const texts = (msg.payload?.texts as string[]) ?? []
      return { ok: true, data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] } }
    }
    case 'status:changed': {
      const lang = msg.payload?.sourceLanguage
      if (typeof lang === 'string' && lang) statusLanguages.push(lang)
      return { ok: true, data: null }
    }
    case 'detect:language': {
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({
            text,
            lang: detectedLang,
          })),
        },
      }
    }
    default:
      return { ok: true, data: {} }
  }
}

function dispatch(message: unknown): void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  listener(message, {}, () => {})
}

async function waitFor(predicate: () => boolean, label: string, timeoutMs = 2500): Promise<void> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
    await flush(2)
  }
  assert.fail(`${label} 超时`)
}

async function resetTranslation(): Promise<void> {
  dispatch({ type: 'translate:cancel', payload: {} })
  await flush(20)
}

async function translateAndReadPageLanguage(): Promise<string> {
  const before = statusLanguages.length
  dispatch({
    type: 'translate:start',
    payload: { to: 'zh-CN', area: 'body', toPageEnd: true },
  })
  await waitFor(
    () => statusLanguages.length > before && !!statusLanguages.at(-1),
    '应上报页面级源语言',
  )
  await flush(10)
  return statusLanguages.at(-1) ?? ''
}

function emitConfigChange(next: typeof settings): void {
  const previous = settings
  settings = next
  for (const listener of storageListeners) {
    listener({ immersiveTranslateConfig: { oldValue: previous, newValue: next } }, 'local')
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  // 测试环境没有 storage.onChanged 桩 ⇒ 这里补一个可手动派发的实现。
  const chromeMock = (globalThis as unknown as { chrome: Record<string, unknown> }).chrome
  ;(chromeMock.storage as Record<string, unknown>).onChanged = {
    addListener: (fn: (changes: Record<string, unknown>, areaName: string) => void) => {
      storageListeners.push(fn)
    },
    removeListener: () => {},
  }
  dom = installDom(PAGE_HTML, 'https://example.com/page')
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('页面级源语言缓存边界', () => {
  it('同配置同 URL 复用；翻译权重变化或路由变化后重新检测页面语言', async () => {
    try {
      // ① 权重平票（html=1/body=1）⇒ 按顺序 body 检测结果 fr 胜出。
      const first = await translateAndReadPageLanguage()
      assert.equal(first, 'fr', '首次页面语言应为 fr')
      await resetTranslation()

      // ② SPA 路由切换（配置/规则/服务完全不变，仅 URL 变化）⇒ 缓存键包含 URL，
      //    应重新检测；body 检测结果变为 de 且平票按 body 优先 ⇒ de。
      detectedLang = 'de'
      window.history.pushState({}, '', '/another-page')
      await flush(4)
      const second = await translateAndReadPageLanguage()
      assert.equal(second, 'de', '路由切换后应重新检测并得到 de')
      await resetTranslation()

      // ③ 仅改页面语言投票权重（ruleIds / URL / 服务不变，旧缓存键不变）
      //    html=5 / body=1 ⇒ en 胜出；缓存必须失效，否则仍是旧的 de。
      const next = parseUserSettings({
        targetLanguage: 'zh-CN',
        sourceLanguage: 'auto',
        translationService: 'bing',
        generalRule: { pageLangDetectWeight: { html: 5, body: 1 } },
      }).settings
      emitConfigChange(next)
      await flush(4)
      const third = await translateAndReadPageLanguage()
      assert.equal(third, 'en', '权重变化后应重新检测并得到 en')
    } finally {
      await resetTranslation()
    }
  })
})
