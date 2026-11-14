#!/usr/bin/env node
/**
 * 诊断：P1-C1 的稳定漏译 —— `<select><option>` 为什么我们扫不到、原版却能译。
 *
 * 背景（2026-11-05 Chrome 全量矩阵）：
 *   P1-C1 漏译 23 条**全是 `<select><option>`**（语言 / 主题 / 版本下拉），
 *   重采数字完全一致 ⇒ 稳定差异。我们侧只扫到 39 个 option、原版 60 个，
 *   差异在**扫描阶段**，不是观察器或渲染。
 *
 * 原版过滤链（tools/probe-hidden-blocks.mjs 头部引的 entry.js:544234）：
 * ```js
 * let X = Kd(j);                        // 计算样式（缓存在 j.immersiveTranslateComputedStyle）
 * j.immersiveTranslateComputedStyle = X;
 * if (xce(j, filterRule, stayOriginalSelectors, onIgnoreElement)) return FILTER_REJECT;
 * //   ↑ xce 里的 CN()：display === "none" || opacity === "0"
 * ```
 * 原版把样式**缓存在元素上**，`xce()` 与 `al()` 共用同一份；
 * 本项目 `isHiddenElement()` 每次实时 `getComputedStyle`。
 * 本探针打印各 `<select>` / `<option>` 的实际样式与祖先链，判断是不是
 * 「页面后来把下拉隐藏了，原版用的是缓存的旧样式」。
 *
 * 用法：
 *   node tools/probe-select-options.mjs
 *   node tools/probe-select-options.mjs --attach=http://[::1]:9222 --url=https://docs.python.org/3/tutorial/introduction.html
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const ATTACH = args.attach ?? 'http://[::1]:9222'
const URL_ = args.url ?? 'https://docs.python.org/3/tutorial/introduction.html'

const puppeteer = (await import('puppeteer-core')).default
// 直接交给 puppeteer 解析 browserURL：macOS 上 CDP 常绑在 IPv6 `[::1]`，
// 手写 fetch('/json/version') + webSocketDebuggerUrl 容易踩端口族不一致。
const browser = await puppeteer.connect({
  browserURL: ATTACH,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

const page = await browser.newPage()
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 5000))

const result = await page.evaluate(() => {
  // 与采集器一致的锚路径（tag:nth-child），便于直接和结果 JSON 对照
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
  const styleOf = (el) => {
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      display: cs.display,
      opacity: cs.opacity,
      visibility: cs.visibility,
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      hiddenSelf: cs.display === 'none' || cs.opacity === '0',
    }
  }
  const ancestorsHidden = (el) => {
    const out = []
    let node = el.parentElement
    while (node && node !== document.documentElement) {
      const s = styleOf(node)
      if (s.hiddenSelf)
        out.push(
          `${node.tagName.toLowerCase()}.${(node.className || '').toString().slice(0, 30)} ${s.display}/${s.opacity}`,
        )
      node = node.parentElement
    }
    return out
  }
  return Array.from(document.querySelectorAll('select')).map((sel, index) => ({
    index,
    cls: (sel.className || '').toString().slice(0, 60),
    id: sel.id,
    path: pathOf(sel),
    select: styleOf(sel),
    hiddenAncestors: ancestorsHidden(sel),
    optionCount: sel.options.length,
    firstOption: sel.options[0] ? styleOf(sel.options[0]) : null,
    firstText: sel.options[0]?.textContent?.trim().slice(0, 50) ?? '',
  }))
})

console.log(`页面: ${URL_}\n共 ${result.length} 个 <select>`)
for (const item of result) {
  console.log(
    `\n=== select#${item.index} id=${item.id} class="${item.cls}" options=${item.optionCount}`,
  )
  console.log(`  path   : ${item.path.slice(-140)}`)
  console.log(`  select : ${JSON.stringify(item.select)}`)
  console.log(
    `  option0: ${JSON.stringify(item.firstOption)}  text=${JSON.stringify(item.firstText)}`,
  )
  console.log(`  祖先链里隐藏的: ${JSON.stringify(item.hiddenAncestors)}`)
}
const skipped = result.filter(
  (x) =>
    x.select.hiddenSelf || x.hiddenAncestors.length > 0 || (x.firstOption?.hiddenSelf ?? false),
)
console.log(
  `\n结论：${skipped.length}/${result.length} 个 <select> 会被 isHiddenElement / 祖先隐藏判定跳过`,
)
console.log('  被跳过的 index:', skipped.map((x) => x.index).join(', ') || '无')

await page.close().catch(() => undefined)
await browser.disconnect().catch(() => undefined)
