import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { scanParagraphs } from './src/content/scanner.ts'
import { userSettingsSchema } from './src/shared/schema/user-settings.ts'

const rule = userSettingsSchema.parse({}).generalRule

function path(el: Element): string {
  const parts: string[] = []
  let cur: Element | null = el
  while (cur && cur.tagName !== 'BODY') {
    let seg = cur.tagName.toLowerCase()
    if (cur.id) seg += `#${cur.id}`
    else {
      const p = cur.parentElement
      if (p) {
        const idx = Array.from(p.children).indexOf(cur) + 1
        seg += `:nth-child(${idx})`
      }
    }
    parts.unshift(seg)
    cur = cur.parentElement
  }
  parts.unshift('body')
  return parts.join(' > ')
}

for (const file of ['edge-cases', 'rich']) {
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
    additionalExcludeSelectors: rule.additionalExcludeSelectors,
  } as never)
  console.log(`\n=== ${file} · ${paragraphs.length} 段`)
  for (const p of paragraphs) {
    console.log(JSON.stringify({ text: p.text, inline: p.inline, kind: p.kind, path: path(p.container) }))
  }
}
