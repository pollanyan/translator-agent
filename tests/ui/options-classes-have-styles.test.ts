/**
 * 「HTML 用到的类必须有样式」门禁。
 *
 * 背景（F-218）：审计发现 5 个 `settings-v2-*` 类在 `public/options.html` 里被使用，
 * 但 CSS 里**没有任何规则** ⇒ 元素完全没有样式：
 *   - `.settings-v2-selection-switch` —— 划词页的开关（不是开关样子）
 *   - `.settings-v2-selection-action` —— 行尾动作位
 *   - `.settings-v2-service-card` —— 翻译服务卡（无边框/圆角/内边距）
 *   - `.settings-v2-translation-service-setting` —— 服务设置段
 *   - `.settings-v2-hover-custom-actions` —— 悬停自定义键按钮行
 *
 * 修完后加此门禁：`settings-v2-*` 类只要在 HTML 里用了，CSS 里就得有规则，
 * 或者显式列进 KNOWN_UNSTYLED（例如纯语义标记、由原版 CSS 继承）。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * 允许「在 HTML 里出现但不需要专门 CSS 规则」的类。
 * 每条都要写理由 —— 否则门禁会被当噪音忽略（F-208 的教训）。
 */
const KNOWN_UNSTYLED = new Map([
  // 纯语义标记：仅用于 JS 查询 / 测试选择器，视觉由父级或通用 `.settings-v2-status` 提供
  ['settings-v2-import-export-status', '视觉沿用 .settings-v2-status'],
  ['settings-v2-import-export-history', '容器，子元素自带样式'],
  ['settings-v2-scene-service', '容器，复用 .settings-v2-service-card'],
  // 原版 `options_v2.js` 有 `privacy-row` 但原版 CSS 也无规则（纯语义标记）
  ['settings-v2-about-privacy-row', '原版 CSS 亦无规则（纯语义标记）'],
  // 我方自造的修饰类：与 `.settings-v2-action--regular` 一起使用，
  // 视觉完全由后者 + `.settings-v2-action` 提供
  ['settings-v2-action--neutral', '视觉由 .settings-v2-action--regular 提供'],
  // 以下容器类**原版 CSS 也无专门规则**（我方自造，或纯标记）；视觉由子元素提供。
  ['settings-v2-hover-card', '原版 CSS 无此规则（容器）'],
  ['settings-v2-import-export-advanced-card', '原版 CSS 无此规则（容器）'],
  ['settings-v2-selection-card', '原版 CSS 无此规则（容器）'],
  ['settings-v2-rule-table', '原版 CSS 无此规则（容器）'],
  ['settings-v2-import-export-history-drawer', '是 .settings-v2-drawer 的修饰类，样式由基类提供'],
  ['settings-v2-import-export-preview-drawer', '同上'],
  // 隐藏的原生载体（`hidden` 属性），仅作 id 锚点保持兼容，无视觉需求
  ['settings-v2-signature-keep', 'hidden 原生载体，无视觉需求'],
])

function classesInHtml(html: string): Set<string> {
  const out = new Set<string>()
  for (const m of html.matchAll(/class="([^"]*)"/g)) {
    for (const c of m[1].split(/\s+/)) {
      if (c.startsWith('settings-v2-')) out.add(c)
    }
  }
  return out
}

describe('HTML 用到的 settings-v2 类必须有 CSS 规则', () => {
  it('没有「用了但没样式」的类', () => {
    const html = readFileSync(join(root, 'public', 'options.html'), 'utf8')
    const css =
      readFileSync(join(root, 'src', 'styles', 'options-modern.css'), 'utf8') +
      readFileSync(join(root, 'src', 'styles', 'common.css'), 'utf8')

    const used = classesInHtml(html)
    const offenders: string[] = []
    for (const c of used) {
      if (KNOWN_UNSTYLED.has(c)) continue
      // 精确匹配 `.class` 后接 `{`、空格、逗号、伪类或组合符
      const re = new RegExp(`\\.${c.replace(/-/g, '\\-')}(?![\\w-])`)
      if (!re.test(css)) offenders.push(c)
    }
    assert.deepEqual(
      offenders,
      [],
      `以下类在 HTML 里用了但 CSS 无规则（元素会没样式）：\n  ${offenders
        .sort()
        .map((c) => `.${c}`)
        .join('\n  ')}\n若确实不需要样式，请加进 KNOWN_UNSTYLED 并写明理由。`,
    )
  })
})
