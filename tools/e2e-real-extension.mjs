#!/usr/bin/env node
/**
 * **真实扩展上下文**冒烟（不是 `file://` 降级）。
 *
 * ## 为什么必须要这个
 *
 * 此前所有 UI 验证都在 `file://` 下跑 —— 没有 `chrome.i18n`（文案显示成 `ui_xxx`）、
 * 没有 `chrome.storage`。**扩展能不能被 Chrome 接受、`_locales` 是否合法、
 * 文案是否真的本地化，这三件事在降级口径下永远测不到。**
 *
 * 实测教训：`_locales/*\/messages.json` 里有 3 个非法键（`browser.openOptionsPage`
 * 等，含 `.` / `-`）⇒ Chrome **拒绝加载整个扩展**，而 12 步门禁全绿、
 * `ui-smoke` 也「通过」（因为它降级成 `file://`）。用户手动加载时才暴露。
 *
 * ## 用法
 *
 *   node tools/e2e-real-extension.mjs [--chrome=<path>]
 *
 * 默认找一个能跑 `--load-extension` 的 Chrome for Testing（见 findChrome）。
 * 品牌版 Chrome/Edge ≥137 会静默忽略该 flag，所以必须用 CFT。
 *
 * 退出码：0 全通过；1 有失败；2 环境不可用。
 */

import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EXT = join(root, 'dist')

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]

/** 找一个支持 `--load-extension` 的 Chrome for Testing。 */
function findChrome() {
  const explicit = arg('chrome')
  if (explicit) return existsSync(explicit) ? explicit : null
  const candidates = [
    '/tmp/cft131/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ]
  return candidates.find((p) => existsSync(p)) ?? null
}

const chromePath = findChrome()
if (!chromePath) {
  console.log('[e2e-real] ⚠️ 找不到 Chrome for Testing，跳过（见脚本头部说明）')
  process.exit(2)
}
if (!existsSync(join(EXT, 'manifest.json'))) {
  console.log('[e2e-real] ⚠️ dist/manifest.json 不存在，先跑 npm run build')
  process.exit(2)
}

const results = []
const check = (label, ok, detail = '') => {
  results.push({ label, ok, detail })
  console.log(`  ${ok ? '✅' : '❌'} ${label}${detail ? ' — ' + detail : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  protocolTimeout: 90000,
  args: [
    '--no-sandbox',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    `--user-data-dir=/tmp/e2e-real-${Date.now()}`,
  ],
})

try {
  await new Promise((r) => setTimeout(r, 3500))
  const targets = await browser.targets()
  const sw = targets.find((t) => t.type() === 'service_worker')

  // ① 扩展被 Chrome 接受（manifest + _locales 合法）
  check('Chrome 接受了扩展（SW 已启动）', !!sw, sw ? sw.url() : '未找到 service_worker')
  if (!sw) {
    console.log('\n[e2e-real] ❌ 扩展加载失败 —— 检查 manifest / _locales 合法性')
    process.exit(1)
  }
  const extId = new URL(sw.url()).host

  // ② options 页在真实扩展上下文里渲染
  const page = await browser.newPage()
  await page.goto(`chrome-extension://${extId}/options.html#general`, {
    waitUntil: 'domcontentloaded',
  })
  await new Promise((r) => setTimeout(r, 3000))

  const info = await page.evaluate(() => {
    const panels = document.querySelectorAll('.settings-v2-panel[data-section="general"]').length
    const secs = [
      ...document.querySelectorAll(
        '.settings-v2-panel[data-section="general"] .settings-v2-section',
      ),
    ]
    const titles = secs.map(
      (s) => s.querySelector('.settings-v2-section-title')?.textContent?.trim() ?? '',
    )
    return {
      hasChromeI18n: typeof chrome !== 'undefined' && !!chrome.i18n,
      panels,
      cards: secs.length,
      titles,
    }
  })

  check('真实 chrome.i18n 可用', info.hasChromeI18n)
  check('「基本设置」8 张卡', info.cards === 8, `实测 ${info.cards}`)

  const EXPECTED = [
    '通用偏好',
    '阅读方式',
    '译文样式',
    '段落与加载',
    '翻译范围',
    '连续翻译',
    '规则与例外',
    '高级选项',
  ]
  check(
    '8 张卡标题是中文且逐字对原版',
    info.titles.join(',') === EXPECTED.join(','),
    info.titles.join(','),
  )

  const noRawKey = info.titles.every((t) => !/^ui_[0-9a-f]{8}$/.test(t))
  check('标题不是未本地化的 ui_ 键', noRawKey)

  check('panel 不重复（F-291）', info.panels === 2, `实测 ${info.panels}`)
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n[e2e-real] ${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length === 0 ? 0 : 1)
