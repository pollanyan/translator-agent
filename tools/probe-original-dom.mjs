#!/usr/bin/env node
/**
 * 一次性探针：dump 原版译文 DOM 的实际结构。
 *
 * 目的：查清「原版采集到的译文里为什么有空格」
 * （引擎响应是 "IPA转录"，采集到的是 "IPA 转录"）。
 */
import puppeteer from 'puppeteer-core'

const ORIGINAL_PATH =
  '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0'
const URL_PAGE = process.argv[2] ?? 'https://gpe.wikipedia.org/wiki/Wikipedia'

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/microsoft-edge',
  headless: true,
  protocolTimeout: 120000,
  args: [
    '--disable-dev-shm-usage',
    '--no-first-run',
    `--disable-extensions-except=${ORIGINAL_PATH}`,
    `--load-extension=${ORIGINAL_PATH}`,
  ],
})
try {
  const workerTarget = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
    { timeout: 30_000 },
  )
  await new Promise((r) => setTimeout(r, 3000))
  const worker = await workerTarget.worker()
  await worker.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    const current = all.fullLocalUserConfig ?? {}
    await chrome.storage.local.set({
      fullLocalUserConfig: {
        ...current,
        translationService: 'google',
        translationMode: 'dual',
        targetLanguage: 'zh-CN',
        translationPosition: 'after',
      },
    })
    // 重启扩展（不 await：reload 会杀掉当前 SW 上下文）
    setTimeout(() => chrome.runtime.reload(), 100)
  })
  await new Promise((r) => setTimeout(r, 5000))

  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' })
  await new Promise((r) => setTimeout(r, 4000))
  for (let i = 0; i < 6; i += 1) {
    const before = await page.evaluate(
      () => document.documentElement.getAttribute('imt-state') ?? '',
    )
    await page.keyboard.down('Alt')
    await page.keyboard.press('w')
    await page.keyboard.up('Alt')
    await new Promise((r) => setTimeout(r, 6000))
    const now = await page.evaluate(() => document.documentElement.getAttribute('imt-state') ?? '')
    if (now !== before) break
  }
  await new Promise((r) => setTimeout(r, 12000))

  const dump = await page.evaluate(() => {
    const wanted = ['IPA', 'January', 'Dem name', 'encyclopedic']
    const out = []
    for (const inner of document.querySelectorAll('.immersive-translate-target-inner')) {
      const text = (inner.innerText ?? '').trim()
      if (!wanted.some((w) => text.includes(w))) continue
      const box = inner.closest(
        '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper',
      )
      out.push({
        innerText: text,
        innerHTML: inner.innerHTML.slice(0, 300),
        childNodes: inner.childNodes.length,
        childTypes: [...inner.childNodes].map((n) => n.nodeType).join(','),
        boxHTML: box ? box.innerHTML.slice(0, 300) : null,
      })
      if (out.length >= 6) break
    }
    return out
  })
  console.log(JSON.stringify(dump, null, 1))
} finally {
  await browser.close()
}
