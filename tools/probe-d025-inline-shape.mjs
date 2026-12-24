#!/usr/bin/env node
/**
 * D-025 形态判据逐样本验证探针（F-040 补录 / F-044，2026-11-16）。
 *
 * ## 要验证的假设
 *
 * 原版形态判据（`entry.js:18087-18099`）读的 `e.text` 是**段落对象的
 * `text` 字段**，由 `s2()` 赋值：`t.text = g`，而 `g = html || text`
 * （`entry.js:24065-24095`）⇒ **`e.text` 随段落形态而变**：
 * - 段落走**富文本形态** ⇒ `e.text` 是 `t1()` 产出的**富 HTML**（含标签）
 *   ⇒ 字符数条件（`<= blockMinTextCount = 24`）容易失败 ⇒ 判 **block**；
 * - 段落走**纯文本形态**（`t1()` 的 `html` 为空）⇒ `e.text` 是**短纯文本**
 *   ⇒ 三条件容易成立 ⇒ 判 **inline**。
 *
 * 本项目 `isInlineText(paragraph.text, …)` **固定用纯文本**
 * ⇒ 两种形态的段落都会判 inline ⇒ 与原版产生**两个方向的偏差**。
 *
 * ## 用法
 *
 * ```bash
 * node tools/probe-d025-inline-shape.mjs            # P2-C1
 * node tools/probe-d025-inline-shape.mjs --page=P3 --combo=C1
 * ```
 *
 * ## 实测结论（2026-11-16）
 *
 * | 页面 | 差异样本 | 「富 HTML 口径」能复现原版形态 |
 * |---|---|---|
 * | P2-C1 | 28 | **28/28** |
 * | P2-C2 | 26 | **26/26** |
 * | P3-C1 | 29 | 17/29 |
 * | P3-C2 | 31 | 17/31 |
 * | P4-C1 | 9 | 3/9 |
 * | P4-C2 | 8 | 2/8 |
 *
 * ⚠️ **上表已被后续实测部分修正**（见 `ALIGNMENT` F-044 补录（二次））：
 * 用**原版真实发送文本**（`tools/capture-original-network.mjs --page=p1snapshot`）
 * 逐条比对，「**去掉 `<cN>` 占位符后的纯文本**」口径复现原版形态
 * **95/97（98%）** ⇒ 形态判据的 `e.text` **不含占位符**。
 * 本探针的「富 HTML 口径」只在 P2 上 100% 命中，但全矩阵过度泛化
 * （P2-C1 85/185、P3-C1 96/187、P4-C1 240/377）⇒ **不成立**。
 * ⇒ 真正的偏差是「**我方 `paragraph.text` 只累计文本节点**，
 *   不含 stayOriginal 元素与非文本部件（如 `<img>` / `&nbsp;`）」，
 *   已定位到机制；逐段 `e.text` 仍需 P2 滚动后重抓才能 100% 验证。
 *
 * ⚠️ **本探针的边界**：
 * 1. **形态来源是快照的 `kind` 字段**（原版侧实测结果），不是探针算出来的；
 * 2. jsdom **无真实布局**，`innerText` 一律取 `textContent` ⇒
 *    `Vre()` 的「innerText 含换行」分支与 `innerText.length >= 500` 分支
 *    **无法在此复现**；
 * 3. 「该段落走哪种形态」需真实浏览器抓包才能逐段确定。
 *
 * ⇒ 结论是**部分定位**：机制链已由源码确认 + P1 侧 98% 实证；
 *    P2/P3/P4 的逐段 `e.text` 仍需真实浏览器抓包（**未完成**）。
 *
 * 复刻方案：`docs/delivery/DESIGN.md` §17.4（原文 `docs/process/archive/PLACEMENT-GC-REPLICA-PLAN.md` §5 第 4 问）。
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
const page = args.page ?? 'P2'
const combo = args.combo ?? 'C1'

const snapshotPath = join(root, 'tests', 'comparison', 'snapshots', `${page}.html`)
const resultsDir = join(root, 'tests', 'comparison', 'results', 'snapshot', 'edge')

const html = readFileSync(snapshotPath, 'utf8')
const dom = new JSDOM(html)
const doc = dom.window.document

const load = (side) =>
  JSON.parse(readFileSync(join(resultsDir, `${page}-${combo}.${side}.json`), 'utf8')).paragraphs ??
  []

const originalKinds = new Map(load('original').map((p) => [p.sourceText, p.kind]))
const oursKinds = new Map(load('ours').map((p) => [p.sourceText, p.kind]))
const diff = [...originalKinds.keys()].filter(
  (k) => oursKinds.has(k) && originalKinds.get(k) !== oursKinds.get(k),
)

/** 归一：NBSP / 实体 / 连续空白。 */
const norm = (s) =>
  s
    .replace(/\u00a0/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// `NodeFilter.SHOW_TEXT` = 4（jsdom 的 window.NodeFilter 未必挂全，用常量）
const walker = doc.createTreeWalker(doc.body, 4)
const textNodes = []
while (walker.nextNode()) textNodes.push(walker.currentNode)

/** 原版 `blockMinTextCount` / `blockMinWordCount` 出厂值（4 / 24）。 */
const BLOCK_MIN_TEXT_COUNT = 24
const BLOCK_MIN_WORD_COUNT = 4

/** 原版三条件（`entry.js:18090-18096`），按**纯文本**判定。 */
function inlineByPlainText(text) {
  const words = text.split(' ').length
  const lines = text.split('\n').length
  return words <= BLOCK_MIN_WORD_COUNT && text.length <= BLOCK_MIN_TEXT_COUNT && lines < 2
}

/**
 * 原版 `e.text` 对应的富 HTML：**按块拼接**的结果，不是整个祖先的 outerHTML。
 *
 * 原版 `t1()` 的 `html` = `Ure(richVariables, p, …)`，其中 `p` 来自
 * `Ore(i, commonAncestorContainer, o, …)`（`mK_2.js:18583`）：
 * `Ore()` 把 flatNodes 按**共同根下的直接子节点**分组，
 * 每组要么 `a += Vre(s, i)`（该组根元素的 **outerHTML**），
 * 要么 `a += l`（该组累计**纯文本**）。
 * ⇒ 富 HTML ≈ **若干个块元素的 outerHTML 拼接**，不含公共祖先自身的标签。
 *
 * 简化近似：取「文本节点上溯到公共祖先」路径上，**公共祖先的直接子节点**的
 * outerHTML 拼接（即去掉公共祖先最外层标签）。
 */
function upgradedContainer(node) {
  let el = node.parentElement
  if (!el) return null
  while (el.parentElement) {
    const own = norm(node.textContent ?? '')
    const parent = norm(el.textContent ?? '')
    if (own !== parent) break
    el = el.parentElement
  }
  return el
}

function blockHtmlOf(container) {
  const parent = container.parentElement
  if (!parent) return container.outerHTML ?? ''
  const kids = [...parent.children]
  const html = kids.map((k) => k.outerHTML ?? '').join('')
  return html.length ? html : (container.outerHTML ?? '')
}

const rows = []
let matched = 0
let richOver24 = 0
let plainLe24 = 0
let hypothesisHolds = 0

for (const src of diff) {
  const n = norm(src)
  // ① 完全相等的文本节点
  // ② 包含关系（快照里源文本可能被拆进多个节点，如 `<span>` + `<a>`）
  let node = textNodes.find((tn) => norm(tn.textContent ?? '') === n)
  if (!node) {
    const candidates = textNodes.filter((tn) => {
      const t = norm(tn.textContent ?? '')
      return t.length > 0 && (t.includes(n) || n.includes(t))
    })
    // 取最长的候选（最可能是承载整段的那个节点）
    candidates.sort((a, b) => norm(b.textContent ?? '').length - norm(a.textContent ?? '').length)
    node = candidates[0]
  }
  if (!node) {
    rows.push({ src, status: '未找到文本节点' })
    continue
  }
  matched++
  const container = upgradedContainer(node)
  if (!container) {
    rows.push({ src, status: '无父元素' })
    continue
  }
  const rich = blockHtmlOf(container)
  const plain = norm(container.textContent ?? '')
  // 原版口径：e.text = 富 HTML ⇒ 字符数条件用 rich.length
  // 本项目口径：纯文本 ⇒ 用 plain.length
  const originalInline = inlineByPlainText(rich) // 近似：富 HTML 参与三条件
  const originalKind = originalKinds.get(src)
  if (rich.length > BLOCK_MIN_TEXT_COUNT) richOver24++
  if (plain.length <= BLOCK_MIN_TEXT_COUNT) plainLe24++
  const predicted = originalInline ? 'inline' : 'block'
  if (predicted === originalKind) hypothesisHolds++
  rows.push({
    src,
    tag: container.tagName,
    richLen: rich.length,
    plainLen: plain.length,
    original: originalKind,
    ours: oursKinds.get(src),
    predicted,
    match: predicted === originalKind,
  })
}

console.log(`页面 ${page} · 组合 ${combo}`)
console.log(`形态差异样本 ${diff.length}，定位到文本节点 ${matched}`)
console.log(`  容器富 HTML 长度 > ${BLOCK_MIN_TEXT_COUNT}: ${richOver24}/${matched}`)
console.log(`  容器纯文本长度 <= ${BLOCK_MIN_TEXT_COUNT}: ${plainLe24}/${matched}`)
console.log(`  「富 HTML 口径」能复现原版形态的比例: ${hypothesisHolds}/${matched}`)
console.log('\n明细:')
for (const r of rows) console.log('  ', JSON.stringify(r))
console.log(
  '\n⚠️ 离线 jsdom 近似：无真实布局，`innerText` 一律取 `textContent`；' +
    '结论须再由真实浏览器抓包验证。',
)
