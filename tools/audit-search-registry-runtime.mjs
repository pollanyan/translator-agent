#!/usr/bin/env node
/**
 * 真机核对「搜索注册表 → 运行时 DOM」全量对齐（F-357）。
 *
 * ⚠️ **静态扫 HTML 不够**：快捷键页的分组是**运行时重建**的
 *   （`rebuildCardsByMarker`），静态 HTML 里没有 `shortcuts.hover` 这个
 *   `data-settings-target`，但真机 DOM 里有 ⇒ 静态扫描会误判成「死条目」。
 *   ⇒ 本探针以**真机运行时 DOM** 为准。
 *
 * 做法：
 *   ① 读 `src/ui/options-modern/search-registry.ts` 的 147 条注册项；
 *   ② 打开真实扩展的设置页，**逐个导航分区**（因为目标可能不在当前页，
 *      但 DOM 里始终存在 —— 设置页是单页多分区，目标节点都在 DOM 里）；
 *   ③ 在运行时 DOM 里逐条查 `[data-settings-target="<id>"]`；
 *   ④ 报告「路由页存在 ⇒ 会进搜索，但目标不存在 ⇒ 点了没反应」的死条目。
 *
 * 用法：node tools/audit-search-registry-runtime.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = resolve(import.meta.dirname, '..')
const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)
const executablePath = CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome / Edge')
  process.exit(2)
}
const extPath = join(root, 'dist')
if (!existsSync(join(extPath, 'manifest.json'))) {
  console.error('缺少 dist/ —— 先跑 npm run build')
  process.exit(2)
}

// ① 解析注册表
const registrySrc = readFileSync(join(root, 'src/ui/options-modern/search-registry.ts'), 'utf8')
const entries = []
for (const m of registrySrc.matchAll(
  /\{\s*id:\s*'([^']+)'\s*,\s*route:\s*'([^']+)'\s*,\s*labelKey:\s*'([^']+)'\s*,\s*label:\s*'([^']*)'/g,
)) {
  entries.push({ id: m[1], route: m[2], labelKey: m[3], label: m[4] })
}
console.log(`注册表条目：${entries.length}`)

// ①b 解析可用性表（`ITEM_AVAILABILITY` 里标 false 的条目**不进搜索**，
//     与原版 `itemAvailability[id] === false` 的语义一致 ⇒ 不是死条目）
const availSrc = readFileSync(join(root, 'src/ui/options-modern/item-availability.ts'), 'utf8')
const unavailable = new Set()
for (const m of availSrc.matchAll(/^\s*'([^']+)':\s*false,/gm)) {
  unavailable.add(m[1])
}
console.log(`可用性表标为不可用：${unavailable.size} 条`)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
    '--user-data-dir=/tmp/audit-search-registry-runtime',
  ],
})

try {
  await sleep(4000)
  const target = (await browser.targets()).find((t) => t.url().startsWith('chrome-extension://'))
  if (!target) throw new Error('未找到扩展页面 target')
  const extensionId = new URL(target.url()).host
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 1400 })
  await page.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle2' })
  await sleep(2500)

  // ② 逐个分区点一遍，触发所有分区渲染（有些控件只在激活时构建）
  const sections = await page.evaluate(() =>
    [...document.querySelectorAll('[data-section]')].map((e) => e.getAttribute('data-section')),
  )
  for (const s of sections) {
    await page.evaluate((sec) => {
      const el = document.querySelector(`[data-section="${sec}"]`)
      const nav = [...document.querySelectorAll('[data-nav], nav a')].find(
        (a) => (a.getAttribute('data-nav') ?? '') === sec,
      )
      ;(nav ?? el)?.click()
    }, s)
    await sleep(400)
  }
  await sleep(800)

  // ③ 运行时 DOM 里的全部 target + 分区
  const runtime = await page.evaluate(() => {
    const targets = new Set(
      [...document.querySelectorAll('[data-settings-target]')].map((e) =>
        e.getAttribute('data-settings-target'),
      ),
    )
    const liveSections = new Set(
      [...document.querySelectorAll('[data-section]')].map((e) => e.getAttribute('data-section')),
    )
    return { targets: [...targets], liveSections: [...liveSections] }
  })
  const targetSet = new Set(runtime.targets)
  const liveSections = new Set(runtime.liveSections)

  console.log(`运行时 DOM 里的 data-settings-target：${targetSet.size} 个`)
  console.log(`运行时分区：${[...liveSections].join(', ')}`)

  // ④ 分四类
  const dead = []
  const filteredByRoute = []
  const filteredByAvailability = []
  const alive = []
  for (const e of entries) {
    if (unavailable.has(e.id)) {
      // 可用性表标 false ⇒ **本来就不进搜索** ⇒ 不是死条目
      filteredByAvailability.push(e)
      continue
    }
    if (targetSet.has(e.id)) {
      alive.push(e)
      continue
    }
    if (!liveSections.has(e.route)) {
      filteredByRoute.push(e)
      continue
    }
    dead.push(e)
  }

  console.log(`\n✅ 目标存在（进搜索且可定位）：${alive.length} 条`)
  console.log(`ℹ️ 路由页不存在（原版即被 if (!i) continue 过滤）：${filteredByRoute.length} 条`)
  console.log(`ℹ️ 可用性表标为不可用（不进搜索）：${filteredByAvailability.length} 条`)
  console.log(`\n❌ 死条目（会进搜索，但目标不存在 ⇒ 点了没反应）：${dead.length} 条`)
  for (const e of dead) {
    console.log(`   ${e.id.padEnd(52)} route=${e.route.padEnd(14)} 「${e.label}」`)
  }

  await browser.close()

  if (dead.length) {
    console.error(`\n❌ ${dead.length} 条死条目需处理`)
    process.exit(1)
  }
  console.log('\n✅ 注册表与运行时 DOM 全量对齐')
} finally {
  await browser.close()
}
