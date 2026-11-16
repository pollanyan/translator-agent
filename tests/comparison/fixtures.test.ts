/**
 * 夹具页的**精确断言**（进 CI，不依赖浏览器与外网）。
 *
 * 口径：docs/process/COMPARISON.md §6、docs/delivery/DESIGN.md §12.1 / §12.3 / §12.4。
 *
 * 黄金样本 `tests/comparison/fixtures/expected.json` 由
 * `tests/comparison/fixtures/capture.ts` 从**原插件**（Immersive Translate v1.34.4）
 * 对同一批夹具页实采得到 —— 断言的是「我们与原版一致」，不是「我们自己一致」。
 *
 * 断言五项：
 * 1. **扫描级段落数** == 夹具页标注的 `data-expected-paragraphs`；
 * 2. 原版采到的每一段，我们都有**落点路径相同**的段落；
 * 3. 这些段的**行内/块级判定**与 **wrapper / inner / 块级容器类名**
 *    与原版**完全相等**（DESIGN §12.1 的契约）；
 * 4. 差额**恰好**是夹具页标了 `data-expected-translation="no"` 的段落
 *    （引擎返回的译文与原文相同 → 原版不产生译文元素）；
 * 5. `<pre>` / `<code>` 的内容**未被翻译**（原文保留、且不产生段落）。
 */

import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

import { scanParagraphs, type Paragraph } from '../../src/content/scanner.ts'
import { buildInnerClassList, buildWrapperClassList } from '../../src/content/renderer.ts'
import { isInlineByOriginalText, originalShapeText } from '../../src/content/rich-text.ts'
import { userSettingsSchema } from '../../src/shared/schema/user-settings.ts'

const here = dirname(fileURLToPath(import.meta.url))
const fixturesDir = join(here, 'fixtures')

interface GoldenItem {
  anchorPath: string
  wrapperClasses: string | null
  innerClasses: string
  boxClasses: string | null
  kind: 'inline' | 'block'
  translationText: string
  sourceText?: string
}

interface Golden {
  夹具: Record<string, { items: GoldenItem[] }>
}

let golden: Golden

beforeEach(async () => {
  golden = JSON.parse(await readFile(join(fixturesDir, 'expected.json'), 'utf8')) as Golden
})

/**
 * 与对比采集器同格式的落点路径（`TAG:nth-child(k)`，从 BODY 的子元素起算）。
 *
 * 证据：tests/comparison/collect.ts 的 `anchorPath()`。
 */
function anchorPath(element: Element): string {
  const parts: string[] = []
  let current: Element | null = element
  while (current && current.tagName !== 'BODY') {
    const parent: Element | null = current.parentElement
    let index = 0
    if (parent) {
      for (const child of Array.from(parent.children)) {
        index += 1
        if (child === current) break
      }
    }
    parts.unshift(current.tagName + (index ? `:nth-child(${index})` : ''))
    current = parent
  }
  return parts.join('>')
}

/** 载入夹具页并按默认规则扫描。 */
async function scanFixture(name: string) {
  const html = await readFile(join(fixturesDir, name), 'utf8')
  const dom = new JSDOM(html)
  globalThis.document = dom.window.document as never
  globalThis.Node = dom.window.Node as never
  globalThis.NodeFilter = dom.window.NodeFilter as never
  globalThis.Element = dom.window.Element as never
  globalThis.HTMLElement = dom.window.HTMLElement as never

  const rule = userSettingsSchema.parse({}).generalRule
  const { paragraphs } = scanParagraphs({
    root: dom.window.document.body,
    blockMinWordCount: rule.blockMinWordCount,
    blockMinTextCount: rule.blockMinTextCount,
    paragraphMinTextCount: rule.paragraphMinTextCount,
    paragraphMinWordCount: rule.paragraphMinWordCount,
    selectors: rule.selectors,
    excludeSelectors: rule.excludeSelectors,
    stayOriginalSelectors: rule.stayOriginalSelectors,
    extraInlineSelectors: rule.extraInlineSelectors,
    extraBlockSelectors: rule.extraBlockSelectors,
    excludeTags: rule.excludeTags,
    stayOriginalTags: rule.stayOriginalTags,
    inlineTags: rule.inlineTags,
    allBlockTags: rule.allBlockTags,
    paragraphFirstLetterFontSize: rule.paragraphFirstLetterFontSize,
  })
  const main = dom.window.document.querySelector('main')
  return {
    dom,
    paragraphs,
    rule,
    expectedCount: Number(main?.getAttribute('data-expected-paragraphs')),
  }
}

/** 按落点路径索引我们的段落。 */
function byPath(paragraphs: Paragraph[]): Map<string, Paragraph> {
  const map = new Map<string, Paragraph>()
  for (const paragraph of paragraphs) map.set(anchorPath(paragraph.container), paragraph)
  return map
}

for (const fixture of ['edge-cases.html', 'rich.html']) {
  describe(`夹具页 ${fixture}（COMPARISON §6）`, () => {
    it('扫描级段落数与夹具页标注完全相等', async () => {
      const { paragraphs, expectedCount } = await scanFixture(fixture)
      assert.equal(paragraphs.length, expectedCount, '扫描级段落数')
    })

    it('原版采到的每一段，我们都有落点路径相同的段落', async () => {
      const { paragraphs } = await scanFixture(fixture)
      const ours = byPath(paragraphs)
      for (const item of golden.夹具[fixture].items) {
        assert.ok(
          ours.has(item.anchorPath),
          `缺少落点 ${item.anchorPath}（原版有译文元素，我们没有）`,
        )
      }
    })

    it('行内/块级判定与译文类名和原版完全相等', async () => {
      const { paragraphs, rule } = await scanFixture(fixture)
      const ours = byPath(paragraphs)
      for (const item of golden.夹具[fixture].items) {
        const paragraph = ours.get(item.anchorPath)
        assert.ok(paragraph, `缺少落点 ${item.anchorPath}`)
        // ⚠️ **F-050（2026-11-16）**：形态判据的输入是原版 `t1()` 的 text 字段
        // （含 `<cN>` 变量占位符），不是扫描期的纯文本 ⇒ 这里按**渲染期口径**算。
        // 原版 `I9()`（`entry.js:18090-18096`）+ `buildRichText()` 的输出。
        const inline = isInlineByOriginalText(
          originalShapeText(paragraph.parts, []),
          rule.blockMinWordCount,
          rule.blockMinTextCount,
        )
        // 最外层 wrapper
        assert.equal(
          'notranslate immersive-translate-target-wrapper',
          item.wrapperClasses,
          '原版的最外层 wrapper 类名',
        )
        // 块级 / 行内容器
        assert.equal(
          buildWrapperClassList({
            inline,
            theme: rule.translationTheme,
            translationClasses: rule.translationClasses,
          }).join(' '),
          item.boxClasses,
          `${item.anchorPath} 的块级/行内容器类名`,
        )
        // 译文正文容器
        assert.equal(
          buildInnerClassList(rule.translationTheme).join(' '),
          item.innerClasses,
          `${item.anchorPath} 的译文正文容器类名`,
        )
        // 行内 / 块级判定
        assert.equal(inline ? 'inline' : 'block', item.kind, `${item.anchorPath} 的形态`)
      }
    })

    it('与原版的差额恰好是「译文与原文相同」的段落', async () => {
      const { dom, paragraphs } = await scanFixture(fixture)
      const goldenPaths = new Set(golden.夹具[fixture].items.map((item) => item.anchorPath))
      const ours = byPath(paragraphs)

      // 夹具页标注了「不产生译文元素」的段落
      const marked = new Set<string>()
      for (const element of Array.from(
        dom.window.document.querySelectorAll('[data-expected-translation="no"]'),
      )) {
        marked.add(anchorPath(element))
      }

      for (const [path, paragraph] of ours) {
        if (goldenPaths.has(path)) {
          assert.equal(marked.has(path), false, `${path} 既有原版译文元素又被标成无译文`)
          continue
        }
        assert.equal(
          marked.has(path),
          true,
          `${path} 在原版没有译文元素，但夹具页没标 data-expected-translation="no"`,
        )
        assert.ok(paragraph, path)
      }
      assert.equal(
        ours.size - goldenPaths.size,
        marked.size,
        '差额段数应等于标注的「无译文元素」段数',
      )
    })
  })
}

describe('夹具页 edge-cases.html：<pre> / <code> 不被翻译', () => {
  it('原文保留，且不产生段落', async () => {
    const { dom, paragraphs } = await scanFixture('edge-cases.html')
    const pre = dom.window.document.querySelector('pre')
    const code = dom.window.document.querySelector('pre code')
    assert.ok(pre, '夹具页应有 <pre>')
    assert.ok(code, '夹具页应有 <pre><code>')
    assert.equal(code.textContent, 'const shouldNotBeTranslated = true;')
    const inPre = paragraphs.filter((paragraph) =>
      paragraph.nodes.some((node) => pre.contains(node)),
    )
    assert.equal(inPre.length, 0, '<pre> 内的文本不应成段')
  })
})
