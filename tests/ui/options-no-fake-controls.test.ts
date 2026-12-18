/**
 * options 页「不摆假控件」门禁。
 *
 * 规则（2026-12-05 定案，源自 F-159 / F-208）：
 * 带 `id` 的**可点击控件**（`<button>` / `<input type=checkbox|radio>`），
 * 必须满足以下之一：
 *   ① 在 `src/ui/options/index.ts` 里被引用（有绑定）
 *   ② 有 `disabled` 属性（明确标注不可用）
 *   ③ 有 `hidden` 属性（隐藏的原生载体，用户看不到也点不到）
 *   ④ 属于已知的委托/框架托管控件（白名单）
 *   ⑤ id 由**前缀模板**动态拼出（如 `${prefix}rich` ⇒ `a-rich` / `cai-rich`）
 *
 * 否则就是「点了没反应」的假控件 —— 违反「不摆空壳」原则。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * 白名单：不靠 `index.ts` 直接引用，但仍是有绑定的控件。
 * - `.tab` 走 `setupTabs()` 的事件委托（按 `data-panel` 匹配）
 */
const DELEGATED = new Set([
  // tab 由 `document.querySelectorAll('.tab')` 统一绑定，不按 id 引用
  'tab-catalog',
  'tab-custom',
])

/**
 * 由前缀模板拼出的 id：`el<HTMLInputElement>(`${prefix}rich`)` 之类。
 * 字面量搜不到，但确实有绑定。
 */
const TEMPLATE_PREFIXED = [/^[a-z]+-rich$/]

function isTemplatePrefixed(id: string): boolean {
  return TEMPLATE_PREFIXED.some((re) => re.test(id))
}

/** 解析 options.html 里所有带 id 的可点击控件。 */
function collectClickableControls(
  html: string,
): { id: string; disabled: boolean; hidden: boolean }[] {
  const out: { id: string; disabled: boolean; hidden: boolean }[] = []
  const push = (attrs: string): void => {
    const id = /\bid="([^"]+)"/.exec(attrs)?.[1]
    if (!id) return
    out.push({
      id,
      disabled: /\bdisabled\b/.test(attrs),
      hidden: /\bhidden\b/.test(attrs),
    })
  }
  for (const m of html.matchAll(/<button\b([^>]*)>/g)) push(m[1])
  for (const m of html.matchAll(/<input\b([^>]*)>/g)) {
    const attrs = m[1]
    const type = /\btype="([^"]+)"/.exec(attrs)?.[1]
    if (type !== 'checkbox' && type !== 'radio') continue
    push(attrs)
  }
  return out
}

describe('options 页不摆假控件', () => {
  it('每个带 id 的可点击控件要么有绑定、要么已 disabled', () => {
    const html = readFileSync(join(root, 'public', 'options.html'), 'utf8')
    const ts = readFileSync(join(root, 'src', 'ui', 'options', 'index.ts'), 'utf8')
    const controls = collectClickableControls(html)
    assert.ok(controls.length > 30, `应解析到大量控件（实际 ${controls.length}）`)

    const offenders: string[] = []
    for (const { id, disabled, hidden } of controls) {
      if (disabled || hidden) continue
      if (DELEGATED.has(id) || isTemplatePrefixed(id)) continue
      if (ts.includes(`'${id}'`) || ts.includes(`"${id}"`)) continue
      offenders.push(id)
    }

    assert.deepEqual(
      offenders,
      [],
      `以下控件既无绑定也未禁用（点了没反应，属「假控件」）：\n  ${offenders.join('\n  ')}`,
    )
  })

  it('「智能提取术语」三控件已接通运行时（不再禁用）', () => {
    const html = readFileSync(join(root, 'public', 'options.html'), 'utf8')
    const content = readFileSync(join(root, 'src', 'content', 'index.ts'), 'utf8')
    const schema = readFileSync(join(root, 'src', 'shared', 'schema', 'user-settings.ts'), 'utf8')
    for (const id of [
      'p-terms-extraction',
      'p-terms-extraction-results',
      'p-terms-extraction-sites',
    ]) {
      const re = new RegExp(`<(?:button|input)\\b[^>]*\\bid="${id}"[^>]*>`, 's')
      const tag = re.exec(html)?.[0]
      assert.ok(tag, `应有 #${id}`)
      assert.ok(!/\bdisabled\b/.test(tag), `#${id} 不应再禁用（已接运行时）`)
    }
    // 消费端必须真实存在：提取链路 + 网站过滤 + 结果高亮开关。
    assert.match(content, /extractArticleTerms/)
    assert.match(content, /shouldExtractArticleTerms/)
    assert.match(content, /showArticleTerminologyExtractionResults/)
    assert.match(schema, /articleTerminologyMatches/)
  })
})
