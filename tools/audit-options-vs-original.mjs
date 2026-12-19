/**
 * 全量逐页对比：原插件 v1.36.5 vs 本插件。
 *
 * 用「h2/h3 为界」把主内容区切成卡片，导出 `[卡标题 → 行(title, target, 值)]`，
 * 再自动 diff 出**所有**差异（卡缺失/多余、卡顺序、行缺失/多余、行顺序、控件值）。
 *
 * 用法：node tools/audit-options-vs-original.mjs <original|ours> > /tmp/x.json
 */
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'

const DIR = {
  original: resolve('recovery-v1.36.5-unpack/original-1365'),
  ours: resolve('dist'),
}
const NAV = [
  '基本设置',
  '鼠标悬停',
  '划词翻译',
  '翻译服务',
  'AI 专家',
  'AI 术语库',
  'AI 精翻',
  '翻译规则',
  '快捷键',
  '导入/导出',
  '关于',
]

const EXTRACT = () => {
  const main = document.querySelector('.settings-v2-main') || document.body
  const visible = (e) => e.getBoundingClientRect().height > 2
  // 所有标题（卡边界），按文档顺序
  const heads = [...main.querySelectorAll('h2, h3, .settings-v2-card-title')].filter(visible)
  const cards = []
  for (const h of heads) {
    // 卡片 = 标题所在的那一层容器；向上找到「只含这一段内容」的块
    let box = h.parentElement
    while (
      box &&
      box !== main &&
      !box.querySelector(
        '.settings-v2-general-row, .settings-v2-webpage-row, .settings-v2-switch-row, .settings-v2-scene-row, .row, input, button, select',
      )
    ) {
      box = box.parentElement
    }
    if (!box || box === main) continue
    // 同一 box 里若有多个 h2，说明 box 太大 ⇒ 退回到 h 的直接父级
    if ([...box.querySelectorAll('h2')].filter(visible).length > 1) box = h.parentElement
    // ⚠️ 2026-12-08（F-328）：**.settings-v2-webpage-card 是容器、不是行**。
    //   此前把它列进行选择器 ⇒ 容器自身被当成一行（文案 = 它的全部文本、
    //   `target` 为 null），同时它内部的行又被单独计入 ⇒ **重复行**
    //   （实测「翻译范围」多出「翻译范围主要内容…」、「高级选项」多出
    //   「启用右键菜单项开启后…」），把结构 diff 污染成假差异。
    const rows = [
      ...box.querySelectorAll(
        '.settings-v2-general-row, .settings-v2-webpage-row, .settings-v2-switch-row, .settings-v2-reading-card, .settings-v2-scene-row, .row',
      ),
    ]
      .filter(visible)
      // 只保留「最内层」行：其内部不再包含另一个同样被选中的行。
      .filter(
        (r) =>
          ![...r.querySelectorAll('.settings-v2-general-row, .settings-v2-webpage-row, .row')].some(
            visible,
          ),
      )
      .map((r) => {
        const lab = r.querySelector(
          ':scope > .settings-v2-general-copy > strong, :scope > span > strong, :scope > strong, :scope > label, :scope > .settings-v2-row-copy > strong',
        )
        const t = (
          lab?.textContent ??
          r.querySelector('strong')?.textContent ??
          r.textContent ??
          ''
        ).trim()
        // ⚠️ 取值顺序必须**优先用户可见的东西**：
        //   本项目把 card-single-choice / 自绘下拉背后的原生 `<select>` 保留为
        //   **隐藏的同步载体**（`hidden`），按 DOM 顺序先取到它会读到内部枚举
        //   （`after` / `spinner`）而不是用户看到的文案 ⇒ 会误判成「值不一致」。
        const vis = (el) => el && el.getBoundingClientRect().height > 2
        const v =
          (vis(r.querySelector('.settings-v2-select-trigger'))
            ? r.querySelector('.settings-v2-select-trigger').textContent.trim()
            : null) ??
          (vis(r.querySelector('input[type=checkbox]'))
            ? r.querySelector('input[type=checkbox]').checked
            : null) ??
          (vis(r.querySelector('select')) ? r.querySelector('select').value : null) ??
          r.querySelector('input[type=text],input[type=number]')?.value ??
          null
        return { t: t.slice(0, 40), target: r.dataset.settingsTarget ?? null, v }
      })
      .filter((x) => x.t)
    cards.push({
      card: h.textContent.trim().slice(0, 40),
      targets: [...box.querySelectorAll('[data-settings-target]')]
        .filter(visible)
        .map((e) => e.dataset.settingsTarget),
      rows,
    })
  }
  return cards
}

const kind = process.argv[2] ?? 'ours'
const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: false,
  protocolTimeout: 120000,
  args: [
    '--no-sandbox',
    '--window-size=1400,1000',
    `--user-data-dir=/tmp/aud-${kind}-${Date.now()}`,
    `--disable-extensions-except=${DIR[kind]}`,
    `--load-extension=${DIR[kind]}`,
    '--disable-features=OverlayScrollbar',
  ],
})
const tg = await b.waitForTarget(
  (x) => x.type() === 'service_worker' && x.url().startsWith('chrome-extension://'),
  { timeout: 40000 },
)
const id = new URL(tg.url()).host
const p = await b.newPage()
await p.setViewport({ width: 1400, height: 1000 })
await p.goto(`chrome-extension://${id}/options${kind === 'original' ? '-modern' : ''}.html`, {
  waitUntil: 'domcontentloaded',
})
await p.waitForSelector('.settings-v2-shell', { timeout: 40000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 6000))
const out = {}
for (const nav of NAV) {
  const ok = await p.evaluate((n) => {
    const el = [...document.querySelectorAll('.settings-v2-nav-item, [data-nav-id]')].find(
      (e) => e.textContent.trim() === n,
    )
    if (!el) return false
    el.click()
    return true
  }, nav)
  if (!ok) {
    out[nav] = { missing: true }
    continue
  }
  await new Promise((r) => setTimeout(r, 1800))
  out[nav] = await p.evaluate(EXTRACT)
}
await b.close()
console.log(JSON.stringify(out, null, 1))
