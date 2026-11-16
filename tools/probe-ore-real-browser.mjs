#!/usr/bin/env node
/**
 * `Ore()` 分组等价探针 · **真实浏览器版**（F-044 补录，2026-11-16）。
 *
 * ## 与 jsdom 版（`probe-ore-shape.mjs`）的区别
 *
 * jsdom 无布局：`getComputedStyle().display` 恒为 `inline`、`innerText`
 * 恒等于 `textContent` ⇒ 段落边界与 `Vre()` 的降级分支都无法复现
 * （实测 P2-C1 只有 118/185，比纯文本口径 144/185 还差）。
 *
 * 本工具在**真实 Edge/Chrome** 里用 `page.setContent()` 加载固定快照
 * （离线、无插件介入、无页面漂移），拿真实布局信息跑逐字复刻的
 * `Ore()` 分组 ⇒ 逐段算出 `e.text` 的近似值，再用原版三条件复算形态，
 * 与快照里原版侧的 `kind` 字段对照。
 *
 * ## 用法
 *
 * ```bash
 * NO_SANDBOX=1 node tools/probe-ore-real-browser.mjs
 * NO_SANDBOX=1 node tools/probe-ore-real-browser.mjs --page=P2 --combo=C1
 * ```
 *
 * ## 判读
 *
 * - 「Ore 分组口径」命中率**高于**「纯文本口径」 ⇒ `Ore()` 分组是
 *   D-025 的机制 ⇒ F-039 落点接线可同时修好形态差异；
 * - 反之 ⇒ 形态差异另有原因，**不销账**。
 *
 * ⚠️ 本工具仍有一处近似：`stayOriginalSelectors` 的完整清单
 * （`stayOriginalTags` + 站点规则）在页面里无法拿到 ⇒
 * `flatNodes` 用「段落内的文本节点 + 内联元素节点」近似。
 */

import { readFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, v = 'true'] = a.slice(2).split('=')
      return [k, v]
    }),
)
const pages = args.page ? [args.page] : ['P1', 'P2', 'P3', 'P4']
const combos = args.combo ? [args.combo] : ['C1', 'C2']

const candidates = [
  '/usr/bin/microsoft-edge',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]
const executablePath = candidates.find(existsSync)
if (!executablePath) {
  console.error('未找到本机 Edge / Chrome')
  process.exit(2)
}
const noSandbox = process.env.NO_SANDBOX === '1'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    ...(noSandbox ? ['--no-sandbox'] : []),
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-extensions',
  ],
})

/** 浏览器内执行的探针函数（toString 后注入）。 */
function oreProbeInBrowser() {
  /** 原版 `m()`：去所有空白。 */
  const m = (s) => (s ?? '').replace(/\s+/g, '')
  /** 原版 `p()`：元素 innerText、文本节点 textContent。 */
  const p = (node) =>
    node.nodeType === 1 ? (node.innerText ?? node.textContent ?? '') : (node.textContent ?? '')

  /** 原版 `rFe()`：提升到 container 的直接子节点。 */
  const rFe = (container, node) => {
    if (!container || !container.contains(node)) return node
    let cur = node
    while (cur && cur.parentNode !== container) cur = cur.parentNode ?? undefined
    return cur
  }

  /** 原版 `nFe()`：末节点是其父的独子文本 + 一个紧邻兄弟元素 ⇒ 整段退回纯文本。 */
  const nFe = (container, last) => {
    if (!last || last.nodeType !== 3) return false
    const parent = last.parentElement
    const next = parent?.nextElementSibling
    if (!next || next.nodeType !== 1 || next.nextElementSibling) return false
    return container.contains(next)
  }

  /** 原版 `Bb()`：数学公式标签直接取 innerHTML。 */
  const Bb = (tag) => {
    const t = (tag ?? '').toLowerCase()
    return t.startsWith('mjx-') || t.includes('math') || t.startsWith('latex')
  }

  /**
   * 原版 `Vre()` 的可复现部分。真实浏览器里 `innerText` 精确，
   * 两条降级分支（含换行 / 长度 ≥ 500）都能复现。
   */
  const vre = (node) => {
    if (node.nodeType !== 1) {
      const r = (node.textContent ?? '').replace(/\n/g, ' ')
      if (((node.parentElement?.innerText ?? '').indexOf(r) || -1) >= 0) return r
    } else {
      if (Bb(node.tagName)) return node.innerHTML ?? ''
      const r =
        (node.innerText ?? '').indexOf('\n') < 0
          ? (node.outerHTML ?? '').replace(/\s+/gi, ' ')
          : (node.outerHTML ?? '').replace(/(<\/[a-zA-Z0-9]+>)(\n\s*)+</gi, '$1<')
      if ((node.innerText ?? '').length >= 500) {
        return (node.innerText ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      }
      return r
    }
    const parentText = node.parentElement?.innerText ?? ''
    if ((parentText.indexOf('\n') || -1) > 0) {
      return (node.textContent ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    }
    return (node.textContent ?? '')
      .replace(/\s+/gi, ' ')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  }

  /** 原版 `Ore()` 分组 → 返回每组的 `{root, html}` 与拼接串。 */
  const oreGroups = (container, flatNodes) => {
    const groups = []
    let root
    let acc = ''
    const flush = () => {
      if (!root) return
      const rootText = m(p(root))
      const accText = m(acc)
      groups.push({ root, html: rootText === accText ? vre(root) : acc })
    }
    for (const node of flatNodes) {
      const groupRoot = rFe(container, node)
      if (root && groupRoot !== root) {
        flush()
        root = groupRoot
        acc = p(node) || ''
        continue
      }
      root = groupRoot
      acc += p(node) || ''
    }
    flush()
    return groups
  }

  /** 原版三条件（blockMinWordCount=4 / blockMinTextCount=24）。 */
  const inlineByText = (text) => {
    const words = text.split(' ').length
    const lines = text.split('\n').length
    return words <= 4 && text.length <= 24 && lines < 2
  }

  /**
   * 段落边界近似：用快照 `kind` 记录对应的 sourceText，
   * 在 DOM 里找文本节点，取「最近的块级祖先」为 commonAncestorContainer。
   */
  const norm = (s) =>
    (s ?? '')
      .replace(/\u00a0/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

  const walker = document.createTreeWalker(document.body, 4)
  const allTextNodes = []
  while (walker.nextNode()) allTextNodes.push(walker.currentNode)

  const findNode = (src) => {
    const n = norm(src)
    let node = allTextNodes.find((tn) => norm(tn.textContent) === n)
    if (!node) {
      const c = allTextNodes.filter((tn) => {
        const t = norm(tn.textContent)
        return t.length > 0 && (t.includes(n) || n.includes(t))
      })
      c.sort((a, b) => norm(b.textContent).length - norm(a.textContent).length)
      node = c[0]
    }
    return node
  }

  /** 最近的块级祖先（真实 getComputedStyle）。 */
  const blockAncestor = (node) => {
    let el = node.nodeType === 1 ? node : node.parentElement
    while (el && el.parentElement) {
      const d = getComputedStyle(el).display
      const isInline = [
        'inline',
        'inline-block',
        'contents',
        'inline-flex',
        'inline-grid',
      ].includes(d)
      if (!isInline) return el
      el = el.parentElement
    }
    return el ?? document.body
  }

  return {
    m,
    p,
    rFe,
    nFe,
    vre,
    oreGroups,
    inlineByText,
    norm,
    findNode,
    blockAncestor,
    allTextNodes,
  }
}

try {
  for (const page of pages) {
    for (const combo of combos) {
      const snapshotPath = join(root, 'tests', 'comparison', 'snapshots', `${page}.html`)
      const resultsDir = join(root, 'tests', 'comparison', 'results', 'snapshot', 'edge')
      let original
      let ours
      let html
      try {
        html = readFileSync(snapshotPath, 'utf8')
        original = JSON.parse(
          readFileSync(join(resultsDir, `${page}-${combo}.original.json`), 'utf8'),
        ).paragraphs
        ours = JSON.parse(
          readFileSync(join(resultsDir, `${page}-${combo}.ours.json`), 'utf8'),
        ).paragraphs
      } catch (error) {
        console.log(`${page}-${combo}: 跳过（${error.message}）`)
        continue
      }

      const pageObj = await browser.newPage()
      await pageObj.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
      await pageObj.setContent(html, { waitUntil: 'domcontentloaded' })
      await new Promise((r) => setTimeout(r, 800))
      await pageObj.evaluate(oreProbeInBrowser)

      const om = new Map(original.map((x) => [x.sourceText, x.kind]))
      const um = new Map(ours.map((x) => [x.sourceText, x.kind]))
      const common = [...om.keys()].filter((k) => um.has(k))
      const diff = common.filter((k) => om.get(k) !== um.get(k))

      // 在浏览器内逐段算 Ore 分组与形态
      const payload = common.map((src) => ({ src, kind: om.get(src) }))
      const results = await pageObj.evaluate((items) => {
        // 重新构造探针 helper（evaluate 的函数不共享闭包）
        const m = (s) => (s ?? '').replace(/\s+/g, '')
        const p = (node) =>
          node.nodeType === 1
            ? (node.innerText ?? node.textContent ?? '')
            : (node.textContent ?? '')
        const rFe = (container, node) => {
          if (!container || !container.contains(node)) return node
          let cur = node
          while (cur && cur.parentNode !== container) cur = cur.parentNode ?? undefined
          return cur
        }
        const norm = (s) =>
          (s ?? '')
            .replace(/\u00a0/g, ' ')
            .replace(/&nbsp;/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        const walker = document.createTreeWalker(document.body, 4)
        const allTextNodes = []
        while (walker.nextNode()) allTextNodes.push(walker.currentNode)
        const findNode = (src) => {
          const n = norm(src)
          let node = allTextNodes.find((tn) => norm(tn.textContent) === n)
          if (!node) {
            const c = allTextNodes.filter((tn) => {
              const t = norm(tn.textContent)
              return t.length > 0 && (t.includes(n) || n.includes(t))
            })
            c.sort((a, b) => norm(b.textContent).length - norm(a.textContent).length)
            node = c[0]
          }
          return node
        }
        const blockAncestor = (node) => {
          let el = node.nodeType === 1 ? node : node.parentElement
          while (el && el.parentElement) {
            const d = getComputedStyle(el).display
            if (!['inline', 'inline-block', 'contents', 'inline-flex', 'inline-grid'].includes(d))
              return el
            el = el.parentElement
          }
          return el ?? document.body
        }

        return items.map(({ src, kind }) => {
          const node = findNode(src)
          if (!node) return { src, kind, status: '未找到文本节点' }
          const container = blockAncestor(node)
          // flatNodes 近似：公共祖先下、与该文本节点同「块」的文本节点 + 元素节点
          const flatNodes = []
          const w = document.createTreeWalker(container, 4 | 1)
          while (w.nextNode()) {
            const nd = w.currentNode
            if (nd === container) continue
            if (nd.parentNode !== container && nd.nodeType === 3) continue
            flatNodes.push(nd)
          }
          // Ore 分组
          const groups = []
          let root
          let acc = ''
          const flush = () => {
            if (!root) return
            groups.push(m(p(root)) === m(acc) ? (root.outerHTML ?? '') : acc)
          }
          for (const nd of flatNodes) {
            const gr = rFe(container, nd)
            if (root && gr !== root) {
              flush()
              root = gr
              acc = p(nd) || ''
              continue
            }
            root = gr
            acc += p(nd) || ''
          }
          flush()
          const oreText = groups.join('')
          const plainText = norm(node.textContent ?? '')
          const inline = (t) =>
            t.split(' ').length <= 4 && t.length <= 24 && t.split('\n').length < 2
          return {
            src: src.slice(0, 40),
            kind,
            oreLen: oreText.length,
            plainLen: plainText.length,
            orePred: inline(oreText) ? 'inline' : 'block',
            plainPred: inline(plainText) ? 'inline' : 'block',
          }
        })
      }, payload)

      const matched = results.filter((r) => r.orePred)
      const oreOk = matched.filter((r) => r.orePred === r.kind).length
      const plainOk = matched.filter((r) => r.plainPred === r.kind).length
      const diffSrc = new Set(diff)
      const diffRows = matched.filter(
        (r) => diffSrc.has(r.src) || diff.some((d) => d.startsWith(r.src)),
      )

      console.log(
        `${page}-${combo}: 定位 ${matched.length} | Ore 分组口径复现 ${oreOk} | 纯文本口径复现 ${plainOk} | 形态差异样本 ${diff.length}`,
      )
      for (const r of diffRows.slice(0, 8)) console.log('    ', JSON.stringify(r))
      await pageObj.close()
    }
  }
} finally {
  await browser.close()
}

console.log('\n⚠️ 真实浏览器 + 固定快照；flatNodes 中 stayOriginal 元素用「直接子节点」近似。')
