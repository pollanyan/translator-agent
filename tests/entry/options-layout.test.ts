/**
 * Options 布局回归（v0.0.15）。
 *
 * 用户反馈两类问题，本测试把它们固化为护栏：
 *  1. 「左边菜单顺序与右边内容顺序不一致，点菜单右边跳跃」——
 *     DOM section 顺序必须与导航 nav-item 顺序逐项一致。
 *  2. 「风格不一致：基本设置是大标题(图1)、翻译服务是卡片(图2)」——
 *     页头必须是静态页面标题（无 id=panel-title、不随导航联动），
 *     10 个分区统一 .card-head，卡头文案正确，分区间有分隔线。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { readFileSync } from 'node:fs'

/** 直接从 HTML 源码解析，不依赖 chrome/JS 运行时（纯结构护栏）。 */
const HTML = readFileSync(new URL('../../public/options.html', import.meta.url), 'utf8')

// ⚠️ 原版 v1.35.4 的导航哈希/路由里有**连字符**（`selection-translation` /
// `translation-rules`），不是下划线 ⇒ 字符类必须含 `-`，否则这些分区整体
// 从统计里消失，断言会读成「只有 8 项」。
const navOrder = [...HTML.matchAll(/data-nav="([a-z_-]+)"/g)].map((m) => m[1])
const sectionOrder = [...HTML.matchAll(/data-section="([a-z_-]+)"/g)].map((m) => m[1])

describe('Options 分区顺序与导航一致（v0.0.15 回归）', () => {
  it('导航项与 DOM section 数量一致（各 12 项）', () => {
    // ⚠️ 2026-11-28（F-098）：「进阶设置」不再是独立分区（原版 v2 无此路由，
    // 进阶项并入「基本设置」），同时新增「翻译规则」分区 ⇒ 数量仍是 10。
    // v0.0.153：补「AI 精翻」（原版导航第 14 项，`entry.js:133041`）⇒ 10 → 11。
    // v0.0.154：补「开发与调试」（原版导航最后一项，`entry.js:40472`）⇒ 11 → 12。
    // ⚠️ 2026-12-05 用户裁决：「开发与调试 / 开发者设置」**不需要复刻** ⇒ 12 → 11。
    assert.equal(navOrder.length, 11, `导航应有 11 项，实际 ${navOrder.length}`)
    assert.equal(sectionOrder.length, 11, `section 应有 11 项，实际 ${sectionOrder.length}`)
  })

  it('DOM section 顺序 === 导航顺序（点菜单不跳跃）', () => {
    // ⚠️ 导航用**原版哈希**（连字符），分区键仍是内部标识（下划线）⇒ 比较前
    //   统一成同一个命名空间（把连字符转成下划线）。
    // 两个命名空间并非一一对应：分区键 `rules` 的原版哈希是 `translation-rules`
    // （原版 `Fc` 导航项 `#translation-rules` 指向规则页）。
    // v0.0.153：`ai-refined`（导航）→ `ai_refined`（分区键）连字符/下划线不同名，
    // `id.replace(/-/g,'_')` 已能覆盖；这里保留规则页的特例映射。
    const NAV_TO_SECTION: Record<string, string> = { 'translation-rules': 'rules' }
    const normalize = (id: string): string => NAV_TO_SECTION[id] ?? id.replace(/-/g, '_')
    assert.deepEqual(sectionOrder, navOrder.map(normalize))
  })

  it('顺序与规格 §1.2 一致', () => {
    // ⚠️ 2026-12-01（F-125）：导航哈希改用**原版 v1.35.4 的字面量**
    //   （`options_v2.js` 的 `Fc` 导航定义：`#selection-translation` /
    //   `#translation-rules`），此前用的是下划线 `#selection_translation`
    //   与自造短名 `#rules` ⇒ `na(e)` 生成的跳转哈希与原版不一致。
    //   分区键（`data-section`）保持不变，仍是 `selection_translation` / `rules`。
    assert.deepEqual(navOrder, [
      'general',
      'services',
      'ai',
      'terms',
      // v0.0.153：补「AI 精翻」（原版导航第 14 项，`entry.js:133041`）。
      'ai-refined',
      'selection-translation',
      'mouse_hover',
      'translation-rules',
      'shortcuts',
      'import_export',
      // ⚠️ 2026-12-05 用户裁决：开发者设置页不复刻 ⇒ 已移除。
      'about',
    ])
  })
})

describe('Options 统一头部 + 区间分隔（v0.0.15 回归）', () => {
  it('无统领页头：原版顶栏是品牌名(规格 §1.1 不做)、无「设置」统领（v0.0.19）', () => {
    assert.ok(!HTML.includes('id="panel-title"'), '不应有可联动的 panel-title')
    assert.ok(!HTML.includes('class="topbar"'), '不应有自造的「设置」统领页头')
    assert.ok(HTML.includes('id="app-version"'), '版本号仍须可见（移入 sidebar-foot）')
  })

  it('首次/刷新定位落基本设置：禁用滚动恢复 + 无效 hash 回退 general（v0.0.30）', () => {
    const src = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    const fn = src.slice(
      src.indexOf('function applyHashRoute'),
      src.indexOf('function renderAppVersion'),
    )
    assert.ok(fn.includes("scrollRestoration = 'manual'"), '必须禁用浏览器滚动恢复')
    assert.ok(
      fn.includes("?? 'general'") || fn.includes(": 'general'"),
      '无 hash / 无效 hash 应回退 general（第一个菜单），不是停在上次的翻译服务',
    )
    assert.ok(fn.includes('window.scrollTo'), '用精确 scrollTo 定位，不用 smooth scrollIntoView')
    assert.ok(!fn.includes('scrollIntoView'), '不应再用 smooth scrollIntoView（配置回填后落点偏）')
    assert.ok(
      fn.includes('sidebar.scrollTo') || fn.includes('sidebar.scrollTop'),
      '侧栏也须回顶（第一项基本设置可见）',
    )
  })

  it('搜索框置顶侧栏（VS Code 风格），无顶部 sticky 横条（v0.0.31）', () => {
    // 搜索框在 .sidebar 内、侧栏最顶部；内容区不再有 sticky 遮挡 ⇒ 首次加载定位稳。
    const sidebarStart = HTML.indexOf('<aside class="sidebar">')
    const searchPos = HTML.indexOf('id="config-search-input"')
    const asideEnd = HTML.indexOf('</aside>')
    assert.ok(searchPos > sidebarStart && searchPos < asideEnd, '搜索框须在侧栏内')
    assert.ok(!HTML.includes('class="app-searchbar"'), '不应再有顶部 sticky 搜索横条')
  })

  it('侧栏可滚动且默认从顶部显示（v0.0.30：矮视口基本设置被裁）', () => {
    const css = readFileSync(new URL('../../src/styles/common.css', import.meta.url), 'utf8')
    const block = css.slice(css.indexOf('.sidebar {'), css.indexOf('}', css.indexOf('.sidebar {')))
    assert.ok(block.includes('overflow-y: auto'), '侧栏须 overflow-y:auto 以支持矮视口滚动')
  })

  it('general 分区标题与左侧导航同键：都是「基本设置」（原版 general 键 · v0.0.17）', () => {
    // 原版 locales.json zh-CN: general="基本设置"，左侧 pit()(L123844) 与
    // 右侧 defaultCase(L36389) 用同一个 t_1("general") ⇒ 两处文案必须一致。
    const source = JSON.parse(
      readFileSync(new URL('../../tools/i18n-source.json', import.meta.url), 'utf8'),
    )
    assert.equal(source['ui_1a0fdce8']?.zh, '基本设置', 'general 卡头文案应为基本设置')
  })

  it('基本设置不摆默认服务下拉（v1.35.4 对齐 · 2026-12-02）', () => {
    // ⚠️ 原版 v1.35.4「基本设置」的 `data-settings-target` 只有
    //   `general.target-language` → `general.interface-language` → `general.appearance`。
    //   用户指出「新插件比原插件多了翻译服务」⇒ 该下拉及其 more 哨兵已整组删除。
    assert.ok(!HTML.includes('id="s-service"'), '原版基本设置无默认服务下拉')
    const opts = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    assert.ok(!opts.includes('__more__'), 'more 哨兵已随下拉删除，不应残留')
    assert.ok(!opts.includes('function onServiceSelectChange'), '下拉处理器已删除')
  })

  it('目标语言是下拉且显示友好名（原版 defaultCase · v0.0.18）', () => {
    // 原版 y = v.find(T=>T.value===targetLanguage)?.label，显示「简体中文」而非代码。
    // 2026-11-25（D-028）：原版其实是**可搜索自定义下拉**（`RNe()`，
    // `options-entry-auto/entry.js:36945`）⇒ 断言挂载点存在（组件由
    // `src/ui/components/language-picker.ts` 渲染），不再是原生 `<select>`。
    assert.ok(
      /<div id="s-target"><\/div>/.test(HTML),
      '目标语言应是语言下拉的挂载点（由 language-picker 渲染）',
    )
    const opts = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    assert.ok(opts.includes('LANGUAGES'), '目标语言下拉应基于共享语言列表（含友好名）')
  })

  it('分区标题用醒目蓝色 var(--section-title)（用户明确要求 · v0.0.17）', () => {
    const css = readFileSync(new URL('../../src/styles/common.css', import.meta.url), 'utf8')
    assert.ok(css.includes('--section-title:'), '应有分区标题色变量')
    const block = css.slice(
      css.indexOf('.card-head h2 {'),
      css.indexOf('}', css.indexOf('.card-head h2 {')),
    )
    assert.ok(block.includes('var(--section-title'), 'card-head h2 应使用分区标题色')
    assert.ok(css.includes('forced-colors: active'), '应有强制颜色模式回退')
  })

  it('分区间有分隔线（11 条 = section 数 - 1）', () => {
    const dividers = [...HTML.matchAll(/class="section-divider"/g)].length
    assert.equal(dividers, 11, `应有 11 条区间分隔线，实际 ${dividers}`)
  })

  // ⚠️ v0.0.146：导入/导出页不再用 `.card-head`。
  //   原版该页每个分区是 `section.settings-v2-import-export-section > header`
  //   里放 `h2` + `p`（`options_v2/entry.js:118314-118325` 的 `aa()`），
  //   页根 `div.settings-v2-import-export-page` 下 5 个这样的 section
  //   （CSS 真值 `options-v2.css:1427-1432`）。
  //   旧断言「10 个 card-head」是 legacy 实现的契约，原版没有这个形态。
  it('除导入/导出外 10 个分区用 .card-head；导入/导出用原版 header>h2+p', () => {
    // v0.0.153：补 AI 精翻页（也走 .card-head）⇒ 9 → 10。
    // v0.0.154：补开发与调试页 ⇒ 10 → 11。
    // ⚠️ 2026-12-05 用户裁决：开发者设置页不复刻 ⇒ 11 → 10。
    const cardHeads = [...HTML.matchAll(/class="card-head"/g)].length
    assert.equal(cardHeads, 10, `应有 10 个 card-head，实际 ${cardHeads}`)
    const ieBlock = HTML.slice(
      HTML.indexOf('id="mt-import_export"'),
      HTML.indexOf('<hr class="section-divider" />', HTML.indexOf('id="mt-import_export"')),
    )
    assert.ok(!ieBlock.includes('class="card-head"'), '导入/导出不应有 card-head')
    const sections = [...ieBlock.matchAll(/class="settings-v2-import-export-section"/g)]
    // ⚠️ 2026-12-06（F-254）：4 → **3** 段。原版的 `account`（账户同步）段
    // 属 SPEC §3.2「登录与会员」排除项，已整块移除（它渲染了一个
    // 「登录后可使用账户配置同步」的说明块，但没有任何可操作控件 ——
    // 属「摆空壳分区」）。剩余：local / history / reset。
    assert.equal(sections.length, 3, `应有 3 个 section，实际 ${sections.length}`)
    assert.equal(
      [...ieBlock.matchAll(/<header>\s*<h2 /g)].length,
      3,
      '每个 section 应是 header > h2',
    )
  })

  it('快捷键页：标题不含「字幕」+ 末尾存在「指定翻译服务」段', () => {
    // D-218：新插件不支持视频字幕（SPEC §3.2）⇒ 原版标题「页面与字幕」改为
    // 「页面翻译」；并补齐原版末尾 `shortcuts.services` 段（添加按钮 + 空卡片）。
    const subtitleBlock = HTML.slice(
      HTML.indexOf('data-settings-target="shortcuts.page-subtitle"'),
      HTML.indexOf('data-settings-target="shortcuts.services"'),
    )
    const h2 = subtitleBlock.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1]?.trim()
    assert.equal(h2, '页面翻译')
    assert.ok(!HTML.includes('>页面与字幕<'), '页面不应再出现「页面与字幕」标题')
    assert.ok(HTML.includes('data-settings-target="shortcuts.services"'))
    assert.ok(HTML.includes('id="shortcuts-services-add"'))
    assert.ok(HTML.includes('id="shortcuts-services-card"'))
    const source = JSON.parse(
      readFileSync(new URL('../../tools/i18n-source.json', import.meta.url), 'utf8'),
    ) as Record<string, { zh?: string }>
    assert.equal(source['ui_24722b0e']?.zh, '页面翻译')
    assert.ok(source['ui_ae7b369d']?.zh === '指定翻译服务')
    assert.ok(source['ui_55068523']?.zh?.includes('为常用服务保留快捷切换入口'))
    assert.ok(source['ui_b246458f']?.zh === '暂无数据')
  })

  it('导入/导出页根不重复挂 settings-v2-import-export-page（否则 flex/gap 被 panel 覆盖）', () => {
    // 回归（D-217）：modern 外壳给 panel 根加 `settings-v2-import-export-page`；
    // 若 legacy `<section id="mt-import_export">` 也挂同名类，通用
    // `body.settings-v2-body .settings-v2-panel[data-section] > .card.section{display:block}`
    // 会压掉页根 `display:flex; gap:32` ⇒ 三段贴合、标题离上一节 0px。
    const ieOpen = HTML.match(/<section[^>]*id="mt-import_export"[^>]*>/)?.[0] ?? ''
    assert.ok(ieOpen, '应存在 #import_export 页根')
    assert.ok(!/settings-v2-import-export-page/.test(ieOpen), 'legacy 页根不应重复挂 page 类')
    const css = readFileSync(
      new URL('../../src/styles/options-modern.css', import.meta.url),
      'utf8',
    )
    assert.ok(
      css.includes('.settings-v2-panel.settings-v2-import-export-page'),
      'CSS 应让 panel 根按原版 flex 列 + gap32 布局',
    )
    assert.ok(
      css.includes('.settings-v2-import-export-history-drawer-body'),
      '应保留原版历史抽屉体样式（gap 16 / intro / empty 20px）',
    )
    assert.ok(
      css.includes('.settings-v2-import-export-preview-drawer') &&
        css.includes('.settings-v2-import-export-drawer-body'),
      '应保留原版预览抽屉 pre 铺满规则',
    )
  })

  it('服务数据仍经 services:list 提供给场景分配（下拉已删，链路保留）', () => {
    const opts = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    assert.ok(opts.includes("type: 'services:list'"), '服务列表仍需来自 services:list')
    assert.ok(opts.includes('function fillSceneServiceSelect'), '场景分配下拉应仍存在')
  })

  it('删除入口只在服务行（自定义表格不再重复）', () => {
    const opts = readFileSync(new URL('../../src/ui/options/index.ts', import.meta.url), 'utf8')
    // renderServiceList 的服务行加删除；renderCustomList 的 cRows 不再有 remove
    const customTable = opts.slice(
      opts.indexOf('function renderCustomList'),
      opts.indexOf('async function deleteCustom'),
    )
    assert.ok(!customTable.includes('deleteCustom('), '自定义表格不应再有删除按钮')
  })

  it('卡头文案 data-i18n 与 fallback 对齐（terms/shortcuts 旧错配键已修）', () => {
    // 回归：此前 terms 卡头 key=ui_3603b2c6("翻译偏好")、shortcuts key=
    // ui_0bb645ae("全部设置")，真浏览器下显示错文案。
    // ⚠️ 不要求 `data-i18n` 紧邻 `>`：v0.0.253 给 terms 卡头补了
    // `data-settings-target="terms.catalog"`（搜索索引需要），属性顺序因此变化。
    // 测试意图是「key 与文案对齐」，与属性次序无关。
    const termsMatch = HTML.match(/<h2[^>]*data-i18n="([a-z0-9_]+)"[^>]*>AI 术语库<\/h2>/)
    const shortcutsMatch = HTML.match(/<h2[^>]*data-i18n="([a-z0-9_]+)"[^>]*>快捷键<\/h2>/)
    assert.ok(termsMatch, 'terms 卡头应存在')
    assert.ok(shortcutsMatch, 'shortcuts 卡头应存在')
    assert.notEqual(termsMatch[1], 'ui_3603b2c6')
    assert.notEqual(shortcutsMatch[1], 'ui_0bb645ae')
    const source = JSON.parse(
      readFileSync(new URL('../../tools/i18n-source.json', import.meta.url), 'utf8'),
    )
    assert.equal(source[termsMatch[1]]?.zh, 'AI 术语库')
    assert.equal(source[shortcutsMatch[1]]?.zh, '快捷键')
  })
})
