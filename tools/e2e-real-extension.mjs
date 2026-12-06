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
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EXT = join(root, 'dist')

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]

/**
 * 起一个本地 HTTP 服务供翻译链路测试用。
 *
 * ⚠️ 不能用 `file://` 或 `data:`：
 * - `file://` 需要用户在扩展详情页手动勾「允许访问文件网址」；
 * - `data:` 不在 `content_scripts.matches` 里（`<all_urls>` 不含 data）。
 * ⇒ 必须用真实 `http://`。
 */
function startServer() {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>probe</title></head>
<body><article>
<h1>Hello World</h1>
<p id="p1">The quick brown fox jumps over the lazy dog.</p>
<p id="p2">This is a second paragraph for translation testing.</p>
<ul><li>Faster page loading</li><li>Better memory usage</li></ul>
<table><tr><th>Version</th><th>Date</th></tr><tr><td>2.0</td><td>December 2026</td></tr></table>
</article></body></html>`
  return new Promise((done) => {
    const server = createServer((req, res) => {
      if (req.url === '/probe.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        res.end(html)
      } else {
        res.writeHead(404)
        res.end('nope')
      }
    })
    server.listen(0, '127.0.0.1', () => done({ server, port: server.address().port }))
  })
}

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

const { server, port } = await startServer()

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

  // ③ popup 在真实扩展上下文里可用（这是 `file://` 永远测不到的）
  const popup = await browser.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  await new Promise((r) => setTimeout(r, 2500))
  const p1 = await popup.evaluate(() => {
    const texts = [...document.querySelectorAll('button')]
      .map((b) => b.textContent.trim())
      .filter(Boolean)
    const more = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes('更多功能'),
    )
    more?.click()
    return { texts, hasMore: !!more }
  })
  await new Promise((r) => setTimeout(r, 500))
  const p2 = await popup.evaluate(() => ({
    drawerOpen: document.getElementById('more-drawer')?.hidden === false,
    items: [...document.querySelectorAll('#more-drawer button, #more-drawer a')]
      .map((x) => x.textContent.trim())
      .filter(Boolean),
  }))

  // 主按钮文案：真实 chrome.i18n 下应是「翻译 (⌥+⇧+T)」而不是 ui_ key
  const mainBtn = p1.texts.find((t) => t.startsWith('翻译')) ?? ''
  check('popup 主按钮文案已本地化', /^翻译/.test(mainBtn), mainBtn)
  check('popup 主按钮带快捷键标注', /⌥|Alt/i.test(mainBtn), mainBtn)
  check('「更多功能」抽屉能打开', p2.drawerOpen)
  check(
    '抽屉条目已本地化（非 ui_ 键）',
    p2.items.length > 0 && p2.items.every((t) => !/^ui_[0-9a-f]{8}$/.test(t)),
    p2.items.slice(0, 4).join(' / '),
  )

  // ④ chrome.storage 真实可写（真实扩展上下文独有）
  const storageOk = await popup.evaluate(async () => {
    try {
      await chrome.storage.local.set({ __probe__: 1 })
      const got = await chrome.storage.local.get('__probe__')
      await chrome.storage.local.remove('__probe__')
      return got.__probe__ === 1
    } catch {
      return false
    }
  })
  check('chrome.storage 真实可读写', storageOk)

  // ⑤ 真实翻译链路（本会话最重要的一项：此前从未在真实扩展里跑过）
  //
  // 用真实 http 页面（`file://` 需要用户手动勾「允许访问文件网址」，不可靠）。
  // 在 content script 的**隔离世界**里发 `translate:page`，然后断言页面真的
  // 出现了双语译文。这一步同时验证：content 注入 → 消息通道 → 服务调用 →
  // 渲染落位，整条链路。
  const trPage = await browser.newPage()
  const trCdp = await trPage.createCDPSession()
  const trCtxs = []
  await trCdp.send('Runtime.enable')
  trCdp.on('Runtime.executionContextCreated', ({ context }) => {
    trCtxs.push({ id: context.id, origin: context.origin || '' })
  })
  await trPage.goto(`http://127.0.0.1:${port}/probe.html`, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, 3000))

  const trExt = trCtxs.find((c) => c.origin.startsWith('chrome-extension://'))
  check('content script 注入了隔离世界', !!trExt, trExt ? `ctx ${trExt.id}` : '未找到')

  if (trExt) {
    const beforeLen = await trPage.evaluate(() => document.body.innerHTML.length)
    const started = await trCdp.send('Runtime.evaluate', {
      expression: `chrome.runtime.sendMessage({ type: 'translate:page', payload: { toPageEnd: true } })
        .then(r => JSON.stringify(r)).catch(e => JSON.stringify({ err: String(e).slice(0,120) }))`,
      contextId: trExt.id,
      awaitPromise: true,
      returnByValue: true,
    })
    const parsed = JSON.parse(started.result.value || '{}')
    check('translate:page 被接受', parsed.ok === true, started.result.value?.slice(0, 80))

    await new Promise((r) => setTimeout(r, 8000))
    const trAfter = await trPage.evaluate(() => ({
      htmlLen: document.body.innerHTML.length,
      wrappers: document.querySelectorAll('[class*="immersive-translate"]').length,
      text: document.body.innerText,
    }))
    check(
      '页面 DOM 增长（译文已落位）',
      trAfter.htmlLen > beforeLen + 300,
      `${beforeLen} → ${trAfter.htmlLen}`,
    )
    check('出现译文 wrapper', trAfter.wrappers > 0, `${trAfter.wrappers} 个`)
    // 原文仍在 + 有中文译文 ⇒ 双语对照
    check(
      '双语对照：原文与译文并存',
      /Hello World/.test(trAfter.text) && /[\u4e00-\u9fff]/.test(trAfter.text),
      trAfter.text.replace(/\s+/g, ' ').slice(0, 90),
    )
    // 节点类型覆盖：h1 / p / li / th / td 都要译到。只测 `<p>` 会漏掉
    // 表格与列表的落位逻辑 —— 那是 `renderParagraph()` 里最容易出问题的分支
    // （实测：表格单元格若落位错，会整行串到下一格）。
    const flat = trAfter.text.replace(/\s+/g, ' ')
    check(
      '表格表头已翻译（th: Version → 中文）',
      /Version\s*[\u4e00-\u9fff]/.test(flat),
      (flat.match(/Version[^A-Za-z]{0,12}/) ?? [''])[0],
    )
    // ⚠️ 两个坑（都踩过）：
    //   1. `2.0` 这种**纯数字不该被翻译** —— 别断言它变中文；
    //   2. 原文里也有 `2026`（`December 2026` 与 `2026年12月`）⇒
    //      `/December\s*2026\s*[\u4e00-\u9fff]/` 会匹配到**第一个** 2026 然后失败。
    //      ⇒ 改成直接找「中文年份」这个唯一形态。
    check(
      '表格单元格已翻译（td: December 2026 → 2026年12月）',
      /\d{4}\s*年\s*\d{1,2}\s*月/.test(flat),
      (flat.match(/\d{4}\s*年[^A-Za-z]{0,6}/) ?? [''])[0],
    )
    check(
      '列表项已翻译（li）',
      /(Faster page loading|Better memory usage)[\s\S]{0,30}?[\u4e00-\u9fff]/.test(flat),
      (flat.match(/(Faster|Better)[^A-Za-z]{0,20}/) ?? [''])[0],
    )
  }
} finally {
  await browser.close()
  server.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n[e2e-real] ${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length === 0 ? 0 : 1)
