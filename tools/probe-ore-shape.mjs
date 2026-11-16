#!/usr/bin/env node
/**
 * 原版 `Ore()` 分组等价探针（F-044 补录 · 2026-11-16）。
 *
 * ## 为什么有这个探针
 *
 * D-025（译文 inline/block 形态两侧不同）与 F-039（落点口径）的取证
 * 最终收敛到同一个根因：**本项目没有原版 `Ore()` 的分组等价物**。
 *
 * 原版链路（`entry.js:17891` `t1()` → `mK_2.js:18583` `Ore()`）：
 *
 * ```
 * Ore(e=是否富文本, t=commonAncestorContainer, n=flatNodes, r=ignoreRichSelectors, i=ADD_TAGS)
 *   → 若 n.length <= 1            ⇒ ""        （单节点段落 ⇒ 纯文本形态）
 *   → 若 t.querySelector(ignore)  ⇒ ""        （命中忽略选择器 ⇒ 纯文本形态）
 *   → 若 nFe(t, n[n.length-1])    ⇒ ""
 *   → 否则：把 flatNodes 按「公共祖先的直接子节点」分组：
 *       每组首节点的根 = rFe(t, node)
 *       组内累计文本 l = Σ p(node)（元素取 innerText，文本取 textContent）
 *       f(): 若 m(p(根)) == m(l)  ⇒ a += Vre(根)   （该组根元素的 outerHTML）
 *             否则                ⇒ a += l         （该组累计纯文本）
 * ```
 *
 * `Ore()` 的输出 `a` 经 `Ure()` 占位符化后成为 `t1()` 的 `html` 字段；
 * `t1()` 的 `text` 字段 `f` 则是各部件文本的拼接。
 * `s2()` 取 `g = html || text` 赋给 `t.text` ⇒ **`e.text` 由此确定**
 * ⇒ 原版形态判据（`entry.js:18095`）的输入即由此而来。
 *
 * 本探针**逐字实现 `Ore()` 的分组逻辑**，输出每段的分组结果，
 * 用来回答：「按原版分组算出的 `e.text`，能否逐段复现原版的 inline/block？」
 *
 * ## 用法
 *
 * ```bash
 * node tools/probe-ore-shape.mjs                     # P1–P4 × C1/C2
 * node tools/probe-ore-shape.mjs --page=P2 --combo=C1
 * ```
 *
 * ## 判读
 *
 * - 「分组口径」命中率高 ⇒ F-039 接线可**同时**修好 D-025；
 * - 命中率低 ⇒ 形态差异另有原因，**不要据此宣布 D-025 已解决**。
 *
 * ## ⚠️ 实测局限（2026-11-16，务必先读）
 *
 * 本探针在 jsdom 下**无法可靠还原段落边界**，实测：
 *
 * | 页面 | Ore 分组口径复现原版 | 纯文本口径复现原版 |
 * |---|---|---|
 * | P2-C1 | 118/185 | **144/185** |
 *
 * ⇒ 「Ore 分组口径」**反而更差**。原因：**jsdom 无真实布局**
 * （`getComputedStyle().display` 恒为 `inline`）⇒
 * ① 块级判定失效 ⇒ 段落容器退化成**整个导航栏**（`Search` 的分组长度
 * 达 346 字符，而真实段落只有 6 个字符）；
 * ② `Vre()` 的「innerText 含换行」与「innerText.length >= 500」两个降级分支
 * 也无法复现。
 * ⇒ **离线复现 `Ore()` 分组需要真实布局**，jsdom 不具备条件。
 *
 * ⇒ 本探针的价值是：**把 `Ore()` 的分组算法逐字落成可执行代码**，
 *   供**真实浏览器**里跑（把 `innerText` / `display` 换成真实值）。
 *   当前 jsdom 下的数字**不代表结论**。
 *
 * ⇒ 正确的收口路径仍是「F-039 落点接线（`GC()` 口径）」——
 *   它顺带提供 flatNodes 等价物；形态差异是否随之收敛，
 *   须在真实浏览器重采后逐段核对。
 */

import { readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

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

/** 原版出厂阈值（`generalRule.blockMinWordCount` / `blockMinTextCount`）。 */
const BLOCK_MIN_WORD_COUNT = 4
const BLOCK_MIN_TEXT_COUNT = 24

/** 原版 `m()`：去掉所有空白后比较。 */
const m = (s) => (s ?? '').replace(/\s+/g, '')
/** 原版 `p()`：元素取 `innerText`，文本节点取 `textContent`。 */
const p = (node) =>
  node.nodeType === 1 ? (node.innerText ?? node.textContent ?? '') : (node.textContent ?? '')

/**
 * 原版 `rFe(e, t)`：把 `t` 提升到 `e` 的**直接子节点**。
 * `e.contains(t)` 为假时原样返回。
 */
function rFe(container, node) {
  if (!container.contains(node)) return node
  let cur = node
  while (cur && cur.parentNode !== container) {
    cur = cur.parentNode ?? undefined
  }
  return cur
}

/**
 * 原版 `nFe(e, t)`：最后一个节点是文本、其父元素恰有一个紧邻的兄弟元素
 * 且被容器包含 ⇒ 返回 true（`Ore()` 整段退回纯文本）。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 对照原版 `nFe` 的参考实现，供取证比对
function nFe(container, last) {
  if (!last || last.nodeType !== 3) return false
  const parent = last.parentElement
  const next = parent?.nextElementSibling
  if (!next || next.nodeType !== 1) return false
  if (next.nextElementSibling) return false
  return container.contains(next)
}

/**
 * 原版 `Vre(e)` 的**可复现部分**：
 * - 数学公式标签（`Bb`）⇒ 直接返回 innerHTML；
 * - 否则取 `outerHTML`（`innerText` 含换行 / 长度 ≥ 500 的降级分支
 *   在 jsdom 下无法复现，见文件头说明）。
 */
function vre(node) {
  if (node.nodeType !== 1) return node.textContent ?? ''
  const tag = (node.tagName ?? '').toLowerCase()
  if (tag.startsWith('mjx-') || tag.includes('math') || tag.startsWith('latex')) {
    return node.innerHTML ?? ''
  }
  return node.outerHTML ?? ''
}

/**
 * 原版 `Ore()` 的**分组**部分（不含 `ignoreRichSelectors` / `nFe` 早退，
 * 那两项按需传入）。
 *
 * @param container 公共祖先（`commonAncestorContainer`）
 * @param flatNodes 段落的所有扁平节点
 * @returns 每组的 `{ root, html }`；`html` 即该组在 `Ore()` 输出里的贡献
 */
function oreGroups(container, flatNodes) {
  const groups = []
  let root
  let acc = ''
  let all = ''
  const flush = () => {
    if (!root) return
    const rootText = m(p(root))
    const accText = m(acc)
    // 原版 f()：块文本 == 累计文本 ⇒ 发该根元素的 outerHTML；否则发纯文本
    groups.push({ root, html: rootText === accText ? vre(root) : acc })
  }
  for (const node of flatNodes) {
    const groupRoot = rFe(container, node)
    all += p(node)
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
  return { groups, all }
}

/** 原版形态判据的三条件（`entry.js:18090-18096`）。 */
function inlineByText(text) {
  const words = text.split(' ').length
  const lines = text.split('\n').length
  return words <= BLOCK_MIN_WORD_COUNT && text.length <= BLOCK_MIN_TEXT_COUNT && lines < 2
}

/** 文本节点升级（原版 `t1()` 的 `h = b`）：内容 == 父元素 textContent ⇒ 用父元素。 */
function upgradeTextNode(node) {
  const parent = node.parentElement
  if (!parent) return node
  if ((node.textContent ?? '') === (parent.textContent ?? '')) return parent
  return node
}

/**
 * 收集某段落的 flatNodes 近似。
 *
 * 原版 `flatNodes`（`entry.js:17511-17520`）= 该段落内的
 * **文本节点** + **stayOriginal 元素节点**（逐个 push）。
 * ⚠️ jsdom 无法知道哪些元素命中 stayOriginalSelectors
 * ⇒ 近似取「该段落的公共祖先的直接子节点」下的**全部文本节点**
 *   + **全部元素节点**（元素节点只在 stayOriginal 时才进 flatNodes，
 *   这里多算了 ⇒ 只会让分组更细、长度偏大，**偏保守**）。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 对照原版 flatNodes 的参考实现，供取证比对
function collectFlatNodes(container, textNode) {
  const upgraded = upgradeTextNode(textNode)
  const target = upgraded.nodeType === 1 ? upgraded : (upgraded.parentElement ?? upgraded)
  const childRoot = rFe(container, target) ?? container
  const scope = childRoot === target ? (target.parentElement ?? target) : childRoot
  const kids = []
  const walker = container.ownerDocument.createTreeWalker(scope, 4 | 1)
  while (walker.nextNode()) {
    const nd = walker.currentNode
    if (nd === scope) continue
    // 只收**直接**落在 scope 下的文本节点与元素节点
    if (nd.parentNode !== scope) continue
    kids.push(nd)
  }
  return { flatNodes: kids, childRoot: scope }
}

const pages = args.page ? [args.page] : ['P1', 'P2', 'P3', 'P4']
const combos = args.combo ? [args.combo] : ['C1', 'C2']

for (const page of pages) {
  for (const combo of combos) {
    const snapshotPath = join(root, 'tests', 'comparison', 'snapshots', `${page}.html`)
    const resultsDir = join(root, 'tests', 'comparison', 'results', 'snapshot', 'edge')
    let original
    let ours
    try {
      const dom = new JSDOM(readFileSync(snapshotPath, 'utf8'))
      const doc = dom.window.document
      original = JSON.parse(
        readFileSync(join(resultsDir, `${page}-${combo}.original.json`), 'utf8'),
      ).paragraphs
      ours = JSON.parse(
        readFileSync(join(resultsDir, `${page}-${combo}.ours.json`), 'utf8'),
      ).paragraphs
      const om = new Map(original.map((p) => [p.sourceText, p.kind]))
      const um = new Map(ours.map((p) => [p.sourceText, p.kind]))
      const common = [...om.keys()].filter((k) => um.has(k))

      const norm = (s) =>
        (s ?? '')
          .replace(/\u00a0/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()

      const walker = doc.createTreeWalker(doc.body, 4)
      const textNodes = []
      while (walker.nextNode()) textNodes.push(walker.currentNode)

      let matched = 0
      let oreOk = 0
      let plainOk = 0
      const rows = []
      for (const src of common) {
        let node = textNodes.find((tn) => norm(tn.textContent) === norm(src))
        if (!node) {
          const cands = textNodes.filter((tn) => {
            const t = norm(tn.textContent)
            return t.length > 0 && (t.includes(norm(src)) || norm(src).includes(t))
          })
          cands.sort((a, b) => norm(b.textContent).length - norm(a.textContent).length)
          node = cands[0]
        }
        if (!node) continue
        matched++
        const upgraded = upgradeTextNode(node)
        const upgradedEl = upgraded.nodeType === 1 ? upgraded : (upgraded.parentElement ?? upgraded)
        // 公共祖先 = 升级后节点的**块级祖先**（我方 `findBlockScope` 口径）：
        // 向上找到最近的块级元素即段落容器。
        let container = upgradedEl
        while (
          container.parentElement &&
          container.parentElement !== doc.body &&
          container.parentElement.tagName !== 'BODY'
        ) {
          const display = container.ownerDocument.defaultView
            ? container.ownerDocument.defaultView.getComputedStyle(container).display
            : ''
          const isBlock =
            display &&
            display !== 'inline' &&
            display !== 'inline-block' &&
            display !== 'contents' &&
            display !== 'inline-flex' &&
            display !== 'inline-grid'
          if (isBlock) break
          container = container.parentElement
        }
        // 段落成员 = **同一 scope 下、属于该段落的连续文本节点**。
        // 原版是扫描时按 scope 聚合的（`scanner.ts` 的 `lastByScope`）；
        // 这里用「与目标文本**相邻**（前后不隔别的文本节点）」来界定，
        // 避免把整个 scope 的文本都算进来。
        const scope = rFe(container, upgradedEl) ?? container
        const scopeTexts = []
        const sw = container.ownerDocument.createTreeWalker(scope, 4)
        while (sw.nextNode()) scopeTexts.push(sw.currentNode)
        const idx = scopeTexts.findIndex((tn) => tn === node)
        const flatNodes = []
        if (idx >= 0) {
          // 向前收集：连续的、属于同一「块」的文本节点
          for (let i = idx; i >= 0; i -= 1) {
            const tn = scopeTexts[i]
            const parent = tn.parentElement
            if (!parent || parent === scope) {
              flatNodes.unshift(tn)
              break
            }
            // 该文本节点是 scope 的直接子文本 ⇒ 段落边界
            flatNodes.unshift(tn)
            break
          }
          // 向后收集：紧邻的、直到遇到「另一个块的第一个文本」
          for (let i = idx + 1; i < scopeTexts.length; i += 1) {
            const tn = scopeTexts[i]
            const parent = tn.parentElement
            if (!parent) break
            if (parent !== scopeTexts[idx].parentElement) {
              // 换父元素 ⇒ 可能是新段落；仅当同一「块根」时继续
              const rootA = scopeTexts[idx].parentElement
              const rootB = parent
              if (rootA && rootB && rootA.contains(rootB)) flatNodes.push(tn)
              else break
            } else {
              flatNodes.push(tn)
            }
          }
        } else {
          flatNodes.push(node)
        }
        const { groups } = oreGroups(container, flatNodes)
        // 原版 t1() 的 text 字段 = 各部件文本拼接（变量部件用占位符）；
        // 这里用「分组后的纯文本贡献」近似（跳过变量占位符细节）。
        const oreText = groups.map((g) => g.html).join('')
        const plainText = norm(node.textContent ?? '')
        const orePred = inlineByText(oreText) ? 'inline' : 'block'
        const plainPred = inlineByText(plainText) ? 'inline' : 'block'
        const kind = om.get(src)
        if (orePred === kind) oreOk++
        if (plainPred === kind) plainOk++
        if (orePred !== kind)
          rows.push({ src: src.slice(0, 40), kind, orePred, len: oreText.length })
      }
      console.log(
        `${page}-${combo}: 定位 ${matched} | Ore 分组口径复现 ${oreOk} | 纯文本口径复现 ${plainOk}`,
      )
      for (const r of rows.slice(0, 5)) console.log('    ', JSON.stringify(r))
    } catch (error) {
      console.log(`${page}-${combo}: 跳过（${error.message}）`)
    }
  }
}

console.log(
  '\n⚠️ 离线 jsdom 近似：`innerText` 一律取 `textContent`，' + '`Vre()` 的两个降级分支未复现。',
)
