#!/usr/bin/env node
/**
 * F-365 真机探针：**同一段落的 loading 只插一次**。
 *
 * 缺陷现场（用户 2026-12-12 截图）：页面控制台反复出现
 * `[imt-insert-skip] duplicate wrapper detected [object Object]`。
 *
 * 根因：原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
 * 在**任何请求分批之前**为每段插一次 loading ⇒ 每段一辈子只插一次。
 * 我方把 loading 插在**批次循环内** ⇒ 同一段落第二次进 `showLoadingFor()`
 * ⇒ 探到批次 1 留下的**译文 wrapper** ⇒ 打警告。
 *
 * 用法：node tools/probe-repeat-loading.mjs
 */
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const FIXTURE = resolve(root, 'tests/content/fixtures/repeat-loading.html')

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  protocolTimeout: 180000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/probe-repeat-${Date.now()}`,
    '--disable-extensions-except=' + resolve(root, 'dist'),
    '--load-extension=' + resolve(root, 'dist'),
  ],
})
try {
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 40000 },
  )

  const page = await browser.newPage()
  await page.setViewport({ width: 1400, height: 1000 })
  const warns = []
  page.on('console', async (msg) => {
    if (msg.text().includes('[DBG]')) {
      console.log('  ', msg.text())
      return
    }
    if (!msg.text().includes('imt-insert-skip')) return
    const args = await Promise.all(msg.args().map((a) => a.jsonValue().catch(() => null)))
    warns.push(args[1] ?? msg.text())
  })

  await page.goto(`file://${FIXTURE}`, { waitUntil: 'domcontentloaded' })
  await new Promise((r) => setTimeout(r, 1500))

  // 让 background 给该 tab 发 translate:start
  const cdp = await target.createCDPSession()
  const expr = [
    '(async () => {',
    '  const tabs = await chrome.tabs.query({});',
    "  const t = tabs.find((x) => x.url && x.url.indexOf('repeat-loading.html') >= 0);",
    '  if (!t) return "no tab";',
    "  await chrome.tabs.sendMessage(t.id, { type: 'translate:start', payload: { area: 'body' } });",
    '  return "sent";',
    '})()',
  ].join('\n')
  const res = await cdp.send('Runtime.evaluate', {
    expression: expr,
    awaitPromise: true,
    returnByValue: true,
  })
  console.log('触发:', res.result?.value ?? res.exceptionDetails?.text)

  await new Promise((r) => setTimeout(r, 12000))

  const state = await page.evaluate(() => ({
    wrappers: document.querySelectorAll('[class*="target-wrapper"]').length,
    loading: document.querySelectorAll('[data-immersive-translate-loading-id]').length,
  }))

  console.log('重复 wrapper 警告数:', warns.length)
  if (warns.length) console.log(JSON.stringify(warns.slice(0, 3), null, 1))
  console.log('页面状态:', JSON.stringify(state))

  if (warns.length > 0) {
    console.log('\n❌ 仍有重复 wrapper 警告（F-365 未收口）')
    process.exitCode = 1
  } else {
    console.log('\n✅ 无重复 wrapper 警告（F-365 收口）')
  }
} finally {
  await browser.close()
}
