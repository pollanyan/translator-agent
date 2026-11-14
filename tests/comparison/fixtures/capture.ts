#!/usr/bin/env node
/**
 * 夹具页的**黄金样本采集**（手动运行，不进 CI）。
 *
 * 用途：把本地夹具页挂到 http://127.0.0.1 上，让**原插件**翻译一遍，
 * 记录它的段落数、落点路径与译文类名 → 写进 `expected.json`。
 *
 * 为什么要 http：MV3 扩展默认没有 file:// 访问权限，原插件在 file:// 下
 * 不会注入内容脚本。
 *
 * 用法：
 *   node tests/comparison/fixtures/capture.ts [--browser=edge]
 */

import { createServer } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const here = dirname(fileURLToPath(import.meta.url))
const fixturesDir = here
const ORIGINAL_PATH =
  '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0'

const args = process.argv.slice(2)
const browserName = args.find((a) => a.startsWith('--browser='))?.split('=')[1] ?? 'edge'
const executablePath =
  browserName === 'chrome' ? '/usr/bin/google-chrome' : '/usr/bin/microsoft-edge'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
}

/** 起一个只服务夹具目录的静态服务器。 */
function serve(dir = fixturesDir): Promise<{ url: string; close: () => void }> {
  const server = createServer((req, res) => {
    const name = (req.url ?? '/').split('?')[0]
    const file = join(dir, name === '/' ? 'article.html' : name)
    if (!existsSync(file)) {
      res.writeHead(404).end('not found')
      return
    }
    readFile(file).then((data) => {
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'text/plain' })
      res.end(data)
    })
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => server.close(),
      })
    })
  })
}

/** 页面内取译文元素的信息（路径 + 类名）。 */
const EXTRACT = `(() => {
  const SEL_ANCHOR = '.immersive-translate-target-wrapper'
  const SEL_BOX = '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper'
  const SEL_INNER = '.immersive-translate-target-inner'
  const isTranslation = (el) => el.matches && (el.matches(SEL_ANCHOR) || el.matches(SEL_BOX) || el.matches('mt-x, mt-para'))
  const anchorPath = (el) => {
    if (!el) return ''
    const parts = []
    let cur = el
    while (cur && cur.tagName !== 'BODY') {
      const parent = cur.parentElement
      let index = 0
      if (parent) {
        for (const child of parent.children) {
          if (isTranslation(child)) continue
          index += 1
          if (child === cur) break
        }
      }
      parts.unshift(cur.tagName + (index ? ':nth-child(' + index + ')' : ''))
      cur = parent
    }
    return parts.join('>')
  }
  const items = []
  document.querySelectorAll(SEL_INNER).forEach((inner) => {
    const anchor = inner.closest(SEL_ANCHOR)
    const box = inner.closest(SEL_BOX)
    const container = anchor ? anchor.parentElement : null
    let sourceText = ''
    if (container) {
      for (const node of container.childNodes) {
        if (node.nodeType === 1 && node.matches && node.matches(SEL_ANCHOR)) continue
        sourceText += node.textContent || ''
      }
    }
    items.push({
      sourceText: sourceText.replace(/\\s+/g, ' ').trim(),
      anchorPath: anchorPath(anchor ? anchor.parentElement : inner),
      wrapperClasses: anchor ? anchor.className : null,
      innerClasses: inner.className,
      boxClasses: box ? box.className : null,
      kind: box && box.className.includes('inline-wrapper') ? 'inline' : 'block',
      translationText: (inner.innerText || '').trim(),
      innerHtml: (inner.innerHTML || '').slice(0, 400),
    })
  })
  return { items }
})()`

/** 等翻译收敛（与 tests/comparison/collect.ts 同口径）。 */
async function waitForTranslation(page: import('puppeteer-core').Page): Promise<void> {
  const deadline = Date.now() + 90_000
  let previous = -1
  let stable = 0
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => ({
      loading: document.querySelectorAll(
        '[data-immersive-translation-loading-id], [class*="immersive-translate-loading"]',
      ).length,
      count: document.querySelectorAll('.immersive-translate-target-inner').length,
    }))
    if (state.loading === 0 && state.count === previous && state.count > 0) {
      stable += 1
      if (stable >= 3) return
    } else {
      stable = 0
    }
    previous = state.count
    await new Promise((r) => setTimeout(r, 700))
  }
  console.warn('[capture] 等待翻译收敛超时')
}

async function capture(fixture: string, baseUrl: string): Promise<unknown> {
  const instance = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--disable-features=DisableLoadExtensionCommandLineSwitch',
      `--disable-extensions-except=${ORIGINAL_PATH}`,
      `--load-extension=${ORIGINAL_PATH}`,
    ],
  })
  try {
    await new Promise((r) => setTimeout(r, 3000))
    const worker = instance
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
    if (!worker) throw new Error('未找到扩展的 service worker')
    const extensionId = new URL(worker.url()).host
    // 打开 popup 页触发配置初始化，再回到页面
    const popup = await instance.newPage()
    await popup.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 1500))

    const page = await instance.newPage()
    await page.setViewport({ width: 1440, height: 900 })
    await page.goto(`${baseUrl}/${fixture}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await new Promise((r) => setTimeout(r, 3000))
    // 原版用快捷键触发翻译（Alt+W 是开关：模式变了才算生效）
    const modeOf = () =>
      page.evaluate(() => document.documentElement.getAttribute('imt-state') ?? '')
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      await page.bringToFront()
      const before = await modeOf()
      await page.keyboard.down('Alt')
      await page.keyboard.press('w')
      await page.keyboard.up('Alt')
      await new Promise((r) => setTimeout(r, 5000))
      const now = await modeOf()
      if (now !== before) break
      console.warn(`[capture] 快捷键未生效（第 ${attempt} 次）：${JSON.stringify(now)}`)
      if (attempt === 6) throw new Error('原版未响应翻译触发')
    }
    // 等翻译收敛：译文数量稳定且没有 loading 标记（与采集器同口径）
    await waitForTranslation(page)
    // 滚到底再回顶：原版对视口外的段落延迟渲染
    await page.evaluate(async () => {
      const step = Math.max(200, Math.floor(window.innerHeight * 0.8))
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 120))
      }
      window.scrollTo(0, 0)
      await new Promise((r) => setTimeout(r, 400))
    })
    await waitForTranslation(page)

    const diag = await page.evaluate(() => ({
      mode: document.documentElement.getAttribute('imt-state'),
      wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
      inners: document.querySelectorAll('.immersive-translate-target-inner').length,
      loading: document.querySelectorAll('[class*="immersive-translate-loading"]').length,
      bodyText: (document.body.innerText || '').slice(0, 80),
    }))
    console.log('  [诊断]', JSON.stringify(diag))
    const data = (await page.evaluate(EXTRACT)) as { items: unknown[] }
    return data
  } finally {
    await instance.close()
  }
}

const probeDir = process.argv.includes('--dir') ? process.argv[process.argv.indexOf('--dir') + 1] : undefined
const server = await serve(probeDir ?? fixturesDir)
const fixtures = process.argv.includes('--fixtures')
  ? process.argv[process.argv.indexOf('--fixtures') + 1].split(',')
  : ['edge-cases.html', 'rich.html']
const expected: Record<string, unknown> = {}
for (const fixture of fixtures) {
  console.log(`=== 采集 ${fixture}`)
  const data = await capture(fixture, server.url)
  expected[fixture] = data
  console.log(`  段落数 ${(data as { items: unknown[] }).items.length}`)
}
server.close()

await writeFile(
  join(fixturesDir, 'expected.json'),
  `${JSON.stringify(
    {
      _说明:
        '黄金样本：原插件（Immersive Translate v1.34.4）对本地夹具页的翻译结果。' +
        '由 tests/comparison/fixtures/capture.ts 采集。' +
        '断言口径见 docs/process/COMPARISON.md §6 与 docs/delivery/DESIGN.md §12.1/§12.4。',
      _采集日期: new Date().toISOString().slice(0, 10),
      _原插件版本: '1.34.4',
      夹具: expected,
    },
    null,
    2,
  )}\n`,
  'utf8',
)
console.log('已写入 expected.json')
