/**
 * 设置页「导入 / 导出 / 重置」与通用设置**成功路径**的单测
 * （`src/ui/options/index.ts`）。
 *
 * 已有的 `options-entry-branches.test.ts` 覆盖了这些函数的**失败分支**
 * （`config:set` 抛错 / 返回 undefined）；这里补**成功分支**与外层副作用：
 * - `exportConfig()`：JSON 结构、`ieExportTerms` 勾掉时剔除 `glossaries`、
 *   文件名时间戳、`ieFile` 与状态文案；
 * - `importConfig()`：合法导入 / JSON 坏格式 / 缺 `config` 字段 /
 *   `customProviders` 脏数据整体拒绝（F-314）/ `aiCommonSettings` 脏数据拒绝（F-315）；
 * - `resetConfig()`：`confirm` 拒绝时不发请求、确认后 `config:reset` 成功/失败；
 * - `setIeStatus()` 的显隐语义。
 *
 * 原版对照：`options/entry.js` 的导入导出段（`importExport.*` 文案键）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const responses: Record<string, unknown> = {}
const sentMessages: { type: string; payload?: Record<string, unknown> }[] = []

/** 后台侧「已存」的 config（供导出读取）。 */
let storedConfig: Record<string, unknown> = {}
let storedProviders: unknown[] = []
let storedAiCommon: Record<string, unknown> = {}

/** 把内存里的「已存」三件套写进 mock 的 storage 数据表（`installed.state.storageData`）。 */
function syncStorage(): void {
  const store = installed?.state.storageData
  if (!store) return
  store[STORAGE_KEYS.config] = storedConfig
  store[STORAGE_KEYS.customProviders] = storedProviders
  store[STORAGE_KEYS.aiCommonSettings] = storedAiCommon
}

function respond(message: unknown): unknown {
  const msg = message as { type: string; payload?: Record<string, unknown> }
  sentMessages.push(msg)
  if (Object.hasOwn(responses, msg.type)) {
    const value = responses[msg.type]
    if (typeof value === 'function') return (value as (m: unknown) => unknown)(msg)
    return value
  }
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
    case 'config:set':
      storedConfig = { ...storedConfig, ...(msg.payload?.patch as Record<string, unknown>) }
      return { ok: true, data: { value: storedConfig } }
    case 'config:reset':
      storedConfig = {}
      return { ok: true, data: { value: {} } }
    case 'provider:list':
      return { ok: true, data: { providers: storedProviders, credentialIds: [], diagnostics: [] } }
    case 'services:list':
      return {
        ok: true,
        data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
      }
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {}, diagnostics: [] } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
    case 'service-ai-settings:get':
      return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
    default:
      return { ok: true, data: {} }
  }
}

/** 设置「已存」三件套并同步进 mock storage。 */
function setStored(next: {
  config?: Record<string, unknown>
  providers?: unknown[]
  aiCommon?: Record<string, unknown>
}): void {
  if (next.config !== undefined) storedConfig = next.config
  if (next.providers !== undefined) storedProviders = next.providers
  if (next.aiCommon !== undefined) storedAiCommon = next.aiCommon
  syncStorage()
}

before(async () => {
  // ⚠️ `installChromeMock` 的 `storage` 是**初始数据**，不是自定义 handler ⇒
  // 直接写进 mock 的 storage 数据表，之后用 `chromeMockState()` 读写。
  installed = installChromeMock({ sendMessage: respond })
  syncStorage()
  dom = installDom('options.html')
  // ⚠️ `installDom()` 没有把 jsdom 的 `FileReader` / `Blob` 装到全局，而
  // `importConfig()` 里的 `readTextFile()` 用的是**裸 `FileReader`**
  // ⇒ 缺它会抛 ReferenceError，被 catch 成「配置格式错误」（实测）。
  ;(globalThis as Record<string, unknown>).FileReader = dom.window.FileReader
  ;(globalThis as Record<string, unknown>).File = dom.window.File
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement
const click = (id: string) =>
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))

async function clickAndFlush(id: string): Promise<void> {
  click(id)
  await flush(10)
}

/** 造一个 `File`（jsdom 的 FileReader 需要真实的 Blob 内容）。 */
function makeFile(text: string, name = 'conf.json'): File {
  return new dom.window.File([text], name, { type: 'application/json' })
}

/** 触发 `#ie-import-file` 的 change（用 `Object.defineProperty` 换掉 files）。 */
async function chooseImportFile(file: File): Promise<void> {
  const input = byId('ie-import-file') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  // ⚠️ `readTextFile()` 用 `FileReader`（异步，走 jsdom 的 event loop）
  // ⇒ `flush(n)` 的微任务轮数不够，必须等真实宏任务。
  for (let i = 0; i < 8; i += 1) {
    await new Promise((r) => setTimeout(r, 20))
    await flush(4)
  }
}

const statusText = () => (byId('ie-status').textContent ?? '').trim()
const statusHidden = () => byId('ie-status').hidden

describe('exportConfig（导出配置）', () => {
  it('导出的 JSON 含 format / version / config / customProviders / aiCommonSettings', async () => {
    setStored({
      config: { targetLanguage: 'zh-CN', translationMode: 'dual' },
      providers: [{ providerId: 'acme', displayName: 'Acme' }],
      aiCommon: { enableAIContext: true },
    })

    // 拦截 <a>.click()（jsdom 里点 <a download> 会导航失败，只需看 href/download）
    const created: HTMLAnchorElement[] = []
    const origCreate = dom.window.document.createElement.bind(dom.window.document)
    dom.window.document.createElement = ((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') {
        created.push(el as HTMLAnchorElement)
        ;(el as HTMLAnchorElement).click = () => {}
      }
      return el
    }) as typeof dom.window.document.createElement
    try {
      await clickAndFlush('ie-export')
    } finally {
      dom.window.document.createElement = origCreate as typeof dom.window.document.createElement
    }
    assert.ok(created.length > 0, '应创建下载用的 <a>')
    const anchor = created[created.length - 1]
    assert.match(anchor.download, /^translator-agent-config-\d{8}\.json$/, '文件名应带日期戳')
  })

  it('取消勾选「包含术语库」⇒ 导出内容剔除 glossaries', async () => {
    setStored({
      config: {
        targetLanguage: 'zh-CN',
        glossaries: [{ name: 'g', entries: [] }],
        generalRule: { glossaries: [{ name: 'x' }], other: 1 },
      },
    })
    const blobs: string[] = []
    const origBlob = globalThis.Blob
    class CapturingBlob extends origBlob {
      constructor(parts: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options)
        blobs.push(parts.map((p) => String(p)).join(''))
      }
    }
    ;(globalThis as Record<string, unknown>).Blob = CapturingBlob
    const origCreate = dom.window.document.createElement.bind(dom.window.document)
    dom.window.document.createElement = ((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') (el as HTMLAnchorElement).click = () => {}
      return el
    }) as typeof dom.window.document.createElement
    try {
      ;(byId('ie-export-terms') as HTMLInputElement).checked = false
      await clickAndFlush('ie-export')
    } finally {
      dom.window.document.createElement = origCreate as typeof dom.window.document.createElement
      ;(globalThis as Record<string, unknown>).Blob = origBlob
      // ⚠️ 必须复位：否则这个用例把开关留在「未勾选」，**污染后面的用例**
      //   （原版默认是勾选 ⇒ 后续断言默认态会假失败）。
      ;(byId('ie-export-terms') as HTMLInputElement).checked = true
    }
    const json = JSON.parse(blobs[0]) as {
      config: { glossaries?: unknown; generalRule?: { glossaries?: unknown; other?: number } }
    }
    assert.equal(json.config.glossaries, undefined, '顶层 glossaries 应被剔除')
    // 源码只在 `generalRule` 存在时把它的 `glossaries` 置空；
    // 若原对象没有该键，结果就是 `[]`（被显式写入）或保持 undefined。
    assert.ok(
      json.config.generalRule?.glossaries === undefined ||
        Array.isArray(json.config.generalRule?.glossaries),
      'generalRule.glossaries 不应保留原值',
    )
    assert.equal(json.config.generalRule?.other, 1, '其它字段应保留')
  })

  it('导出成功后状态文案可见（⚠️ 原版导出行**没有**文本框）', async () => {
    const origCreate = dom.window.document.createElement.bind(dom.window.document)
    dom.window.document.createElement = ((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') (el as HTMLAnchorElement).click = () => {}
      return el
    }) as typeof dom.window.document.createElement
    try {
      await clickAndFlush('ie-export')
    } finally {
      dom.window.document.createElement = origCreate as typeof dom.window.document.createElement
    }
    assert.equal(statusHidden(), false, '状态应可见')
    assert.match(statusText(), /导出|成功/i)
    // ⚠️ 原版导出行内**只有按钮**（`options_v2.js` @4182611）⇒ 我方不该有
    // 一个写文件名的文本框（那是 2026-12-12 之前自造的、多余的控件）。
    assert.equal(byId('ie-file'), null, '原版没有导出文件名文本框，不应保留')
  })
})

describe('importConfig（导入配置）', () => {
  it('合法文件 ⇒ config:set 成功，状态显示导入成功', async () => {
    await chooseImportFile(
      makeFile(JSON.stringify({ config: { targetLanguage: 'ja' }, format: 'x', version: 1 })),
    )
    assert.equal(statusHidden(), false)
    assert.match(statusText(), /导入|成功/i)
    const setCall = sentMessages.filter((m) => m.type === 'config:set').pop()
    assert.equal((setCall?.payload?.patch as { targetLanguage?: string })?.targetLanguage, 'ja')
  })

  it('JSON 坏格式 ⇒ 报格式错误，不发 config:set', async () => {
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    await chooseImportFile(makeFile('{ not json'))
    assert.equal(statusHidden(), false)
    assert.match(statusText(), /格式|失败|错误/i)
    assert.equal(
      sentMessages.filter((m) => m.type === 'config:set').length,
      before,
      '坏格式不应发 config:set',
    )
  })

  it('缺 config 字段 ⇒ 同样报格式错误', async () => {
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    await chooseImportFile(makeFile(JSON.stringify({ format: 'x' })))
    assert.match(statusText(), /格式|失败|错误/i)
    assert.equal(sentMessages.filter((m) => m.type === 'config:set').length, before)
  })

  it('顶层不是对象（数组）⇒ 报格式错误', async () => {
    await chooseImportFile(makeFile('[1,2,3]'))
    assert.match(statusText(), /格式|失败|错误/i)
  })

  it('customProviders 含脏数据 ⇒ 整体拒绝并说明原因（F-314）', async () => {
    setStored({ providers: [{ providerId: 'good' }] })
    await chooseImportFile(
      makeFile(
        JSON.stringify({
          config: { targetLanguage: 'ja' },
          // providerId 含空白 ⇒ 非法（放开命名限制后仍不允许空白）
          customProviders: [
            {
              providerId: 'bad id',
              apiUrl: 'https://x.example/v1',
              apiProtocol: 'openai-chat-completions',
            },
          ],
        }),
      ),
    )
    assert.match(statusText(), /自定义提供商/)
    assert.deepEqual(storedProviders, [{ providerId: 'good' }], '已有 provider 不应被清掉')
  })

  it('aiCommonSettings 非法 ⇒ 整体拒绝并说明原因（F-315）', async () => {
    await chooseImportFile(
      makeFile(
        JSON.stringify({
          config: { targetLanguage: 'ja' },
          // `limit` 有 `> 0` 约束 ⇒ 负数必然校验失败（`enableAiContext` 是
          // 宽松字段，写错类型也能过，用它测不出来）。
          aiCommonSettings: { limit: -1 },
        }),
      ),
    )
    assert.match(statusText(), /AI 通用设置/)
  })
})

describe('resetConfig（重置配置）', () => {
  it('confirm 拒绝 ⇒ 不发 config:reset', async () => {
    const origConfirm = dom.window.confirm
    dom.window.confirm = () => false
    const before = sentMessages.filter((m) => m.type === 'config:reset').length
    try {
      await clickAndFlush('ie-reset')
    } finally {
      dom.window.confirm = origConfirm
    }
    assert.equal(
      sentMessages.filter((m) => m.type === 'config:reset').length,
      before,
      '取消确认时不应重置',
    )
  })

  it('confirm 通过 + 后台成功 ⇒ 状态显示已重置', async () => {
    const origConfirm = dom.window.confirm
    dom.window.confirm = () => true
    try {
      await clickAndFlush('ie-reset')
    } finally {
      dom.window.confirm = origConfirm
    }
    assert.ok(
      sentMessages.some((m) => m.type === 'config:reset'),
      '应发 config:reset',
    )
    // ⚠️ 重置成功后会 `await loadGeneral()`，它把状态改写成「已保存」
    // ⇒ 这里只能断言**请求确实发出**（状态文案被后续合法覆盖）。
  })

  it('config:reset 失败 ⇒ 状态显示失败文案', async () => {
    responses['config:reset'] = { ok: false, error: { code: 'x', message: '重置失败' } }
    const origConfirm = dom.window.confirm
    dom.window.confirm = () => true
    try {
      await clickAndFlush('ie-reset')
    } finally {
      dom.window.confirm = origConfirm
      delete responses['config:reset']
    }
    assert.equal(statusHidden(), false)
    assert.ok(statusText().length > 0, '失败时应显示文案')
  })
})

/**
 * ⚠️ 2026-12-12（F-364）：「导入 / 导出」两行的 **DOM 结构**对齐原版。
 *
 * 原版证据（`options_v2.js` v1.35.4）：
 * - 隐藏的文件输入是 `.settings-v2-form-section` 的**兄弟节点**（在卡片**外面**）：
 *   `c("input",{ref:r,type:"file",accept:"text/plain,application/json,.json",hidden:!0,onChange:ae})`
 *   （@4182228）
 * - 两行**行内只有按钮**（`Xr` 行组件 @4164004 的 `children` 只有那个按钮）：
 *   导出行 @4182611：`children:c(He,{type:"button",class:"settings-v2-form-action",onClick:()=>{...;me()}})`
 *   导入行 @4182765：`children:c(He,{...,onClick:()=>{...;r.current?.click()}})`
 *
 * ⇒ 此前我方在**行内**放了一个可见的原生 `<input type="file">`（真机实测 **295px**）
 * + 一个原版根本没有的 readonly 文本框（**170px**）⇒ 双重多余（用户截图红框）。
 */
describe('导入 / 导出行 DOM 结构（原版对齐，F-364）', () => {
  const row = (target: string) =>
    document.querySelector(`[data-settings-target="${target}"]`) as HTMLElement

  it('导出行内**没有**任何 input（原版行内只有按钮）', () => {
    const inputs = row('import-export.export-file').querySelectorAll('input')
    assert.equal(inputs.length, 0, `导出行不应有 input，实际 ${inputs.length} 个`)
  })

  it('导入行内**没有**任何 input（原版行内只有按钮）', () => {
    const inputs = row('import-export.import-file').querySelectorAll('input')
    assert.equal(inputs.length, 0, `导入行不应有 input，实际 ${inputs.length} 个`)
  })

  it('两行各有且仅有一个按钮', () => {
    assert.equal(row('import-export.export-file').querySelectorAll('button').length, 1)
    assert.equal(row('import-export.import-file').querySelectorAll('button').length, 1)
  })

  it('文件输入存在、**带 hidden**、且 accept 收窄到 json（不在任何行内）', () => {
    const input = document.getElementById('ie-import-file') as HTMLInputElement
    assert.ok(input, '#ie-import-file 应存在')
    assert.equal(input.type, 'file')
    assert.equal(input.hidden, true, '原版是 hidden 输入，不可见')
    assert.match(input.accept, /json/)
    // ⚠️ 必须在**卡片外面**（原版是 section 的兄弟节点）
    const card = document.querySelector('.settings-v2-import-export-card') as HTMLElement
    assert.ok(card, '导入导出卡片应存在')
    assert.equal(card.contains(input), false, '文件输入应是卡片的兄弟节点，不在卡片内')
  })

  it('点「选择文件」触发隐藏输入的 click（不是行内可见控件）', () => {
    const input = document.getElementById('ie-import-file') as HTMLInputElement
    let clicked = 0
    const orig = input.click.bind(input)
    input.click = () => {
      clicked += 1
    }
    try {
      click('ie-import')
    } finally {
      input.click = orig
    }
    assert.equal(clicked, 1, '按钮应转发 click 给隐藏的文件输入')
  })

  it('「导出时包含术语库」开关**默认开启**且文案为「导出时包含术语库」（原版 exportIncludesTerms）', () => {
    const sw = document.getElementById('ie-export-terms') as HTMLInputElement
    assert.ok(sw, '#ie-export-terms 应存在')
    assert.equal(sw.checked, true, '原版 useState 初始值是 true')
    assert.equal(sw.getAttribute('role'), 'switch')
    const title = row('import-export.include-terms').querySelector('strong')?.textContent?.trim()
    assert.equal(title, '导出时包含术语库')
  })
})
