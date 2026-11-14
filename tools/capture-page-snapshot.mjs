#!/usr/bin/env node
/**
 * 生成「页面稳定化」用的 DOM 快照（采集器 `--snapshot` 模式的输入）。
 *
 * 背景（F-032/F-034）：对比矩阵两侧分别在不同时刻访问真实站点，
 * 维基当天横幅、cookie 弹窗、动态导航等会让 DOM 不对称，
 * 使「多译/漏译」指标失去可比性（P4-C1 曾出现 58/91 段被判页面差异）。
 *
 * 做法：**不装任何插件**的浏览器加载目标 URL，等页面稳定后保存
 * `document.documentElement.outerHTML`。采集器随后用 CDP 把主文档响应
 * 替换成这份 HTML —— URL / hostname 保持不变（站点规则照常匹配），
 * 但两侧拿到的是逐字节相同的 DOM。页面脚本由采集器在网络层拦掉，
 * 避免快照之上再跑一遍动态脚本。
 *
 * 用法：
 *   node tools/capture-page-snapshot.mjs --page=P4
 *   node tools/capture-page-snapshot.mjs --url=https://... --out=xxx.html
 *
 * 环境变量：NO_SANDBOX=1 给 Chrome 传 --no-sandbox（本机沙箱不可用）。
 */

import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const snapshotDir = join(root, 'tests', 'comparison', 'snapshots')

const PAGES = {
  P1: 'https://docs.python.org/3/tutorial/introduction.html',
  P2: 'https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2',
  P3: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction',
  P4: 'https://en.wikipedia.org/wiki/Translation',
}

const argv = process.argv.slice(2)
const arg = (name, fallback) =>
  argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const pageId = arg('page', '')
const all = argv.includes('--all')
const url = arg('url', PAGES[pageId] ?? '')
const out = arg('out', join(snapshotDir, `${pageId || 'custom'}.html`))
if (!all && !url) {
  console.error('用法：--all | --page=P1|P2|P3|P4 | --url=<https://...>')
  process.exit(2)
}
/** `[[页面 id, URL, 输出路径], ...]`。 */
const targets = all
  ? Object.entries(PAGES).map(([id, pageUrl]) => [id, pageUrl, join(snapshotDir, `${id}.html`)])
  : [[pageId || 'custom', url, out]]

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
    // 不加载任何扩展：快照必须是「插件未介入」的原始 DOM
    '--disable-extensions',
  ],
})

try {
  for (const [id, targetUrl, targetOut] of targets) {
    console.log(`[snapshot] 开始 ${id} ← ${targetUrl}`)
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    // 让页面自己的动态脚本跑完（横幅 / 懒加载 / 导航），快照取「最终态」
    await new Promise((r) => setTimeout(r, 5000))
    await page.evaluate(async () => {
      // 滚一遍触发懒加载，再回顶
      const step = Math.max(200, Math.floor(window.innerHeight * 0.8))
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 120))
      }
      window.scrollTo(0, 0)
    })
    await new Promise((r) => setTimeout(r, 2000))
    // 快照是「脚本跑完后的最终 DOM」：剥掉 <script>（含 inline），
    // 否则回放时脚本会在快照之上再插一遍动态内容，反而制造不对称。
    const html = await page.evaluate(() => {
      const clone = document.documentElement.cloneNode(true)
      clone.querySelectorAll('script').forEach((node) => node.remove())
      return clone.outerHTML
    })
    const stats = await page.evaluate(() => ({
      title: document.title,
      bodyChars: (document.body?.innerText ?? '').length,
      elements: document.querySelectorAll('*').length,
      textNodes: (() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        let n = 0
        while (walker.nextNode()) n += 1
        return n
      })(),
    }))
    await mkdir(dirname(targetOut), { recursive: true })
    await writeFile(targetOut, `<!doctype html>\n${html}\n`, 'utf8')
    console.log(`[snapshot] ${id} → ${targetOut}`)
    console.log(`   ${JSON.stringify(stats)}`)
    await page.close()
  }
} finally {
  await browser.close()
}
