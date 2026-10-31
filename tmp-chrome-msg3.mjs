import { appendFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

const OUT = '/tmp/chrome-msg3.log'
const log = (...a) => appendFileSync(OUT, a.map(String).join(' ') + '\n')

const content = await readFile(
  join(homedir(), '.config', 'google-chrome', 'DevToolsActivePort'),
  'utf-8',
)
const [port, path] = content.split('\n')
const browser = await puppeteer.connect({
  browserWSEndpoint: `ws://127.0.0.1:${port.trim()}${path.trim()}`,
  defaultViewport: null,
  protocolTimeout: 20000,
})
const OUR_ID = 'kogdaglalgijnnnkfeohjbfffllmhdnj'

try {
  log('1. 连接成功')
  const popup = await browser.newPage()
  popup.on('console', (m) => log('popup console:', m.text().slice(0, 200)))
  popup.on('pageerror', (e) => log('popup error:', e.message.slice(0, 200)))
  await popup.goto(`chrome-extension://${OUR_ID}/popup.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  })
  log('2. popup 已加载')
  await new Promise((r) => setTimeout(r, 2000))

  const swTargets = browser.targets().filter((t) => t.type() === 'service_worker')
  log('3. SW targets:', swTargets.map((t) => t.url()).join(' | '))
  const swTarget = swTargets.find((t) => t.url().includes(OUR_ID))
  if (swTarget) {
    const worker = await swTarget.worker()
    worker.on('console', (m) => log('SW console:', m.text().slice(0, 250)))
    worker.on('console', (m) => {
      const loc = m.location()
      log('SW console@', String(loc?.url).slice(0, 60), ':', m.text().slice(0, 250))
    })
    try {
      log('4. SW 求值 →', await worker.evaluate(() => 2 + 2))
    } catch (e) {
      log('4. SW 求值失败:', e.message.slice(0, 140))
    }
    try {
      const keys = await worker.evaluate(async () => Object.keys(await chrome.storage.local.get(null)))
      log('5. SW storage keys:', JSON.stringify(keys))
    } catch (e) {
      log('5. SW storage 失败:', e.message.slice(0, 140))
    }
  }

  const res = await popup.evaluate(async () => {
    const t = (p, ms) =>
      Promise.race([p, new Promise((r) => setTimeout(() => r({ timeout: true }), ms))])
    const out = {}
    try {
      out.config = await t(chrome.runtime.sendMessage({ type: 'config:get', payload: {} }), 6000)
    } catch (e) {
      out.err = String(e).slice(0, 200)
    }
    return out
  })
  log('6. config:get →', JSON.stringify(res).slice(0, 500))
  await popup.close()
} catch (e) {
  log('异常:', e.message.slice(0, 300))
}
await browser.disconnect()
log('结束')
