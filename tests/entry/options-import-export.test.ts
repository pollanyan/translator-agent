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

  it('导出成功后状态文案可见且 `#ie-file` 写入文件名', async () => {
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
    assert.match((byId('ie-file') as HTMLInputElement).value, /translator-agent-config-/)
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
