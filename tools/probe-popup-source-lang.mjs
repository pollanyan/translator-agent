#!/usr/bin/env node
/**
 * F-368 真机探针：真实 popup 的源语言下拉在**整页翻译前后**显示什么。
 *
 * 期望：
 * - 顶层 frame 无正文、文章在跨域子帧的页面（默认 workbuddy 分享页）
 *   ⇒ 翻译前后都显示「自动检测」（子帧的阿拉伯语页面语言**不得**覆盖顶层）；
 * - 单帧阿拉伯语页面（如 ar.wikipedia.org）
 *   ⇒ 翻译后显示「阿拉伯语 (العربية) (自动检测)」（标签规则本身没被改坏）。
 *
 * 用法：npm run build && node tools/probe-popup-source-lang.mjs [url]
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE =
  process.env.BROWSER_PATH ??
  process.env.EDGE_PATH ??
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const HOST = new URL(process.argv[2] ?? 'https://www.workbuddy.link').host
const URL_ =
  process.argv[2] ??
  'https://www.workbuddy.link/p/UpyyRYvDkGg3Lxi24OZ0RI?shareId=931fb3d5-dfea-4617-be2e-294069eb52f2'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-popup-${Date.now()}`,
    '--disable-extensions-except=' + resolve(root, 'dist'),
    '--load-extension=' + resolve(root, 'dist'),
  ],
})

try {
  const sw = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 40000 },
  )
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
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await sleep(5000)
  console.log('title:', await page.title())
  console.log('html lang:', await page.evaluate(() => document.documentElement.lang))

  // 让目标标签页成为 active，再打开真实 popup
  await page.bringToFront()
  console.log(
    'activate:',
    await evalSw(`(async () => {
      const HOST = ${JSON.stringify(HOST)};
      const tabs = await chrome.tabs.query({});
      const t = tabs.find((x) => x.url && x.url.indexOf(HOST) >= 0);
      if (!t) return 'no tab';
      await chrome.tabs.update(t.id, { active: true });
      await chrome.action.openPopup();
      return 'ok ' + t.id;
    })()`),
  )
  await sleep(2500)

  let popupTarget = null
  for (let attempt = 0; attempt < 3 && !popupTarget; attempt++) {
    try {
      popupTarget = await browser.waitForTarget((t) => t.url().includes('popup.html'), {
        timeout: 5000,
      })
    } catch {
      await page.bringToFront()
      await evalSw(`(async () => {
        const HOST = ${JSON.stringify(HOST)};
        const tabs = await chrome.tabs.query({});
        const t = tabs.find((x) => x.url && x.url.indexOf(HOST) >= 0);
        if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.action.openPopup(); }
      })()`)
    }
  }
  if (!popupTarget) throw new Error('popup target not found')
  console.log('popup target:', popupTarget.url())
  const popupCdp = await popupTarget.createCDPSession()
  const evalPopup = async (expression) => {
    const r = await popupCdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    return r.result?.value ?? r.exceptionDetails?.text
  }

  const dump = async (label) => {
    console.log(
      `--- ${label} ---`,
      JSON.stringify(
        await evalPopup(`(() => ({
          sourceText: document.querySelector('#source-lang-cell .select-languages-text')?.textContent,
          sourceValue: document.querySelector('#source-lang-cell')?.getAttribute('data-value'),
          status: document.getElementById('status')?.textContent,
          pageStatus: document.getElementById('page-status-compact')?.textContent,
        }))()`),
        null,
        2,
      ),
    )
    console.log(
      'config.sourceLanguage =',
      await evalSw(
        `chrome.storage.local.get('immersiveTranslateConfig').then((r) => r.immersiveTranslateConfig && r.immersiveTranslateConfig.sourceLanguage)`,
      ),
    )
  }

  await dump('popup 打开后')

  console.log(
    'click translate:',
    await evalPopup(
      `(() => { document.getElementById('mt-translate-button').click(); return 'clicked'; })()`,
    ),
  )
  await sleep(6000)
  await dump('点击翻译后')
  await sleep(6000)
  await dump('点击翻译 12s 后')
} finally {
  await browser.close()
}
