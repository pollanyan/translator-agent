#!/usr/bin/env node
/**
 * 扩展状态体检 + 修复（Chrome 接管模式）：
 *  - 列出所有扩展的 名称 / id / 启用状态 / 错误；
 *  - `--enable <id>` 把某个扩展**启用**（采集器用得上原版）；
 *  - `--reload <id>` 重载扩展（unpacked 改了代码要重载）。
 *
 * 用法：
 *   node tools/chrome-ext-state.mjs
 *   node tools/chrome-ext-state.mjs --enable=amkbmndfnliijdhojkpoglbnaaahippg
 *   node tools/chrome-ext-state.mjs --reload=kogdaglalgijnnnkfeohjbfffllmhdnj
 */
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)

const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json()
const browser = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 60_000,
})

const page = await browser.newPage()
await page.goto('chrome://extensions/', { waitUntil: 'domcontentloaded' })
await new Promise((r) => setTimeout(r, 2000))

const items = await page.evaluate(() => {
  const mgr = document.querySelector('extensions-manager')
  const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
  const nodes = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
  return [...nodes].map((it) => {
    const sr = it.shadowRoot
    const toggle = sr.querySelector('#enableToggle')
    return {
      id: it.id,
      name: sr.querySelector('#name')?.textContent?.trim() ?? '?',
      enabled: toggle?.getAttribute('aria-pressed') === 'true',
      hasErrors: Boolean(sr.querySelector('#errors-button')),
      errorText: sr.querySelector('#errors-button')?.textContent?.trim() ?? '',
      reloadable: Boolean(sr.querySelector('#dev-reload-button')),
    }
  })
})

for (const it of items) {
  const flags = [it.enabled ? '启用' : '**禁用**', it.hasErrors ? '有错误' : '', it.errorText]
    .filter(Boolean)
    .join(' · ')
  console.log(`${it.id}  ${flags}  ${it.name.slice(0, 40)}`)
}

const act = async (id, kind) =>
  page.evaluate(
    (extId, what) => {
      const mgr = document.querySelector('extensions-manager')
      const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
      const nodes = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
      for (const it of nodes) {
        if (it.id !== extId) continue
        const sr = it.shadowRoot
        const btn =
          what === 'enable' || what === 'disable'
            ? sr.querySelector('#enableToggle')
            : sr.querySelector('#dev-reload-button')
        if (!btn) return 'not-found'
        btn.click()
        return 'clicked'
      }
      return 'not-found'
    },
    id,
    kind,
  )

if (args.enable) console.log('启用', args.enable, '→', await act(args.enable, 'enable'))
if (args.disable) console.log('禁用', args.disable, '→', await act(args.disable, 'disable'))
if (args.reload) console.log('重载', args.reload, '→', await act(args.reload, 'reload'))

await browser.disconnect()
