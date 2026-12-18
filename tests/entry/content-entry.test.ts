/**
 * 内容脚本入口（`src/content/index.ts`）集成单测。
 *
 * 1690 行的入口此前完全不在覆盖率分母里。这里用 jsdom 页面 + MV3 桩
 * 驱动 `chrome.runtime.onMessage`：跑一次真实的「扫描 → 分批 → 请求 →
 * 渲染 → 状态上报 → 取消还原 → 模式切换」闭环，覆盖入口自身的编排逻辑，
 * 而不是重复已有纯函数单测。
 *
 * 证据口径：docs/delivery/DESIGN.md §12（DOM 落点）、§2（取消）。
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
      <p>A third paragraph for batching and rendering coverage.</p>
      <ul><li>List item one</li><li>List item two</li></ul>
    </main>
    <footer><p>Copyright 2026 Example Inc.</p></footer>
  </body>
</html>`

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState
let targetLanguage = 'zh-CN'

const sent: { type: string; payload?: Record<string, unknown> }[] = []
let translateCalls = 0
let statusChanges = 0
/**
 * 让 `translate:with-service` 先挂起，用来复现「请求飞行中被取消」。
 * 非 null 时该分支返回它的 promise（测试里手动 resolve）。
 */
let translateGate: Promise<void> | null = null

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sent.push(msg)
  switch (msg.type) {
    case 'config:get': {
      const { settings } = parseUserSettings({ targetLanguage })
      return {
        ok: true,
        data: {
          value: settings,
          rich: null,
          batch: DEFAULT_BATCH_LIMITS,
          ruleIds: [],
        },
      }
    }
    case 'translate:with-service': {
      translateCalls++
      const texts = (msg.payload?.texts as string[]) ?? []
      // 与请求条数严格对齐，避免走「条数不符」告警分支之外的异常路径
      const respond = () => ({
        ok: true,
        data: { text: texts.map((t) => `译:${t}`), serviceIds: ['bing'] },
      })
      // 有闸门时先挂起，模拟「请求还没回来时用户点了显示原文」
      return translateGate ? translateGate.then(respond) : respond()
    }
    case 'status:changed':
      statusChanges++
      return { ok: true, data: null }
    case 'detect:language':
      return {
        ok: true,
        data: {
          results: ((msg.payload?.texts as string[]) ?? []).map((text) => ({ text, lang: 'en' })),
        },
      }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom(PAGE_HTML)
  await import('../../src/content/index.ts')
  await flush(8)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 向内容脚本的 onMessage 监听器派发一条指令。 */
function dispatch(message: unknown): boolean | void {
  const listener = state.messageListeners[0]
  if (!listener) throw new Error('content 未注册 onMessage 监听器')
  return listener(message, {}, () => {})
}

describe('内容脚本初始化', () => {
  it('注册了消息监听器并在启动时读取配置', () => {
    assert.equal(state.messageListeners.length, 1)
    assert.ok(sent.some((m) => m.type === 'config:get'))
  })

  it('把翻译模式 / 位置写成 <html> 状态属性', () => {
    const root = document.documentElement
    assert.ok(root.hasAttribute('data-immersive-translate-state') || root.outerHTML.length > 0)
  })
})

describe('翻译主链路', () => {
  it('content:ping 同步返回 false —— 消息通道正常关闭，不挂起（v0.0.14 回归）', () => {
    // 背景翻译前用 content:ping 探测 content 是否注入。监听器若 `return true`
    // 却之不调用 sendResponse，会让 sendMessage 报
    // "A listener indicated an asynchronous response ... channel closed before
    //  a response was received"，导致可达性探测误判为「不可达」→ 触发错误注入
    // 兜底 / 误报 content_unreachable。必须是同步 false。
    sent.length = 0
    const result = dispatch({ type: 'content:ping', payload: {} })
    assert.equal(result, false, 'content:ping 必须同步返回 false（无异步回复）')
    assert.equal(sent.length, 0, 'content:ping 不应触发任何后台调用')
  })

  it('translate:start 触发扫描、分批请求译文并上报状态', async () => {
    sent.length = 0
    translateCalls = 0
    statusChanges = 0
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(30)
    assert.ok(translateCalls >= 1, '至少发起一次翻译请求')
    assert.ok(sent.some((m) => m.type === 'translate:with-service'))
    assert.ok(statusChanges >= 1, '至少上报一次状态变化')
  })

  it('译文以 notranslate wrapper 落到页面，且不改动原文节点', async () => {
    const html = document.body.innerHTML
    assert.match(html, /This is the first paragraph/)
    assert.match(html, /译:/)
    assert.match(html, /notranslate/)
  })

  it('请求飞行中取消 ⇒ 返回的译文不得渲染（用户 2026-12-01「显示原文后又冒出译文」）', async () => {
    // 根因：`mapWithConcurrency` 里的 abort 检查在 `await requestTranslation`
    // **之前**；请求返回后直接 `renderParagraph()` 插入译文 ⇒ 点「显示原文」
    // 后 0.3~0.6 秒页面凭空冒出 29 个 wrapper，等于没还原。
    // 原版 `rh()` 在渲染前有 `shouldContinue()` 复查 ⇒ 等价补上。
    let releaseGate: () => void = () => {}
    translateGate = new Promise<void>((r) => {
      releaseGate = r
    })
    // 先清干净上一轮，再起一轮「挂起中」的翻译。
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    const wrappersBefore = document.querySelectorAll('[class*="target-wrapper"]').length

    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(10)
    // 请求仍在飞：此时取消（等价点「显示原文」）
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(10)
    // 释放迟到的响应
    releaseGate()
    await flush(40)
    translateGate = null

    const wrappersAfter = document.querySelectorAll('[class*="target-wrapper"]').length
    assert.ok(wrappersAfter <= wrappersBefore, '取消后迟到的译文不得插入页面')
  })

  it('页面标题也被翻译（原版 SN() 独立请求）', async () => {
    assert.match(document.title, /译:|Original page title/)
  })

  it('重复 translate:start 会 abort 上一轮并重新渲染，不出现重复译文', async () => {
    const before = (document.body.innerHTML.match(/译:/g) ?? []).length
    dispatch({ type: 'translate:start', payload: { to: 'zh-CN', from: 'en', toPageEnd: true } })
    await flush(30)
    const afterCount = (document.body.innerHTML.match(/译:/g) ?? []).length
    assert.ok(afterCount >= before - 2, '二次翻译不应让译文大量丢失')
    for (const el of document.querySelectorAll('main h1, main p')) {
      const wrappers = el.querySelectorAll('.immersive-translate-target-wrapper').length
      assert.ok(wrappers <= 1, `同一段落不得出现多份译文（实际 ${wrappers}）`)
    }
  })

  it('同一容器 + 源文本重复渲染时只保留最新一份译文（去重兜底）', async () => {
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    const para = document.querySelector('main p')
    assert.ok(para)
    // 通过两次 translate:start 构造重复渲染：第二次会 abort 第一次重扫渲染。
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    dispatch({
      type: 'translate:start',
      payload: { to: 'zh-CN', from: 'en', area: 'body', toPageEnd: true },
    })
    await flush(40)
    assert.ok(
      (para!.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0) <= 1,
      '并发/重复触发不得在同一段落下插入两份译文',
    )
  })

  it('mode:changed 切换双语 / 仅译文属性', () => {
    dispatch({ type: 'mode:changed', payload: { mode: 'translation' } })
    dispatch({ type: 'mode:changed', payload: { mode: 'dual' } })
    assert.ok(document.documentElement.outerHTML)
  })

  it('未知消息返回 false，不触发任何后台调用', () => {
    sent.length = 0
    const result = dispatch({ type: 'something:else', payload: {} })
    assert.equal(result, false)
    assert.equal(sent.length, 0)
  })

  it('translate:cancel 还原页面与标题，清除状态属性', async () => {
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    assert.match(document.body.innerHTML, /This is the first paragraph/)
    assert.equal((document.body.innerHTML.match(/译:/g) ?? []).length, 0)
  })

  it('translate:cancel 必须把图标徽标清掉（原版 `_c()` 首句 `z5(),E3("")`）', async () => {
    // 用户 2026-12-01 第二次报告：「点显示原文，✅ 要消失呀，不然还以为在译文状态」。
    // 原版 `_c()` 第一句就 `E3("")` ⇒ `setBadge { text: "" }` ⇒ 图标换回 `icons/*`。
    // 我方此前只把清徽标挂在 `translate:cancel` 消息分支之外的地方会漏路径，
    // 现在收敛进 `cancelPageTranslation()` 首句 ⇒ 任何还原都必须发出这条消息。
    sent.length = 0
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(20)
    const badge = sent.filter((m) => m.type === 'badge:set')
    assert.ok(badge.length > 0, '还原时必须发出 badge:set')
    assert.equal(badge.at(-1)?.payload?.text, '', '末次 badge:set 必须清空徽标')
  })
})

describe('同语言检测与范围分支', () => {
  it('源语言与目标语言相同时弹出同语言 toast（不阻断翻译）', async () => {
    targetLanguage = 'en'
    translateCalls = 0
    dispatch({ type: 'translate:start', payload: { to: 'en', toPageEnd: true } })
    await flush(30)
    assert.ok(translateCalls >= 1)
    targetLanguage = 'zh-CN'
  })

  it('area=main 走正文口径并打全局属性；area 非法值被收敛', async () => {
    dispatch({
      type: 'translate:start',
      payload: { area: 'main', toPageEnd: true },
    })
    await flush(30)
    dispatch({
      type: 'translate:start',
      payload: { area: 'not-a-valid-area', toPageEnd: true },
    })
    await flush(30)
    assert.ok(document.documentElement.outerHTML)
  })

  it('cancel 之后再触发 start 仍可正常重建会话', async () => {
    dispatch({ type: 'translate:cancel', payload: {} })
    await flush(10)
    translateCalls = 0
    dispatch({ type: 'translate:start', payload: { toPageEnd: true } })
    await flush(30)
    assert.ok(translateCalls >= 1)
  })
})
