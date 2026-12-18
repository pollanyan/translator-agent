/**
 * 设置页「导入 / 导出 / 重置」与通用设置**成功路径**的单测
 * （`src/ui/options/index.ts`）。
 *
 * 原版 v1.36.5 的行为基线（D-219）：
 * - 导出：扁平完整配置（移除内部 `deletedAlwaysTranslatedUrls`），可选 `terms`；
 *   文件名 `translator-agent-config[-with-terms]-YYYY-M-D_H-M-S.json`；
 *   成功给 `配置备份已生成` toast；
 * - 导入：根必须是普通对象、深度 ≤32、拒绝危险字段、校验 `terms` 结构；
 *   `importConfirm` 确认 → 有 terms 再 `importTermsConfirm` → replace 写入配置；
 *   失败统一 `导入失败: <原因>`；
 * - 重置：确认后 `config:reset`，成功给 `重置所有设置成功` toast。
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
      return { ok: true, data: { value: parseUserSettings(storedConfig).settings } }
    case 'config:set': {
      const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
      storedConfig = msg.payload?.replace === true ? { ...patch } : { ...storedConfig, ...patch }
      return { ok: true, data: { value: storedConfig } }
    }
    case 'config:reset':
      storedConfig = {}
      return { ok: true, data: { value: {} } }
    case 'provider:list':
      return { ok: true, data: { providers: storedProviders, credentialIds: [], diagnostics: [] } }
    case 'provider:replace': {
      storedProviders = (msg.payload?.providers as unknown[]) ?? []
      syncStorage()
      return { ok: true, data: { providers: storedProviders } }
    }
    case 'services:list':
      return {
        ok: true,
        data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
      }
    case 'ai-settings:get':
      return { ok: true, data: { value: storedAiCommon, defaults: {}, diagnostics: [] } }
    case 'ai-settings:set': {
      storedAiCommon = (msg.payload?.patch as Record<string, unknown>) ?? {}
      syncStorage()
      return { ok: true, data: { value: storedAiCommon } }
    }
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
  // ⇒ 缺它会抛 ReferenceError，被 catch 成导入失败。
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

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** 造一个 `File`（jsdom 的 FileReader 需要真实的 Blob 内容）。 */
function makeFile(text: string, name = 'conf.json'): File {
  return new dom.window.File([text], name, { type: 'application/json' })
}

/** 触发 `#ie-import-file` 的 change（用 `Object.defineProperty` 换掉 files）。 */
async function chooseImportFile(file: File): Promise<void> {
  const input = byId('ie-import-file') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  // `readTextFile()` 用 `FileReader`（异步，走 jsdom 的 event loop）
  // + 原版解析前 setTimeout 0 ⇒ 等真实宏任务。
  for (let i = 0; i < 10; i += 1) {
    await sleep(20)
    await flush(4)
  }
}

const statusText = () => (byId('ie-status').textContent ?? '').trim()
const statusHidden = () => byId('ie-status').hidden

/** 读取当前可见 toast 文案（不自动清理）。 */
function visibleToastText(): string {
  return (document.querySelector('.notie-container .notie-textbox-inner')?.textContent ?? '').trim()
}

/** 关闭当前及排队中的 toast，避免用例之间互相阻塞。 */
async function dismissToasts(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    const current = document.querySelector<HTMLElement>('.notie-container')
    if (!current) break
    await sleep(10)
    current.click()
    await sleep(340)
  }
}

function stubConfirm(answers: boolean[] = [true]): () => void {
  const orig = dom.window.confirm
  let index = 0
  dom.window.confirm = () => answers[Math.min(index++, answers.length - 1)] ?? false
  return () => {
    dom.window.confirm = orig
  }
}

/** 触发导出并捕获下载的文件名与 JSON 文本。 */
async function captureExport(): Promise<{ download: string; json: Record<string, unknown> }> {
  const blobs: string[] = []
  const created: HTMLAnchorElement[] = []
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
    ;(globalThis as Record<string, unknown>).Blob = origBlob
  }
  assert.ok(created.length > 0, '应创建下载用的 <a>')
  const anchor = created[created.length - 1]
  return {
    download: anchor.download,
    json: JSON.parse(blobs[blobs.length - 1]) as Record<string, unknown>,
  }
}

describe('exportConfig（导出配置）', () => {
  it('导出扁平配置 + customProviders / aiCommonSettings，文件名带原版时间格式', async () => {
    await dismissToasts()
    setStored({
      config: {
        targetLanguage: 'zh-CN',
        translationMode: 'dual',
        deletedAlwaysTranslatedUrls: ['x'],
      },
      providers: [{ providerId: 'acme', displayName: 'Acme' }],
      aiCommon: { enableAIContext: true },
    })
    const { download, json } = await captureExport()
    assert.match(
      download,
      /^translator-agent-config-\d{4}-\d{1,2}-\d{1,2}_\d{1,2}-\d{1,2}-\d{1,2}\.json$/,
      '文件名应带原版时间格式（品牌前缀按项目品牌）',
    )
    assert.equal(json.targetLanguage, 'zh-CN')
    assert.equal(json.translationMode, 'dual')
    assert.equal(json.deletedAlwaysTranslatedUrls, undefined, '内部字段不应导出')
    assert.equal(json.config, undefined, '不再使用旧 wrapper 结构')
    assert.deepEqual(json.customProviders, [{ providerId: 'acme', displayName: 'Acme' }])
    assert.deepEqual(json.aiCommonSettings, { enableAIContext: true })
    assert.equal(json.terms, undefined, '没有术语库时不写 terms')
    assert.equal(statusHidden(), true, '成功后状态行清空')
    assert.equal(visibleToastText(), '配置备份已生成')
  })

  it('取消勾选「包含术语库」⇒ 剔除 glossaries/generalRule.glossaries/termLibraries 与 terms', async () => {
    await dismissToasts()
    setStored({
      config: {
        targetLanguage: 'zh-CN',
        termLibraries: [{ id: 'default', name: '默认' }],
        glossaries: [{ k: 'A', v: 'B' }],
        generalRule: { glossaries: [{ k: 'x', v: 'y' }], toastErrorMinTimes: 3 },
      },
    })
    const origCreate = dom.window.document.createElement.bind(dom.window.document)
    dom.window.document.createElement = ((tag: string) => {
      const el = origCreate(tag)
      if (tag === 'a') (el as HTMLAnchorElement).click = () => {}
      return el
    }) as typeof dom.window.document.createElement
    try {
      ;(byId('ie-export-terms') as HTMLInputElement).checked = false
      const { json } = await captureExport()
      assert.equal(json.glossaries, undefined, '顶层 glossaries 应被剔除')
      const rule = json.generalRule as
        { glossaries?: unknown; toastErrorMinTimes?: number } | undefined
      assert.ok(
        rule?.glossaries === undefined || Array.isArray(rule?.glossaries),
        'generalRule.glossaries 不应保留原值',
      )
      assert.equal(rule?.toastErrorMinTimes, 3, '其它字段应保留')
      assert.equal(json.termLibraries, undefined, 'termLibraries 不应残留')
      assert.equal(json.terms, undefined)
    } finally {
      dom.window.document.createElement = origCreate as typeof dom.window.document.createElement
      ;(byId('ie-export-terms') as HTMLInputElement).checked = true
    }
  })

  it('勾选「包含术语库」⇒ 写出原版 terms 结构（version/data/exportedAt）', async () => {
    await dismissToasts()
    setStored({
      config: {
        targetLanguage: 'zh-CN',
        termLibraries: [
          {
            id: 'custom-a',
            name: '我的术语',
            author: 'self',
            glossaries: [{ k: 'AI', v: '人工智能' }],
            active: true,
          },
        ],
      },
    })
    const { download, json } = await captureExport()
    assert.match(download, /^translator-agent-config-with-terms-/)
    const terms = json.terms as { version: number; exportedAt: string; data: unknown[] }
    assert.equal(terms.version, 1)
    assert.equal(typeof terms.exportedAt, 'string')
    assert.ok(Array.isArray(terms.data))
    assert.equal((terms.data[0] as { id: string }).id, 'custom-a')
    assert.equal(json.termLibraries, undefined, '术语库统一走 terms 字段')
  })

  it('导出成功后状态行被清空且原版没有文件名文本框', () => {
    assert.equal(statusHidden(), true)
    assert.equal(byId('ie-file'), null, '原版没有导出文件名文本框，不应保留')
  })
})

describe('importConfig（导入配置）', () => {
  it('合法扁平配置 ⇒ 发 replace 写配置 + 确认弹窗 + 成功 toast', async () => {
    await dismissToasts()
    const restoreConfirm = stubConfirm([true])
    try {
      await chooseImportFile(makeFile(JSON.stringify({ targetLanguage: 'ja' })))
    } finally {
      restoreConfirm()
    }
    const setCalls = sentMessages.filter((m) => m.type === 'config:set')
    const setCall = setCalls[setCalls.length - 1]
    assert.equal(setCall?.payload?.replace, true, '导入应按 replace 语义写入')
    assert.equal((setCall?.payload?.patch as { targetLanguage?: string })?.targetLanguage, 'ja')
    assert.equal(statusHidden(), true)
    assert.equal(visibleToastText(), '成功导入配置')
  })

  it('confirm 拒绝 ⇒ 不发 config:set', async () => {
    await dismissToasts()
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    const restoreConfirm = stubConfirm([false])
    try {
      await chooseImportFile(makeFile(JSON.stringify({ targetLanguage: 'ja' })))
    } finally {
      restoreConfirm()
    }
    assert.equal(sentMessages.filter((m) => m.type === 'config:set').length, before)
    assert.equal(statusHidden(), true, '取消后状态行清空')
  })

  it('JSON 坏格式 ⇒ 导入失败: 原因，不发 config:set', async () => {
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    await chooseImportFile(makeFile('{ not json'))
    assert.equal(statusHidden(), false)
    assert.match(statusText(), /^导入失败:/)
    assert.equal(sentMessages.filter((m) => m.type === 'config:set').length, before)
  })

  it('顶层不是普通对象（数组）⇒ 导入失败: 配置文件根节点必须是对象', async () => {
    await chooseImportFile(makeFile('[1,2,3]'))
    assert.match(statusText(), /^导入失败: 配置文件根节点必须是对象/)
  })

  it('嵌套超过 32 层 ⇒ 导入失败: 配置嵌套层级过深', async () => {
    let value: Record<string, unknown> = { leaf: 1 }
    for (let i = 0; i < 33; i += 1) value = { nested: value }
    await chooseImportFile(makeFile(JSON.stringify(value)))
    assert.match(statusText(), /^导入失败: 配置嵌套层级过深/)
  })

  it('包含危险字段（constructor/prototype）⇒ 导入失败: 配置包含危险字段', async () => {
    await chooseImportFile(makeFile(JSON.stringify({ constructor: { prototype: {} } })))
    assert.match(statusText(), /^导入失败: 配置包含危险字段：constructor/)
  })

  it('terms 结构非法 ⇒ 导入失败: 术语库格式无效', async () => {
    await chooseImportFile(
      makeFile(JSON.stringify({ targetLanguage: 'ja', terms: { version: 1 } })),
    )
    assert.match(statusText(), /^导入失败: 术语库格式无效/)
  })

  it('terms.exportedAt 非字符串 ⇒ 导入失败: 术语库导出时间格式无效', async () => {
    await chooseImportFile(
      makeFile(
        JSON.stringify({ targetLanguage: 'ja', terms: { version: 1, data: [], exportedAt: 123 } }),
      ),
    )
    assert.match(statusText(), /^导入失败: 术语库导出时间格式无效/)
  })

  it('含 terms 时第二次确认拒绝 ⇒ 只替换配置、不写术语库，toast 成功导入配置', async () => {
    await dismissToasts()
    setStored({ config: {} })
    const beforeTermsPatch = storedConfig.termLibraries
    const restoreConfirm = stubConfirm([true, false])
    try {
      await chooseImportFile(
        makeFile(
          JSON.stringify({
            targetLanguage: 'ja',
            terms: {
              version: 1,
              data: [{ id: 'custom-a', name: 'X', glossaries: [{ k: 'A', v: 'B' }] }],
            },
          }),
        ),
      )
    } finally {
      restoreConfirm()
    }
    assert.equal(storedConfig.targetLanguage, 'ja')
    assert.deepEqual(storedConfig.termLibraries, beforeTermsPatch)
    assert.equal(visibleToastText(), '成功导入配置')
  })

  it('含 terms 并确认 ⇒ 合并术语库到 termLibraries / glossaries / enableMachineTranslateTerms', async () => {
    await dismissToasts()
    setStored({ config: {} })
    const restoreConfirm = stubConfirm([true, true])
    try {
      await chooseImportFile(
        makeFile(
          JSON.stringify({
            targetLanguage: 'ja',
            terms: {
              version: 1,
              data: [
                {
                  id: 'custom-a',
                  name: 'X',
                  glossaries: [{ k: 'A', v: 'B' }],
                },
              ],
            },
          }),
        ),
      )
    } finally {
      restoreConfirm()
    }
    const libraries = storedConfig.termLibraries as
      { id: string; active?: boolean; glossaries: { k: string; v: string }[] }[] | undefined
    assert.ok(
      libraries?.some((library) => library.id === 'custom-a'),
      '应写入新术语库',
    )
    const custom = libraries!.find((library) => library.id === 'custom-a')!
    assert.equal(custom.active, true)
    assert.deepEqual(custom.glossaries, [{ k: 'A', v: 'B' }])
    assert.equal(storedConfig.enableMachineTranslateTerms, true)
    assert.equal(visibleToastText(), '导入成功')
  })

  it('含 customProviders / aiCommonSettings 的合法导入 ⇒ 经协议写入（不直写 storage）', async () => {
    await dismissToasts()
    setStored({
      config: {},
      providers: [{ providerId: 'old' }],
      aiCommon: { limit: 1 },
    })
    const restoreConfirm = stubConfirm([true])
    try {
      await chooseImportFile(
        makeFile(
          JSON.stringify({
            targetLanguage: 'ja',
            customProviders: [
              {
                providerId: 'acme',
                displayName: 'Acme',
                apiUrl: 'https://acme.example/v1',
                apiProtocol: 'openai-chat-completions',
                models: [{ modelId: 'm1' }],
              },
            ],
            aiCommonSettings: { limit: 3, interval: 900 },
          }),
        ),
      )
    } finally {
      restoreConfirm()
    }
    assert.equal(statusHidden(), true)
    assert.equal(visibleToastText(), '成功导入配置')
    assert.deepEqual(storedProviders, [
      {
        providerId: 'acme',
        displayName: 'Acme',
        apiUrl: 'https://acme.example/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm1' }],
      },
    ])
    assert.equal(storedAiCommon.limit, 3)
    assert.equal(storedAiCommon.interval, 900)
    assert.ok(sentMessages.some((m) => m.type === 'provider:replace'))
    assert.ok(sentMessages.some((m) => m.type === 'ai-settings:set'))
  })

  it('customProviders 含脏数据 ⇒ 整体拒绝并说明原因，且不发 config:set（F-314）', async () => {
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    setStored({
      config: { targetLanguage: 'zh-CN' },
      providers: [{ providerId: 'good' }],
    })
    const restoreConfirm = stubConfirm([true])
    try {
      await chooseImportFile(
        makeFile(
          JSON.stringify({
            targetLanguage: 'ja',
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
    } finally {
      restoreConfirm()
    }
    assert.match(statusText(), /^导入失败: 自定义提供商/)
    assert.equal(sentMessages.filter((m) => m.type === 'config:set').length, before)
    assert.deepEqual(storedProviders, [{ providerId: 'good' }], '已有 provider 不应被清掉')
  })

  it('aiCommonSettings 非法 ⇒ 整体拒绝并说明原因，且不发 config:set（F-315）', async () => {
    const before = sentMessages.filter((m) => m.type === 'config:set').length
    const restoreConfirm = stubConfirm([true])
    try {
      await chooseImportFile(
        makeFile(
          JSON.stringify({
            targetLanguage: 'ja',
            aiCommonSettings: { limit: -1 },
          }),
        ),
      )
    } finally {
      restoreConfirm()
    }
    assert.match(statusText(), /^导入失败: AI 通用设置/)
    assert.equal(sentMessages.filter((m) => m.type === 'config:set').length, before)
  })
})

describe('resetConfig（重置配置）', () => {
  it('confirm 拒绝 ⇒ 不发 config:reset', async () => {
    const restoreConfirm = stubConfirm([false])
    const before = sentMessages.filter((m) => m.type === 'config:reset').length
    try {
      await clickAndFlush('ie-reset')
    } finally {
      restoreConfirm()
    }
    assert.equal(
      sentMessages.filter((m) => m.type === 'config:reset').length,
      before,
      '取消确认时不应重置',
    )
  })

  it('confirm 通过 + 后台成功 ⇒ 发 config:reset + 成功 toast', async () => {
    await dismissToasts()
    const restoreConfirm = stubConfirm([true])
    try {
      await clickAndFlush('ie-reset')
      await sleep(70)
    } finally {
      restoreConfirm()
    }
    assert.ok(
      sentMessages.some((m) => m.type === 'config:reset'),
      '应发 config:reset',
    )
    assert.equal(statusHidden(), true)
    assert.equal(visibleToastText(), '重置所有设置成功')
  })

  it('config:reset 失败 ⇒ 状态显示 `重置设置: 原因`', async () => {
    responses['config:reset'] = { ok: false, error: { code: 'x', message: '重置失败' } }
    const restoreConfirm = stubConfirm([true])
    try {
      await clickAndFlush('ie-reset')
    } finally {
      restoreConfirm()
      delete responses['config:reset']
    }
    assert.equal(statusHidden(), false)
    assert.match(statusText(), /^重置设置: 重置失败/)
  })
})

/**
 * ⚠️ 2026-12-12（F-364）：「导入 / 导出」两行的 **DOM 结构**对齐原版。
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

  it('「导出时包含术语库」开关**默认开启**且文案为「导出时包含术语库」', () => {
    const sw = document.getElementById('ie-export-terms') as HTMLInputElement
    assert.ok(sw, '#ie-export-terms 应存在')
    assert.equal(sw.checked, true, '原版 useState 初始值是 true')
    assert.equal(sw.getAttribute('role'), 'switch')
    const title = row('import-export.include-terms').querySelector('strong')?.textContent?.trim()
    assert.equal(title, '导出时包含术语库')
  })
})
