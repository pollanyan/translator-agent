/**
 * 字段级 UI 对比：把原版与本项目每个界面的「可见字段标题 + 控件」提取出来，
 * 逐项对比，找「原版有本项目无 / 本项目有原版无 / 文案不同」的真差距。
 * 原版是 hash 单分区聚焦，本项目是通览式，按分区名对齐。
 *
 * 用法：node tools/ui-field-diff.mjs
 */
import puppeteer from 'puppeteer-core'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const exe = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ORIG = resolveOriginalPluginDir()
const OURS = '/Users/yanbl/work/translator-agent/dist'

async function launch(dir) {
  const b = await puppeteer.launch({
    executablePath: exe,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--disable-extensions-except=${dir}`,
      `--load-extension=${dir}`,
    ],
  })
  await wait(5000)
  const t = (await b.targets()).find((x) => x.url().startsWith('chrome-extension://'))
  let id = t?.url().split('/')[2]
  if (!id) {
    const c = await b.target().createCDPSession()
    id = (await c.send('Extensions.loadUnpacked', { path: dir }))?.id
  }
  return { b, id }
}

// 提取一个页面里所有「字段标题」文本（label / strong / h2-h4 / .nav-left 等）
async function fields(page) {
  return page.evaluate(() => {
    const sels = 'label, strong, h2, h3, h4, .nav-left, summary'
    const out = []
    document.querySelectorAll(sels).forEach((el) => {
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ')
      if (!txt || txt.length > 40) return
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) return // 不可见
      // 只抓视口内的字段（原版单分区聚焦 vs 本项目通览滚动到该分区，
      // 限定视口才能对齐「当前分区」的字段集，否则抓到全部分区）。
      if (r.bottom < 60 || r.top > window.innerHeight - 20) return
      out.push(txt)
    })
    return [...new Set(out)]
  })
}

const result = {}
for (const [label, dir] of [
  ['ORIG', ORIG],
  ['OURS', OURS],
]) {
  const { b, id } = await launch(dir)
  const page = await b.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
  await wait(1500)
  result[label] = {}
  // 原版 hash 分区；本项目通览（滚动到各 section）
  const sections = [
    'general',
    'services',
    'ai',
    'terms',
    'mouse_hover',
    'shortcuts',
    'advanced',
    'import_export',
    'about',
  ]
  for (const s of sections) {
    if (label === 'ORIG') {
      await page
        .goto(`chrome-extension://${id}/options.html#${s}`, { waitUntil: 'domcontentloaded' })
        .catch(() => {})
      await wait(600)
    } else {
      await page
        .evaluate((n) => document.querySelector(`.nav-item[data-nav="${n}"]`)?.click(), s)
        .catch(() => {})
      await wait(400)
    }
    result[label][s] = await fields(page)
  }
  await b.close()
}

console.log('=== 字段对比（ORIG vs OURS）===')
for (const s of Object.keys(result.ORIG)) {
  const o = result.ORIG[s] || []
  const u = result.OURS[s] || []
  const onlyOrig = o.filter((x) => !u.includes(x))
  const onlyOurs = u.filter((x) => !o.includes(x))
  console.log(`\n## ${s}`)
  console.log(`  原版独有 (${onlyOrig.length}):`, onlyOrig.slice(0, 15).join(' | ') || '(none)')
  console.log(`  本项独有 (${onlyOurs.length}):`, onlyOurs.slice(0, 15).join(' | ') || '(none)')
}
