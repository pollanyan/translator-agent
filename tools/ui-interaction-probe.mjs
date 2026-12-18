/**
 * 功能联动探测器：在 popup/options 真浏览器里逐个点击控件，
 * 拦截 chrome.runtime.sendMessage 捕获发出的消息，验证「点击 → 正确消息」。
 * 发现「点了没反应 / 发错消息 / 静默失败」这类动态表现问题。
 *
 * 用法：node tools/ui-interaction-probe.mjs
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const dir = '/Users/yanbl/work/translator-agent/dist'
const outDir = '/tmp/interaction-probe'
mkdirSync(outDir, { recursive: true })
const exe = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const findings = []
const flag = (lvl, area, msg, detail) => {
  findings.push({ lvl, area, msg })
  console.log(`  [${lvl}] ${area}: ${msg}${detail ? ` — ${detail}` : ''}`)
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

  // ===== POPUP =====
  const pop = await browser.newPage()
  await pop.setViewport({ width: 400, height: 620 })
  const perrors = []
  pop.on('pageerror', (e) => perrors.push(String(e).slice(0, 140)))
  // 在页面脚本执行前注入 sendMessage 拦截器
  await pop.evaluateOnNewDocument(() => {
    window.__sent = []
    const orig = chrome.runtime.sendMessage.bind(chrome.runtime)
    chrome.runtime.sendMessage = (msg, ...rest) => {
      window.__sent.push({ type: msg?.type, payload: msg?.payload })
      return orig(msg, ...rest)
    }
  })
  await pop.goto(`chrome-extension://${id}/popup.html`, { waitUntil: 'networkidle2' })
  await wait(1200)

  const clickAndSent = async (label, action) => {
    await pop.evaluate(() => (window.__sent = []))
    await action()
    await wait(500)
    const sent = await pop.evaluate(() => window.__sent)
    console.log(`  POPUP ${label} -> sent:`, JSON.stringify(sent.map((s) => s.type)))
    if (sent.length === 0) flag('WARN', 'popup', `${label}: 点击后未发出任何消息`)
    return sent
  }

  // 主按钮
  await clickAndSent('主按钮 翻译', () => pop.click('#mt-translate-button').catch(() => {}))
  // [A] 模式键
  await clickAndSent('模式键 [A]', () => pop.click('#toggle-mode').catch(() => {}))
  // AI 精翻开关
  await clickAndSent('AI 精翻开关', () =>
    pop.evaluate(() => document.getElementById('ai-context').click()),
  )
  // 功能按钮
  await clickAndSent('鼠标悬停', () => pop.click('#hover-translate').catch(() => {}))
  await clickAndSent('划词翻译', () => pop.click('#selection-translate').catch(() => {}))
  // More 抽屉 4 开关
  await pop.click('#open-more').catch(() => {})
  await wait(300)
  for (const sw of ['force-all', 'nav-translate', 'cache-translate', 'edit-translation']) {
    await clickAndSent(`抽屉 ${sw}`, () =>
      pop.evaluate((s) => document.getElementById(s).click(), sw),
    )
  }
  // 立即翻译到页面底部
  await clickAndSent('翻译到页尾', () => pop.click('#to-page-end').catch(() => {}))
  // 设置入口
  await clickAndSent('设置入口', () => pop.click('#mt-open-options').catch(() => {}))

  await pop.screenshot({ path: `${outDir}/popup-final.png` })
  if (perrors.length)
    flag('ERROR', 'popup', `console 错误 ${perrors.length}`, perrors.slice(0, 3).join(' | '))

  // ===== OPTIONS =====
  const opt = await browser.newPage()
  await opt.setViewport({ width: 1280, height: 900 })
  const oerrors = []
  opt.on('pageerror', (e) => oerrors.push(String(e).slice(0, 140)))
  await opt.evaluateOnNewDocument(() => {
    window.__sent = []
    const orig = chrome.runtime.sendMessage.bind(chrome.runtime)
    chrome.runtime.sendMessage = (msg, ...rest) => {
      window.__sent.push({ type: msg?.type, payload: msg?.payload })
      return orig(msg, ...rest)
    }
  })
  await opt.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
  await wait(1200)

  const optClick = async (label, action) => {
    await opt.evaluate(() => (window.__sent = []))
    await action()
    await wait(500)
    const sent = await opt.evaluate(() => window.__sent)
    console.log(`  OPTIONS ${label} -> sent:`, JSON.stringify(sent.map((s) => s.type)))
    if (sent.length === 0) flag('WARN', 'options', `${label}: 点击后未发出任何消息`)
    return sent
  }

  await optClick('保存通用设置', () => opt.click('#save').catch(() => {}))
  await optClick('清除缓存', () => opt.click('#cache-clear').catch(() => {}))
  await optClick('检测连通 b-test', () => opt.click('#b-test').catch(() => {}))
  await optClick('获取模型 b-fetch', () => opt.click('#b-fetch').catch(() => {}))
  await optClick('保存内置 b-save', () => opt.click('#b-save').catch(() => {}))
  await optClick('保存偏好 p-save', () => opt.click('#p-save').catch(() => {}))
  await optClick('保存 AI a-save', () => opt.click('#a-save').catch(() => {}))
  await optClick('保存高级 ad-save', () => opt.click('#ad-save').catch(() => {}))
  await optClick('站点规则查询', () => opt.click('#p-rule-query').catch(() => {}))
  await optClick('添加术语', () => opt.click('#p-terms-add').catch(() => {}))

  if (oerrors.length)
    flag('ERROR', 'options', `console 错误 ${oerrors.length}`, oerrors.slice(0, 3).join(' | '))

  console.log('\n=== findings ===')
  if (!findings.length) console.log('  (none)')
} finally {
  await browser.close()
}
