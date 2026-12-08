/**
 * 基本设置页**全量逐行对账**：原版 vs 我方。
 *
 * 提取每个 `[data-settings-target]` 行：
 *   - 标题 / 说明文案
 *   - 控件类型与状态（checked / value / disabled / hidden）
 * 再按 target 逐条 diff。
 *
 * 用法：node tools/diff-basic-settings.mjs [outfile]
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BROWSER = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const EXTRACT = () => {
  const rows = []
  for (const el of document.querySelectorAll('[data-settings-target]')) {
    const target = el.dataset.settingsTarget
    // 只收「行」（含控件的那种），跳过 section 级容器
    const control = el.querySelector('input, select, button')
    if (!control) continue
    // ⚠️ **必须过滤隐藏行** —— 否则会把其它分区的行也算进来
    //   （实测：面板 `display:none` 时 `getBoundingClientRect().height` 为 0，
    //   但 `querySelector` 仍能取到控件 ⇒ 曾经虚报 72 行 vs 21 行）。
    //   同时按祖先面板的 `hidden` 属性一起判（`display:contents` 的面板高度不为 0）。
    const hiddenAncestor = el.closest('[hidden]') !== null
    if (hiddenAncestor) continue
    const strong = el.querySelector('strong')
    const small = el.querySelector('small')
    const rect = el.getBoundingClientRect()
    const visible = rect.height > 2 && rect.width > 2
    rows.push({
      target,
      title: (strong?.textContent ?? '').trim(),
      desc: (small?.textContent ?? '').trim().slice(0, 60),
      controlTag: control.tagName,
      controlType: control.type ?? null,
      checked: 'checked' in control ? control.checked : null,
      value: 'value' in control ? String(control.value).slice(0, 24) : null,
      disabled: !!control.disabled,
      hidden: el.hidden || !visible,
    })
  }
  // 去重（同一 target 可能有多行：卡片单选 / 选择行）
  const seen = new Set()
  return rows.filter((r) => {
    const k = `${r.target}|${r.controlType}|${r.title}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

async function capture(which) {
  const EXT =
    which === 'original' ? resolve('recovery-v1.35.4-unpack/original-1354') : resolve('dist')
  const browser = await puppeteer.launch({
    executablePath: BROWSER,
    headless: true,
    protocolTimeout: 300_000,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${mkdtempSync(join(tmpdir(), `dbs-${which}-`))}`,
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      '--lang=zh-CN',
    ],
  })
  try {
    const t = await browser.waitForTarget((x) => x.url().startsWith('chrome-extension://'), {
      timeout: 30_000,
    })
    const id = new URL(t.url()).host
    const page = await browser.newPage()
    await page.setViewport({ width: 1500, height: 3200 })
    const url =
      which === 'original'
        ? `chrome-extension://${id}/options-modern.html#general`
        : `chrome-extension://${id}/options.html#general`
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await sleep(5000)
    return await page.evaluate(EXTRACT)
  } finally {
    await browser.close()
  }
}

const orig = await capture('original')
const ours = await capture('ours')
writeFileSync('/tmp/basic-diff.json', JSON.stringify({ orig, ours }, null, 1))

const byTarget = (rows) => {
  const m = new Map()
  for (const r of rows) {
    const list = m.get(r.target) ?? []
    list.push(r)
    m.set(r.target, list)
  }
  return m
}
const mo = byTarget(orig)
const mu = byTarget(ours)

const report = { missing: [], extra: [], differs: [] }
for (const [target, ro] of mo) {
  const ru = mu.get(target)
  if (!ru) {
    report.missing.push({ target, sample: ro[0].title })
    continue
  }
  // 按标题配对（同一 target 多行时）
  for (const a of ro) {
    const b = ru.find((x) => x.title === a.title) ?? ru[0]
    const diff = {}
    if (a.title !== b.title) diff.title = [a.title, b.title]
    if (a.checked !== b.checked) diff.checked = [a.checked, b.checked]
    if (a.value !== b.value) diff.value = [a.value, b.value]
    if (a.hidden !== b.hidden) diff.hidden = [a.hidden, b.hidden]
    if (Object.keys(diff).length) report.differs.push({ target, title: a.title, diff })
  }
}
for (const [target, ru] of mu) {
  if (!mo.has(target)) report.extra.push({ target, sample: ru[0].title })
}

console.log(
  JSON.stringify(
    {
      origRows: orig.length,
      oursRows: ours.length,
      missing: report.missing,
      extra: report.extra,
      differs: report.differs,
    },
    null,
    1,
  ),
)
