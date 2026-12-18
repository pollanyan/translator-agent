/**
 * 翻译服务页改造（2026-11-27 · 按原版 v1.35.4 现代设置页复刻）的**行为覆盖**。
 *
 * 覆盖三条新增能力：
 *  ① **场景服务分配**：网页翻译 / 划词翻译 / 鼠标悬停三个场景各一个下拉，
 *     选中后写入对应配置字段（`translationService` /
 *     `selectionTranslationService` / `mouseHoverTranslationService`）；
 *  ② **响应时间列**：点「测速」后该行显示 `N ms`，且服务名后的状态点转绿；
 *     失败时转红并在响应时间列显示错误信息；
 *  ③ **服务可见性**：关闭某服务的可见性开关 ⇒ 写入 `hiddenServices`，
 *     且**当前默认服务**的开关被禁用（不能直接关闭）。
 *
 * 原版证据：
 * - 场景面板 `recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:121770-121911`；
 * - 响应时间 `entry.js:121731`（`Math.round(performance.now() - 起测点)` ⇒ `${ms} ms`）；
 * - 可见性开关 `entry.js:121624`（写 `translationServices.<id>.visible`）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { STORAGE_KEYS } from '../../src/shared/constants.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 每次 `config:set` 的 payload。 */
const sentPatches: Record<string, unknown>[] = []
/** `service:test` 的模拟结果（可切换成功/失败）。 */
let testResult: { ok: boolean; data?: unknown; error?: { code: string; message: string } } = {
  ok: true,
  data: { sample: '示例译文', latencyMs: 1234 },
}
/** `services:list` 返回的服务清单。 */
const serviceList = [
  { id: 'google', name: '谷歌翻译', group: 'free' },
  { id: 'bing', name: '微软翻译', group: 'free' },
]

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                generalRule: { translationTheme: 'none' },
                glossaries: [],
                translationLanguagePairs: [],
                translationService: 'bing',
                selectionTranslationService: 'free-selection',
                mouseHoverTranslationService: 'inherit',
                hiddenServices: [],
                selectTranslationFont: '',
                loadingTheme: 'spinner',
              },
            },
          }
        case 'config:set':
          // ⚠️ 必须按**真实协议**取 `payload.patch`（`configSetPayloadSchema`），
          // 否则测试会用错误的 payload 形状通过，掩盖线上不写盘的问题。
          sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: { value: {} } }
        case 'services:list':
          return {
            ok: true,
            data: {
              services:
                msg.payload?.scene === 'selection'
                  ? [
                      {
                        id: 'free-selection',
                        name: '免费划词翻译服务',
                        group: 'free',
                        isAI: false,
                      },
                      ...serviceList,
                    ]
                  : serviceList,
            },
          }
        case 'service:test':
          return testResult as never
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
        case 'service-ai-settings:set':
          return { ok: true, data: { serviceId: msg.payload?.serviceId } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('场景服务分配（原版 options_v2/entry.js:121770-121911）', () => {
  it('渲染三个场景行：网页翻译 / 划词翻译 / 鼠标悬停', () => {
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>('.settings-v2-scene-service-row'),
    )
    assert.equal(rows.length, 3, '应有三个场景行')
    assert.deepEqual(
      rows.map((r) => r.dataset.settingsTarget),
      ['services.webpage', 'services.selection-translation', 'services.mouse-hover'],
    )
  })

  it('出厂默认：划词 = 免费划词翻译服务；悬停 = 跟随网页翻译；网页 = 当前默认服务', () => {
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>('.settings-v2-scene-service-row'),
    )
    assert.equal(rows[0].querySelector('select')?.value, 'bing', '网页翻译 = 当前默认服务')
    assert.equal(
      rows[1].querySelector('select')?.value,
      'free-selection',
      '划词翻译出厂初始值应为免费划词翻译服务',
    )
    assert.equal(rows[2].querySelector('select')?.value, 'inherit', '鼠标悬停默认继承')
    const selService = document.querySelector<HTMLSelectElement>('#sel-service')
    assert.equal(selService?.value, 'free-selection', '划词翻译页「当前翻译服务」也应联动显示')
  })

  it('翻译服务页选划词服务 ⇒ 三处同步写入并联动划词翻译页下拉', async () => {
    sentPatches.length = 0
    const select = document.querySelector<HTMLSelectElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
    )
    assert.ok(select)
    select.value = 'google'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1) as {
      selectionTranslationService?: string
      generalRule?: Record<string, Record<string, unknown>>
    }
    assert.equal(patch?.selectionTranslationService, 'google', '顶层字段应写入')
    assert.equal(patch?.generalRule?.selectionTranslation?.service, 'google', 'base 规则应写入')
    assert.equal(
      patch?.generalRule?.['selectionTranslation.add']?.service,
      'google',
      '.add 规则应写入',
    )
    assert.equal(
      document.querySelector<HTMLSelectElement>('#sel-service')?.value,
      'google',
      '划词翻译页下拉应联动',
    )

    // 反向：在「划词翻译 › 当前翻译服务」改成微软 ⇒ 翻译服务页场景下拉联动。
    sentPatches.length = 0
    const selService = document.querySelector<HTMLSelectElement>('#sel-service')
    assert.ok(selService)
    selService.value = 'bing'
    selService.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const backPatch = sentPatches.at(-1) as {
      selectionTranslationService?: string
      generalRule?: Record<string, Record<string, unknown>>
    }
    assert.equal(backPatch?.selectionTranslationService, 'bing')
    assert.equal(backPatch?.generalRule?.selectionTranslation?.service, 'bing')
    assert.equal(backPatch?.generalRule?.['selectionTranslation.add']?.service, 'bing')
    assert.equal(
      document.querySelector<HTMLSelectElement>(
        '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
      )?.value,
      'bing',
      '翻译服务页场景下拉应联动',
    )
  })

  it('翻译服务页选悬停服务 ⇄ 鼠标悬停页服务下拉双向联动', async () => {
    sentPatches.length = 0
    const sceneHover = document.querySelector<HTMLSelectElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.mouse-hover"] select',
    )
    assert.ok(sceneHover)
    sceneHover.value = 'google'
    sceneHover.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.equal(sentPatches.at(-1)?.mouseHoverTranslationService, 'google')
    assert.equal(
      document.querySelector<HTMLSelectElement>('#mh-service')?.value,
      'google',
      '鼠标悬停页下拉应联动',
    )

    // 反向：鼠标悬停页改服务 ⇒ 翻译服务页场景下拉联动。
    sentPatches.length = 0
    const mhService = document.querySelector<HTMLSelectElement>('#mh-service')
    assert.ok(mhService)
    mhService.value = 'bing'
    mhService.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    assert.equal(sentPatches.at(-1)?.mouseHoverTranslationService, 'bing')
    assert.equal(
      document.querySelector<HTMLSelectElement>(
        '.settings-v2-scene-service-row[data-settings-target="services.mouse-hover"] select',
      )?.value,
      'bing',
      '翻译服务页场景下拉应联动',
    )
  })

  it('选网页翻译的服务 ⇒ 写入 translationService', async () => {
    sentPatches.length = 0
    const select = document.querySelector<HTMLSelectElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.webpage"] select',
    )
    assert.ok(select)
    select.value = 'google'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    assert.equal(sentPatches.at(-1)?.translationService, 'google')
  })
})

describe('响应时间列与状态点（用户 2026-11-27 要求）', () => {
  it('点「测速」⇒ 响应时间列显示 N ms，状态点转绿', async () => {
    testResult = { ok: true, data: { sample: '示例译文', latencyMs: 1234 } }
    const row = document.querySelector<HTMLElement>('.settings-v2-service')
    assert.ok(row, '应有服务行')
    const test = Array.from(row.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === '测速',
    )
    assert.ok(test, '应有「测速」按钮')
    test.click()
    await flush(8)
    const latency = row.querySelector<HTMLElement>('.settings-v2-service-latency')
    assert.equal(latency?.dataset.state, 'success')
    assert.equal(latency?.textContent?.trim(), '你好世界 1234 ms')
    const dot = row.querySelector<HTMLElement>('.settings-v2-service-identity .svc-dot')
    assert.equal(dot?.dataset.state, 'ok', '成功后状态点应为绿（ok）')
  })

  it('测速失败 ⇒ 状态点转红，响应时间列显示错误信息', async () => {
    testResult = { ok: false, error: { code: 'service_test_failed', message: '连接失败' } }
    const row = document.querySelector<HTMLElement>('.settings-v2-service')
    assert.ok(row)
    const test = Array.from(row.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === '测速',
    )
    assert.ok(test)
    test.click()
    await flush(8)
    const latency = row.querySelector<HTMLElement>('.settings-v2-service-latency')
    assert.equal(latency?.dataset.state, 'error')
    assert.match(latency?.textContent ?? '', /连接失败/, '错误信息应出现在响应时间列')
    const dot = row.querySelector<HTMLElement>('.settings-v2-service-identity .svc-dot')
    assert.equal(dot?.dataset.state, 'error', '失败后状态点应为红（error）')
  })
})

describe('服务可见性（原版 translationServices.<id>.visible）', () => {
  /** 找到「当前默认」那一行（列表里用 .settings-v2-service-default 标记）。 */
  const defaultRow = (): HTMLElement | undefined =>
    Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service')).find((r) =>
      r.querySelector('.settings-v2-service-default'),
    )

  it('关闭非默认服务的可见性 ⇒ 写入 hiddenServices', async () => {
    sentPatches.length = 0
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.settings-v2-service'))
    const isDefault = defaultRow()
    // v0.0.150：免费组首行「免费翻译服务」= 默认免费引擎的聚合条目
    // （原版 `jt`），它代表默认服务 ⇒ 可见性开关同样禁用，必须排除。
    const target = rows.find(
      (r) =>
        r !== isDefault &&
        r.querySelector('strong')?.textContent !== '免费翻译服务' &&
        !r.querySelector<HTMLInputElement>('.settings-v2-service-visibility input')?.disabled,
    )
    assert.ok(target, '应至少有一个非默认、可关闭的服务行')
    const toggle = target.querySelector<HTMLInputElement>('.settings-v2-service-visibility input')
    assert.ok(toggle)
    assert.equal(toggle.checked, true, '默认应可见')
    assert.equal(toggle.disabled, false, '非默认服务可以关闭')
    toggle.checked = false
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    const hidden = sentPatches.at(-1)?.hiddenServices as string[] | undefined
    assert.ok(Array.isArray(hidden), '应写入 hiddenServices')
    assert.equal(hidden.length, 1, '应只隐藏一个服务')
  })

  it('当前默认服务的可见性开关被禁用（不能直接关闭）', () => {
    const row = defaultRow()
    assert.ok(row, '应有当前默认服务行')
    const toggle = row.querySelector<HTMLInputElement>('.settings-v2-service-visibility input')
    assert.ok(toggle)
    assert.equal(toggle.disabled, true, '当前默认服务的开关应禁用')
  })
})

describe('服务分组（用户 2026-11-27 裁决：免费 / 大模型）', () => {
  it('分组名是「免费」与「大模型」', () => {
    const groups = Array.from(
      document.querySelectorAll<HTMLElement>('.settings-v2-service-group > summary'),
    ).map((s) => s.textContent?.trim())
    assert.ok(groups.includes('免费'), `应有「免费」组：${JSON.stringify(groups)}`)
    // 「大模型」组在没有大模型时不出现（空组不占位）。
    for (const name of groups) {
      assert.notEqual(name, '免费服务', '旧名「免费服务」应已改为「免费」')
      assert.notEqual(name, '自定义服务', '旧名「自定义服务」应已改为「大模型」')
    }
  })

  it('只有免费引擎（谷歌 / 微软）在「免费」组', () => {
    const groups = new Map<string, string[]>()
    for (const section of document.querySelectorAll<HTMLElement>('.settings-v2-service-group')) {
      const label = section.querySelector('summary')?.textContent?.trim() ?? ''
      const names = Array.from(section.querySelectorAll<HTMLElement>('.settings-v2-service')).map(
        (r) => r.querySelector('strong')?.textContent ?? '',
      )
      groups.set(label, names)
    }
    // 顺序按 `defaultTranslationServicesOrder`（原版口径），不比顺序。
    // ⚠️ `Array.sort()` 对中文按**码点**排 ⇒ 「微」U+5FAE < 「谷」U+8C37。
    //
    // ⚠️ 2026-12-12（F-363）：原版「免费用户」组**只有 2 行** ——
    //   「免费翻译服务」聚合行**已删除**（用户要求
    //   「把这个多余的免费翻译服务这一行删除，免费翻译保留微软与谷歌就行了」）。
    //   原版证据：`Fa()` 的 `l.filter(u=>Qv(i,u)?!1:...)` 把 `free-model` 过滤出列表
    //   （`Qv()` = `e.isFreeModelMode ? $J(t,...) : t===jt`）；
    //   真机 dump（`tools/probe-service-list-rows.mjs original`）也确认是 2 行。
    //   ⇒ 旧断言（3 行，含「免费翻译服务」）**已随行为变更作废**。
    assert.deepEqual([...(groups.get('免费') ?? [])].sort(), ['微软翻译', '谷歌翻译'])
  })
})

describe('测速结果跨重绘存活（用户 2026-11-27：绿点一直保持）', () => {
  it('测速成功后列表重绘 ⇒ 绿点与时延仍在', async () => {
    testResult = { ok: true, data: { sample: '示例译文', latencyMs: 1234 } }
    const row = document.querySelector<HTMLElement>('.settings-v2-service')
    assert.ok(row)
    const test = Array.from(row.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === '测速',
    )
    assert.ok(test)
    test.click()
    await flush(8)
    const dotBefore = row.querySelector<HTMLElement>('.svc-dot')
    assert.equal(dotBefore?.dataset.state, 'ok')

    // 触发一次重绘（设置页重新读配置 ⇒ renderServiceList 重跑）。
    const before = row.querySelector('.settings-v2-service-latency')?.textContent
    assert.equal(before, '你好世界 1234 ms')
    // 重绘由 `loadGeneral()` 触发；这里直接调用公开的渲染入口不可行，
    // 改用「切到别的分区再回来」等价触发。
    const nav = document.querySelector<HTMLElement>('.nav-item[data-nav="general"]')
    nav?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(6)
    const back = document.querySelector<HTMLElement>('.nav-item[data-nav="services"]')
    back?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(10)

    const after = document.querySelector<HTMLElement>('.settings-v2-service')
    assert.ok(after, '重绘后应仍有服务行')
    const dot = after.querySelector<HTMLElement>('.svc-dot')
    assert.equal(dot?.dataset.state, 'ok', '重绘后绿点应保持（用户 2026-11-27 要求）')
    const latency = after.querySelector<HTMLElement>('.settings-v2-service-latency')
    assert.equal(latency?.textContent, '你好世界 1234 ms', '重绘后响应时间应保持')
  })

  it('测速结果**落盘** ⇒ 页面刷新后绿点仍在', async () => {
    // v0.0.83：用户反馈「绿点保持，页面一刷新又没了」⇒ 必须写进
    // `chrome.storage.local`（独立键 `STORAGE_KEYS.serviceTestStates`）。
    const stored = await chrome.storage.local.get(STORAGE_KEYS.serviceTestStates)
    const record = (
      stored[STORAGE_KEYS.serviceTestStates] as Record<string, unknown> | undefined
    )?.['google']
    assert.ok(record, `测速结果应已落盘：${JSON.stringify(stored)}`)
    const entry = record as { dotState?: string; latencyText?: string }
    assert.equal(entry.dotState, 'ok')
    assert.equal(entry.latencyText, '你好世界 1234 ms')
  })
})

/**
 * 2026-12-15 用户截图：网页翻译已改成「谷歌翻译」，但划词 / 悬停下拉里的
 * 「跟随网页翻译」项仍写「微软翻译（跟随网页翻译）」；同时把划词自己的服务
 * 改掉后，那一行「当前实际使用」还停在旧值。
 *
 * 原版是 React 整页重渲染（`wDe()` 每次 render 重算 inherit 项），
 * 我方手写 DOM ⇒ 必须在写入成功后显式重建场景行 + 刷新静态服务下拉。
 */
describe('网页翻译服务变化 ⇒ 「跟随网页翻译」与「当前实际使用」同步', () => {
  const sceneSelect = (target: string): HTMLSelectElement | null =>
    document.querySelector<HTMLSelectElement>(
      `.settings-v2-scene-service-row[data-settings-target="${target}"] select`,
    )

  it('改网页翻译 ⇒ 其它场景的「跟随」项与触发器都换成新服务', async () => {
    // 先把划词切回「跟随网页翻译」，验证 inherit 项跟随网页服务重算。
    const selectionInit = sceneSelect('services.selection-translation')
    assert.ok(selectionInit)
    selectionInit.value = 'inherit'
    selectionInit.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(8)
    const web = sceneSelect('services.webpage')
    assert.ok(web, '缺少网页翻译下拉')
    web.value = 'google'
    web.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)

    const webpageRow = document.querySelector<HTMLElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.webpage"]',
    )
    const selectionRow = document.querySelector<HTMLElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"]',
    )
    assert.ok(webpageRow && selectionRow, '场景行应已重建')
    // ① 本行「当前实际使用」跟着值走
    assert.equal(
      webpageRow.querySelector('.settings-v2-scene-service-resolved')?.textContent?.trim(),
      '当前实际使用：谷歌翻译',
    )
    // ② 划词行的「跟随网页翻译」项换成新服务名
    // （原生 `<option>` 文本已按 D-192 清空避免行文本泄漏 ⇒ 断言自绘下拉面板文案）
    const selectionTrigger = selectionRow.querySelector<HTMLButtonElement>(
      '.settings-v2-select-trigger',
    )
    selectionTrigger?.click()
    const inherit = [...selectionRow.querySelectorAll<HTMLElement>("li[role='option']")].find(
      (item) => item.dataset.value === 'inherit',
    )
    assert.equal(inherit?.textContent?.trim(), '谷歌翻译 （跟随网页翻译）')
    selectionTrigger?.click()
    // ③ 自绘触发器只显示服务名
    assert.equal(
      selectionRow.querySelector('.settings-v2-select-label')?.textContent?.trim(),
      '谷歌翻译',
    )
  })

  it('改划词自己的服务 ⇒ 该行「当前实际使用」同步（不再停在「跟随网页翻译」）', async () => {
    const selection = sceneSelect('services.selection-translation')
    assert.ok(selection)
    selection.value = 'bing'
    selection.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const row = document.querySelector<HTMLElement>(
      '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"]',
    )
    assert.equal(
      row?.querySelector('.settings-v2-scene-service-resolved')?.textContent?.trim(),
      '当前实际使用：微软翻译',
    )
  })
})
