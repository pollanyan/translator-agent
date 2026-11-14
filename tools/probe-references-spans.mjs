#!/usr/bin/env node
/**
 * 取证：P4 的 Notes/References `<ol><li>` 里，为什么原版不译
 * `SPAN:nth-child(2)` / `CITE`，我们却译了（D-019 多译主因）。
 *
 * 背景（2026-11-06 晚）：
 *   Edge P4-C1 多译 44 条，末级标签 SPAN 35 / CITE 8 / DIV 1，
 *   全在 `OL>LI>SPAN`。离线配对证明原版**没有这些文本的译文段落**
 *   （0/40 能在原版任意段落里找到源文本）⇒ 不是段落切分粒度，
 *   是范围/节点排除。P/A 的段数两侧完全相同（172/144）。
 *
 * 本探针在真实 P4 页面上打印这些节点的 computed style、rect、属性，
 * 并逐条判断是否命中原版 `F()` 过滤链可能的排除条件：
 *   - `CN()`：display:none / opacity:0
 *   - `hce/yce()`：`pce(w,h)`（又扁又窄）
 *   - `M9()`：excludeSelectors / excludeSelectorsRegexes
 *   - `stayOriginalSelectors` + 块级 → 整块跳过
 *   - `default-translate` 属性（原版 `DQe→Cce` 打的）
 *
 * 用法：node tools/probe-references-spans.mjs [--url=...]
 */
import puppeteer from 'puppeteer-core'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const URL_ = args.url ?? 'https://en.wikipedia.org/wiki/Translation'
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run'],
  protocolTimeout: 90_000,
})

try {
  const page = await browser.newPage()
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await new Promise((r) => setTimeout(r, 3500))

  const out = await page.evaluate(() => {
    // 原版 generalRule 里可能命中这些节点的排除选择器
    const EXCLUDE_SELECTORS = [
      '[default-translate]',
      '[translate=no]',
      '[contenteditable="true"]',
      '.notranslate',
      '.imt-notranslate',
      '.visuallyhidden',
      '.mw-cite-backlink',
      '.mw-editsection',
      '.reference-citations',
      '.reference-text',
      'sup.reference',
      'cite',
      'span.reference-text',
      '[aria-hidden=true]',
      'time',
      '.countdown',
    ]
    const STAY_ORIGINAL = [
      '.chemf',
      '.mwe-math-element',
      '[role=math]',
      '.nowrap',
      '.reference-citations',
      'code',
      'kbd',
      'sup',
      'sub',
    ]
    const pathOf = (el) => {
      const parts = []
      let n = el
      while (n && n.nodeType === 1 && n.tagName !== 'BODY' && n.tagName !== 'HTML') {
        const p = n.parentElement
        const nth = p ? Array.from(p.children).indexOf(n) + 1 : 1
        parts.unshift(`${n.tagName}:nth-child(${nth})`)
        n = p
      }
      return parts.join('>').slice(-120)
    }
    const describe = (el) => {
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      const hits = EXCLUDE_SELECTORS.filter((s) => {
        try {
          return el.matches(s)
        } catch {
          return false
        }
      })
      const stays = STAY_ORIGINAL.filter((s) => {
        try {
          return el.matches(s)
        } catch {
          return false
        }
      })
      const ancestors = []
      let n = el.parentElement
      while (n && n.nodeType === 1 && n.tagName !== 'BODY' && ancestors.length < 8) {
        const aHits = EXCLUDE_SELECTORS.filter((s) => {
          try {
            return n.matches(s)
          } catch {
            return false
          }
        })
        if (aHits.length || n.hasAttribute('default-translate')) {
          ancestors.push({
            tag: n.tagName,
            cls: (n.className || '').toString().slice(0, 30),
            hits: aHits,
          })
        }
        n = n.parentElement
      }
      return {
        tag: el.tagName,
        cls: (el.className || '').toString().slice(0, 45),
        id: el.id || '',
        display: cs.display,
        opacity: cs.opacity,
        visibility: cs.visibility,
        w: Math.round(r.width),
        h: Math.round(r.height),
        text: (el.innerText || el.textContent || '').trim().slice(0, 55).replace(/\s+/g, ' '),
        path: pathOf(el),
        hitExclude: hits,
        hitStay: stays,
        markedAncestors: ancestors,
      }
    }

    // 找 Notes / References 两个 section 里的 OL>LI>SPAN
    const sections = []
    for (const sel of ['#Notes', '#References', '#notes', '#references']) {
      const h = document.getElementById(sel.replace('#', ''))
      const sec = h?.closest('section')
      if (sec) sections.push({ name: sel, sec })
    }
    const samples = []
    for (const { name, sec } of sections.slice(0, 2)) {
      const spans = Array.from(sec.querySelectorAll('ol > li > span'))
      const cites = Array.from(sec.querySelectorAll('ol > li cite'))
      samples.push({
        section: name,
        liCount: sec.querySelectorAll('ol > li').length,
        spanCount: spans.length,
        citeCount: cites.length,
        spanSamples: spans.slice(0, 4).map(describe),
        citeSamples: cites.slice(0, 2).map(describe),
      })
    }
    return {
      pageHasSections: sections.length,
      bodyChildCount: document.body.children.length,
      samples,
      allMarked: document.querySelectorAll('[default-translate]').length,
      md: document.querySelector('ol.references')?.className ?? '',
    }
  })

  console.log('页面:', URL_)
  console.log('Notes/References section 数:', out.pageHasSections)
  console.log('body 直属子元素:', out.bodyChildCount)
  console.log('已带 [default-translate] 的元素:', out.allMarked)
  for (const s of out.samples) {
    console.log(
      `\n===== ${s.section}: li=${s.liCount} span=${s.spanCount} cite=${s.citeCount} =====`,
    )
    for (const [label, list] of [
      ['SPAN', s.spanSamples],
      ['CITE', s.citeSamples],
    ]) {
      for (const e of list) {
        console.log(
          `  ${label} .${e.cls}#${e.id} | display=${e.display} opacity=${e.opacity} vis=${e.visibility} rect=${e.w}x${e.h}`,
        )
        console.log(`    text=${JSON.stringify(e.text)}`)
        console.log(
          `    hitExclude=${JSON.stringify(e.hitExclude)} hitStay=${JSON.stringify(e.hitStay)}`,
        )
        console.log(`    markedAncestors=${JSON.stringify(e.markedAncestors)}`)
        console.log(`    path=${e.path}`)
      }
    }
  }
  await page.close().catch(() => undefined)
} catch (e) {
  console.log('❌ 探针失败:', e.message?.slice(0, 250) ?? e)
} finally {
  await browser.close().catch(() => undefined)
}
