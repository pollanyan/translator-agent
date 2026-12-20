/**
 * 原版 popup ↔ 我们的 popup：**真机 computed style 逐项对比**。
 *
 * 做法：把原版（当前基线 v1.36.5）的真实 CSS（从 popup.js 里解包出来的
 * `base.css` / `tailwind-compat.css` / `common.css` / `popup.css`）
 * + 原版 popup 的关键 DOM 片段，放进同一个 headless Edge，
 * 再用同一套属性探针分别读原版与我们 dist/popup.html 的 computed style，
 * 打印**逐项差异**。
 *
 * ⚠️ 这是「形态对齐」的主要证据来源：CSS 规则读源码容易漏掉
 *   「继承 / em 基准 / 特异度覆盖 / 实际渲染尺寸」这些只有渲染才暴露的差异。
 *
 * 用法：node tools/compare-popup-style.mjs
 */
// 同一浏览器、同一暗色条件下，对比「原版 popup 关键元素」与「我们的 popup 同名元素」
// 的 computed style ⇒ 逐项列出差异。
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const origCss = ['base.css', 'tailwind-compat.css', 'common.css', 'popup.css']
  .map((f) => readFileSync(`/tmp/origcss-${f}`, 'utf8'))
  .join('\n')
const gear = readFileSync('/tmp/gear.txt', 'utf8')

const orig = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${origCss}</style></head>
<body style="margin:0"><div id="mount" data-theme="dark">
<div class="popup-container">
 <div class="popup-content text-sm">
  <div class="flex items-center justify-between ml-1" style="height:28px"><div class="flex items-center">
    <a class="flex items-center text-decoration-none cursor-pointer"><img style="width:28px;height:28px" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><span class="text-xs ml-1 text-label">未登录</span></a>
  </div></div>
  <div class="translate-language-row flex mt-4 items-center">
    <div class="popup-source-language"></div>
    <img class="translate-language-arrow" style="maxWidth:unset" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">
    <div class="popup-target-language"></div>
  </div>
  <div class="translation-service-container mt-3">
    <div class="translation-service-primary-field">
      <div class="min-select-container">
        <label class="inline-block text-label mb-0 text-gray-6" style="min-width:50px;flex-shrink:0">翻译服务：</label>
        <div class="custom-select-container translate-service"><div id="translation-service-select" class="flex items-center"><div class="custom-select-item default selected"><span>Microsoft</span></div><svg width="8" height="8" viewBox="0 0 8 8" fill="none"><g opacity="0.8"><path d="M3.47973 6.38643L0.729297 3.32216C0.61688 3.19694 0.554695 3.03459 0.554688 2.8663C0.554688 2.48924 0.860547 2.18359 1.23784 2.18359H6.73871C6.90707 2.18358 7.06951 2.24572 7.19488 2.35809C7.47574 2.60986 7.49919 3.04148 7.24726 3.32216L4.49682 6.38644C4.48032 6.40482 4.46283 6.42229 4.44444 6.43878C4.16358 6.69055 3.73166 6.66711 3.47973 6.38643Z" fill="#999999"/></g></svg></div></div>
      </div>
    </div>
    <div class="min-select-container">
      <label class="inline-block text-label mb-0 text-gray-6" style="min-width:50px;flex-shrink:0">AI 专家：</label>
      <div class="custom-select-container translate-service transform-padding-left"><div class="flex items-center"><div class="custom-select-item default selected"><span>通用</span></div></div></div>
    </div>
    <div class="min-select-container">
      <label class="popup-ai-context-label text-label text-gray-6"><span>启用 AI 精翻</span></label>
      <input id="toggle-ai-context" class="popup-ai-context-switch shrink-0" role="switch" type="checkbox">
    </div>
  </div>
  <div class="flex flex-row mt-3 items-center">
    <div class="translate-mode"><svg viewBox="0 0 24 24" fill="none" width="20" height="20"><path d="M4 5h7v14H4z" fill="#666"/></svg></div>
    <button type="button" id="translate-button" class="mb-0 main-button">翻译</button>
  </div>
  <div class="widgets-container">
    <div class="widget-item"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="9" fill="#EA4C89"/></svg><span class="widget-icon-text">鼠标悬停</span></div>
    <div class="widget-item"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="9" fill="#EA4C89"/></svg><span class="widget-icon-text">划词翻译</span></div>
  </div>
 </div>
 <footer class="popup-privacy-footer"><div class="py-2-5 flex items-center justify-between popup-footer" style="padding-right:16px;padding-left:16px">
  <div class="footer-link-btn clickable" title="设置"><div class="footer-icon-btn flex items-center justify-center"><svg style="width:20px;height:20px;color:#666666" viewBox="0 0 20 20" fill="none"><path d="${gear}" fill="currentColor"/></svg></div><span class="footer-link-text">设置</span></div>
  <div class="footer-center-text footer-privacy-slot">V 1.36.5</div>
  <div class="footer-link-btn clickable footer-link-btn-right"><span class="footer-link-text">更多功能</span></div>
 </div></footer>
</div></div></body></html>`

const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--user-data-dir=/tmp/cmps'],
})
try {
  const p = await b.newPage()
  await p.setViewport({ width: 400, height: 700, deviceScaleFactor: 1 })
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])

  const probe = async () =>
    p.evaluate(() => {
      const P = [
        'fontSize',
        'fontWeight',
        'lineHeight',
        'color',
        'backgroundColor',
        'borderRadius',
        'height',
        'minHeight',
        'padding',
        'paddingLeft',
        'marginTop',
        'marginBottom',
        'gap',
        'display',
        'alignItems',
        'justifyContent',
        'border',
        'borderWidth',
        'flexShrink',
        'letterSpacing',
      ]
      const pick = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const cs = getComputedStyle(el)
        const o = {}
        for (const pr of P) o[pr] = cs[pr]
        const r = el.getBoundingClientRect()
        o._rect = `${r.width.toFixed(0)}x${r.height.toFixed(0)}`
        return o
      }
      return {
        container: pick('.popup'),
        langRow: pick('.translate-language-row'),
        langArrow: pick('.translate-language-arrow'),
        svcContainer: pick('.translation-service-container'),
        svcRow: pick('.min-select-container'),
        svcLabel: pick('.min-select-container label'),
        svcSelect: pick('.translate-service'),
        aiLabel: pick('.popup-ai-context-label'),
        aiSwitch: pick('.popup-ai-context-switch'),
        modeBtn: pick('.mode-switch'),
        mainBtn: pick('.main-button'),
        widgets: pick('.grid-2'),
        widget: pick('.widget-item'),
        widgetText: pick('.widget-icon-text'),
        footer: pick('.popup-footer'),
        footerText: pick('.footer-link span'),
        footerIcon: pick('.footer-icon-btn svg'),
        footerCenter: pick('.footer-center-text'),
      }
    })

  await p.setContent(orig, { waitUntil: 'load' })
  const O = await probe()

  await p.goto('file://' + resolve('dist/popup.html'), { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 400))
  const N = await p.evaluate(() => {
    const P = [
      'fontSize',
      'fontWeight',
      'lineHeight',
      'color',
      'backgroundColor',
      'borderRadius',
      'height',
      'minHeight',
      'padding',
      'paddingLeft',
      'marginTop',
      'marginBottom',
      'gap',
      'display',
      'alignItems',
      'justifyContent',
      'border',
      'borderWidth',
      'flexShrink',
      'letterSpacing',
    ]
    const pick = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const cs = getComputedStyle(el)
      const o = {}
      for (const pr of P) o[pr] = cs[pr]
      const r = el.getBoundingClientRect()
      o._rect = `${r.width.toFixed(0)}x${r.height.toFixed(0)}`
      return o
    }
    return {
      container: pick('.popup'),
      langRow: pick('.translate-language-row'),
      langArrow: pick('.translate-language-arrow'),
      svcContainer: pick('.service-block'),
      svcRow: pick('.service-block .service-line'),
      svcLabel: pick('.service-block label'),
      svcSelect: pick('.service-block select'),
      aiLabel: pick('.popup-ai-context-label'),
      aiSwitch: pick('.popup-ai-context-switch'),
      modeBtn: pick('.mode-switch'),
      mainBtn: pick('.main-button'),
      widgets: pick('.grid-2'),
      widget: pick('.widget-item'),
      widgetText: pick('.widget-icon-text'),
      footer: pick('.popup-footer'),
      footerText: pick('.footer-link span'),
      footerIcon: pick('#mt-open-options svg'),
      footerCenter: pick('.footer-center'),
    }
  })

  for (const k of Object.keys(O)) {
    const o = O[k],
      n = N[k]
    if (!o || !n) {
      console.log(`\n### ${k}: ${!o ? '原版未找到' : '我们未找到'}`)
      continue
    }
    const diffs = []
    for (const pr of Object.keys(o)) {
      if (o[pr] !== n[pr]) diffs.push(`${pr}: 原=${o[pr]} | 我们=${n[pr]}`)
    }
    if (diffs.length) {
      console.log(`\n### ${k}`)
      for (const d of diffs) console.log('   ', d)
    }
  }
} finally {
  await b.close()
}
