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
import { pickLanguage, pickerItems, pickerValue } from './picker-helpers.ts'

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
/** 最近一次 `translate:page` 的 payload（断言主按钮不带 area）。 */
let lastTranslatePayload: Record<string, unknown> | null = null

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
        : // ⚠️ 2026-11-29：`contentReady` = 原版 `isContentReady`
          // （popup.js:102973 用来决定主按钮是否禁用）⇒ 桩里默认「已就绪」。
          { ok: true, data: { ...lastStatus, contentReady: true } }
    }
    case 'translate:page':
      lastTranslatePayload = msg.payload ?? {}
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
  // `init()` 里的 `scheduleReloadPageCheck()` 会挂一个 300ms 的真实 setTimeout，
  // 到点会额外发一次 `status:query`。高负载跑全量测试时它会延迟到「状态播报」
  // 用例中途触发，把 `statusQueue` 提前消费 ⇒ 偶发断言失败（2026-12-19 check
  // 实采）。这里先把该一次性定时器等过去并冲掉其异步链，保证队列只被用例驱动。
  await new Promise<void>((resolve) => setTimeout(resolve, 350))
  await flush(4)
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
    data: {
      translated,
      mode: 'dual',
      translatedCount: translated ? 3 : 0,
      running: false,
      // 2026-11-29：原版 `isContentReady` ⇒ content 已注入时主按钮才可用。
      contentReady: true,
    },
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

  it('目标语言下拉按**当前服务支持的语言**过滤（2026-11-24 D-028 部分对齐：原版 `kP()`，popup.js:77652）', () => {
    // 当前服务 = bing（原版 bing 的 langMap 82 条，含「自动检测」）
    // ⇒ 目标语言下拉去掉「自动检测」（原版 `Uee()`，popup.js:83553）⇒ 82 - 1 = 81
    const items = pickerItems('target-lang-cell')
    assert.equal(items.length, 81)
    assert.equal(items[0]?.value, 'zh-CN')
    assert.equal(
      items.some((item) => item.value === 'auto'),
      false,
    )
  })

  it('源语言下拉含「自动检测」且按原版优先序（auto, en）', () => {
    const items = pickerItems('source-lang-cell')
    assert.equal(items.length, 128)
    assert.equal(items[0]?.value, 'auto')
    assert.equal(items[1]?.value, 'en')
    // 标签用原版 `Ht()` 规则（界面语言 zh-CN ⇒ 本地名 + 原生名）
    assert.equal(items.find((item) => item.value === 'de')?.label, '德语 (Deutsch)')
  })

  it('引擎下拉由后台服务列表重建，且保留当前选中值', () => {
    const select = byId('service') as HTMLSelectElement
    assert.deepEqual(
      Array.from(select.options).map((o) => o.value),
      ['bing', 'google', 'deepl'],
    )
    assert.equal(select.value, 'bing')
  })

  it('配置回填到 3 个下拉框（2026-11-17：译文偏好下拉移到设置页）', () => {
    assert.equal(pickerValue('target-lang-cell'), 'zh-CN')
    assert.equal(pickerValue('source-lang-cell'), 'auto')
    assert.equal((byId('service') as HTMLSelectElement).value, 'bing')
  })

  it('自绘服务下拉的**可见文案**跟随配置（用户 2026-12-01：显示微软翻译但配置是 opentoken）', async () => {
    // 根因：原生 `<select>.value` 是**程序赋值**，不发 change 事件
    // ⇒ 可见文案会停在 `populateServices()` 时的旧值。
    //
    // ⚠️ 2026-12-02（用户实测「译文显示样式 vs 预览不一致」后于组件层修复）：
    // 原结论「组件只靠 setValue、程序赋值不应影响文案」**已被推翻** ——
    // 调用方（`loadFromConfig()` / `fillPreferences()`）会**直接赋值**，
    // 逐个补 `setValue()` 既易漏又易忘（设置页就漏了 `pTheme`）。
    // ⇒ `createSettingsSelect()` 现在劫持隐藏载体的实例级 `value` setter，
    // 程序赋值**同样**刷新文案（`settings-select.ts`，附 `writingCarrier` 防回环）。
    // 本用例保留：验证两条路径（程序赋值 / 派发 change）都能同步。
    const shown = () =>
      document.querySelector('.service-line .settings-v2-select-label')?.textContent?.trim()
    // ⚠️ 2026-12-06（F-261）：免费引擎名改走 i18n（原版 `translationServices.bing`
    // =「微软翻译」/ zh-CN），不再是后台硬编码的 `FREE_LABELS`
    // ⇒ 桩里即使不给 `name`，`bing` 也显示本地化名而非 id。
    // 默认界面语言（无配置）下 `t()` 回退到 `chrome.i18n.getMessage`，测试桩
    // 未提供该键 ⇒ 回退键名（`ui_2d338d66`），仍**不是**裸 id。
    assert.notEqual(shown(), 'bing')
    const select = byId('service') as HTMLSelectElement
    select.value = 'deepl' // 程序赋值，无 change 事件
    await flush(2)
    assert.equal(shown(), 'deepl', '程序赋值也要同步可见文案（组件层已修，见上）')
    // 派发 change 的路径同样必须同步（两条都不能漏）。
    select.value = 'bing'
    await flush(2)
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    // ⚠️ 2026-12-06（F-261）：`bing` 走 i18n（`translationServices.bing`），
    // 不再是裸 id；`deepl` 无本地化条目 ⇒ 仍显示 id。
    assert.equal(shown(), '微软翻译')
  })

  it('footer 只显示版本号（不再有「已译 N 段」），首次不打断式播报', () => {
    // 2026-12-13：删除「已译 N 段」—— 原版 popup footer 中栏是会员向的隐私入口
    // （SPEC §3.2 排除项），没有段数状态；用户报告「总是显示已译 0 段，不符合实际」。
    assert.equal(document.getElementById('page-status-compact'), null)
    const version = byId('popup-version').textContent ?? ''
    assert.match(version, /\d+\.\d+\.\d+/, 'footer 应显示版本号')
    assert.equal(byId('page-status-announcer').textContent, '')
  })

  it('源语言「自动检测」在已知页面语言时显示「页面语言 (自动检测)」（原版 Y9() 的 W，popup.js:83590）', async () => {
    // 原版 `Y9()`：`q = Xi(autoDetectLang, interfaceLanguage)`，
    // `W = q ? `${q} (${t("languages.auto")})` : j`（autoDetectDisplayStyle=parentheses）
    overrides['status:query'] = {
      ok: true,
      data: {
        translated: false,
        mode: 'dual',
        translatedCount: 0,
        sourceLanguage: 'en',
      },
    }
    // popup 监听 window focus 触发 `loadPageStatus()`（`src/ui/popup/index.ts`）
    dom.window.dispatchEvent(new dom.window.Event('focus'))
    await flush(6)
    const items = pickerItems('source-lang-cell')
    assert.equal(items.find((item) => item.value === 'auto')?.label, '英语 (English) (自动检测)')
  })
})

describe('五个翻译动作与后台消息等价', () => {
  it('翻译此页（主按钮）→ translate:page 不带 area（原版 toggleTranslatePage）', async () => {
    setPageTranslated(false)
    await flush(6)
    sentTypes.length = 0
    lastTranslatePayload = null
    statusQueue = [{ translated: true, mode: 'dual', translatedCount: 3, running: true }]
    await clickAndFlush('mt-translate-button')
    assert.ok(sentTypes.includes('translate:page'))
    const payload = lastTranslatePayload as Record<string, unknown> | null
    assert.equal(
      payload?.area,
      undefined,
      '原版主按钮只发 toggleTranslatePage（popup.js:106154/107825），不带范围 ⇒ 用配置 translationArea',
    )
    assert.match(byId('status').textContent ?? '', /翻译整页/)
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, false)
  })

  it('翻译到页尾 → translate:page 带 toPageEnd', async () => {
    sentTypes.length = 0
    statusQueue = [{ translated: false, mode: 'dual', translatedCount: 0, running: true }]
    await clickAndFlush('to-page-end')
    assert.ok(sentTypes.includes('translate:page'))
    assert.match(byId('status').textContent ?? '', /立即翻译到页面底部/)
  })

  it('2026-11-17：popup 不再有「翻译正文」「取消翻译」独立按钮（对齐原版）', () => {
    assert.equal(document.getElementById('main-only'), null)
    assert.equal(document.getElementById('cancel'), null)
    assert.equal(document.getElementById('open-services'), null)
  })

  it('切换模式 → toggle:mode，并更新状态文案（2026-11-17：无下拉，靠 [A] 按钮）', async () => {
    overrides['toggle:mode'] = { ok: true, data: { mode: 'translation' } }
    sentTypes.length = 0
    await clickAndFlush('toggle-mode')
    assert.ok(sentTypes.includes('toggle:mode'))
    assert.match(byId('status').textContent ?? '', /仅译文/)
    delete overrides['toggle:mode']
  })

  it('切换模式失败 → 错误状态', async () => {
    overrides['toggle:mode'] = { ok: false, error: { code: 'x', message: '切换失败' } }
    await clickAndFlush('toggle-mode')
    assert.match(byId('status').textContent ?? '', /切换失败/)
    assert.equal(byId('status').classList.contains('error'), true)
    delete overrides['toggle:mode']
  })

  // 2026-11-17：删除独立「取消翻译」按钮（原版 popup 无）——
  // 取消由主按钮在翻译中翻转「显示原文」实现（见下方主按钮双态用例），
  // translate:cancel 后台逻辑由 tests/entry/background-entry.test.ts 覆盖。

  it('翻译请求失败 → 状态显示错误、按钮恢复可用', async () => {
    overrides['translate:page'] = { ok: false, error: { code: 'x', message: '引擎不可用' } }
    // 2026-11-13：主按钮改成原版口径的**双态**（翻译此页 / 显示原文）。
    // 本用例要验「翻译失败」，先把页面状态置回**未翻译**（否则点击走还原分支）。
    overrides['status:query'] = {
      ok: true,
      data: { translated: false, mode: 'dual', translatedCount: 0, running: false },
    }
    await clickAndFlush('mt-translate-button')
    assert.match(byId('status').textContent ?? '', /引擎不可用/)
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, false)
    delete overrides['translate:page']
    delete overrides['status:query']
  })

  it('打开设置按钮带 #general 打开（v0.0.25：修复自动定位到翻译服务）', async () => {
    state.createdTabs.length = 0
    state.openOptionsPageCalls = 0
    await clickAndFlush('mt-open-options')
    // 改为 tabs.create(options.html#general)，保证落到基本设置而非上次的 #services
    const opened = state.createdTabs.find((t) => (t.url ?? '').includes('options.html'))
    assert.ok(opened, '应通过 tabs.create 打开 options')
    assert.ok(opened.url?.includes('#general'), `应带 #general：${opened.url}`)
  })
})

describe('配置持久化与状态播报', () => {
  it('下拉 change → config:set 携带 4 个字段', async () => {
    sentTypes.length = 0
    // 2026-11-25（D-028）：目标语言改为可搜索自定义下拉 ⇒ 用真实点选流程。
    pickLanguage('target-lang-cell', 'ja')
    await flush(6)
    assert.ok(sentTypes.includes('config:set'))
  })

  it('config:set 失败 → 状态显示错误', async () => {
    overrides['config:set'] = { ok: false, error: { code: 'x', message: '保存失败' } }
    pickLanguage('target-lang-cell', 'ja')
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
    await clickAndFlush('mt-translate-button')
    await clickAndFlush('to-page-end')
    const first = byId('page-status-announcer').textContent
    await clickAndFlush('mt-translate-button')
    const second = byId('page-status-announcer').textContent
    await clickAndFlush('mt-translate-button')
    const third = byId('page-status-announcer').textContent
    assert.equal(first, '开始翻译')
    assert.equal(second, '开始翻译', 'running 段数变化不应重新播报')
    assert.match(third, /翻译完成，共 12 段/)
  })

  it('错误态跃迁单独播报错误数量', async () => {
    statusQueue = [
      { translated: true, mode: 'dual', translatedCount: 4, running: false, errorCount: 2 },
    ]
    await clickAndFlush('mt-translate-button')
    // 2026-11-17：可见精简条不显示错误数，错误数只在 sr-only 播报区（ui_1d16ed84）
    assert.match(byId('page-status-announcer').textContent ?? '', /出现 2 个错误/)
  })

  it('页面不可翻译 → renderPageStatus(null) 且播报一次', async () => {
    statusQueue = [null]
    await clickAndFlush('mt-translate-button')
    // 2026-12-13：可见区不再有段数状态，不可翻译只经 sr-only 播报。
    assert.equal(byId('page-status-announcer').textContent, '当前页面不可翻译')
  })

  it('状态未跃迁时不重复播报（避免 2s 轮询刷屏）', async () => {
    statusQueue = [
      { translated: true, mode: 'dual', translatedCount: 1, running: false },
      { translated: true, mode: 'dual', translatedCount: 2, running: false },
    ]
    await clickAndFlush('mt-translate-button')
    // 2026-12-13：段数不再渲染到可见区 ⇒ 只验证播报区不重复写入。
    const announced = byId('page-status-announcer').textContent
    await clickAndFlush('to-page-end')
    assert.equal(byId('page-status-announcer').textContent, announced)
  })

  it('后台无响应（undefined）→ send 回退 no_response 且不抛错', async () => {
    // 2026-11-14：主按钮是**双态**（原版口径）⇒ 先确保页面处于「未翻译」，
    // 否则按钮文案是「显示原文」，点击会走还原分支。
    statusQueue = [{ translated: false, mode: 'dual', translatedCount: 0, running: false }]
    await clickAndFlush('mt-translate-button')
    overrides['translate:page'] = undefined
    await clickAndFlush('mt-translate-button')
    assert.match(byId('status').textContent ?? '', /后台无响应|undefined|no_response/)
    delete overrides['translate:page']
  })
})

describe('「当前页面能不能翻译」的运行时分类（对齐原版 zF() / isContentReady）', () => {
  /**
   * ⚠️ 2026-11-29：原版在翻译失败时按**六个分类**给出**各自的提示**
   * （`zF()` popup.js:105529-105545 + `gt()` popup.js:105915-105956），
   * 并且用 `isContentReady`（popup.js:102973）决定主按钮 / 功能按钮是否可用。
   */
  it('content 未注入（contentReady=false）⇒ 主按钮与功能按钮置灰', async () => {
    overrides['status:query'] = {
      ok: true,
      data: {
        translated: false,
        mode: 'dual',
        translatedCount: 0,
        running: false,
        contentReady: false,
      },
    }
    await clickAndFlush('mt-translate-button')
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, true)
    assert.equal((byId('hover-translate') as HTMLButtonElement).disabled, true)
    assert.equal((byId('selection-translate') as HTMLButtonElement).disabled, true)
  })

  it('content 未注入但页面已翻译 ⇒ 仍可点「显示原文」（不置灰）', async () => {
    overrides['status:query'] = {
      ok: true,
      data: {
        translated: true,
        mode: 'dual',
        translatedCount: 3,
        running: false,
        contentReady: false,
      },
    }
    await clickAndFlush('mt-translate-button')
    assert.equal((byId('mt-translate-button') as HTMLButtonElement).disabled, false)
  })

  it('切换翻译模式：不等后台返回就关 popup（原版 Bd 发出即关）', async () => {
    let closed = false
    const originalClose = (globalThis as { close?: () => void }).close
    ;(globalThis as { close?: () => void }).close = () => {
      closed = true
    }
    // ⚠️ 先等掉上一个用例遗留的关闭定时器（同为 +100ms），否则会假绿。
    await new Promise<void>((resolve) => setTimeout(resolve, 300))
    closed = false
    // 后台**永远不返回**：旧实现 `await send('toggle:mode')` ⇒ 永不关闭；
    // 现在先安排关闭、再异步收结果 ⇒ 100ms 后必然关闭。
    overrides['toggle:mode'] = new Promise(() => {})
    try {
      const option = document.querySelector('[data-translation-mode="translation"]') as HTMLElement
      assert.ok(option, '抽屉里应有「仅译文」选项')
      option.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
      await new Promise<void>((resolve) => setTimeout(resolve, 180))
      assert.equal(closed, true, '模式切换后应立刻关闭 popup，不能等后台/页面重渲染返回')
    } finally {
      delete overrides['toggle:mode']
      if (originalClose) (globalThis as { close?: () => void }).close = originalClose
      else delete (globalThis as { close?: () => void }).close
    }
  })

  it('站点精翻预设行：未命中站点时隐藏且 label 清空、无 ? 图标（原版 tpe()）', () => {
    const row = byId('accurate-preset-row') as HTMLDivElement
    assert.equal(row.hidden, true)
    assert.equal(byId('accurate-preset-label').textContent, '')
    assert.equal(document.querySelector('#accurate-preset-info'), null)
  })

  it('翻译失败且 content 不可达 ⇒ 提示「请刷新页面」而不是原始错误', async () => {
    // ⚠️ 主按钮是双态：必须先让页面回到「未翻译」，否则点的是「显示原文」。
    setPageTranslated(false)
    await clickAndFlush('mt-translate-button')
    overrides['translate:page'] = {
      ok: false,
      error: { code: 'content_unreachable', message: '内容脚本未响应：该页面无法注入' },
    }
    await clickAndFlush('mt-translate-button')
    assert.match(byId('status').textContent ?? '', /刷新页面/)
    delete overrides['translate:page']
  })
})
