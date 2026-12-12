#!/usr/bin/env node
/**
 * 真机核对「快捷键」页（F-356）。
 *
 * 加载**真实扩展**（`dist/`）到 Edge，走完整渲染链路，读出：
 *   ① 3 个 section 的标题与说明文案；
 *   ② 每个 section 下的 command 行数与行标题；
 *   ③ 搜索「字幕」「输入框」是否还命中已删的功能。
 *
 * 断言：
 *   - 常用操作卡**不含**「翻译当前输入框内容」行（F-356 删掉）；
 *   - 页面与字幕卡的说明**不含**「字幕预翻译」（F-256 改文案）；
 *   - 常用操作卡的说明**不含**「输入框」「侧边栏」（F-356 改文案）；
 *   - 卡标题仍是原版字面「常用操作」/「页面与字幕」（**不改**）。
 *
 * 用法：node tools/verify-shortcuts-page.mjs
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
    '--user-data-dir=/tmp/verify-shortcuts-page',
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
  await page.goto(`chrome-extension://${extensionId}/options.html`, {
    waitUntil: 'networkidle2',
  })
  await sleep(2000)

  // ⚠️ hash 路由在首屏会被重置（页面启动时按 `location.hash` 选面板）⇒
  //   **点侧栏**切到「快捷键」，与真实用户路径一致。
  const switched = await page.evaluate(() => {
    const nav = [...document.querySelectorAll('[data-nav-id], .settings-v2-nav a, nav a')].find(
      (a) => (a.textContent ?? '').trim() === '快捷键',
    )
    if (!nav) return false
    nav.click()
    return true
  })
  if (!switched) throw new Error('侧栏未找到「快捷键」入口')
  await sleep(1500)

  const snapshot = await page.evaluate(() => {
    // ⚠️ 快捷键页的分组是**运行时重建**的（`rebuildCardsByMarker`），
    //   重建后的 class 是 `settings-v2-section`（**不是** HTML 静态写着的
    //   `settings-v2-shortcut-section`）⇒ 按 `data-settings-target` 取。
    // ⚠️ **只查「存在」不够** —— 必须查**可见**（高度 > 2），
    //   否则「另一个面板里也有同样的 DOM」会被误判为通过。
    const visible = (el) => el.getBoundingClientRect().height > 2
    const sections = [...document.querySelectorAll('section[data-settings-target^="shortcuts."]')]
      .filter((s) => s.querySelector('header h2') && visible(s))
      .map((s) => {
        const h2 = s.querySelector('header h2')
        const desc = s.querySelector('header p')
        const rows = [...s.querySelectorAll('[data-settings-target^="shortcuts.command."]')]
          .filter(visible)
          .map((r) => ({
            target: r.getAttribute('data-settings-target'),
            label: r.querySelector('label')?.textContent?.trim() ?? null,
          }))
        return {
          target: s.getAttribute('data-settings-target'),
          title: h2?.textContent?.trim() ?? null,
          description: desc?.textContent?.trim() ?? null,
          rows,
        }
      })
    const visiblePanels = [...document.querySelectorAll('.settings-v2-panel')]
      .filter(visible)
      .map((e) => e.dataset.section)
    const allText = document.body.innerText
    return { sections, visiblePanels, allText }
  })

  console.log(JSON.stringify(snapshot.sections, null, 2))

  const common = snapshot.sections.find((s) => s.target === 'shortcuts.common')
  const pageSubtitle = snapshot.sections.find((s) => s.target === 'shortcuts.page-subtitle')

  // ⓿ 当前可见的面板必须就是快捷键页（否则下面的断言都在测别的面板）
  check(
    snapshot.visiblePanels.length === 1 && snapshot.visiblePanels[0] === 'shortcuts',
    `当前可见面板应只有 shortcuts，实际 ${JSON.stringify(snapshot.visiblePanels)}`,
  )

  check(!!common, '未找到可见的 shortcuts.common 分组')
  check(!!pageSubtitle, '未找到 shortcuts.page-subtitle 分组')

  // ① 卡标题保持原版字面（不改）
  check(common?.title === '常用操作', `常用操作卡标题应仍是「常用操作」，实际「${common?.title}」`)
  check(
    pageSubtitle?.title === '页面与字幕',
    `页面与字幕卡标题应仍是「页面与字幕」，实际「${pageSubtitle?.title}」`,
  )

  // ② 输入框行已删
  const inputBoxRow = common?.rows.find((r) => r.target?.includes('translateInputBox'))
  check(
    !inputBoxRow,
    `常用操作卡不应有 translateInputBox 行，实际有：${JSON.stringify(inputBoxRow)}`,
  )
  check(!snapshot.allText.includes('翻译当前输入框内容'), '页面不应出现「翻译当前输入框内容」')

  // ③ 两张卡的说明文案已收窄
  check(
    common?.description === '设置网页翻译的快捷操作',
    `常用操作卡说明应改为「设置网页翻译的快捷操作」，实际「${common?.description}」`,
  )
  check(
    pageSubtitle?.description === '设置译文显示、全文翻译快捷键',
    `页面与字幕卡说明应改为「设置译文显示、全文翻译快捷键」，实际「${pageSubtitle?.description}」`,
  )
  check(!snapshot.allText.includes('字幕预翻译'), '页面不应出现「字幕预翻译」')
  check(!snapshot.allText.includes('侧边栏的快捷操作'), '常用操作卡说明不应再提「侧边栏」')

  // ④ 搜索里也不该再命中已删的功能
  await page.keyboard.down('Meta')
  await page.keyboard.press('KeyK')
  await page.keyboard.up('Meta')
  await sleep(600)
  await page.keyboard.type('字幕')
  await sleep(900)
  const searchHits = await page.evaluate(() =>
    [...document.querySelectorAll('.settings-v2-search-result')]
      .map((e) => e.textContent?.trim() ?? '')
      .filter(Boolean),
  )
  console.log('\n搜索「字幕」命中：', JSON.stringify(searchHits, null, 1))
  check(
    !searchHits.some((t) => t.includes('翻译当前输入框内容')),
    '搜索「字幕」不应命中「翻译当前输入框内容」',
  )

  // 截图前：关掉搜索弹层 + 滚到快捷键面板顶部（否则截到的是别的面板）
  await page.keyboard.press('Escape')
  await sleep(400)
  await page.evaluate(() => {
    const panel = document.querySelector('.settings-v2-panel[data-section="shortcuts"]')
    panel?.scrollIntoView({ block: 'start' })
  })
  await sleep(600)
  await page.screenshot({ path: '/tmp/verify-shortcuts-page.png' })
  console.log('\n截图 → /tmp/verify-shortcuts-page.png')
  console.log('页面错误：', errors)

  if (problems.length) {
    console.error(`\n❌ ${problems.length} 个问题：`)
    for (const p of problems) console.error('  -', p)
    process.exitCode = 1
  } else {
    console.log('\n✅ 快捷键页与 F-356 的改动一致')
  }
} finally {
  await browser.close()
}
