/**
 * 4 个 Options/Popup 问题的复现脚本（diagnosing-bugs Phase 1 反馈回路）。
 *
 * 每个断言对应用户反馈的一个问题，修复前应为 RED（FAIL），修复后为 GREEN。
 * 运行：node tools/repro-options-4bugs.mjs [dist|orig]
 *   - dist（默认）：本项目，期望全绿
 *   - orig：原插件，用作「正确行为」的参照（部分断言原版天然满足）
 *
 * 不打真网络：只测 UI 结构/文案/交互，不触发翻译。
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const which = process.argv[2] ?? 'dist'
const dist = '/Users/yanbl/work/translator-agent/dist'
const orig = resolveOriginalPluginDir()
const dir = which === 'orig' ? orig : dist
const exe = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const results = []
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail })
  console.log(`${cond ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`)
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
  const t = (await browser.targets()).find((x) => x.url().startsWith('chrome-extension://'))
  let id = t?.url().split('/')[2]
  if (!id) {
    const c = await browser.target().createCDPSession()
    id = (await c.send('Extensions.loadUnpacked', { path: dir }))?.id
  }

  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
  await wait(1500)

  // #3 默认定位基本设置
  const r3 = await page.evaluate(() => ({
    hash: location.hash,
    scrollY: Math.round(window.scrollY),
    active: [...document.querySelectorAll('.nav-item.active')].map((a) => a.dataset.nav)[0],
  }))
  check('#3 初始定位基本设置', r3.active === 'general' && r3.scrollY < 50, JSON.stringify(r3))

  // #1 服务列表：注入一个已配置服务，看配置页是否列出
  // （通过 UI 创建一个自定义服务再重新加载，模拟用户「配置了」）
  if (which !== 'orig') {
    await page.evaluate(() => {
      document.querySelector('.nav-item[data-nav=services]')?.click()
    })
    await wait(400)
    // 先打开模型配置 dialog（弹窗化后表单在 dialog 内，需先 showModal）
    await page.evaluate(() => document.getElementById('svc-add')?.click())
    await wait(300)
    // 用 JS 触发自定义表单填写 + 提交（独立流程）
    await page.evaluate(() => {
      const set = (id, v) => {
        const el = document.getElementById(id)
        if (el) {
          el.value = v
          el.dispatchEvent(new Event('input', { bubbles: true }))
        }
      }
      set('c-id', 'acme-gateway')
      set('c-url', 'https://gateway.example/v1')
    })
    await page.evaluate(() => document.getElementById('c-submit')?.click())
    await wait(800)
    // 关闭 dialog（提交成功后自动关，这里兜底）
    await page.evaluate(() => document.querySelector('dialog.svc-editor')?.close())
  }
  const r1 = await page.evaluate(() => ({
    svcRows: document.querySelectorAll('#svc-list .svc-item').length,
    customRows: document.querySelectorAll('#c-rows tr').length,
    svcNames: [...document.querySelectorAll('#svc-list .svc-item-name')].map((e) => e.textContent),
  }))
  check('#1a 配置的服务出现在服务列表', r1.svcRows > 0 || r1.customRows > 0, JSON.stringify(r1))
  // c-id 留空提交 ⇒ 显示名兜底为 ID 'acme-gateway'（列表里应出现该名字）
  check(
    '#1b 新增模型显示名称默认=模型 ID（不留空）',
    which === 'orig' || r1.svcNames.includes('acme-gateway'),
    `names=${JSON.stringify(r1.svcNames)}`,
  )

  // #2 新增模型用弹窗：点「+ 添加模型提供商」后 dialog 应以 modal 打开、表单在其中
  if (which !== 'orig') {
    await page.evaluate(() => document.getElementById('svc-add')?.click())
    await wait(300)
  }
  const r2 = await page.evaluate(() => {
    const d = document.querySelector('dialog.svc-editor')
    return {
      isDialog: d?.tagName === 'DIALOG',
      open: d?.open === true,
      formInDialog: !!d?.querySelector('#c-id'),
    }
  })
  check(
    '#2 新增模型用 dialog 弹窗',
    which === 'orig' || (r2.isDialog && r2.open && r2.formInDialog),
    JSON.stringify(r2),
  )
  // 关闭弹窗，避免遮挡后续 #4 元素
  await page.evaluate(() => document.querySelector('dialog.svc-editor')?.close())
  await wait(200)

  // #4 主题中文 + 预览生效 + 保存生效
  await page.evaluate(() => document.querySelector('.nav-item[data-nav=general]')?.click())
  await wait(400)
  const r4 = await page.evaluate(() => {
    const opts = [...document.querySelectorAll('#p-theme option')].map((o) => o.textContent)
    return { opts }
  })
  check(
    '#4a 主题列表中文',
    r4.opts.some((t) => /虚线|下划线|边框|高亮/.test(t)),
    r4.opts.slice(0, 6).join(','),
  )
  if (which !== 'orig') {
    await page.select('#p-theme', 'dashedBorder')
    await page.evaluate(() => {
      const cb = document.getElementById('p-theme-enable')
      if (cb && !cb.checked) cb.click()
    })
    await wait(200)
    const r4b = await page.evaluate(() => {
      const el = document.getElementById('p-theme-preview')
      return { cls: el?.className || '', bg: getComputedStyle(el).borderStyle }
    })
    check(
      '#4b 选主题后预览样式生效',
      r4b.bg === 'dashed' || /theme-dashedBorder/.test(r4b.cls),
      JSON.stringify(r4b),
    )
  }
} finally {
  await browser.close()
}
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} PASS`)
process.exitCode = failed.length ? 1 : 0
