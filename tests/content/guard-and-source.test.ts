/**
 * content-guard / source-language 的边界与错误分支补齐。
 *
 * 只补已有 content-guard.test.ts / source-language.test.ts 没覆盖到的路径：
 * - readFrameGuardContext 的跨域 catch、frameElement 读取与 instanceof 分支；
 * - detectParagraphLanguages / detectLocalLanguages 的 chrome 异常、响应异常、
 *   长度不匹配、空 lang、用户/页面语言第三候选等降级路径。
 */

import assert from 'node:assert/strict'
import { describe, it, afterEach } from 'node:test'

import { readFrameGuardContext, shouldSkipInvisibleFrame } from '../../src/content/content-guard.ts'
import {
  detectParagraphLanguages,
  detectLocalLanguages,
} from '../../src/content/source-language.ts'

const MOCKED_KEYS = ['self', 'top', 'frameElement', 'HTMLIFrameElement', 'chrome'] as const

let snapshot: Record<string, PropertyDescriptor | undefined> | null = null

/** 记录被 mock 的全局属性原始描述符，afterEach 精确还原（含「原本不存在」）。 */
function saveGlobals(): void {
  snapshot = {}
  for (const key of MOCKED_KEYS) {
    snapshot[key] = Object.getOwnPropertyDescriptor(globalThis, key)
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

function setChrome(sendMessage: (message: unknown) => unknown): void {
  const globals = globalThis as Record<string, unknown>
  globals.chrome = { runtime: { sendMessage } }
}

/** 最小 Document 桩：只提供 pageLanguage() 需要的 documentElement.getAttribute。 */
function fakeDoc(lang: string | null): Document {
  return {
    documentElement: {
      getAttribute: (name: string) => (name === 'lang' ? lang : null),
    },
  } as unknown as Document
}

describe('content-guard · readFrameGuardContext 的异常/跨域分支', () => {
  it('访问 top 抛错（跨域）→ 视为 iframe；frameElement 也不可读 → 尺寸保持 0', () => {
    saveGlobals()
    const globals = globalThis as Record<string, unknown>
    Object.defineProperty(globalThis, 'top', {
      configurable: true,
      get() {
        throw new Error('cross-origin top')
      },
    })
    Object.defineProperty(globalThis, 'frameElement', {
      configurable: true,
      get() {
        throw new Error('cross-origin frameElement')
      },
    })
    // 避免残留的 HTMLIFrameElement 影响 instanceof
    delete globals.HTMLIFrameElement

    const ctx = readFrameGuardContext()
    assert.deepEqual(ctx, {
      isIframe: true,
      frameClientWidth: 0,
      frameClientHeight: 0,
      sizeKnown: false,
    })
    // 跨域尺寸不可判定 → 放行（原版走 postMessage 协商确认可见），不跳过
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('iframe 且 frameElement 有 IFRAME 形状（nodeType/tagName）→ 读取真实尺寸（v0.0.42）', () => {
    saveGlobals()
    const globals = globalThis as Record<string, unknown>
    globals.self = {}
    globals.top = {}
    // 不依赖 HTMLIFrameElement 构造器（isolated world 里 instanceof 会失败）
    globals.frameElement = { nodeType: 1, tagName: 'IFRAME', clientWidth: 320, clientHeight: 200 }

    const ctx = readFrameGuardContext()
    assert.deepEqual(ctx, {
      isIframe: true,
      frameClientWidth: 320,
      frameClientHeight: 200,
      sizeKnown: true,
    })
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('iframe 但 frameElement 不是 iframe 元素（非 IFRAME tag）→ 尺寸保持 0', () => {
    saveGlobals()
    const globals = globalThis as Record<string, unknown>
    globals.self = {}
    globals.top = {}
    globals.frameElement = { nodeType: 1, tagName: 'DIV', clientWidth: 320, clientHeight: 200 }

    const ctx = readFrameGuardContext()
    assert.equal(ctx.isIframe, true)
    assert.equal(ctx.frameClientWidth, 0)
    assert.equal(ctx.frameClientHeight, 0)
    assert.equal(ctx.sizeKnown, false)
  })

  it('frameElement 跨域读取尺寸抛错 → catch 兜底尺寸 0', () => {
    saveGlobals()
    const globals = globalThis as Record<string, unknown>
    globals.self = {}
    globals.top = {}
    Object.defineProperty(globals, 'frameElement', {
      configurable: true,
      get() {
        return {
          nodeType: 1,
          tagName: 'IFRAME',
          get clientWidth() {
            throw new Error('cross-origin')
          },
          get clientHeight() {
            throw new Error('cross-origin')
          },
        }
      },
    })

    const ctx = readFrameGuardContext()
    // 读尺寸抛错 → catch 兜底，sizeKnown 保持 false（放行）
    assert.deepEqual(ctx, {
      isIframe: true,
      frameClientWidth: 0,
      frameClientHeight: 0,
      sizeKnown: false,
    })
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })
})

describe('source-language · detectParagraphLanguages 的降级路径', () => {
  it('chrome.runtime.sendMessage 抛错 → 走脚本判定兜底', async () => {
    saveGlobals()
    setChrome(() => {
      throw new Error('background not ready')
    })
    const out = await detectParagraphLanguages(
      ['这是中文'],
      { sourceLanguage: undefined },
      fakeDoc('en'),
    )
    assert.deepEqual(out, ['zh'])
  })

  it('response.ok=false → 检测结果视为无效，回退脚本判定', async () => {
    saveGlobals()
    setChrome(async () => ({ ok: false, data: { results: [{ text: 't', lang: 'de' }] } }))
    // sourceLanguage='auto' 不触发「用户指定」短路，仍走逐段检测
    const out = await detectParagraphLanguages(
      ['Hello world'],
      { sourceLanguage: 'auto' },
      fakeDoc('en'),
    )
    assert.deepEqual(out, ['en'])
  })

  it('response 为 undefined → 可选链判空，回退脚本判定', async () => {
    saveGlobals()
    setChrome(async () => undefined)
    const out = await detectParagraphLanguages(['这是中文'], {}, fakeDoc('en'))
    assert.deepEqual(out, ['zh'])
  })

  it('results 长度与段落数不匹配 → 丢弃整批结果', async () => {
    saveGlobals()
    setChrome(async () => ({
      ok: true,
      data: {
        results: [
          { text: 't0', lang: 'de' },
          { text: 't1', lang: 'fr' },
        ],
      },
    }))
    const out = await detectParagraphLanguages(['Hello world'], {}, fakeDoc('en'))
    assert.deepEqual(out, ['en'])
  })

  it('模型结果 lang 为空串 → item.lang || auto 归一后回退脚本判定', async () => {
    saveGlobals()
    setChrome(async () => ({ ok: true, data: { results: [{ text: 't', lang: '' }] } }))
    const out = await detectParagraphLanguages(['这是中文'], {}, fakeDoc('en'))
    assert.deepEqual(out, ['zh'])
  })
})

describe('source-language · detectLocalLanguages 的第三候选与异常分支', () => {
  it('用户显式指定源语言 + chrome 抛错 → 第三候选用用户设置', async () => {
    saveGlobals()
    setChrome(() => {
      throw new Error('background not ready')
    })
    const out = await detectLocalLanguages(
      ['Bonjour le monde, comment allez-vous aujourd hui'],
      { sourceLanguage: 'fr' },
      'en',
    )
    assert.deepEqual(out, ['fr'])
  })

  it('用户未指定（auto）+ chrome 抛错 → 第三候选用页面语言', async () => {
    saveGlobals()
    setChrome(() => {
      throw new Error('background not ready')
    })
    const out = await detectLocalLanguages(
      ['Das ist ein laengerer deutscher Satz ohne Links'],
      { sourceLanguage: 'auto' },
      'de',
    )
    assert.deepEqual(out, ['de'])
  })

  it('ok=true 且长度匹配 → 采用 CLD 结果（两票同源赢过短段 auto）', async () => {
    saveGlobals()
    setChrome(async () => ({ ok: true, data: { results: [{ text: 't', lang: 'de' }] } }))
    // 短段 + pageLang=de：若 CLD 未被采用，候选只会是 ['auto','auto','de'] → auto
    const out = await detectLocalLanguages(['Hallo'], { sourceLanguage: null }, 'de')
    assert.deepEqual(out, ['de'])
  })

  it('ok=false → cldLangs 保持全 auto', async () => {
    saveGlobals()
    setChrome(async () => ({ ok: false, data: { results: [{ text: 't', lang: 'de' }] } }))
    const out = await detectLocalLanguages(['Hallo'], {}, 'de')
    assert.deepEqual(out, ['auto'])
  })

  it('results 长度不匹配 → cldLangs 保持全 auto', async () => {
    saveGlobals()
    setChrome(async () => ({
      ok: true,
      data: {
        results: [
          { text: 't0', lang: 'de' },
          { text: 't1', lang: 'fr' },
        ],
      },
    }))
    const out = await detectLocalLanguages(['Hallo'], {}, 'de')
    assert.deepEqual(out, ['auto'])
  })

  it('results 里 lang 为空 → 归一 auto', async () => {
    saveGlobals()
    setChrome(async () => ({ ok: true, data: { results: [{ text: 't', lang: '' }] } }))
    const out = await detectLocalLanguages(['Hallo'], {}, 'de')
    assert.deepEqual(out, ['auto'])
  })

  it('response 为 undefined → 走可选链判空分支', async () => {
    saveGlobals()
    setChrome(async () => undefined)
    const out = await detectLocalLanguages(['Hallo'], {}, 'de')
    assert.deepEqual(out, ['auto'])
  })
})
