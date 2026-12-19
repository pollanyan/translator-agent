#!/usr/bin/env node
/**
 * 纯取证探针（**不修改任何产品代码**）：验证 F-049 落点接线后，
 * P2 的目标样本「Authority control databases」是否落到原版的 `<div>`。
 *
 * 原版快照黄金数据（`tests/comparison/results/snapshot/edge/P2-C1.original.json`）：
 *   anchorPath 尾部 = `…>TH:nth-child(1)>DIV:nth-child(2)`   ← 原版落点（= `zp()` 第三参）
 *   wrapperPath 尾部 = `…>TH:nth-child(1)>DIV:nth-child(2)>FONT:nth-child(2)>FONT:nth-child(1)`
 * 接线前我方落点 = `…>TH:nth-child(1)>DIV:nth-child(2)>A:nth-child(1)`（退到 `<a>`）。
 *
 * 用法：node tools/probe-f049-placement-sample.mjs
 */

import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

import { scanParagraphs } from '../src/content/scanner.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_CONFIG = join(
  ROOT,
  'recovery-v1.36.5-unpack',
  'original-1365',
  'default_config.content.json',
)
const cfg = JSON.parse(readFileSync(DEFAULT_CONFIG, 'utf8')).generalRule
const num = (key, fallback) => (typeof cfg[key] === 'number' ? cfg[key] : fallback)
const arr = (key) => (Array.isArray(cfg[key]) ? cfg[key] : [])

function anchorPath(el) {
  const parts = []
  let cur = el
  while (cur && cur !== document.body && cur.nodeType === 1) {
    const parent = cur.parentElement
    let index = 0
    if (parent) {
      for (const child of parent.children) {
        if (
          child.nodeType === 1 &&
          child.matches &&
          (child.matches('.immersive-translate-target-wrapper') ||
            child.matches(
              '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper',
            ) ||
            child.matches('mt-x, mt-para'))
        ) {
          continue
        }
        index += 1
        if (child === cur) break
      }
    }
    parts.unshift(cur.tagName + (index ? ':nth-child(' + index + ')' : ''))
    cur = parent
  }
  return parts.join('>')
}

const html = readFileSync(join(ROOT, 'tests/comparison/snapshots/P2.html'), 'utf8')
const dom = new JSDOM(html, { pretendToBeVisual: true })
globalThis.document = dom.window.document
globalThis.Node = dom.window.Node
globalThis.Element = dom.window.Element
globalThis.HTMLElement = dom.window.HTMLElement
globalThis.getComputedStyle = dom.window.getComputedStyle

const { paragraphs } = scanParagraphs({
  root: dom.window.document.body,
  blockMinWordCount: num('blockMinWordCount', 4),
  blockMinTextCount: num('blockMinTextCount', 24),
  paragraphMinTextCount: num('paragraphMinTextCount', 2),
  paragraphMinWordCount: num('paragraphMinWordCount', 1),
  allBlockTags: arr('allBlockTags').length ? arr('allBlockTags') : ['P', 'DIV'],
  stayOriginalTags: [...arr('stayOriginalTags'), ...arr('additionalStayOriginalTags')],
  stayOriginalSelectors: [
    ...arr('stayOriginalSelectors'),
    ...arr('additionalStayOriginalSelectors'),
  ],
  atomicBlockSelectors: arr('atomicBlockSelectors'),
  extraInlineSelectors: arr('extraInlineSelectors'),
  extraBlockSelectors: arr('extraBlockSelectors'),
  additionalInlineSelectors: arr('additionalInlineSelectors'),
  excludeTags: arr('excludeTags'),
  inlineTags: arr('inlineTags'),
  paragraphFirstLetterFontSize: num('paragraphFirstLetterFontSize', 0),
})

const TARGET = 'Authority control databases'
const original = JSON.parse(
  readFileSync(join(ROOT, 'tests/comparison/results/snapshot/edge/P2-C1.original.json'), 'utf8'),
)
const originalItem = (original.paragraphs ?? []).find((item) =>
  (item.sourceText ?? '').includes(TARGET),
)
console.log('原版 anchorPath 尾部 :', originalItem?.anchorPath?.slice(-46))
console.log('原版 wrapperPath尾部 :', originalItem?.wrapperPath?.slice(-46))
console.log()

let found = 0
for (const paragraph of paragraphs) {
  if (!(paragraph.text ?? '').includes(TARGET)) continue
  found += 1
  const path = anchorPath(paragraph.container)
  const expected = originalItem?.anchorPath ?? ''
  console.log(`[命中 ${found}] 我方落点尾部 : ${path.slice(-46)}`)
  console.log(`           期望落点尾部 : ${expected.slice(-46)}`)
  console.log(`           一致?        : ${path === expected ? '✅' : '❌'}`)
  console.log(`           部件构成     : ${paragraph.parts.length} 个`)
  for (const part of paragraph.parts) {
    console.log(
      `             - ${part.type === 'text' ? 'text' : 'element'} ${
        part.type === 'text'
          ? JSON.stringify((part.node.nodeValue ?? '').slice(0, 40))
          : `${part.element.tagName} ${JSON.stringify((part.element.textContent ?? '').slice(0, 30))}`
      }`,
    )
  }
}
if (found === 0) console.log('⚠️ 未在 P2 快照里找到该段落（jsdom 近似可能改变了切分）')
