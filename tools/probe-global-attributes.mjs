#!/usr/bin/env node
/**
 * 取证：原版 `initialSelectorGlobalAttributes` / `Q3()` 给哪些元素打
 * `default-translate="no"`，以及它们能否解释对比矩阵里的「多译」块。
 *
 * 背景（2026-11-06 逆向 ~/translator-agent-original-plugin/content_main.js）：
 *   generalRule.initialSelectorGlobalAttributes =
 *     { header, "footer:last-of-type", "nav:last-of-type", nav }
 *     → 全部带 default-translate: "no"
 *   generalRule.excludeSelectors = ["[default-translate]"]
 *   xce() → M9() → 命中 excludeSelectors ⇒ FILTER_REJECT 整棵子树跳过
 *   Q3() 在 F()/jp() 的遍历里对**每个**匹配元素当场打属性并排除。
 *
 * 本探针在真实页面上列出这些选择器的命中元素、DOM 路径，并检查
 * 我们多译的区域（P3 footer / P4 Notes+References / P1 页脚导航）
 * 是否落在会被打标记的祖先里。
 *
 * 用法：
 *   node tools/probe-global-attributes.mjs
 *   node tools/probe-global-attributes.mjs --url=https://... --needle=References
 */
import puppeteer from 'puppeteer-core'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)

const PAGES = args.url
  ? [{ id: 'CUSTOM', url: args.url, needle: args.needle ?? '' }]
  : [
      {
        id: 'P1',
        url: 'https://docs.python.org/3/tutorial/introduction.html',
        needle: 'footer',
      },
      {
        id: 'P3',
        url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction',
        needle: 'footer',
      },
      {
        id: 'P4',
        url: 'https://en.wikipedia.org/wiki/Translation',
        needle: 'References',
      },
    ]

const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run'],
  protocolTimeout: 60_000,
})

const INSPECT = () => {
  const pathOf = (el) => {
    const parts = []
    let node = el
    while (node && node.nodeType === 1 && node.tagName !== 'BODY' && node.tagName !== 'HTML') {
      const parent = node.parentElement
      const nth = parent ? Array.from(parent.children).indexOf(node) + 1 : 1
      parts.unshift(`${node.tagName}:nth-child(${nth})`)
      node = parent
    }
    return parts.join('>')
  }
  const describe = (el) => ({
    tag: el.tagName,
    id: el.id || '',
    cls: (el.className || '').toString().slice(0, 60),
    path: pathOf(el).slice(-150),
    text: (el.innerText || el.textContent || '').trim().slice(0, 60).replace(/\s+/g, ' '),
  })
  const selectors = ['header', 'footer:last-of-type', 'nav:last-of-type', 'nav']
  const matched = {}
  for (const sel of selectors) {
    let list
    try {
      list = Array.from(document.querySelectorAll(sel))
    } catch {
      list = []
    }
    matched[sel] = { count: list.length, first: list.slice(0, 3).map(describe) }
  }
  const alreadyMarked = Array.from(document.querySelectorAll('[default-translate]')).map(describe)

  // 目标区域：按文本找标题 / 容器，向上查祖先链里是否有会被打标记的元素
  const needle = document.documentElement.dataset.probeNeedle || ''
  let targets = []
  if (needle) {
    const candidates = Array.from(
      document.querySelectorAll('section, footer, nav, header, ol, div'),
    )
    targets = candidates
      .filter((el) => {
        const own = (el.innerText || el.textContent || '').trim()
        return own.includes(needle) && own.length < 20000
      })
      .slice(0, 4)
      .map((el) => {
        const chain = []
        let node = el
        while (node && node.nodeType === 1 && node.tagName !== 'HTML') {
          const wouldMark = selectors.some((sel) => {
            try {
              return node.matches(sel)
            } catch {
              return false
            }
          })
          chain.push({
            tag: node.tagName,
            wouldMark,
            marked: node.hasAttribute('default-translate'),
          })
          node = node.parentElement
        }
        return { ...describe(el), chain: chain.slice(0, 12) }
      })
  }
  return { matched, alreadyMarked, targets }
}

try {
  for (const page of PAGES) {
    const tab = await browser.newPage()
    try {
      await tab.goto(page.url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await new Promise((r) => setTimeout(r, 2500))
      await tab.evaluate((n) => {
        document.documentElement.dataset.probeNeedle = n
      }, page.needle)
      const out = await tab.evaluate(INSPECT)
      console.log(`\n========== ${page.id} ${page.url} ==========`)
      for (const [sel, info] of Object.entries(out.matched)) {
        console.log(`  ${sel}: ${info.count} 个`)
        for (const el of info.first) console.log(`    - ${el.tag}#${el.id}.${el.cls} | ${el.path}`)
      }
      console.log(`  页面上已有 [default-translate] 元素: ${out.alreadyMarked.length} 个`)
      for (const el of out.alreadyMarked.slice(0, 5))
        console.log(`    - ${el.tag}.${el.cls} | ${el.path}`)
      console.log(`  目标 "${page.needle}" 命中 ${out.targets.length} 个容器:`)
      for (const t of out.targets) {
        console.log(`    - ${t.tag}.${t.cls} | text=${JSON.stringify(t.text)}`)
        const marked = t.chain.filter((c) => c.wouldMark || c.marked)
        console.log(
          `      祖先链: ${t.chain.map((c) => (c.wouldMark ? `[${c.tag}]` : c.tag)).join(' > ')}`,
        )
        console.log(
          `      会被打标记的祖先: ${marked.length ? marked.map((c) => c.tag).join(', ') : '无'}`,
        )
      }
    } catch (e) {
      console.log(`  ❌ ${page.id}: ${e.message.slice(0, 140)}`)
    } finally {
      await tab.close().catch(() => undefined)
    }
  }
} finally {
  await browser.close().catch(() => undefined)
}
