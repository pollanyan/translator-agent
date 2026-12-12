/**
 * 真机验证「启用富文本翻译」开关**真的生效**：
 * 开 ⇒ `config:get` 返回的 `rich.enableRichTranslate === true`；关 ⇒ false。
 *
 * 用法：node tools/probe-rich-toggle.mjs
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = resolve('dist')

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/rich-${Date.now()}`,
    `--disable-extensions-except=${DIR}`,
    `--load-extension=${DIR}`,
    '--disable-features=OverlayScrollbar',
  ],
})
const tg = await b.waitForTarget(
  (x) => x.type() === 'service_worker' && x.url().startsWith('chrome-extension://'),
  { timeout: 40000 },
)
const id = new URL(tg.url()).host
const p = await b.newPage()
await p.setViewport({ width: 1400, height: 1000 })
await p.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'domcontentloaded' })
await p.waitForSelector('.settings-v2-shell', { timeout: 40000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 6000))

// 读当前服务 + 富文本状态（走 background 的 config:get 消息）
const readRich = async () =>
  p.evaluate(async () => {
    const r = await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: { url: 'https://example.com/' },
    })
    return {
      ok: r?.ok,
      service: r?.data?.settings?.translationService ?? null,
      rich: r?.data?.rich ?? null,
    }
  })

await p.evaluate(() => {
  const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
    (e) => e.textContent.trim() === '翻译服务',
  )
  el?.click()
})
await new Promise((r) => setTimeout(r, 2500))

// 打开微软翻译的配置抽屉
await p.evaluate(() => {
  const row = [...document.querySelectorAll('.settings-v2-service')].find(
    (r) =>
      (r.querySelector('.settings-v2-service-identity strong')?.textContent ?? '').trim() ===
      '微软翻译',
  )
  const btn = [...(row?.querySelectorAll('button, a') ?? [])].find(
    (b) => (b.textContent ?? '').trim() === '配置',
  )
  btn?.click()
})
await new Promise((r) => setTimeout(r, 1500))

const before = await readRich()
const uiBefore = await p.evaluate(() => {
  const el = document.getElementById('free-rich')
  return { exists: !!el, checked: el?.checked ?? null }
})
console.log('初始:', JSON.stringify({ before, uiBefore }))

// 切到「微软翻译」为当前服务（否则 config:get 用的是默认 bing）
await p.evaluate(async () => {
  await chrome.runtime.sendMessage({
    type: 'config:set',
    payload: { patch: { translationService: 'bing' } },
  })
})
await new Promise((r) => setTimeout(r, 800))

// 关掉开关
const toggled = await p.evaluate(() => {
  const el = document.getElementById('free-rich')
  if (!el) return 'no-element'
  el.checked = false
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return 'ok'
})
await new Promise((r) => setTimeout(r, 1200))
const afterOff = await readRich()
console.log('关闭后:', JSON.stringify({ toggled, afterOff }))

// 再打开
await p.evaluate(() => {
  const el = document.getElementById('free-rich')
  el.checked = true
  el.dispatchEvent(new Event('change', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 1200))
const afterOn = await readRich()
console.log('开启后:', JSON.stringify({ afterOn }))

await b.close()
