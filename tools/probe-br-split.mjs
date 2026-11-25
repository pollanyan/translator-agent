#!/usr/bin/env node
/**
 * 探针：对照**原版**与**本项目**在 `<br>` 与「长段落自动换行」下的译文 DOM。
 *
 * 背景（F-082 / F-083）：
 * - 原版 `al()`（mK_2.js:10728-10762）把 `br` / `input` **显式判为块级**
 *   ⇒ 主循环（`entry.js:17292-17296`）遇块级元素即 `v(G)` 落段
 *   ⇒ `<br>` 是**段落边界**（`<p>Hello<br>world</p>` = 2 段 / 2 次翻译）。
 * - 原版 `Ice()`（`entry.js:17097-17125`）在 `lineBreakMaxTextCount > 0` 时
 *   把长文本按句末标点切开，段间插 `<br data-imt-split-line="1">`，
 *   块级容器前后插 `<hr data-imt-split-divider="1">`；**每段各自成段**。
 *
 * 用法：
 *   node tools/probe-br-split.mjs --side=original
 *   node tools/probe-br-split.mjs --side=ours --ext=dist
 *   node tools/probe-br-split.mjs --side=original --line-break=20
 *
 * 退出码 0 = 探针跑完（结果看 stdout）。
 */

import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const ORIGINAL_PATH =
  process.env.ORIGINAL_PLUGIN_PATH ?? join(homedir(), 'translator-agent-original-plugin')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const side = arg('side', 'original')
const ext = resolve(arg('ext', 'dist'))
const lineBreak = arg('line-break', '')
const extPath = side === 'ours' ? ext : ORIGINAL_PATH

const PAGE_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>br split probe</title></head>
<body>
  <h1 id="title">Probe</h1>
  <p id="plain">Hello<br>world</p>
  <p id="long">First sentence here. Second sentence follows! Third one? And a fourth one.</p>
  <p id="single">Just one plain paragraph without any break element inside it at all.</p>
</body></html>`

if (!existsSync(extPath)) {
  console.error(`扩展目录不存在：${extPath}`)
  process.exit(1)
}
if (!existsSync(EDGE)) {
  console.error(`浏览器不存在：${EDGE}`)
  process.exit(1)
}

const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(PAGE_HTML)
})
await new Promise((r) => server.listen(9871, '127.0.0.1', r))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  protocolTimeout: 120_000,
  args: [
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-sandbox',
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
  ],
})

try {
  const workerTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 30_000 },
  )
  await new Promise((r) => setTimeout(r, 3000))
  const worker = await workerTarget.worker()

  const generalRule = lineBreak ? { lineBreakMaxTextCount: Number(lineBreak) } : {}
  if (side === 'original') {
    await worker.evaluate(async (gr) => {
      const all = await chrome.storage.local.get(null)
      const current = all.fullLocalUserConfig ?? {}
      await chrome.storage.local.set({
        fullLocalUserConfig: {
          ...current,
          translationService: 'google',
          translationMode: 'dual',
          targetLanguage: 'zh-CN',
          translationPosition: 'after',
          userTranslationServices: {},
          generalRule: { ...(current.generalRule ?? {}), ...gr },
        },
      })
      setTimeout(() => chrome.runtime.reload(), 100)
    }, generalRule)
  } else {
    // ⚠️ **必须走 `config:set` 消息**：后台 `ConfigStore.getSettings()` 带内存缓存，
    // 直接 `chrome.storage.local.set` 不会失效缓存 ⇒ 内容脚本拿到的还是旧设置。
    const cfgPage = await browser.newPage()
    const extId = new URL(workerTarget.url()).host
    await cfgPage.goto(`chrome-extension://${extId}/options.html`, {
      waitUntil: 'domcontentloaded',
    })
    await cfgPage.evaluate(async (gr) => {
      await chrome.runtime.sendMessage({
        type: 'config:set',
        payload: {
          patch: {
            translationService: 'google',
            translationMode: 'dual',
            targetLanguage: 'zh-CN',
            translationPosition: 'after',
            generalRule: gr,
          },
        },
      })
    }, generalRule)
    await cfgPage.close()
  }
  await new Promise((r) => setTimeout(r, 5000))

  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:9871/', { waitUntil: 'domcontentloaded' })
  await new Promise((r) => setTimeout(r, 3000))

  if (side === 'original') {
    // 触发整页翻译（与采集器一致：合成快捷键 Alt+W）
    for (let i = 0; i < 6; i += 1) {
      const before = await page.evaluate(
        () => document.documentElement.getAttribute('imt-state') ?? '',
      )
      await page.keyboard.down('Alt')
      await page.keyboard.press('w')
      await page.keyboard.up('Alt')
      await new Promise((r) => setTimeout(r, 4000))
      const now = await page.evaluate(
        () => document.documentElement.getAttribute('imt-state') ?? '',
      )
      if (now !== before) break
    }
  } else {
    // 本项目：`translate:start` 消息（走 SW → 内容脚本）
    const tabId = await worker.evaluate(async () => {
      const ts = await chrome.tabs.query({})
      return ts.find((t) => (t.url || '').includes('9871'))?.id
    })
    await worker.evaluate(async (id) => {
      try {
        await chrome.tabs.sendMessage(id, {
          type: 'translate:start',
          payload: { to: 'zh-CN', service: 'google' },
        })
      } catch {
        /* ignore */
      }
    }, tabId)
  }
  await new Promise((r) => setTimeout(r, 12_000))

  const dump = await page.evaluate(() => {
    const pick = (id) => {
      const el = document.getElementById(id)
      if (!el) return null
      return {
        childNodes: [...el.childNodes].map((n) =>
          n.nodeType === 3
            ? `#text(${JSON.stringify(n.textContent)})`
            : `${n.nodeName}${
                n.nodeType === 1 && n.getAttribute('data-imt-split-line') ? '[split-line]' : ''
              }${n.nodeType === 1 && n.getAttribute('data-imt-split-divider') ? '[split-divider]' : ''}`,
        ),
      }
    }
    const translations = []
    for (const inner of document.querySelectorAll('.immersive-translate-target-inner')) {
      translations.push((inner.innerText ?? '').trim())
    }
    return {
      bodyChildren: [...document.body.children].map((el) => ({
        tag: el.tagName,
        id: el.id,
        split: el.getAttribute('data-imt-split-divider') ?? '',
      })),
      plain: pick('plain'),
      long: pick('long'),
      single: pick('single'),
      translations,
    }
  })

  console.log(`=== side=${side} · lineBreakMaxTextCount = ${lineBreak || '（出厂 0）'} ===`)
  console.log(JSON.stringify(dump, null, 1))
} finally {
  await browser.close()
  server.close()
}
