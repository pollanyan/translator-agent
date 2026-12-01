#!/usr/bin/env node
/** 真浏览器截图：验证 modern options 布局外壳与导航。 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const OUT = '/tmp/modern-shot'
mkdirSync(OUT, { recursive: true })
const EXT = resolve('dist')
const b = await puppeteer.launch({
  executablePath: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--user-data-dir=/tmp/modern-shot-profile',
  ],
})
try {
  await new Promise((r) => setTimeout(r, 4000))
  const t = (await b.targets()).find((x) => x.url().startsWith('chrome-extension://'))
  const id = new URL(t.url()).host
  const p = await b.newPage()
  await p.setViewport({ width: 1280, height: 900 })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  await p.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 1500))
  const info = await p.evaluate(() => ({
    shell: !!document.querySelector('.settings-v2-shell'),
    sidebar: !!document.querySelector('.settings-v2-sidebar'),
    navCount: document.querySelectorAll('.settings-v2-nav-item').length,
    activeSection: [...document.querySelectorAll('section.settings-v2-section')]
      .filter((s) => !s.hidden)
      .map((s) => s.dataset.section),
    searchBox: !!document.querySelector('.settings-v2-search'),
  }))
  await p.screenshot({ path: `${OUT}/options-modern.png` })
  // 点「翻译服务」导航 ⇒ 内容区切换
  await p.evaluate(() => {
    const link = [...document.querySelectorAll('.settings-v2-nav-item')].find(
      (el) => el.getAttribute('data-nav-id') === 'services',
    )
    link?.click()
  })
  await new Promise((r) => setTimeout(r, 500))
  const afterClick = await p.evaluate(() =>
    [...document.querySelectorAll('section.settings-v2-section')]
      .filter((s) => !s.hidden)
      .map((s) => s.dataset.section),
  )
  await p.screenshot({ path: `${OUT}/options-modern-services.png` })
  console.log('INFO', JSON.stringify(info))
  console.log('AFTER_CLICK', JSON.stringify(afterClick))
  console.log('ERRORS', JSON.stringify(errors))
} finally {
  await b.close()
}
