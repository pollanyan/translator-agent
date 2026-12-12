/**
 * 真机验证 v0.0.442 的两项：
 *  ① 服务配置抽屉**可拖拽调宽**（原版 `Kn()` 的 `resizable:!0`）；
 *  ② 富文本开关**按翻译模式分叉**（写入基础键 + 当前模式专属键）。
 *
 * 用法：node tools/probe-editor-resize.mjs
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
    `--user-data-dir=/tmp/resize-${Date.now()}`,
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
    // ⚠️ `config:get` 的响应形状是 `{value, diagnostics, rich, batch, ...}`
    //   （不是 `{settings}`）⇒ 见 `src/background/index.ts` 的 `return ok({value: merged, ...})`。
    return r?.data?.value?.serviceRichTranslate ?? null
  })

// 打开「翻译服务」页。
await p.evaluate(() => {
  const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
    (e) => e.textContent.trim() === '翻译服务',
  )
  el?.click()
})
await new Promise((r) => setTimeout(r, 1500))

// 打开微软翻译的配置抽屉。
await p.evaluate(() => {
  const row = document.querySelector('.settings-v2-service')
  const btn = [...row.querySelectorAll('button, a')].find((x) => x.textContent.trim() === '配置')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 1500))

const result = {}

// ————————————————————————————————————————————————————————————————
// ① 抽屉可拖拽调宽
// ————————————————————————————————————————————————————————————————
const before = await p.evaluate(() => {
  const panel = document.querySelector('#svc-editor-panel')
  const handle = document.querySelector('#svc-editor-resize-handle')
  const rect = panel?.getBoundingClientRect()
  return {
    panelWidth: rect?.width ?? 0,
    handleExists: Boolean(handle),
    handleRole: handle?.getAttribute('role') ?? null,
    handleOrient: handle?.getAttribute('aria-orientation') ?? null,
    handleValueMin: handle?.getAttribute('aria-valuemin') ?? null,
    handleValueMax: handle?.getAttribute('aria-valuemax') ?? null,
    handleRect: handle ? handle.getBoundingClientRect().toJSON() : null,
    cssWidth: panel ? getComputedStyle(panel).width : null,
  }
})
result.before = before

// 拖拽把手向左 120px（面板在右侧 ⇒ 变宽）。
const drag = await p.evaluate(async () => {
  const handle = document.querySelector('#svc-editor-resize-handle')
  if (!handle) return { error: 'no handle' }
  const r = handle.getBoundingClientRect()
  const startX = r.left + r.width / 2
  const y = r.top + Math.min(300, window.innerHeight / 2)
  const fire = (type, x) =>
    handle.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        clientX: x,
        clientY: y,
      }),
    )
  fire('pointerdown', startX)
  const move = (x) =>
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        clientX: x,
        clientY: y,
      }),
    )
  move(startX - 60)
  await new Promise((r) => setTimeout(r, 50))
  move(startX - 120)
  await new Promise((r) => setTimeout(r, 50))
  const mid = document.querySelector('#svc-editor-panel')?.getBoundingClientRect().width ?? 0
  document.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: startX - 120,
      clientY: y,
    }),
  )
  await new Promise((r) => setTimeout(r, 200))
  const panel = document.querySelector('#svc-editor-panel')
  return {
    midWidth: mid,
    finalWidth: panel?.getBoundingClientRect().width ?? 0,
    cssVar: panel
      ? getComputedStyle(panel).getPropertyValue('--settings-v2-drawer-width').trim()
      : null,
    stored: localStorage.getItem('settings-v2-service-editor-width'),
    ariaValueNow: document
      .querySelector('#svc-editor-resize-handle')
      ?.getAttribute('aria-valuenow'),
  }
})
result.drag = drag

// 键盘：Home ⇒ 最小宽度 480。
const keyboard = await p.evaluate(async () => {
  const handle = document.querySelector('#svc-editor-resize-handle')
  if (!handle) return { error: 'no handle' }
  handle.focus()
  handle.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Home' }),
  )
  await new Promise((r) => setTimeout(r, 200))
  const panel = document.querySelector('#svc-editor-panel')
  return {
    width: panel?.getBoundingClientRect().width ?? 0,
    stored: localStorage.getItem('settings-v2-service-editor-width'),
  }
})
result.keyboardHome = keyboard

// ————————————————————————————————————————————————————————————————
// ② 富文本按翻译模式分叉
// ————————————————————————————————————————————————————————————————
result.richBefore = await readSettings()

// 关掉富文本（当前模式 = dual）。
await p.evaluate(() => {
  const rich = document.querySelector('#free-rich')
  if (!rich) return
  rich.checked = false
  rich.dispatchEvent(new Event('change', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 800))
result.richAfterDualOff = await readSettings()

// 切到仅译文模式。
await p.evaluate(() => {
  const mode = document.querySelector('#s-mode')
  if (!mode) return
  mode.value = 'translation'
  mode.dispatchEvent(new Event('change', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 600))

result.toggleValueInTranslationMode = await p.evaluate(
  () => document.querySelector('#free-rich')?.checked ?? null,
)

// 打开富文本（当前模式 = translation）。
await p.evaluate(() => {
  const rich = document.querySelector('#free-rich')
  if (!rich) return
  rich.checked = true
  rich.dispatchEvent(new Event('change', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 800))
result.richAfterTranslationOn = await readSettings()

console.log(JSON.stringify(result, null, 2))

await b.close()
