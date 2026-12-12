/**
 * 真机验证「恢复为默认设置」+ 抽屉遮罩点击关闭。
 *
 * 用法：node tools/probe-editor-reset.mjs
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
    `--user-data-dir=/tmp/reset-${Date.now()}`,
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

const readSettings = async () =>
  p.evaluate(async () => {
    const r = await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: { url: 'https://example.com/' },
    })
    return {
      richMap: r?.data?.settings?.serviceRichTranslate ?? null,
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

const dialogOpen = () =>
  p.evaluate(() => {
    const d = document.getElementById('svc-editor')
    return { open: d?.open ?? false, isOpen: d?.classList.contains('is-open') ?? false }
  })

console.log('打开抽屉:', JSON.stringify(await dialogOpen()))

// 关闭富文本
await p.evaluate(() => {
  const el = document.getElementById('free-rich')
  el.checked = false
  el.dispatchEvent(new Event('change', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 1000))
console.log('关闭富文本后:', JSON.stringify(await readSettings()))

// 点「恢复为默认设置」⇒ 确认框
await p.evaluate(() => {
  const a = document.getElementById('svc-editor-reset')
  a?.click()
})
await new Promise((r) => setTimeout(r, 800))
const confirmInfo = await p.evaluate(() => {
  const d = [...document.querySelectorAll('dialog')].find((x) =>
    x.classList.contains('settings-v2-confirm-dialog'),
  )
  return {
    exists: !!d,
    text: d ? d.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : '',
    buttons: d ? [...d.querySelectorAll('button')].map((b) => b.textContent.trim()) : [],
  }
})
console.log('确认框:', JSON.stringify(confirmInfo))

// 点确认
await p.evaluate(() => {
  const d = [...document.querySelectorAll('dialog')].find((x) =>
    x.classList.contains('settings-v2-confirm-dialog'),
  )
  const ok = [...(d?.querySelectorAll('button') ?? [])].find((b) =>
    (b.textContent ?? '').includes('恢复为默认设置'),
  )
  ok?.click()
})
await new Promise((r) => setTimeout(r, 1200))
console.log('恢复后:', JSON.stringify(await readSettings()))
console.log(
  '开关回填:',
  JSON.stringify(await p.evaluate(() => document.getElementById('free-rich')?.checked ?? null)),
)

// 遮罩点击关闭
await p.evaluate(() => {
  document.getElementById('svc-editor-mask')?.click()
})
await new Promise((r) => setTimeout(r, 800))
console.log('点遮罩后:', JSON.stringify(await dialogOpen()))

await b.close()
