import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
const html = readFileSync('/tmp/gh-para.html','utf8')
const dom = new JSDOM(`<body><div id="root">${html}</div></body>`)
globalThis.Node = dom.window.Node
globalThis.document = dom.window.document
const { scanParagraphs } = await import('/home/yanbaoliang/work/translator-agent/src/content/scanner.ts')
const { buildRichHtml } = await import('/home/yanbaoliang/work/translator-agent/src/content/rich-text.ts')
const { paragraphs } = scanParagraphs({
  root: dom.window.document.body,
  blockMinWordCount: 4, blockMinTextCount: 24,
  paragraphMinTextCount: 4, paragraphMinWordCount: 2,
  stayOriginalTags: ['CODE','TT','G-EMOJI','IMG','SUP','SUB'],
  excludeTags: [], stayOriginalSelectors: [],
  extraInlineSelectors: [], extraBlockSelectors: [],
  selectors: [], excludeSelectors: [],
  inlineTags: ['A','B','I','SPAN','IMG','CODE','SUP','SUB','STRONG','EM'],
  allBlockTags: ['BODY','P','DIV','LI','UL','OL','TABLE','TBODY','TR','TD','TH'],
})
for (const p of paragraphs) {
  console.log('TEXT:', JSON.stringify(p.text.slice(0,90)))
  console.log('CONT:', p.container.tagName, p.container.className)
  console.log('PARTS:', p.parts.map(x=>x.type==='text'?`T(${JSON.stringify(x.node.nodeValue.slice(0,25))})`:`E:${x.element.tagName}`).join(' '))
  const r = buildRichHtml({ parts: p.parts, container: p.container, delimiters: ['{','}'] })
  console.log('HTML:', JSON.stringify(r.html))
}
