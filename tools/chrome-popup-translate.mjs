#!/usr/bin/env node
/**
 * 用**真实 popup**触发原版（沉浸式翻译）的整页翻译 —— 全自动，不用人点。
 *
 * 为什么必须走真 popup（2026-11-02 查实）：
 * - 原版的 `chrome.commands` 快捷键（Alt+W）在这个 profile 里**无响应**；
 * - 原版 popup 页**作为标签页打开**时没有 `activeTab` 权限 →
 *   `tabs.sendMessage` 发不到网页 → 点击无效（还会显示「暂无权限翻译当前页面」）；
 * - 只有**工具栏图标弹出的真 popup**能用（用户手动点，完全正常）。
 *
 * 做法（都是像素定位，不写死坐标）：
 * 1. 截 Chrome 窗口 → 在工具栏行里找**粉红色小图标**（原版 action 图标）；
 * 2. xdotool 点它 → 真 popup 弹出（位于图标下方）；
 * 3. 再截屏 → 找**面积最大的粉红色块**（popup 里的「翻译」主按钮）→ 点它。
 *
 * 用法：
 *   node tools/chrome-popup-translate.mjs            # 只点一次（翻译当前活动页）
 *   node tools/chrome-popup-translate.mjs --url=...  # 先把该 URL 的标签页置前再点
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)

/** 粉红色判定（Chrome 的粉红 ≈ rgb(233,30,99)，深色主题下按钮更亮）。 */
function isPink(r, g, b) {
  return r > 150 && g < 120 && b > 60 && b < 190 && r - g > 80
}

/** 截取 Chrome 窗口，返回 { width, height, data }（RGB24）。 */
function capture(wid, width, height) {
  execFileSync('bash', [
    '-c',
    `xwd -id ${wid} -out /tmp/_popupcap.xwd && ffmpeg -y -loglevel error -i /tmp/_popupcap.xwd -f rawvideo -pix_fmt rgb24 /tmp/_popupcap.rgb`,
  ])
  return { width, height, data: readFileSync('/tmp/_popupcap.rgb') }
}

/** 在指定条带里找粉红色像素的连通块（简单聚类：按 x 方向分列）。 */
function findPinkClusters(img, y0, y1, x0 = 0, x1 = img.width, minPixels = 40) {
  const { width, data } = img
  const at = (x, y) => {
    const o = (y * width + x) * 3
    return [data[o], data[o + 1], data[o + 2]]
  }
  const cols = new Map()
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const [r, g, b] = at(x, y)
      if (!isPink(r, g, b)) continue
      const arr = cols.get(x) ?? []
      arr.push(y)
      cols.set(x, arr)
    }
  }
  // 把相邻列合并成簇
  const clusters = []
  let cur = null
  for (const x of [...cols.keys()].sort((a, b) => a - b)) {
    if (cur && x - cur.x1 <= 3) {
      cur.x1 = x
      cur.ys.push(...cols.get(x))
    } else {
      if (cur) clusters.push(cur)
      cur = { x0: x, x1: x, ys: cols.get(x) }
    }
  }
  if (cur) clusters.push(cur)
  return clusters
    .filter((c) => c.ys.length >= minPixels)
    .map((c) => ({
      x0: c.x0,
      x1: c.x1,
      y0: Math.min(...c.ys),
      y1: Math.max(...c.ys),
      pixels: c.ys.length,
      cx: Math.round((c.x0 + c.x1) / 2),
      cy: Math.round((Math.min(...c.ys) + Math.max(...c.ys)) / 2),
    }))
}

function click(x, y) {
  execFileSync('xdotool', ['mousemove', String(x), String(y)])
  execFileSync('bash', ['-c', 'sleep 0.25'])
  execFileSync('xdotool', ['click', '--clearmodifiers', '1'])
}

const wid = execFileSync('bash', ['-c', "xdotool search --name 'Google Chrome' | head -1"], {
  encoding: 'utf8',
}).trim()
if (!wid) throw new Error('找不到 Chrome 窗口')
const geo = execFileSync('xdotool', ['getwindowgeometry', '--shell', wid], { encoding: 'utf8' })
const width = Number(/WIDTH=(\d+)/.exec(geo)[1])
const height = Number(/HEIGHT=(\d+)/.exec(geo)[1])
const originX = Number(/X=(-?\d+)/.exec(geo)[1])
const originY = Number(/Y=(-?\d+)/.exec(geo)[1])
console.log(`窗口 ${wid} ${width}x${height} @${originX},${originY}`)

execFileSync('xdotool', ['windowactivate', '--sync', wid])
execFileSync('bash', ['-c', 'sleep 0.4'])

// ① 先用 CDP 把目标标签页**置前**（popup 的「翻译」作用于当前活动标签页；
// 只靠采集器的 Page.bringToFront 不够 —— Chrome 窗口失焦时它只切标签，
// 不激活窗口，活动标签页可能仍是别的页）。
if (args.url) {
  try {
    const ver = JSON.parse(
      execFileSync(
        'bash',
        ['-c', "curl -s --max-time 5 http://127.0.0.1:9222/json/version"],
        { encoding: 'utf8' },
      ),
    )
    const puppeteer = (await import('puppeteer-core')).default
    const browser = await puppeteer.connect({
      browserWSEndpoint: ver.webSocketDebuggerUrl,
      protocolTimeout: 30_000,
    })
    const pages = await browser.pages()
    const target = pages.find((p) => p.url().startsWith(args.url))
    if (target) {
      await target.bringToFront()
      console.log(`目标标签页已置前：${args.url}`)
    } else {
      console.warn(`没找到 URL 前缀匹配的标签页：${args.url}`)
    }
    await browser.disconnect()
    execFileSync('bash', ['-c', 'sleep 0.6'])
  } catch (error) {
    console.warn('CDP 置前失败：', String(error.message).slice(0, 120))
  }
}

// ① 工具栏行里的粉色图标（原版 action 图标）
let img = capture(wid, width, height)
const icons = findPinkClusters(img, 44, 84, Math.floor(width * 0.55), width, 20)
if (!icons.length) throw new Error('工具栏里没找到粉红色图标（是原版吗？）')
icons.sort((a, b) => b.pixels - a.pixels)
const icon = icons[0]
console.log(`粉色图标 @(${icon.cx},${icon.cy})  ${icon.x1 - icon.x0}x${icon.y1 - icon.y0}`)
click(originX + icon.cx, originY + icon.cy)

// ② popup 弹出 → 找面积最大的粉色块（「翻译」主按钮）
execFileSync('bash', ['-c', 'sleep 1.6'])
img = capture(wid, width, height)
const buttons = findPinkClusters(img, 100, Math.min(height - 20, 700), 0, width, 400)
if (!buttons.length) throw new Error('popup 里没找到粉色主按钮')
buttons.sort((a, b) => b.pixels - a.pixels)
const button = buttons[0]
console.log(`粉色按钮 @(${button.cx},${button.cy})  ${button.x1 - button.x0}x${button.y1 - button.y0}`)
click(originX + button.cx, originY + button.cy)
console.log('已点击「翻译」')
