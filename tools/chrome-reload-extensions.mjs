#!/usr/bin/env node
/**
 * 重载 Chrome 里已安装的两个扩展，并确认它们的 service worker 起来了。
 *
 * 背景（2026-11-02 查实）：复制 profile 后重启 Chrome，两个扩展的
 * **background service worker 起不来**（`DidStartWorkerFail`）→
 * content script 发消息没有接收端（`Could not establish connection`）→
 * 原版的 Alt+W 无效、我们的扩展也不响应。
 * 在 `chrome://extensions` 点一次「重新加载」即可修复。
 *
 * 用法：
 *   node tools/chrome-reload-extensions.mjs [--attach=http://127.0.0.1:9222]
 *
 * 副作用：重载扩展会清掉扩展的运行状态（配置仍在 chrome.storage.local），
 *   但**不会**改页面上的译文 —— 采集前需要重新触发翻译。
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

/** 我们与原版在扩展页上的名字（用于定位卡片）。 */
const TARGET_NAME = /沉浸式翻译|translator-agent|网页翻译/

function parseArgs(argv) {
  const args = { attach: 'http://127.0.0.1:9222' }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'attach' && value) args.attach = value
  }
  return args
}

/**
 * 取浏览器 WebSocket 端点。
 *
 * 优先读 HTTP 发现端点 `/json/version`（Chrome 153 显式
 * `--remote-debugging-port` 时可用）；失败再退回 profile 的
 * `DevToolsActivePort`（那里只有随机分配的内部端口时不能用）。
 */
async function resolveEndpoint(attach) {
  const base = attach.replace(/\/$/, '')
  try {
    const response = await fetch(`${base}/json/version`)
    if (response.ok) {
      const json = await response.json()
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl
    }
  } catch {
    // 继续走 DevToolsActivePort
  }

  const profiles = [
    process.env.CHROME_PROFILE,
    join(homedir(), '.config', 'google-chrome'),
    '/tmp/chrome-matrix-profile',
  ].filter(Boolean)
  for (const dir of profiles) {
    try {
      const content = await readFile(join(dir, 'DevToolsActivePort'), 'utf-8')
      const [port, path] = content.split('\n')
      if (port && path) return `ws://127.0.0.1:${port.trim()}${path.trim()}`
    } catch {
      // 试下一个
    }
  }
  throw new Error(`连不上 ${attach}：/json/version 不可用，也没找到 DevToolsActivePort`)
}

/** 列出当前的 service worker target。 */
async function listServiceWorkers(browser) {
  return browser
    .targets()
    .filter((target) => target.type() === 'service_worker')
    .map((target) => target.url())
}

const args = parseArgs(process.argv.slice(2))
const endpoint = await resolveEndpoint(args.attach)
const browser = await puppeteer.connect({ browserWSEndpoint: endpoint, protocolTimeout: 60_000 })

try {
  const page = await browser.newPage()
  await page.goto('chrome://extensions/', { waitUntil: 'domcontentloaded' })
  await new Promise((resolve) => setTimeout(resolve, 2500))

  const clicked = await page.evaluate((pattern) => {
    const re = new RegExp(pattern)
    const manager = document.querySelector('extensions-manager')
    const list = manager?.shadowRoot?.querySelector('extensions-item-list')
    const items = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
    const done = []
    for (const item of items) {
      const root = item.shadowRoot
      if (!root) continue
      const name = (root.querySelector('#name')?.textContent ?? '').trim()
      if (!re.test(name)) continue
      const button = root.querySelector('#dev-reload-button')
      if (button) {
        button.click()
        done.push(`${name.slice(0, 24)} → 已重载`)
      } else {
        done.push(`${name.slice(0, 24)} → 没有重载按钮`)
      }
    }
    return done
  }, TARGET_NAME.source)

  if (!clicked.length) console.log('（扩展列表里没找到我们的两个扩展 —— 检查 profile？）')
  else console.log(clicked.join('\n'))

  await new Promise((resolve) => setTimeout(resolve, 4000))
  const workers = await listServiceWorkers(browser)
  console.log(`service worker：${workers.length} 个`)
  for (const url of workers) console.log(`  ${url.slice(0, 110)}`)
  if (workers.length === 0) {
    console.error('仍没有 service worker —— 看 Chrome 启动日志里的 DidStartWorkerFail')
    process.exitCode = 1
  }
} finally {
  await browser.disconnect()
}
