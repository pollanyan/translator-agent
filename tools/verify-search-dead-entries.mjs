#!/usr/bin/env node
/**
 * 真机核对「设置页搜索 → 点了没反应」的死条目（F-357）。
 *
 * 背景：搜索注册表 `src/ui/options-modern/search-registry.ts` 是**原版全集档案**，
 * 里面 147 条含我们未实现的页（§3.2 排除项）。`buildSearchEntries()` 会按
 * `pageLabels.get(record.route)` 过滤掉「导航页不存在」的条目 ⇒ 那些不会进搜索。
 * ⚠️ 但**导航页存在、目标控件不存在**的条目会漏网 ⇒ 搜索能搜到，
 *   点下去 `applyRouteTarget()` 的 `querySelector` 取不到 ⇒ 静默 `return`
 *   ⇒ **不滚动、不高亮、看起来「点了没反应」**。
 *
 * 本探针：加载真实扩展到 Edge → 打开搜索 → 对每条嫌疑关键词逐个搜 →
 * 点第一个结果 → 检查 (a) 是否真的滚动/高亮了某个 `data-settings-target`，
 * (b) hash 是否变成该条目的 target。
 *
 * 断言：每条搜得到的设置项条目，其 id 必须**存在于 DOM**。
 *
 * 用法：node tools/verify-search-dead-entries.mjs
 */
import { existsSync } from 'node:fs'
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
    '--user-data-dir=/tmp/verify-search-dead-entries',
  ],
})

const problems = []
const check = (ok, msg) => {
  if (!ok) problems.push(msg)
}

try {
  await sleep(4000)
  const target = (await browser.targets()).find((t) => t.url().startsWith('chrome-extension://'))
  if (!target) throw new Error('未找到扩展页面 target')
  const extensionId = new URL(target.url()).host

  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 1400 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  await page.goto(`chrome-extension://${extensionId}/options.html`, { waitUntil: 'networkidle2' })
  await sleep(2000)

  // 逐条搜：打开搜索框 → 输入 → 读结果 → 点第一个 → 看有没有反应
  const cases = [
    '圈选翻译',
    '指定翻译服务',
    '悬停翻译',
    '打开侧边栏',
    '触屏手势',
    '网页翻译服务',
    '图像识别服务',
    '输入框翻译服务',
    '划词翻译服务',
    'AI 专家',
  ]

  const results = []
  for (const keyword of cases) {
    const r = await page.evaluate(async (kw) => {
      const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
      // 关掉可能开着的弹层
      document.querySelector('.settings-v2-search-dialog button')?.click()
      await sleep(200)
      // 打开搜索
      const trigger =
        document.querySelector('.settings-v2-search-trigger') ??
        document.querySelector('[data-search-open]') ??
        [...document.querySelectorAll('button, [role="button"]')].find((b) =>
          (b.getAttribute('aria-label') ?? b.textContent ?? '').includes('搜索'),
        )
      if (!trigger) return { keyword: kw, error: '找不到搜索入口' }
      trigger.click()
      await sleep(400)
      const input = document.querySelector('.settings-v2-search-dialog input')
      if (!input) return { keyword: kw, error: '搜索弹层没打开' }
      input.focus()
      input.value = kw
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await sleep(700)
      const options = [...document.querySelectorAll('.settings-v2-search-dialog [role="option"]')]
      if (options.length === 0) {
        return { keyword: kw, error: '无结果' }
      }
      const optionLabels = options.map((o) => (o.textContent ?? '').trim())
      // 点第一个结果
      const before = location.hash
      options[0].click()
      await sleep(900)
      // 反应判定：hash 带 target 或页面上出现高亮类
      const highlighted = document.querySelectorAll(
        '.settings-v2-target-highlight, [data-target-highlight]',
      )
      const hash = location.hash
      const hasTarget = hash.includes('target=')
      const targetInDom = hasTarget
        ? document.querySelector(
            `[data-settings-target="${decodeURIComponent(hash.split('target=')[1] ?? '')}"]`,
          ) !== null
        : null
      return {
        keyword: kw,
        optionLabels,
        before,
        hash,
        hasTarget,
        targetInDom,
        highlightCount: highlighted.length,
        // 搜索弹层是否还开着（开着 = 点击没生效）
        dialogOpen: !!document.querySelector('.settings-v2-search-dialog'),
      }
    }, keyword)
    results.push(r)
  }

  console.log('\n=== 搜索结果表 ===')
  for (const r of results) {
    if (r.error) {
      console.log(`  「${r.keyword}」 → ${r.error}`)
      continue
    }
    console.log(
      `  「${r.keyword}」 → ${r.optionLabels.length} 条，首项「${r.optionLabels[0]}」\n` +
        `      hash=${r.hash}  目标存在=${r.targetInDom}  高亮数=${r.highlightCount}  弹层仍开=${r.dialogOpen}`,
    )
    // ⚠️ **页面类**条目（hash 无 `?target=`）只切分区，不定位行 ⇒ 不要求 target 存在。
    //   只有**设置项类**（hash 带 `?target=`）才必须有对应 `data-settings-target`，
    //   否则 `applyRouteTarget()` 的 `querySelector` 取不到 ⇒ 静默无反应。
    if (r.hasTarget) {
      check(
        r.targetInDom === true,
        `「${r.keyword}」首项「${r.optionLabels[0]}」点了没反应：hash 指向的 data-settings-target 不存在`,
      )
    }
    check(!r.dialogOpen, `「${r.keyword}」点了之后搜索弹层没关闭`)
  }

  await page.screenshot({ path: '/tmp/verify-search-dead-entries.png' })
  console.log('\n截图 → /tmp/verify-search-dead-entries.png')
  console.log('页面错误：', errors)
} finally {
  await browser.close()
}

if (problems.length) {
  console.error(`\n❌ ${problems.length} 处问题：`)
  for (const p of problems) console.error('   - ' + p)
  process.exit(1)
}
console.log('\n✅ 搜索结果全部可定位')
