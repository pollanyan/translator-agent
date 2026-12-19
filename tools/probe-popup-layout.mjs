#!/usr/bin/env node
/**
 * popup 布局真机探针：加载指定扩展 → 打开真实 action popup → dump 几何 + 截图。
 *
 * 用法：
 *   node tools/probe-popup-layout.mjs --ext=dist --url=chrome://newtab/ --out=/tmp/ours.png
 *   node tools/probe-popup-layout.mjs --ext=recovery-v1.36.5-unpack/original-1365 \
 *        --url=chrome://newtab/ --out=/tmp/orig.png
 *
 * 说明：
 * - 用 CDP `Page.captureScreenshot` 拍 popup 页面本身（Puppeteer 的 page.screenshot
 *   拿不到 action popup target）。
 * - dump 关键元素的 boundingClientRect + computedStyle，便于逐项对照原版。
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/)
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true]
  }),
)
const extDir = resolve(root, args.ext ?? 'dist')
const url = args.url ?? 'chrome://newtab/'
const out = args.out ?? `/tmp/popup-layout-${Date.now()}.png`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-popup-layout-${Date.now()}`,
    '--disable-extensions-except=' + extDir,
    '--load-extension=' + extDir,
  ],
})

try {
  const sw = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 40000 },
  )
  const extId = new URL(sw.url()).host
  console.log('ext:', extDir, 'id:', extId)
  const swCdp = await sw.createCDPSession()
  const evalSw = async (expression) => {
    const r = await swCdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    return r.result?.value ?? r.exceptionDetails?.text
  }

  const page = await browser.newPage()
  await page.setViewport({ width: 1400, height: 1000 })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(3000)
  console.log('page url:', page.url(), 'title:', await page.title())

  const openPopup = async () => {
    await page.bringToFront()
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await evalSw(`(async () => {
        const tabs = await chrome.tabs.query({});
        const t = tabs.find((x) => x.active) || tabs[0];
        if (t) await chrome.tabs.update(t.id, { active: true });
        await chrome.action.openPopup();
        return 'ok ' + (t && t.id) + ' ' + (t && t.url);
      })()`)
      console.log('openPopup:', JSON.stringify(r))
      await sleep(2500)
      try {
        return await browser.waitForTarget((t) => t.url().includes('popup.html'), {
          timeout: 8000,
        })
      } catch {
        /* retry */
      }
    }
    throw new Error('no popup target')
  }

  const popupTarget = await openPopup()
  const cdp = await popupTarget.createCDPSession()
  const evalPopup = async (expression) => {
    const r = await cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    return r.result?.value ?? r.exceptionDetails?.text
  }

  // 等界面稳定（语言/服务/状态都渲染完）
  await sleep(2000)

  // 可选：在 dump 前对 popup 页面执行一段脚本（例如切简洁模式）。
  if (typeof args.js === 'string') {
    console.log('js:', await evalPopup(args.js))
    await sleep(600)
  }

  const geom = await evalPopup(`(() => {
    const sel = [
      '.popup-container', '.popup-content', '.brand-head', '.lang-pair',
      '.service-block', '.service-line', '#assistant-row', '#ai-context-info',
      '.popup-ai-context-label', '.popup-ai-context-label > div', '.popup-ai-context-label svg',
      '.popup-ai-context-label img', '.popup-ai-context-switch',
      '.translate-row', '#mt-translate-button', '#widgets', '#status',
      '.error-message-container', '.popup-footer', 'footer', '#page-status-compact',
      '#popup-version'
    ];
    const pick = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        rect: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        display: cs.display, visibility: cs.visibility,
        margin: cs.margin, padding: cs.padding,
        border: cs.border, borderRadius: cs.borderRadius,
        background: cs.backgroundColor, color: cs.color,
        fontSize: cs.fontSize, lineHeight: cs.lineHeight,
        minHeight: cs.minHeight, height: cs.height,
        hidden: el.hidden,
        text: (el.textContent || '').trim().slice(0, 120),
      };
    };
    const out = {};
    for (const s of sel) out[s] = pick(document.querySelector(s));
    out.body = pick(document.body);
    out.html = pick(document.documentElement);
    out.children = [...document.querySelector('.popup-content')?.children ?? []].map((c) => ({
      tag: c.tagName, id: c.id, cls: c.className,
      rect: (() => { const r = c.getBoundingClientRect(); return { y: +r.y.toFixed(1), h: +r.height.toFixed(1) }; })(),
      display: getComputedStyle(c).display,
    }));
    return out;
  })()`)
  console.log('GEOM ' + JSON.stringify(geom))

  const metrics = await cdp.send('Page.getLayoutMetrics')
  console.log('viewport:', metrics.cssLayoutViewport)
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  })
  writeFileSync(out, Buffer.from(shot.data, 'base64'))
  console.log('screenshot:', out)
} finally {
  await browser.close()
}
