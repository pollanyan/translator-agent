#!/usr/bin/env node
/**
 * 「导入 / 导出」页的**双侧**结构探针（原版 vs 我方）。
 *
 * 口径（skill `replica-page-parity-audit`）：
 * - 原版与复刻各起一个独立 Edge 实例（各自 `--user-data-dir`），各 dump 一次；
 * - 只查 DOM 会漏掉「合成器帧残留」⇒ 顺带截一张卡片图；
 * - **测量前必须等布局稳定**（字体 / 图片解码 / 动画结束）。
 *
 * 用法：
 *   node tools/probe-import-export.mjs            # 双侧对比 + 落盘
 *   node tools/probe-import-export.mjs original   # 只跑一侧
 *   node tools/probe-import-export.mjs ours
 *
 * 落盘：`tests/comparison/results/probe-import-export-<side>.json`
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

/** 原版 / 我方的扩展目录与设置页路径。 */
const SIDES = {
  original: {
    dir: resolve(root, 'recovery-v1.35.4-unpack/original-1354'),
    page: 'options-modern.html',
    // ⚠️ 原版导入/导出是**独立路由**（`options_v2.js` @1891428 的 `hash:"#import_export"`）。
    hash: '#import_export',
  },
  ours: { dir: resolve(root, 'dist'), page: 'options.html', hash: '#import_export' },
}

/** 取一行里的可见 input（排除 hidden）。 */
const ROW_INPUTS = `(row) => [...row.querySelectorAll('input')].map((x) => ({
  type: x.type,
  id: x.id || null,
  hidden: x.hidden,
  display: getComputedStyle(x).display,
  width: Math.round(x.getBoundingClientRect().width),
  ariaLabel: x.getAttribute('aria-label'),
}))`

async function probe(side) {
  const { dir, page, hash } = SIDES[side]
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: false,
    protocolTimeout: 120000,
    args: [
      '--no-sandbox',
      '--window-size=1400,1000',
      `--user-data-dir=/tmp/probe-ie-${side}-${Date.now()}`,
      `--disable-extensions-except=${dir}`,
      `--load-extension=${dir}`,
    ],
  })
  try {
    const target = await browser.waitForTarget(
      (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
      { timeout: 40000 },
    )
    const extId = new URL(target.url()).host
    const tab = await browser.newPage()
    await tab.setViewport({ width: 1400, height: 1000 })
    await tab.goto(`chrome-extension://${extId}/${page}${hash}`, { waitUntil: 'domcontentloaded' })
    await tab.waitForSelector('.settings-v2-shell', { timeout: 40000 }).catch(() => {})
    // ⚠️ 等布局稳定（字体 / 图片解码 / 动画）。
    await new Promise((r) => setTimeout(r, 7000))

    const data = await tab.evaluate((rowInputsSrc) => {
      const rowInputs = eval(rowInputsSrc)
      const row = (target) => document.querySelector(`[data-settings-target="${target}"]`) ?? null
      const describe = (target) => {
        const r = row(target)
        if (!r) return null
        return {
          target,
          inputs: rowInputs(r),
          buttons: [...r.querySelectorAll('button')].map((b) => b.textContent.trim()),
          strong: r.querySelector('strong')?.textContent?.trim() ?? null,
          small: r.querySelector('small')?.textContent?.trim() ?? null,
        }
      }
      const card = document.querySelector('.settings-v2-import-export-card')
      const switchInput = document.getElementById('ie-export-terms')
      return {
        exportRow: describe('import-export.export-file'),
        importRow: describe('import-export.import-file'),
        includeTermsRow: describe('import-export.include-terms'),
        // 「包含术语库」开关的默认态与 role
        includeTerms: switchInput
          ? {
              checked: switchInput.checked,
              role: switchInput.getAttribute('role'),
              ariaLabel: switchInput.getAttribute('aria-label'),
            }
          : null,
        // 全页的文件输入：必须是 **hidden**，且**不在行内**
        fileInputs: [...document.querySelectorAll('input[type="file"]')].map((x) => ({
          id: x.id || null,
          hidden: x.hidden,
          display: getComputedStyle(x).display,
          width: Math.round(x.getBoundingClientRect().width),
          accept: x.getAttribute('accept'),
          parentClass: x.parentElement?.className ?? null,
          insideCard: card ? card.contains(x) : null,
        })),
        cardBox: card
          ? (() => {
              const b = card.getBoundingClientRect()
              return { x: b.x, y: b.y, width: b.width, height: b.height }
            })()
          : null,
      }
    }, ROW_INPUTS)

    if (data.cardBox) {
      await tab.screenshot({ path: `/tmp/probe-ie-${side}.png`, clip: data.cardBox })
    }
    return data
  } finally {
    await browser.close()
  }
}

const only = process.argv[2]
const sides = only ? [only] : ['original', 'ours']
const out = {}
for (const side of sides) {
  out[side] = await probe(side)
  console.log(`\n=== ${side} ===`)
  console.log(JSON.stringify(out[side], null, 1))
}

const dir = resolve(root, 'tests/comparison/results')
mkdirSync(dir, { recursive: true })
for (const side of sides) {
  writeFileSync(
    resolve(dir, `probe-import-export-${side}.json`),
    JSON.stringify(out[side], null, 2),
    'utf8',
  )
}
console.log('\n✅ 已落盘 tests/comparison/results/probe-import-export-*.json')
