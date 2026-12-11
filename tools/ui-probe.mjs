/**
 * 主动 UI 探测器：加载本项目（或原版），逐界面打开、逐控件交互，
 * 用 computed style / DOM 状态 / console 捕获自动发现「无反应、报错、空面板」。
 *
 * 用法：node tools/ui-probe.mjs [ours|orig]
 *   - ours：本项目 dist（默认）
 *   - orig：原插件（正确行为参照）
 *
 * 这是从多次「class 有但样式无」假阳性中沉淀的经验：
 * 一律看 computed style 与实际 DOM 变化，不只看 class/测试数字。
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const which = process.argv[2] ?? 'ours'
const dir =
  which === 'orig' ? resolveOriginalPluginDir() : '/Users/yanbl/work/translator-agent/dist'
const outDir = which === 'orig' ? '/tmp/probe-orig' : '/tmp/probe-ours'
mkdirSync(outDir, { recursive: true })
const exe = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const findings = []
function flag(level, area, msg, detail) {
  findings.push({ level, area, msg, detail })
  console.log(`  [${level}] ${area}: ${msg}${detail ? ` — ${detail}` : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: exe,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${dir}`,
    `--load-extension=${dir}`,
  ],
})
try {
  await wait(5000)
  const targets = await browser.targets()
  const t = targets.find((x) => x.url().startsWith('chrome-extension://'))
  let id = t?.url().split('/')[2]
  if (!id) {
    const c = await browser.target().createCDPSession()
    id = (await c.send('Extensions.loadUnpacked', { path: dir }))?.id
  }
  if (!id) {
    console.log('NO EXTENSION ID')
    process.exit(2)
  }
  console.log(`=== ${which} (${id}) ===`)

  // ---------- OPTIONS ----------
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160))
  })
  await page.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
  await wait(1500)

  // 1) 初始状态截图 + 基本检查
  await page.screenshot({ path: `${outDir}/options-initial.png` })
  const initial = await page.evaluate(() => ({
    title: document.title,
    navCount: document.querySelectorAll('.nav-item').length,
    sectionCount: document.querySelectorAll('.card.section, .section').length,
    scrollY: Math.round(window.scrollY),
    bodyTextLen: document.body.innerText.length,
  }))
  console.log('options initial:', JSON.stringify(initial))
  if (initial.bodyTextLen < 200) flag('WARN', 'options', '页面文本过少，可能渲染失败')

  // 2) 逐个导航点击，检查是否滚动到对应分区 + 高亮跟随
  const navIds = await page.evaluate(() =>
    [...document.querySelectorAll('.nav-item')].map((a) => a.dataset.nav),
  )
  for (const nav of navIds) {
    await page.evaluate((n) => document.querySelector(`.nav-item[data-nav="${n}"]`)?.click(), nav)
    await wait(500)
    const r = await page.evaluate((n) => {
      const el = document.getElementById(n)
      const active = document.querySelector('.nav-item.active')?.dataset.nav
      return {
        exists: !!el,
        active,
        top: el ? Math.round(el.getBoundingClientRect().top) : null,
        visible: el
          ? el.getBoundingClientRect().top < window.innerHeight &&
            el.getBoundingClientRect().bottom > 0
          : false,
      }
    }, nav)
    if (!r.exists) flag('ERROR', 'options-nav', `${nav}: 无对应分区元素`)
    else if (r.active !== nav) flag('WARN', 'options-nav', `${nav}: 点击后高亮是 ${r.active}`)
    else if (!r.visible) flag('WARN', 'options-nav', `${nav}: 点击后分区不在视口 (top=${r.top})`)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await wait(300)

  // 3) 逐个下拉：切换选项，检查值是否变化
  const selects = await page.evaluate(() =>
    [...document.querySelectorAll('select')].map((s) => ({
      id: s.id,
      count: s.options.length,
      value: s.value,
    })),
  )
  for (const s of selects) {
    if (!s.id || s.count < 2) {
      if (s.id) flag('WARN', 'options-select', `${s.id}: 选项数=${s.count}`)
      continue
    }
    const opts = await page.evaluate((id) => {
      const el = document.getElementById(id)
      return [...el.options].map((o) => o.value)
    }, s.id)
    const target = opts.find((o) => o && o !== s.value && !o.startsWith('__'))
    if (target) {
      await page.select(`#${s.id}`, target).catch(() => {})
      await wait(150)
      const now = await page.evaluate((id) => document.getElementById(id).value, s.id)
      if (now !== target) flag('WARN', 'options-select', `${s.id}: 选择 ${target} 后值=${now}`)
    }
  }

  // 4) 逐个可见开关（role=switch）：点击检查状态变化
  const switches = await page.evaluate(() =>
    [...document.querySelectorAll('input[role=switch]')].map((c) => ({
      id: c.id,
      checked: c.checked,
      visible: c.getBoundingClientRect().width > 0,
    })),
  )
  for (const sw of switches) {
    if (!sw.visible || !sw.id) continue
    const before = await page.evaluate((id) => document.getElementById(id).checked, sw.id)
    await page.evaluate((id) => document.getElementById(id).click(), sw.id)
    await wait(100)
    const after = await page.evaluate((id) => document.getElementById(id).checked, sw.id)
    if (before === after) flag('WARN', 'options-switch', `${sw.id}: 点击后状态未变 (${before})`)
  }

  // 5) 主题预览：逐主题切换，检查 computed style 是否变化
  if (await page.$('#p-theme')) {
    // 先确保「启用译文主题」开关打开（第 4 步可能把它关掉，导致预览全无样式）
    await page.evaluate(() => {
      const cb = document.getElementById('p-theme-enable')
      if (cb && !cb.checked) cb.click()
    })
    await page.evaluate(() =>
      document.getElementById('p-theme').scrollIntoView({ block: 'center' }),
    )
    await wait(300)
    const themes = await page.evaluate(() =>
      [...document.querySelectorAll('#p-theme option')].map((o) => o.value),
    )
    const styles = []
    for (const th of themes) {
      await page.select('#p-theme', th).catch(() => {})
      await wait(120)
      const st = await page.evaluate(() => {
        const e = document.getElementById('p-theme-preview')
        const s = getComputedStyle(e)
        return `${s.borderLeft}|${s.backgroundColor}|${s.textDecorationLine}|${s.borderBottom}|${s.fontStyle}|${s.fontWeight}`
      })
      styles.push({ th, st })
    }
    const distinct = new Set(styles.map((x) => x.st))
    if (distinct.size < 3)
      flag(
        'WARN',
        'options-theme',
        `主题预览样式变化过少：${distinct.size} 种/${themes.length} 主题`,
      )
    await page.screenshot({ path: `${outDir}/options-theme-preview.png` })
  }

  // 6) 服务弹窗：打开、检查、关闭
  if (await page.$('#svc-add')) {
    await page.click('#svc-add').catch(() => {})
    await wait(300)
    const dialog = await page.evaluate(() => {
      const d = document.querySelector('dialog.svc-editor')
      return { isDialog: d?.tagName === 'DIALOG', open: d?.open }
    })
    if (!dialog.isDialog) flag('WARN', 'options-dialog', '模型配置不是 dialog')
    if (which === 'ours' && !dialog.open) flag('WARN', 'options-dialog', '点添加后 dialog 未打开')
    await page.screenshot({ path: `${outDir}/options-dialog.png` })
    await page.keyboard.press('Escape').catch(() => {})
    await wait(200)
  }

  await page.screenshot({ path: `${outDir}/options-final.png` })

  // ---------- POPUP ----------
  const popup = await browser.newPage()
  await popup.setViewport({ width: 400, height: 620 })
  const perrors = []
  popup.on('pageerror', (e) => perrors.push(String(e).slice(0, 160)))
  await popup.goto(`chrome-extension://${id}/popup.html`, { waitUntil: 'networkidle2' })
  await wait(1200)
  await popup.screenshot({ path: `${outDir}/popup-initial.png` })

  const pinfo = await popup.evaluate(() => ({
    text: document.body.innerText.slice(0, 400),
    btnCount: document.querySelectorAll('button').length,
    selects: [...document.querySelectorAll('select')].map((s) => ({
      id: s.id,
      n: s.options.length,
    })),
  }))
  console.log('popup initial:', JSON.stringify(pinfo))
  if (pinfo.text.length < 80) flag('WARN', 'popup', 'popup 文本过少')

  // 打开 More 抽屉
  if (await popup.$('#open-more')) {
    await popup.click('#open-more').catch(() => {})
    await wait(300)
    const drawer = await popup.evaluate(() => {
      const d = document.getElementById('more-drawer')
      return { hidden: d?.hidden, h: d ? Math.round(d.getBoundingClientRect().height) : 0 }
    })
    if (drawer.hidden) flag('WARN', 'popup-drawer', '点更多功能后抽屉未打开')
    await popup.screenshot({ path: `${outDir}/popup-drawer.png` })
  }

  console.log('\n=== findings ===')
  if (findings.length === 0) console.log('  (none)')
  console.log(`\nconsole errors: options=${errors.length}, popup=${perrors.length}`)
  if (errors.length) console.log('  options:', errors.slice(0, 5).join(' | '))
  if (perrors.length) console.log('  popup:', perrors.slice(0, 5).join(' | '))
} finally {
  await browser.close()
}
