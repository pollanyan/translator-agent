#!/usr/bin/env node
/**
 * 审计 `src/styles/options-modern.css` 里定义但**从未被引用**的 `settings-v2-*` 类。
 *
 * 为什么需要（F-219）：
 *   样式表从原版 `options-v2*.css` 搬运过来时，部分类对应的 DOM 结构**没有一起搬**
 *   （我方用 `settings-v2-panel` + `-webpage-page` 等另一套命名实现同样布局）。
 *   于是 CSS 里留下「原版 38 处在用、我方零引用」的规则。
 *
 * 这些规则**无害**（元素不存在 ⇒ 不生效），但会让后续审计误判
 * （以为「原版有、我方也有」）。本工具把它们列出来，明确「是死 CSS 而非已实现」。
 *
 * 用法：
 *   node tools/dead-css-audit.mjs
 *   node tools/dead-css-audit.mjs --strict   # 有新增死类时 exit 1（防继续堆积）
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(join(root, 'src', 'styles', 'options-modern.css'), 'utf8')
  // 去掉块注释：文档注释里引用的原版类名（如 `.settings-v2-positioned-popover`）
  // 不是本文件定义的规则，不能算“定义但未引用”。
  .replace(/\/\*[\s\S]*?\*\//g, '')

/** 收集所有 UI 源码（HTML + TS/TSX）。 */
function collectSrc(dir, out = '') {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      out += collectSrc(p)
    } else if (/\.(ts|html)$/.test(name)) {
      out += readFileSync(p, 'utf8')
    }
  }
  return out
}
const src = collectSrc(join(root, 'src', 'ui')) + collectSrc(join(root, 'public'))

const defined = [
  ...new Set([...css.matchAll(/\.(settings-v2-[a-z0-9-]+)/g)].map((m) => m[1])),
].sort()
/**
 * ⚠️ 2026-12-06（F-293）：`src.includes()` 静态匹配**看不见模板字符串拼接**的类名。
 *
 * 实测误报 23 个中的 7 个是 `settings-v2-<page>-page` 家族 —— 由
 * `src/ui/options-modern/index.ts:592` 的
 *   ``panel.classList.add(`settings-v2-${sectionId.replace(/_/g, '-')}-page`)``
 * 运行时生成，源码里**永远不会有**字面量 `settings-v2-general-page` 之类。
 * 2026-12-09（F-345）起生成处用 `PAGE_CLASS_ALIAS` 映射，
 * `mouse_hover → hover` / `selection_translation → selection`
 * ⇒ 字面量是 `settings-v2-hover-page` / `settings-v2-selection-page`。
 *
 * ⇒ 认这个模板：凡是 `*-page` 且前缀是个已知 section id 的，视为**在用**。
 *   其余仍按字面量判定（真死码照样报）。
 */
const SECTION_IDS = [
  'general',
  'mouse_hover',
  'selection_translation',
  'selection',
  'services',
  'ai',
  'ai_refined',
  'terms',
  'rules',
  'shortcuts',
  'import_export',
  'about',
  'floating',
  'manga',
  'input',
  'subtitle',
  'account',
  'developer',
]
const TEMPLATE_PAGE_CLASSES = new Set(
  SECTION_IDS.map((id) => `settings-v2-${id.replace(/_/g, '-')}-page`),
)

const dead = defined.filter(
  (c) =>
    !src.includes(c) &&
    // 模板拼接生成（`settings-v2-${sectionId}-page`）⇒ 在用，不是死码
    !TEMPLATE_PAGE_CLASSES.has(c),
)

console.log(`CSS 定义 ${defined.length} 个 settings-v2 类，其中 ${dead.length} 个零引用：`)
for (const c of dead) console.log('  .' + c)

/**
 * 已知死类：都是从原版 CSS 搬运、但 DOM 用另一套命名实现的。
 * 新增条目必须写明原因，否则 --strict 会失败。
 */
const KNOWN_DEAD = new Set([
  // ⚠️ 2026-12-05（F-219）：以下为**命名差异** —— 原版用这些类，我方用另一套
  // （规则表现已统一用 `.settings-v2-rule-table` / `.settings-v2-rule-input`，
  // 旧 `.rule-row` / `.rule-side-select` 也已无 DOM 引用）。
  // 保留 CSS 是为了将来对齐时有参照；不删是因为删了反而丢失原版样式真值。
  'settings-v2-rule-badge',
  'settings-v2-rule-host',
  'settings-v2-rule-row',
  'settings-v2-rule-side-select',
  'settings-v2-rules-heading',
  'settings-v2-rules-priority-list',
  'settings-v2-rules-table',
  'settings-v2-shortcut-add',
  'settings-v2-terms-extraction-title',
  'settings-v2-translation-style-drawer',
  'settings-v2-translation-style-drawer-body', // 原版样式抽屉 bodyClass；我方由面板内边距承担
  // 原版 CSS 也没有的（我方自造或已废弃）
  'settings-v2-action--primary',
  'settings-v2-ai-refined-hint',
  'settings-v2-about-cache-hint',
  'settings-v2-brand-logo',
  'settings-v2-rules-page', // 我方用 .settings-v2-panel[data-section="rules"]
  'settings-v2-shortcuts-page',
  'settings-v2-selection-page',
  'settings-v2-selection-translation-page',
  'settings-v2-terms-page',
  'settings-v2-mouse-hover-page',
  'settings-v2-install-app', // §3.2 下载 APP
  'settings-v2-sidebar-footer', // 侧边栏
  'settings-v2-floating-rule-summary', // 悬浮球 §3.2
  'settings-v2-input-setting-row', // 输入框翻译 §3.2
  'settings-v2-area-enable-card', // 圈选 §3.2
  'settings-v2-import-export-note', // 账号云同步/Pro 状态提示（§3.2 排除）
])

const newDead = dead.filter((c) => !KNOWN_DEAD.has(c))
if (newDead.length) {
  console.log(`\n⚠️ 新增未登记的死类 ${newDead.length} 个：`)
  for (const c of newDead) console.log('  .' + c)
  console.log('  删掉，或加进 KNOWN_DEAD 并写明原因。')
  if (process.argv.includes('--strict')) process.exit(1)
}
