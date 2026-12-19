#!/usr/bin/env node
/**
 * popup 点击主按钮后**自动关闭**的真机探针（原版 `Bd()` 行为）。
 *
 * 原版证据：`Bd(e, t = true, …)`（`popup/popup.js:106471-106500`）在消息发出后
 * `setTimeout(() => globalThis.close(), 100)` —— popup 的主按钮 / 模式切换 /
 * 翻译到页尾都经它 ⇒ 点完就关。
 *
 * 用法：
 *   node tools/probe-popup-autoclose.mjs --ext=dist
 *   node tools/probe-popup-autoclose.mjs --ext=recovery-v1.36.5-unpack/original-1365
 *
 * 输出最后一行 `RESULT {"closed":true|false}`，供 CI / 人工核对。
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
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
const url = args.url ?? 'https://en.wikipedia.org/wiki/Language'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-popup-autoclose-${Date.now()}`,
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
  await sleep(2500)

  const openPopup = async () => {
    await page.bringToFront()
    for (let attempt = 0; attempt < 4; attempt++) {
      await evalSw(`(async () => {
        const tabs = await chrome.tabs.query({});
        const t = tabs.find((x) => x.active) || tabs[0];
        if (t) await chrome.tabs.update(t.id, { active: true });
        await chrome.action.openPopup();
        return 'ok';
      })()`)
      await sleep(2000)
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
  await sleep(2500)
  // 我方主按钮是 `#mt-translate-button`；原版是 `.main-button`（popup.css:159）。
  const btnSel = `document.querySelector('#mt-translate-button, .main-button')`
  console.log('button before click:', await evalPopup(`${btnSel}?.textContent?.trim()`))
  console.log('click:', await evalPopup(`(() => { ${btnSel}?.click(); return 'clicked'; })()`))
  await sleep(1500)

  const stillOpen = browser.targets().some((t) => t.url().includes('popup.html'))
  console.log('RESULT ' + JSON.stringify({ closed: !stillOpen }))

  // `--twice`：再打开一次，验证「显示原文」方向同样关闭（原版 `Bd` 两向都关）。
  if (args.twice) {
    await sleep(1500)
    const again = await openPopup()
    const cdp2 = await again.createCDPSession()
    const eval2 = async (expression) => {
      const r = await cdp2.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      })
      return r.result?.value ?? r.exceptionDetails?.text
    }
    await sleep(2000)
    console.log('button before 2nd click:', await eval2(`${btnSel}?.textContent?.trim()`))
    await eval2(`(() => { ${btnSel}?.click(); return 'clicked'; })()`)
    await sleep(1500)
    const stillOpen2 = browser.targets().some((t) => t.url().includes('popup.html'))
    console.log('RESULT2 ' + JSON.stringify({ closed: !stillOpen2 }))
  }
} finally {
  await browser.close()
}
