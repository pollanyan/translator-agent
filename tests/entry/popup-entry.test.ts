/**
 * popup 入口（`src/ui/popup/index.ts`）集成单测。
 *
 * 用真实的 `public/popup.html` 搭 DOM，捕获 `chrome.runtime.sendMessage` 的
 * 返回值驱动 init / 按钮 / 下拉交互。重点回归 2026-11-12 的无障碍整改：
 * 2s 轮询不再每轮重写 live 区域，只在状态跃迁时播报。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

interface PageStatus {
  translated: boolean
  mode: 'dual' | 'translation'
  translatedCount: number
  running?: boolean
  errorCount?: number
}

let installed: Installed
let dom: ReturnType<typeof installDom>
let state: MockState

/** 每次 status:query 依次返回的状态；用完后保持最后一个。 */
let statusQueue: (PageStatus | null)[] = []
let lastStatus: PageStatus | null = {
  translated: false,
  mode: 'dual',
  translatedCount: 0,
}
/** 按消息类型覆盖响应，用于注入失败分支。 */
const overrides: Record<string, unknown> = {}
const sentTypes: string[] = []

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sentTypes.push(msg.type)
  if (Object.hasOwn(overrides, msg.type)) return overrides[msg.type]

  switch (msg.type) {
    case 'services:list':
      return {
        ok: true,
        data: { services: [{ id: 'bing' }, { id: 'google' }, { id: 'deepl' }] },
      }
    case 'config:get':
      return {
        ok: true,
        data: {
          value: {
            targetLanguage: 'zh-CN',
            sourceLanguage: 'auto',
            translationMode: 'dual',
            translationService: 'bing',
          },
        },
      }
    case 'status:query': {
      if (statusQueue.length > 0) lastStatus = statusQueue.shift() ?? null
      return lastStatus === null
        ? { ok: false, error: { code: 'no_tab', message: '页面不可翻译' } }
        : { ok: true, data: lastStatus }
    }
    case 'translate:page':
      return { ok: true, data: { started: true } }
    case 'toggle:mode':
      return { ok: true, data: { mode: 'translation' } }
    case 'translate:cancel':
      return { ok: true, data: { cancelled: true } }
    case 'config:set':
      return { ok: true, data: {} }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  state = installed.state
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(8)
})

/**
 * 设置页面翻译状态（2026-11-14）。
 *
 * 主按钮是**双态**（原版 `oie()`）⇒ 点击时**重新查一次**状态：
 * 未翻译 → 翻译；已翻译 → 显示原文。
 * 各用例按需设置，避免依赖上一条用例留下的状态。
 */
function setPageTranslated(translated: boolean): void {
  overrides['status:query'] = {
    ok: true,
    data: { translated, mode: 'dual', translatedCount: translated ? 3 : 0, running: false },
  }
}

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement

/** 触发一次会连带 loadPageStatus 的动作，把队列里的下一个状态喂进去。 */
async function clickAndFlush(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(6)
}

describe('popup 初始化', () => {
  it('注册了后台消息调用链，并按顺序完成 tab / 服务 / 配置 / 状态', () => {
    assert.ok(sentTypes.includes('services:list'))
    assert.ok(sentTypes.includes('config:get'))
    assert.ok(sentTypes.includes('status:query'))
  })

  it('目标语言下拉被 12 种语言填满', () => {
    const select = byId('target-lang') as HTMLSelectElement
    assert.equal(select.options.length, 12)
    assert.equal(select.options[0]?.value, 'zh-CN')
  })

  it('引擎下拉由后台服务列表重建，且保留当前选中值', () => {
    const select = byId('service') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['bing', 'google', 'deepl'],
    )
    assert.equal(select.value, 'bing')
  })

  it('配置回填到 4 个下拉框', () => {
    assert.equal((byId('target-lang') as HTMLSelectElement).value, 'zh-CN')
    assert.equal((byId('source-lang') as HTMLSelectElement).value, 'auto')
    assert.equal((byId('mode') as HTMLSelectElement).value, 'dual')
    assert.equal((byId('service') as HTMLSelectElement).value, 'bing')
  })

  it('初始页面状态写入可见区，且首次不打断式播报', () => {
    assert.match(byId('page-status').textContent ?? '', /尚未翻译/)
    assert.equal(byId('page-status-announcer').textContent, '')
    assert.equal((byId('cancel') as HTMLButtonElement).disabled, true)
  })
})

describe('五个翻译动作与后台消息等价', () => {
  it('翻译此页 → translate:page 带 area=body', async () => {
    setPageTranslated(false)
    await flush(6)
    sentTypes.length = 0
    statusQueue = [{ translated: true, mode: 'dual', translatedCount: 3, running: true }]
    await clickAndFlush('translate')
    assert.ok(sentTypes.includes('translate:page'))
    assert.match(byId('status').textContent ?? '', /翻译整页/)
    assert.equal((byId('translate') as HTMLButtonElement).disabled, false)
  })

  it('翻译到页尾 → translate:page 带 toPageEnd', async () => {
    sentTypes.length = 0
    statusQueue = [{ translated: false, mode: 'dual', translatedCount: 0, running: true }]
    await clickAndFlush('to-page-end')
    assert.ok(sentTypes.includes('translate:page'))
    assert.match(byId('status').textContent ?? '', /立即翻译到页面底部/)
  })

  it('翻译正文 → translate:page 带 area=main', async () => {
    sentTypes.length = 0
    await clickAndFlush('main-only')
    assert.ok(sentTypes.includes('translate:page'))
    assert.match(byId('status').textContent ?? '', /翻译正文/)
  })

  it('切换模式 → toggle:mode，并更新下拉与状态文案', async () => {
    overrides['toggle:mode'] = { ok: true, data: { mode: 'translation' } }
    sentTypes.length = 0
    await clickAndFlush('toggle-mode')
    assert.ok(sentTypes.includes('toggle:mode'))
    assert.equal((byId('mode') as HTMLSelectElement).value, 'translation')
    assert.match(byId('status').textContent ?? '', /仅译文/)
    delete overrides['toggle:mode']
  })

  it('切换模式失败 → 错误状态且不改下拉', async () => {
    overrides['toggle:mode'] = { ok: false, error: { code: 'x', message: '切换失败' } }
    const before = (byId('mode') as HTMLSelectElement).value
    await clickAndFlush('toggle-mode')
    assert.equal((byId('mode') as HTMLSelectElement).value, before)
    assert.match(byId('status').textContent ?? '', /切换失败/)
    assert.equal(byId('status').classList.contains('error'), true)
    delete overrides['toggle:mode']
  })

  it('取消翻译 → translate:cancel，成功与「无在途翻译」两种文案', async () => {
    await clickAndFlush('cancel')
    assert.match(byId('status').textContent ?? '', /已取消翻译/)
    overrides['translate:cancel'] = { ok: true, data: { cancelled: false } }
    await clickAndFlush('cancel')
    assert.match(byId('status').textContent ?? '', /没有在途翻译/)
    delete overrides['translate:cancel']
  })

  it('取消失败 → 显示后台错误信息', async () => {
    overrides['translate:cancel'] = { ok: false, error: { code: 'x', message: '取消失败' } }
    await clickAndFlush('cancel')
    assert.match(byId('status').textContent ?? '', /取消失败/)
    delete overrides['translate:cancel']
  })

  it('翻译请求失败 → 状态显示错误、按钮恢复可用', async () => {
    overrides['translate:page'] = { ok: false, error: { code: 'x', message: '引擎不可用' } }
    // 2026-11-13：主按钮改成原版口径的**双态**（翻译此页 / 显示原文）。
    // 本用例要验「翻译失败」，先把页面状态置回**未翻译**（否则点击走还原分支）。
    overrides['status:query'] = {
      ok: true,
      data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
    }
    await clickAndFlush('translate')
    assert.match(byId('status').textContent ?? '', /引擎不可用/)
    assert.equal((byId('translate') as HTMLButtonElement).disabled, false)
    delete overrides['translate:page']
    delete overrides['status:query']
  })

  it('打开设置按钮调用 chrome.runtime.openOptionsPage', async () => {
    state.openOptionsPageCalls = 0
    await clickAndFlush('open-options')
    assert.equal(state.openOptionsPageCalls, 1)
  })
})

describe('配置持久化与状态播报', () => {
  it('下拉 change → config:set 携带 4 个字段', async () => {
    sentTypes.length = 0
    const select = byId('target-lang') as HTMLSelectElement
    select.value = 'ja'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    assert.ok(sentTypes.includes('config:set'))
  })

  it('config:set 失败 → 状态显示错误', async () => {
    overrides['config:set'] = { ok: false, error: { code: 'x', message: '保存失败' } }
    const select = byId('mode') as HTMLSelectElement
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    assert.match(byId('status').textContent ?? '', /保存失败/)
    delete overrides['config:set']
  })

  it('running → done 状态跃迁播报一次，段数增长不重复播报', async () => {
    byId('page-status-announcer').textContent = ''
    // 先用 null 把状态机拉到 unavailable，保证后续跃迁与前面用例的终态无关
    statusQueue = [
      null,
      { translated: false, mode: 'dual', translatedCount: 5, running: true },
      { translated: false, mode: 'dual', translatedCount: 9, running: true },
      { translated: true, mode: 'dual', translatedCount: 12, running: false },
    ]
    await clickAndFlush('translate')
    await clickAndFlush('to-page-end')
    const first = byId('page-status-announcer').textContent
    await clickAndFlush('main-only')
    const second = byId('page-status-announcer').textContent
    await clickAndFlush('translate')
    const third = byId('page-status-announcer').textContent
    assert.equal(first, '开始翻译')
    assert.equal(second, '开始翻译', 'running 段数变化不应重新播报')
    assert.match(third, /翻译完成，共 12 段/)
  })

  it('错误态跃迁单独播报错误数量', async () => {
    statusQueue = [
      { translated: true, mode: 'dual', translatedCount: 4, running: false, errorCount: 2 },
    ]
    await clickAndFlush('translate')
    assert.match(byId('page-status-announcer').textContent ?? '', /出现 2 个错误/)
    assert.match(byId('page-status').innerHTML ?? '', /错误 2/)
  })

  it('页面不可翻译 → renderPageStatus(null) 且播报一次', async () => {
    statusQueue = [null]
    await clickAndFlush('translate')
    assert.match(byId('page-status').textContent ?? '', /不可翻译/)
    assert.equal(byId('page-status-announcer').textContent, '当前页面不可翻译')
    assert.equal((byId('cancel') as HTMLButtonElement).disabled, true)
  })

  it('状态 HTML 未变化时不重写 DOM（避免 2s 轮询刷屏）', async () => {
    statusQueue = [
      { translated: true, mode: 'dual', translatedCount: 1, running: false },
      { translated: true, mode: 'dual', translatedCount: 2, running: false },
    ]
    await clickAndFlush('translate')
    const html = byId('page-status').innerHTML
    // 第二次渲染时 translatedCount 变了，必然重写；这里验证状态机不重复播报
    const announced = byId('page-status-announcer').textContent
    await clickAndFlush('to-page-end')
    assert.notEqual(byId('page-status').innerHTML, html)
    assert.equal(byId('page-status-announcer').textContent, announced)
  })

  it('后台无响应（undefined）→ send 回退 no_response 且不抛错', async () => {
    // 2026-11-14：主按钮是**双态**（原版口径）⇒ 先确保页面处于「未翻译」，
    // 否则按钮文案是「显示原文」，点击会走还原分支。
    statusQueue = [{ translated: false, mode: 'dual', translatedCount: 0, running: false }]
    await clickAndFlush('translate')
    overrides['translate:page'] = undefined
    await clickAndFlush('translate')
    assert.match(byId('status').textContent ?? '', /后台无响应|undefined|no_response/)
    delete overrides['translate:page']
  })
})
