#!/usr/bin/env node
/**
 * F-369 真机探针：翻译前 / 后 popup 主按钮文案与状态。
 *
 * 期望：单帧页与「顶层 0 段、正文在跨域子帧」的页面，翻译完成后都保持
 * 「显示原文」；点还原后回到「翻译」。
 *
 * 用法：npm run build && node tools/probe-popup-toggle-state.mjs [url]
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const HOST = new URL(process.argv[2] ?? 'https://en.wikipedia.org').host
const URL_ = process.argv[2] ?? 'https://en.wikipedia.org/wiki/Language'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-toggle-${Date.now()}`,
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

  const openPopup = async () => {
    await page.bringToFront()
    await evalSw(`(async () => {
      const HOST = ${JSON.stringify(HOST)};
      const tabs = await chrome.tabs.query({});
      const t = tabs.find((x) => x.url && x.url.indexOf(HOST) >= 0);
      if (!t) return 'no tab';
      await chrome.tabs.update(t.id, { active: true });
      await chrome.action.openPopup();
      return 'ok ' + t.id;
    })()`)
    await sleep(2000)
    let popupTarget = null
    for (let i = 0; i < 3 && !popupTarget; i++) {
      try {
        popupTarget = await browser.waitForTarget((t) => t.url().includes('popup.html'), {
          timeout: 5000,
        })
      } catch {
        await evalSw(`(async () => {
          const HOST = ${JSON.stringify(HOST)};
          const tabs = await chrome.tabs.query({});
          const t = tabs.find((x) => x.url && x.url.indexOf(HOST) >= 0);
          if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.action.openPopup(); }
        })()`)
      }
    }
    if (!popupTarget) throw new Error('no popup')
    const cdp = await popupTarget.createCDPSession()
    const evalPopup = async (expression) => {
      const r = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })
      return r.result?.value ?? r.exceptionDetails?.text
    }
    return { popupTarget, evalPopup }
  }

  const dump = async (evalPopup, label) => {
    const info = await evalPopup(`(() => {
      const btn = document.getElementById('mt-translate-button');
      return {
        button: btn?.textContent,
        state: btn?.dataset.state,
        pageStatus: document.getElementById('page-status-compact')?.textContent,
      };
    })()`)
    const bg = await evalSw(`(async () => {
      const HOST = ${JSON.stringify(HOST)};
      const tabs = await chrome.tabs.query({});
      const t = tabs.find((x) => x.url && x.url.indexOf(HOST) >= 0);
      const s = await chrome.runtime.sendMessage({ type: 'status:query', payload: { tabId: t.id } });
      return s;
    })()`)
    console.log(`--- ${label} ---`, JSON.stringify(info), 'bg=', JSON.stringify(bg))
  }

  let { evalPopup } = await openPopup()
  await dump(evalPopup, '翻译前')

  await evalPopup(
    `(() => { document.getElementById('mt-translate-button').click(); return 'clicked'; })()`,
  )
  for (let i = 1; i <= 4; i++) {
    await sleep(3000)
    try {
      await dump(evalPopup, `翻译后 ${i * 3}s`)
    } catch (e) {
      // popup 可能已关闭（点击按钮不会关闭，但保险）
      console.log('dump failed', String(e).slice(0, 100))
      break
    }
  }

  // 点「显示原文」⇒ 必须回到「翻译」
  await evalPopup(
    `(() => { document.getElementById('mt-translate-button').click(); return 'clicked'; })()`,
  )
  for (let i = 1; i <= 3; i++) {
    await sleep(3000)
    await dump(evalPopup, `还原后 ${i * 3}s`)
  }
} finally {
  await browser.close()
}
