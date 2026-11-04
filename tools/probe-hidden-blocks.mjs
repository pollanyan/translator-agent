#!/usr/bin/env node
/**
 * 诊断：**原版为什么跳过某些块**（D-019「多译」的一线定位）。
 *
 * 原版扫描器的过滤链（`recovery/wakaru-unpack/content_main/entry.js:544234` 附近）：
 * ```js
 * let X = Kd(j);                        // 计算样式（缓存在 j.immersiveTranslateComputedStyle）
 * j.immersiveTranslateComputedStyle = X;
 * if (xce(j, filterRule, stayOriginalSelectors, onIgnoreElement)) return FILTER_REJECT;
 * //   ↑ xce：M9 排除 / IFRAME / **隐藏元素（display:none 或 opacity:0）**
 * let q = al(j, {...}, X || null);        // 是否块级
 * j.immersiveTranslateIsBlock = q;
 * if (Sr(j, stayOriginalSelectors) && q) return FILTER_REJECT;   // 保留原文 且 块级 → 跳过
 * ```
 *
 * 本探针查「我们多译、但原版不译」的块，逐个打印：
 *   - 自身的计算样式（display / opacity / visibility）；
 *   - 祖先链上有没有 `display:none` / `opacity:0` 的；
 *   - 是否命中 `stayOriginalSelectors`（generalRule 31 条 + 站点规则）。
 *
 * 用法：node tools/probe-hidden-blocks.mjs [--url=...] [--selectors=...]
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const ATTACH = args.attach ?? 'http://127.0.0.1:9222'
const URL_ = args.url ?? 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction'
/** 要查的选择器（逗号分隔）。 */
const SELECTORS = (args.selectors ?? '.article-footer,section.article-footer').split(',')

const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch(`${ATTACH}/json/version`)).json()
const browser = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

const page = await browser.newPage()
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 5000))

const result = await page.evaluate((selectors) => {
  const STAY = [
    'span.katex', '.math-block', '.MathJax_Preview', '.MathJax_Display', '.math-container',
    '.MathJax', '.MathJax_SVG', 'math-renderer', '[aria-labelledby^="MathJax-SVG"]',
    '.mwe-math-element', 'em[translate=no]', 'code[translate=no]', 'a[translate=no]',
    'b[translate=no]', 'span.math.inline', 'span.math.display', '.ltx_Math', '.mathjax-block',
    '.MathJax_CHTML', 'kbd', 'span.pretex-inline', 'span.math-inline', '.reference-citations',
    '.code', "[data-test='json-editor']", '.jp-CodeMirrorEditor', 'cds-code-snippet',
    '.interactive-markdown__code', 'span.variable[translate=no]', '#ace-editor',
    'table.processedcode',
  ]
  const hidden = (el) => {
    const cs = getComputedStyle(el)
    return cs.display === 'none' || cs.opacity === '0'
  }
  const out = []
  for (const sel of selectors) {
    for (const el of document.querySelectorAll(sel)) {
      const chain = []
      let node = el
      while (node && node !== document.documentElement) {
        const cs = getComputedStyle(node)
        chain.push({
          tag: node.tagName.toLowerCase(),
          cls: (node.className || '').toString().slice(0, 60),
          display: cs.display,
          opacity: cs.opacity,
          visibility: cs.visibility,
          hidden: cs.display === 'none' || cs.opacity === '0',
        })
        node = node.parentElement
      }
      out.push({
        selector: sel,
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 80),
        text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120),
        matchesStayOriginal: STAY.some((s) => {
          try {
            return el.matches(s)
          } catch {
            return false
          }
        }),
        chain,
      })
    }
  }
  return out
}, SELECTORS)

for (const item of result) {
  console.log(`\n=== ${item.selector} → <${item.tag} class="${item.cls}">`)
  console.log(`  文本: ${JSON.stringify(item.text)}`)
  console.log(`  命中 stayOriginalSelectors: ${item.matchesStayOriginal}`)
  console.log('  祖先链（自身在上）：')
  for (const c of item.chain) {
    console.log(
      `    ${c.hidden ? '✖隐藏' : '  可见 '} <${c.tag} class="${c.cls}"> display=${c.display} opacity=${c.opacity} visibility=${c.visibility}`,
    )
  }
}

await page.close().catch(() => undefined)
await browser.disconnect().catch(() => undefined)
