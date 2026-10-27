import { JSDOM } from 'jsdom'
import { scanParagraphs } from './src/content/scanner.ts'
import { userSettingsSchema } from './src/shared/schema/user-settings.ts'

const s = userSettingsSchema.parse({})
const rule = s.generalRule
const html = `<!doctype html><body><main id="main">
<p id="ec-math">Formula <math><mi>x</mi></math> end.</p>
<div class="math-block"><math><mi>alpha</mi><mo>+</mo><mi>beta</mi></math></div>
<pre id="ec-pre"><code>const x = 1;</code></pre>
<p id="ec-code">Text <code>inlineCode()</code> tail.</p>
</main></body>`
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
})
for (const p of paragraphs) {
  console.log(JSON.stringify({ id: p.id, text: p.text, inline: p.inline, kind: p.kind, container: p.container.tagName + '#' + p.container.id }))
}
