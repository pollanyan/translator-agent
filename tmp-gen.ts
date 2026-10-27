import { readFileSync, writeFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from './src/content/scanner.ts'
import { userSettingsSchema } from './src/shared/schema/user-settings.ts'
import { buildWrapperClassList, buildInnerClassList, buildTargetWrapper } from './src/content/renderer.ts'

const rule = userSettingsSchema.parse({}).generalRule

/** 与 collect.ts 的 anchorPath 同格式：TAG:nth-child(k)，从 body 的子元素起算。 */
function anchorPath(el: Element): string {
  const parts: string[] = []
  let cur: Element | null = el
  while (cur && cur.tagName !== 'BODY') {
    const parent = cur.parentElement
    let index = 0
    if (parent) {
      for (const child of Array.from(parent.children)) {
        index += 1
        if (child === cur) break
      }
    }
    parts.unshift(cur.tagName + (index ? `:nth-child(${index})` : ''))
    cur = parent
  }
  return parts.join('>')
}

const out: Record<string, unknown> = {}
for (const file of ['edge-cases', 'rich', 'article']) {
  const html = readFileSync(`tests/comparison/fixtures/${file}.html`, 'utf8')
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  globalThis.document = dom.window.document as never
  globalThis.Node = dom.window.Node as never
  globalThis.Element = dom.window.Element as never
  const { paragraphs } = scanParagraphs({
    root: dom.window.document.body,
    blockMinWordCount: rule.blockMinWordCount,
    blockMinTextCount: rule.blockMinTextCount,
    paragraphMinTextCount: rule.paragraphMinTextCount,
    paragraphMinWordCount: rule.paragraphMinWordCount,
    excludeTags: rule.excludeTags,
    stayOriginalTags: rule.stayOriginalTags,
    inlineTags: rule.inlineTags,
    allBlockTags: rule.allBlockTags,
    excludeSelectors: rule.excludeSelectors,
    extraInlineSelectors: rule.extraInlineSelectors,
    extraBlockSelectors: rule.extraBlockSelectors,
  })
  const orig = JSON.parse(readFileSync(`/tmp/orig-${file}.html.json`, 'utf8'))
  out[file] = {
    expected: {
      paragraphCount: paragraphs.length,
      paragraphs: paragraphs.map((p) => ({
        sourceText: p.text,
        landingPath: anchorPath(p.container),
        kind: p.inline ? 'inline' : 'block',
        wrapperClasses: buildWrapperClassList({ inline: p.inline, translationClasses: rule.translationClasses }),
      })),
    },
    original: {
      paragraphCount: orig.paragraphs.length,
      paragraphs: orig.paragraphs.map((p: any) => ({
        sourceText: p.sourceText,
        landingPath: p.anchorPath,
        kind: p.kind,
      })),
    },
  }
  // 附加：wrapper/inner 类名常量与 DOM 校验
  console.log(file, 'ours', paragraphs.length, 'orig', orig.paragraphs.length)
  console.log('  wrapper classes sample:', JSON.stringify(buildWrapperClassList({ inline: false, translationClasses: rule.translationClasses })))
  console.log('  inner:', JSON.stringify(buildInnerClassList()))
  console.log('  target wrapper:', buildTargetWrapper({ targetWrapperTag: 'font', html: 'X', targetLanguage: 'zh-CN' }))
}
writeFileSync('/tmp/expected-draft.json', JSON.stringify(out, null, 2))
