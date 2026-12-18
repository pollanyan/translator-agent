/**
 * 「AI 专家」页的安装 / 卸载 / 详情抽屉（options 入口）。
 *
 * 证据（v1.35.4 `recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - 行结构 `F7e()` @4338524：identity = `<a href="#ai/<id>">`（`tw()` @4326676），
 *   actions = 「详情」+「安装 / 卸载」（已安装 ⇒ danger + 「卸载」）。
 * - 安装 / 卸载 `P7e()` @4325921：写 `aiAssistants`（去同 id → push → `priority` 升序）
 *   与 `aiAssistantIds`（`KM()` @989170）。
 * - 安装源 `t6()` @995225：`api/plugins/<id>.json`（完整对象，非目录摘要）。
 * - 详情抽屉 `_7e()` @4326742；深链 `R7e()`：`#ai/<id>`。
 *
 * ⚠️ options 入口模块状态是**模块级** ⇒ 需要不同初始条件的场景必须放独立测试文件。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed, type MockState } from './mock-env.ts'

interface Reply {
  ok: boolean
  data?: unknown
  error?: { code: string; message: string }
}

let installed: Installed
let state: MockState
let dom: ReturnType<typeof installDom>

/** `config:set` 的 patch 记录（断言写入内容）。 */
const configPatches: Array<Record<string, unknown>> = []
/** 远端专家完整对象（`api/plugins/<id>.json`）。 */
const REMOTE_EXPERT = {
  id: 'wiki-expert',
  name: '维基专家',
  description: '面向维基百科的翻译策略',
  details: '详情说明文本',
  priority: 2,
  systemPrompt: 'EXPERT_SYSTEM',
  prompt: 'EXPERT_USER',
  matches: ['*.wikipedia.org'],
}

before(async () => {
  installed = installChromeMock({
    // 2026-12-13：目录改为「仅缓存 + 手动刷新」⇒ 打开设置页不再自动抓 meta，
    // 测试要预置缓存，行才会渲染出来（否则要手动点刷新）。
    storage: {
      settingsV2RemoteAiAssistantsCatalogV1: {
        version: 1,
        source: 'https://ai.immersivetranslate.com/api/plugins/meta.json',
        items: [
          {
            id: 'wiki-expert',
            name: '维基专家',
            description: '面向维基百科的翻译策略',
            avatar: 'https://s.immersivetranslate.com/assets/uploads/222-SgjhHm.jpeg',
          },
        ],
        updatedAt: 0,
      },
    },
    sendMessage: (message: unknown): Reply => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      if (msg.type === 'config:get') {
        return {
          ok: true,
          data: {
            value: {
              generalRule: { translationTheme: 'none' },
              glossaries: [],
              translationLanguagePairs: [],
              translationService: 'bing',
              // 初始：未安装任何专家。
              aiAssistants: [],
              aiAssistantIds: [],
            },
          },
        }
      }
      if (msg.type === 'config:set') {
        configPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
        return { ok: true, data: {} }
      }
      if (msg.type === 'ai-settings:get') {
        return { ok: true, data: { settings: { enableAiContext: false } } }
      }
      return { ok: true, data: {} }
    },
    fetchImpl: (url) => {
      // 目录 `api/plugins/meta.json` ⇒ 一条内置专家；详情 `api/plugins/<id>.json`。
      if (url.includes('api/plugins/meta.json')) {
        return {
          plugins: {
            'wiki-expert': {
              id: 'wiki-expert',
              name: '维基专家',
              description: '面向维基百科的翻译策略',
              avatar: 'https://s.immersivetranslate.com/assets/uploads/222-SgjhHm.jpeg',
            },
          },
        }
      }
      if (url.includes('api/plugins/wiki-expert.json')) return REMOTE_EXPERT
      return {}
    },
  })
  state = installed.state
  dom = installDom('options.html', 'https://example.com/options.html#ai')
  await import('../../src/ui/options/index.ts')
  await flush(20)
})

after(() => {
  dom.restore()
  installed.restore()
})

function rows(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('#ai-builtin-list .settings-v2-catalog-row')]
}

function buttonsOf(row: HTMLElement): HTMLButtonElement[] {
  return [...row.querySelectorAll<HTMLButtonElement>('.settings-v2-catalog-button')]
}

describe('AI 专家行的结构（原版 F7e）', () => {
  it('目录渲染出内置专家行', () => {
    assert.ok(rows().length >= 1, '应至少渲染一条内置专家')
  })

  it('打开设置页只读缓存：不请求 meta.json（零第三方请求）', () => {
    assert.equal(
      state.fetchUrls.some((url) => url.includes('api/plugins/meta.json')),
      false,
      '打开 AI 专家页不应自动抓取远端目录',
    )
  })

  it('手动刷新：点「刷新目录」才请求 meta.json 并重新渲染', async () => {
    const refresh = document.getElementById('ai-builtin-refresh') as HTMLButtonElement
    assert.ok(refresh, '应有「刷新目录」按钮')
    refresh.click()
    await flush(20)
    assert.ok(
      state.fetchUrls.some((url) => url.includes('api/plugins/meta.json')),
      '点刷新后应抓取 meta.json',
    )
    assert.equal(refresh.disabled, false, '刷新结束后按钮应恢复可用')
  })

  it('远端 CDN 头像不发起请求，直接用首字母回退（隐私 + 避免 ORB 报错）', () => {
    const avatar = rows()[0]?.querySelector<HTMLElement>('.settings-v2-catalog-avatar')
    assert.ok(avatar, '应有头像容器')
    assert.equal(avatar.querySelector('img'), null, '第三方头像不应创建 <img>（会触发外部请求）')
    assert.equal(avatar.textContent?.trim(), '维', '应回退到名称首字母')
  })

  it('identity 是页内深链 `<a href="#ai/<id>">`（不开新窗口）', () => {
    const identity = rows()[0]?.querySelector<HTMLAnchorElement>('.settings-v2-catalog-identity')
    assert.ok(identity, '应有 identity')
    assert.equal(identity.tagName, 'A')
    assert.equal(identity.getAttribute('href'), '#ai/wiki-expert')
    assert.equal(identity.getAttribute('target'), null, '页内深链不开新窗口')
  })

  it('未安装 ⇒ 两个按钮：详情 + 安装（非 danger）', () => {
    const [details, operate] = buttonsOf(rows()[0])
    assert.equal(buttonsOf(rows()[0]).length, 2, '应有「详情」+「安装/卸载」两个按钮')
    assert.equal(details.textContent?.trim(), '详情')
    assert.equal(operate.textContent?.trim(), '安装')
    assert.equal(operate.dataset.variant, undefined)
  })
})

describe('安装（原版 P7e）', () => {
  it('点「安装」⇒ 拉完整专家对象并写 `aiAssistants` + `aiAssistantIds`', async () => {
    configPatches.length = 0
    const operate = buttonsOf(rows()[0])[1]
    operate.click()
    await flush(20)

    const patch = configPatches.find((p) => 'aiAssistants' in p)
    assert.ok(patch, `应写入 aiAssistants，实际 patch：${JSON.stringify(configPatches)}`)
    const installedList = patch.aiAssistants as Array<Record<string, unknown>>
    assert.equal(installedList.length, 1)
    // 安装的是**完整对象**（含提示词），不是目录摘要。
    assert.equal(installedList[0].id, 'wiki-expert')
    assert.equal(installedList[0].systemPrompt, 'EXPERT_SYSTEM')
    assert.deepEqual(patch.aiAssistantIds, ['wiki-expert'])
  })

  it('拉取详情走原版 URL `api/plugins/<id>.json`', () => {
    assert.ok(
      state.fetchUrls.some((u) => u.includes('api/plugins/wiki-expert.json')),
      `应请求详情 JSON：${state.fetchUrls.join(', ')}`,
    )
  })

  it('安装后该行按钮变为「卸载」（danger）', async () => {
    const operate = buttonsOf(rows()[0])[1]
    assert.equal(operate.textContent?.trim(), '卸载')
    assert.equal(operate.dataset.variant, 'danger')
  })
})

describe('卸载（原版 P7e 的 uninstall 分支）', () => {
  it('点「卸载」⇒ 从 `aiAssistants` 移除且 `aiAssistantIds` 删该 id', async () => {
    configPatches.length = 0
    const operate = buttonsOf(rows()[0])[1]
    operate.click()
    await flush(20)

    const patch = configPatches.find((p) => 'aiAssistants' in p)
    assert.ok(patch, '应写入 aiAssistants')
    assert.deepEqual(patch.aiAssistants, [], '卸载后列表为空')
    assert.deepEqual(patch.aiAssistantIds, [], '卸载后 id 清单不含该 id')
  })

  it('卸载后按钮回到「安装」', () => {
    const operate = buttonsOf(rows()[0])[1]
    assert.equal(operate.textContent?.trim(), '安装')
  })
})

describe('详情抽屉（原版 _7e）', () => {
  it('点「详情」⇒ 打开抽屉并渲染名称 / 简介 / details / 安装按钮', async () => {
    const details = buttonsOf(rows()[0])[0]
    details.click()
    await flush(20)

    const drawer = document.getElementById('ai-detail-drawer') as HTMLDialogElement | null
    assert.ok(drawer, '应有详情抽屉')
    const body = document.getElementById('ai-detail-body')
    assert.ok(body, '应有抽屉正文容器')
    assert.equal(
      body.querySelector('.settings-v2-catalog-drawer-identity strong')?.textContent,
      '维基专家',
    )
    assert.equal(
      body.querySelector('.settings-v2-ai-assistant-description')?.textContent,
      '面向维基百科的翻译策略',
    )
    assert.equal(
      body.querySelector('.settings-v2-ai-assistant-details')?.textContent,
      '详情说明文本',
    )
    assert.ok(body.querySelector('.settings-v2-ai-assistant-install'), '应有安装 / 卸载按钮')
  })

  it('`details` 不渲染 HTML（纯文本，避免远端注入）', async () => {
    const details = document.querySelector('#ai-detail-body .settings-v2-ai-assistant-details')
    assert.equal(details?.querySelector('script'), null)
    assert.equal(details?.querySelector('img'), null)
  })
})
