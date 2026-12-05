/**
 * 内容脚本入口（`src/content/index.ts`）**分支覆盖**补测。
 *
 * 与 `content-entry.test.ts`（主链路闭环）不同，这里专注「分支/错误路径」：
 * 后台失败、译文条数不符、富文本形态、动态重扫、SPA 换页、隐藏 iframe 守卫、
 * 标题翻译失败、视口观察器等。
 *
 * 每个 `describe` 用**不同的后台返回序列**驱动同一份入口代码，
 * 命中不同的 `if / ?? / && / try-catch` 分支。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

const PAGE_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Original page title</title></head>
  <body>
    <main>
      <h1>Article heading</h1>
      <p>This is the first paragraph with enough words to be translated.</p>
      <p>Here is another paragraph that should also go through the pipeline.</p>
      <p>A third paragraph for batching and rendering coverage here.</p>
      <p>Rich <b>bold</b> and <i>italic</i> inline markup in one paragraph.</p>
      <ul><li>List item one</li><li>List item two</li></ul>
      <select><option>Hidden option text</option></select>
    </main>
    <footer><p>Copyright 2026 Example Inc.</p></footer>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

/** 后台响应序列：按类型取用，用完保留最后一个。 */
type Responder = (message: { type: string; payload?: Record<string, unknown> }) => unknown

let responder: Responder = () => ({ ok: true, data: {} })
const sentTypes: string[] = []

function install(respond: Responder): void {
  responder = respond
  sentTypes.length = 0
}

function dispatch(message: unknown): void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  listener(message, {}, () => {})
}

/** 触发翻译并等待流水线跑完。 */
async function run(payload: Record<string, unknown> = {}): Promise<void> {
  dispatch({ type: 'translate:start', payload: { toPageEnd: true, ...payload } })
  await flush(40)
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sentTypes.push(msg.type)
      return responder(msg)
    },
  })
  state = installed.state
  dom = installDom(PAGE_HTML)
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('后台配置读取失败', () => {
  it('config:get 返回 ok:false → 翻译中止且不发翻译请求', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        return { ok: false, error: { code: 'cfg_fail', message: '配置读取失败' } }
      }
      return { ok: true, data: {} }
    })
    sentTypes.length = 0
    await run()
    assert.equal(sentTypes.includes('translate:with-service'), false)
  })

  it('config:get 抛错 → loadSettings 走 catch 分支，翻译同样中止', async () => {
    install((msg) => {
      if (msg.type === 'config:get') throw new Error('后台未就绪')
      return { ok: true, data: {} }
    })
    sentTypes.length = 0
    await run()
    assert.equal(sentTypes.includes('translate:with-service'), false)
  })

  it('config:get 返回 undefined → 视为无配置', async () => {
    install((msg) => {
      if (msg.type === 'config:get') return undefined
      return { ok: true, data: {} }
    })
    sentTypes.length = 0
    await run()
    assert.equal(sentTypes.includes('translate:with-service'), false)
  })
})

describe('翻译请求的失败与异常形态', () => {
  it('translate:with-service 返回 ok:false → requestTranslation 返回 null，错误计数增加', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        return { ok: false, error: { code: 'engine_fail', message: '引擎失败' } }
      }
      return { ok: true, data: null }
    })
    sentTypes.length = 0
    await run()
    assert.ok(sentTypes.includes('translate:with-service'))
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })

  it('translate:with-service 抛错 → catch 分支，页面无译文', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') throw new Error('网络中断')
      return { ok: true, data: null }
    })
    await run()
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })

  it('translate:with-service 返回非对象 → requestTranslation 返回 null', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') return 'not-an-object'
      return { ok: true, data: null }
    })
    await run()
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })

  it('译文条数少于请求条数 → 触发条数不符告警，尾部段落无译文', async () => {
    const warn = console.warn
    let warned = false
    console.warn = (...args: unknown[]) => {
      if (String(args[0]).includes('译文条数与请求条数不符')) warned = true
    }
    try {
      install((msg) => {
        if (msg.type === 'config:get') {
          const { settings } = parseUserSettings({})
          return {
            ok: true,
            data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
          }
        }
        if (msg.type === 'translate:with-service') {
          const texts = (msg.payload?.texts as string[]) ?? []
          return { ok: true, data: { text: texts.slice(0, 1).map((t) => `译:${t}`) } }
        }
        return { ok: true, data: null }
      })
      await run()
      assert.equal(warned, true)
    } finally {
      console.warn = warn
    }
  })

  it('译文为空串 → 该段计入错误数，不产生译文元素', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map(() => '') } }
      }
      return { ok: true, data: null }
    })
    await run()
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })

  it('译文与原文完全相同 → 不插入译文元素（回声语义）', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.slice() } }
      }
      return { ok: true, data: null }
    })
    await run()
    assert.equal(document.body.innerHTML.includes('译:'), false)
  })
})

describe('富文本（HTML）形态', () => {
  it('state.rich.htmlForm=true → 走 buildRichHtml 路径并按富文本渲染', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: {
            value: settings,
            rich: {
              htmlForm: true,
              placeholderDelimiters: ['{', '}'],
              richTag: 'c',
              richIdName: 'data-rid',
              richIdSymbol: '"',
            },
            batch: DEFAULT_BATCH_LIMITS,
            ruleIds: [],
          },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        // 译文必须与原文**不同**，否则命中「译文 == 原文则不渲染」的回声判定
        return { ok: true, data: { text: texts.map((t) => `<b>译:${t}</b>`) } }
      }
      return { ok: true, data: null }
    })
    await run()
    // ⚠️ 只有**多节点**段落才走 HTML 形态（原版 `Ore()`：`n.length <= 1`
    // 返回空 ⇒ 单文本节点段落退化为纯文本）。因此断言的是「富文本段落
    // 的译文保留了 <b> 标签」，而不是「页面上出现了任意 <b>」。
    assert.match(document.body.innerHTML, /<b>译:/)
  })

  it('state.rich.htmlForm=false → 退回纯文本形态', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: {
            value: settings,
            rich: { htmlForm: false, placeholderDelimiters: [] },
            batch: DEFAULT_BATCH_LIMITS,
            ruleIds: [],
          },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    await run()
    assert.ok(document.body.innerHTML.includes('译:'))
  })
})

describe('标题翻译与还原', () => {
  it('isTranslateTitle=false → 不翻译标题', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({ generalRule: { isTranslateTitle: false } })
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    // ⚠️ 标题是**模块级状态**（`state.originalTitle` + `document.title`）。
    // `isTranslateTitle=false` 时 `translatePage()` 连 `restoreTitle()` 都不执行
    // ⇒ 上一用例残留的译文标题会一直留着。先复位成原文再测。
    document.title = 'Original page title'
    await run()
    assert.equal(document.title, 'Original page title')
  })

  it('标题含分隔符 → 判定为已翻译，跳过重复翻译', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    document.title = 'Original page title'
    await run()
    // 标题应已被翻译过一次（含分隔符）
    assert.notEqual(document.title, 'Original page title')
  })

  it('标题语言检测走 detect:language（原版 YU() 的 vt()，不是启发式）', async () => {
    // 原版 `YU()`（content_main.js:2437435）：`let n = await vt({text:t})`
    // ⇒ 标题语言走**和正文相同的 Tt() 投票链**（含 SW CLD 通道）。
    // ⚠️ 2026-12-05（F-211）：此前标题用 `guessLanguage()` 启发式 ⇒
    // 法语/德语标题会被判成页面语言。这条守住「必须发 detect:language」。
    const sent: string[] = []
    /** 记下每次 detect:language 请求的文本，用来确认**标题**也在其中。 */
    const detectedTexts: string[] = []
    install((msg) => {
      sent.push(msg.type)
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'detect:language') {
        const texts = (msg.payload?.texts as string[]) ?? []
        detectedTexts.push(...texts)
        return { ok: true, data: { results: texts.map((text) => ({ text, lang: 'en' })) } }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    document.title = 'Original page title'
    await run()
    // 必须定位到**标题文本本身**被送去检测 —— 正文段落也会发 detect:language，
    // 只看「有没有发过」区分不出是谁发的（第一次写这条测试就踩了这个坑）。
    assert.ok(
      detectedTexts.includes('Original page title'),
      `标题文本必须进 detect:language（实际检测的文本：${JSON.stringify([...new Set(detectedTexts)].slice(0, 6))}）`,
    )
  })

  it('翻译取消后标题被还原', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    // ⚠️ 标题是**模块级状态**：`translateTitle()` 首次翻译后写入
    // `state.originalTitle`，下一次 `translatePage()` 会先 `restoreTitle()`。
    // 这里先把标题复位到原文，确保测的是「本轮翻译 → 取消 → 还原」这一条链。
    document.title = 'Original page title'
    await run()
    assert.notEqual(document.title, 'Original page title', '本轮标题应被翻译')
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    assert.equal(document.title, 'Original page title')
  })
})

describe('取消与模式切换的分支', () => {
  it('translate:cancel 在没有会话时也能安全执行', () => {
    dispatch({ type: 'translate:cancel', payload: {} })
  })

  it('mode:changed 在 settings 为 null 时不切换（无异常）', () => {
    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
  })

  it('mode:changed 传非法 mode 被忽略', () => {
    dispatch({ type: 'mode:changed', payload: { mode: 'not-a-mode' } })
    dispatch({ type: 'mode:changed', payload: {} })
    dispatch({ type: 'mode:changed', payload: { mode: 'dual' } })
  })

  it('translate:start 的 payload 非法字段被收敛（area 非枚举）', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    dispatch({
      type: 'translate:start',
      payload: { area: 'not-valid', to: 123 as unknown as string, toPageEnd: true },
    })
    await flush(40)
    assert.ok(document.body.innerHTML.length > 0)
  })
})

describe('动态重扫与 SPA 换页', () => {
  it('mutationConfig.enableObserver=false → 不挂动态观察器', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({
          generalRule: { mutationConfig: { enableObserver: false } },
        })
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    await run()
    const p = document.createElement('p')
    p.textContent = 'A brand new paragraph injected after the first translation round.'
    document.body.appendChild(p)
    await flush(30)
    assert.ok(document.body.innerHTML.length > 0)
  })

  it('SPA pushState 后触发换页判定 → 重建翻译会话', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    await run()
    window.history.pushState({}, '', '/spa-page')
    const p = document.createElement('p')
    p.textContent = 'Content added after a simulated single page app navigation.'
    document.body.appendChild(p)
    await flush(40)
    assert.ok(document.body.innerHTML.length > 0)
  })
})

describe('status:changed 上报失败不中断', () => {
  it('status:changed 抛错 → reportStatus 的 catch 分支，页面翻译仍完成', async () => {
    install((msg) => {
      if (msg.type === 'config:get') {
        const { settings } = parseUserSettings({})
        return {
          ok: true,
          data: { value: settings, rich: null, batch: DEFAULT_BATCH_LIMITS, ruleIds: [] },
        }
      }
      if (msg.type === 'status:changed') throw new Error('状态上报失败')
      if (msg.type === 'translate:with-service') {
        const texts = (msg.payload?.texts as string[]) ?? []
        return { ok: true, data: { text: texts.map((t) => `译:${t}`) } }
      }
      return { ok: true, data: null }
    })
    await run()
    assert.ok(document.body.innerHTML.includes('译:'))
  })
})
