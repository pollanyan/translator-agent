#!/usr/bin/env node
/**
 * F-369 真机探针：右键菜单标题在**翻译前后**是否翻转（原生菜单，DOM 拍不到）。
 *
 * 做法：headed Edge + 本仓 dist，右击页面 → `screencapture -x` 截系统屏；
 * 再通过真实 popup 点主按钮触发翻译，然后右击截图，人工比对菜单标题。
 * ⚠️ macOS 专用（依赖 AppleScript 激活窗口与系统截屏权限）。
 *
 * 用法：npm run build && node tools/probe-context-menu-title.mjs [url]
 */
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const URL_ =
  process.argv[2] ??
  'https://www.workbuddy.link/p/UpyyRYvDkGg3Lxi24OZ0RI?shareId=931fb3d5-dfea-4617-be2e-294069eb52f2'
const HOST = new URL(URL_).host
const OUT = process.env.TMPDIR ?? '/private/var/folders/_g/k8_64qyj4z9_ctpcj7mnxk1h0000gn/T/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-ctxmenu-${Date.now()}`,
    '--disable-extensions-except=' + resolve(root, 'dist'),
    '--load-extension=' + resolve(root, 'dist'),
  ],
})

const shot = (name) => {
  const path = `${OUT}probe-ctxmenu-${name}.png`
  execFileSync('screencapture', ['-x', path])
  return path
}

const activateEdge = () => {
  execFileSync('osascript', ['-e', 'tell application "Microsoft Edge" to activate'])
  execFileSync('osascript', [
    '-e',
    'tell application "System Events" to set frontmost of process "Microsoft Edge" to true',
  ])
}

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
  await sleep(6000)
  activateEdge()
  await sleep(800)
  await page.bringToFront()
  console.log('title:', await page.title())

  // 右击页面中心（原生菜单）
  await page.mouse.click(700, 500, { button: 'right' })
  await sleep(1200)
  console.log('shot before:', shot('before'))
  // 左击别处关闭菜单
  await page.mouse.click(200, 100)
  await sleep(800)

  // 用真实 popup 点主按钮（等价于用户操作；SW 给自己 sendMessage 不会触发 handler）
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
    const popupTarget = await browser.waitForTarget((t) => t.url().includes('popup.html'), {
      timeout: 8000,
    })
    const cdp = await popupTarget.createCDPSession()
    return {
      popupTarget,
      evalPopup: async (expression) => {
        const r = await cdp.send('Runtime.evaluate', {
          expression,
          awaitPromise: true,
          returnByValue: true,
        })
        return r.result?.value ?? r.exceptionDetails?.text
      },
    }
  }

  const { popupTarget, evalPopup } = await openPopup()
  console.log(
    'popup before:',
    await evalPopup(`document.getElementById('mt-translate-button')?.textContent`),
  )
  await evalPopup(
    `(() => { document.getElementById('mt-translate-button').click(); return 'clicked'; })()`,
  )
  await sleep(14000)
  console.log(
    'popup after:',
    await evalPopup(`document.getElementById('mt-translate-button')?.textContent`),
  )
  await evalPopup(`window.close()`)
  console.log('popup target:', popupTarget.url())
  await sleep(1000)

  activateEdge()
  await sleep(800)
  await page.bringToFront()
  await page.mouse.click(700, 500, { button: 'right' })
  await sleep(1200)
  console.log('shot after:', shot('after'))
  await page.mouse.click(200, 100)
  await sleep(500)
} finally {
  await browser.close()
}
