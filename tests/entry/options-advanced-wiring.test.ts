/**
 * 设置页新增分区「接线」回归测试（2026-11-14 用户验收反馈轮）。
 *
 * 用户指出上一版「界面还是惨不忍睹」「不要求实现的却冒出来」：
 * 本文件验证新增分区**不是空壳** —— 每个保留的控件都能读回配置、写回配置
 * 或展示真实数据；被明确排除的分区只给范围说明，不给假开关。
 *
 * ⚠️ 入口模块状态是模块级的，只能加载一次 ⇒ 单独文件，与其它 options 测试隔离。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

/** 记录所有发出的消息，便于断言 `config:set` / `config:reset` 的载荷。 */
const sent: { type: string; payload: Record<string, unknown> }[] = []

const byId = (id: string) => document.getElementById(id) as HTMLElement

const CONFIG = {
  targetLanguage: 'ja',
  sourceLanguage: 'auto',
  translationService: 'bing',
  translationMode: 'dual',
  translationPosition: 'before',
  translationArea: 'body',
  sameLangCheck: false,
  aiTranslatedCheck: true,
  immediateTranslationTextCount: 8000,
  isShowContextMenu: false,
  loadingTheme: 'text',
  selectTranslationFont: 'serif',
  enableMachineTranslateTerms: true,
  termsDomainWithSelf: false,
  translationLanguagePairs: ['zh-CN:zh-TW'],
  glossaries: [{ k: 'LLM', v: '' }],
  generalRule: {
    translationTheme: 'underline',
    paragraphMinTextCount: 7,
    isTranslateTitle: false,
    enableSiteAutoTranslate: false,
    glossaries: [{ k: 'LLM', v: '' }],
  },
  builtinProviderOverrides: {},
}

before(async () => {
  installed = installChromeMock({
    storage: {
      immersiveTranslateConfig: CONFIG,
      immersiveTranslateCustomProviders: [{ providerId: 'demo' }],
    },
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sent.push({ type: msg.type, payload: msg.payload ?? {} })
      switch (msg.type) {
        case 'config:get':
          return { ok: true, data: { value: CONFIG } }
        case 'rule:match':
          return { ok: true, data: { ruleIds: [], total: 808, matched: [] } }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        case 'service-ai-settings:get':
          return { ok: true, data: { enableAiContext: false, value: {}, defaults: {} } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  // 重置确认框：jsdom 未实现 window.confirm，桩成「确认」。
  dom.window.confirm = () => true
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('进阶设置：回填与保存（真实配置键）', () => {
  // ⚠️ **2026-11-28（F-095）**：进阶项已并入「基本设置」页（原版 v2 没有独立的
  // 「进阶设置」路由 —— 全部 `advanced.*` 项的 `route` 都是 `"general"`，
  // `options_v2/entry.js:39586-39690`）⇒ 进阶项与基本项**共用一个保存按钮**。
  it('从 config:get 回填段落阈值 / 标题 / 站内自动翻译 / 右键菜单', () => {
    assert.equal((byId('ad-min-count') as HTMLInputElement).value, '7')
    assert.equal((byId('ad-before-chars') as HTMLInputElement).value, '8000')
    // 「译文位置」/「同语言检查」在原版 v2 只有一处 ⇒ 合并到基本设置的控件。
    assert.equal((byId('s-position') as HTMLSelectElement).value, 'before')
    assert.equal((byId('ad-translate-title') as HTMLInputElement).checked, false)
    assert.equal((byId('s-same-lang') as HTMLInputElement).checked, false)
    assert.equal((byId('ad-context-menu') as HTMLInputElement).checked, false)
    assert.equal((byId('ad-site-auto') as HTMLInputElement).checked, false)
    assert.equal((byId('p-loading') as HTMLSelectElement).value, 'text')
  })

  it('保存时写到运行时真实消费的键，不写自造键', async () => {
    sent.length = 0
    ;(byId('ad-min-count') as HTMLInputElement).value = '12'
    ;(byId('ad-before-chars') as HTMLInputElement).value = '10000'
    ;(byId('ad-translate-title') as HTMLInputElement).checked = true
    const ctxMenu = byId('ad-context-menu') as HTMLInputElement
    ctxMenu.checked = true
    // ⚠️ 2026-12-05（F-184）：原版 v2 **没有保存按钮**（改即存）⇒ `#save` 已删。
    // 改为触发控件自身的 change（那条 change 监听会调用 saveGeneral()）。
    ctxMenu.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)

    const set = sent.find((m) => m.type === 'config:set')
    assert.ok(set, '应发出 config:set')
    const patch = set.payload.patch as Record<string, unknown>
    const rule = patch.generalRule as Record<string, unknown>
    assert.equal(rule.paragraphMinTextCount, 12)
    assert.equal(rule.isTranslateTitle, true)
    assert.equal(rule.enableSiteAutoTranslate, false)
    assert.equal(patch.immediateTranslationTextCount, 10000)
    assert.equal(patch.translationPosition, 'before')
    assert.equal(patch.sameLangCheck, false)
    assert.equal(patch.isShowContextMenu, true)
    assert.equal(patch.loadingTheme, 'text')
    // 死配置不得作为「复刻」塞进保存载荷
    assert.equal('enableLineBreak' in patch, false)
    assert.equal('navHeadEnableTranslate' in patch, false)
    // ⚠️ 2026-12-05（F-184）：原版 v2 无「保存」按钮（改即存），但**保存失败必须可见**。
    // 本项目尚未实现 toast 子系统 ⇒ 保留一个 `#save-status` 作为错误出口
    // （不占布局：见 options-modern.css 里对该元素的定位处理）。
    assert.match(byId('save-status').textContent ?? '', /已保存/)
  })

  it('译文换行设置：回填 smart，切 always 写 0/0、切回 smart 恢复 24/4', async () => {
    const select = byId('s-translation-line-break') as HTMLSelectElement
    assert.ok(select, '应有译文换行设置下拉')
    // CONFIG.generalRule 未给 blockMinTextCount ⇒ 默认 24 ⇒ smart
    assert.equal(select.value, 'smart')
    const lineBreakRow = document.querySelector<HTMLElement>(
      '[data-settings-target="advanced.translation-line-break"]',
    )
    assert.ok(lineBreakRow, '应有 advanced.translation-line-break 设置行')
    // 原版等 buildin generalRule 加载后渲染：初始 hidden，loadGeneral 后显示。
    assert.equal(lineBreakRow.hidden, false)
    assert.ok(lineBreakRow.textContent?.includes('超过24个字符'), '描述应按默认字符数 24 插值')

    sent.length = 0
    select.value = 'always'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    let patch = sent.find((m) => m.type === 'config:set')?.payload.patch as
      Record<string, unknown> | undefined
    let rule = patch?.generalRule as Record<string, unknown>
    assert.equal(rule.blockMinTextCount, 0)
    assert.equal(rule.blockMinWordCount, 0)

    sent.length = 0
    select.value = 'smart'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(6)
    patch = sent.find((m) => m.type === 'config:set')?.payload.patch as
      Record<string, unknown> | undefined
    rule = patch?.generalRule as Record<string, unknown>
    assert.equal(rule.blockMinTextCount, 24)
    assert.equal(rule.blockMinWordCount, 4)
  })
})

describe('快捷键 / 关于：只展示真实数据', () => {
  it('5 条快捷键只读，值取自 manifest.commands 的 suggested_key', () => {
    const pairs: [string, string][] = [
      ['k-toggle-page', 'Alt+Shift+A'],
      ['k-toggle-only', 'Alt+D'],
      ['k-to-page-end', 'Alt+E'],
    ]
    for (const [id, expected] of pairs) {
      const input = byId(id) as HTMLInputElement
      assert.equal(input.readOnly, true, `${id} 必须只读`)
      assert.equal(input.value, expected)
    }
    // manifest 没有 suggested_key 的命令显示空，不编造默认值
    assert.equal((byId('k-main-page') as HTMLInputElement).value, '')
  })

  it('关于页显示 manifest 版本与真实内置规则数', async () => {
    await flush(4)
    assert.equal(byId('ab-version').textContent, 'v0.0.10')
    assert.equal(byId('app-version').textContent, 'v0.0.10')
    assert.match(byId('ab-rule-version').textContent ?? '', /808/)
  })

  it('被排除的分区只有范围说明，没有假开关', () => {
    // ⚠️ 2026-12-03（F-144）：`ab-cache` / `ab-enabled` 不再是排除项 ——
    //   「关于 › 运行提醒」的全局开关（原版 `config.enabled`，
    //   `options_v2/entry.js:120100`）与「缓存」的清除按钮都是**真实可用**的，
    //   内容脚本按 `config.enabled === false` 停止翻译（`entry.js:110770`）。
    for (const id of ['st-enable', 'mh-mode', 'a-only-translation']) {
      assert.equal(document.getElementById(id), null, `${id} 不应作为空壳存在`)
    }
    // 关于页按原版重做后，真实控件必须在位
    assert.ok(document.getElementById('ab-enabled'), '关于 › 运行提醒 应有全局开关')
    assert.ok(document.getElementById('ab-cache-clear'), '关于 › 缓存 应有清除按钮')
    assert.ok(document.getElementById('ab-cache-size'), '关于 › 缓存 应显示真实缓存大小')
    // v0.0.82：划词翻译 / 鼠标悬停翻译的链路**已实现**（ALIGNMENT F-090），
    // 这两个分区现在是**真实的配置界面**，不再是「只有范围说明」。
    // 「关于」页不再只有范围说明：原版 `settings-v2-about-page` 的四段里
    // brand / runtime / privacy 都是真实界面（F-144）。
    // v0.0.149：AI 专家页按原版重建为 `header.settings-v2-catalog-intro`
    // （`options_v2/entry.js:128209-128221`），不再是自造的 `.scope-note`。
    assert.ok(
      document.getElementById('mt-ai')?.querySelector('.settings-v2-catalog-intro'),
      'ai 应有原版样式的页头（h1 + p 说明）',
    )
    assert.ok(
      document.getElementById('mt-selection_translation')?.querySelector('#sel-enable'),
      '划词翻译分区应有真实的启用开关',
    )
    assert.ok(
      document.getElementById('mt-mouse_hover')?.querySelector('#mh-trigger'),
      '鼠标悬停分区应有真实的触发键选择',
    )
  })
})

describe('导入 / 导出 / 重置：真实动作', () => {
  it('重置发出 config:reset 并给原版成功 toast', async () => {
    sent.length = 0
    byId('ie-reset').dispatchEvent(new dom.window.Event('click', { bubbles: true }))
    await flush(6)
    assert.ok(
      sent.some((m) => m.type === 'config:reset'),
      `应发出 config:reset：${JSON.stringify(sent.map((m) => m.type))}`,
    )
    assert.equal(byId('ie-status').hidden, true, '成功后状态行清空')
    assert.match(
      document.querySelector('.notie-container .notie-textbox-inner')?.textContent ?? '',
      /重置所有设置成功/,
    )
    // 等 resetConfig 的 rAF + 34ms 帧等待走完，避免异步活动跨用例。
    await new Promise<void>((resolve) => setTimeout(resolve, 80))
  })

  it('导出生成 JSON 文件并给「配置备份已生成」toast（⚠️ 原版导出行无文件名文本框）', async () => {
    // 关掉上一条重置 toast，避免导出 toast 排队在后面看不到。
    const currentToast = document.querySelector<HTMLElement>('.notie-container')
    if (currentToast) {
      await flush(2)
      currentToast.click()
      await new Promise<void>((resolve) => setTimeout(resolve, 360))
    }
    const originalClick = dom.window.HTMLAnchorElement.prototype.click
    let downloaded = ''
    dom.window.HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      // 阻止 jsdom 的「未实现导航」告警，同时记录下载文件名
      downloaded = this.download
    }
    try {
      byId('ie-export').dispatchEvent(new dom.window.Event('click', { bubbles: true }))
      await flush(6)
      // ⚠️ 原版导出行内**只有按钮**（`options_v2.js` @4182611，导出走 `Dy.saveAs`）
      // ⇒ 文件名体现在下载本身，不回填到任何输入框。
      assert.match(
        downloaded,
        /^translator-agent-config(?:-with-terms)?-\d{4}-\d{1,2}-\d{1,2}_\d{1,2}-\d{1,2}-\d{1,2}\.json$/,
      )
      assert.equal(byId('ie-file'), null, '原版没有导出文件名文本框，不应保留')
      assert.match(
        document.querySelector('.notie-container .notie-textbox-inner')?.textContent ?? '',
        /配置备份已生成/,
      )
    } finally {
      dom.window.HTMLAnchorElement.prototype.click = originalClick
    }
  })
})
