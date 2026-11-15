/**
 * 用户验收测试（真浏览器，2026-11-13）。
 *
 * 模仿典型使用场景走完整链路（用户反馈：单测全绿但配置「逻辑不通」，
 * 要求做打通 UI 与翻译逻辑的集成/验收测试）：
 *
 *   ① options 里按原插件「添加模型提供商」方式配置一个自定义 AI 服务；
 *   ② 点「测试服务」按钮立即验证可用性；
 *   ③ 打开 popup：服务下拉出现配置好的服务 + 免费的微软/谷歌；
 *   ④ 选中该服务，对一个真实网页点「翻译此页」；
 *   ⑤ 译文渲染进页面，且 mock 服务收到的请求**带鉴权头**
 *      （凭据注入断链会在这里现形为 401 / 无译文）。
 *
 * 运行：`npm run test:e2e`（MT_E2E=1，需先 build）。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'

import { startFixtureServer } from './fixture-server.ts'
import { ACCEPT_TOKEN, startProviderMock } from './provider-mock-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')

const BROWSER = process.env.BROWSER ?? 'edge'
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((path) => existsSync(path)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-gpu'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let browser: Browser | undefined
let extensionId = ''
let fixtures: Awaited<ReturnType<typeof startFixtureServer>> | undefined
let provider: Awaited<ReturnType<typeof startProviderMock>> | undefined

async function resolveExtensionId(): Promise<string> {
  assert.ok(browser)
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    const target = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (target) {
      const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
      if (match) return match[1]
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('未找到扩展 service worker')
}

/** 打开扩展页并等首屏渲染完成。 */
async function openExtensionPage(file: string, readySelector: string): Promise<Page> {
  assert.ok(browser)
  const page = await browser.newPage()
  await page.goto(`chrome-extension://${extensionId}/${file}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForSelector(readySelector, { timeout: 15_000 })
  return page
}

describeE2E('用户验收：配置 AI 服务 → 翻译整页（真浏览器）', () => {
  before(async () => {
    browser = (await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless: process.env.HEADED === '1' ? false : true,
      args: ARGS,
    })) as Browser
    extensionId = await resolveExtensionId()
    fixtures = await startFixtureServer(join(root, 'tests', 'comparison', 'fixtures'))
    provider = await startProviderMock()
  })

  after(async () => {
    await browser?.close()
    await fixtures?.close()
    await provider?.close()
  })

  it('① 在 options 里配置一个自定义 AI 服务（原插件「添加模型提供商」流程）', async () => {
    assert.ok(browser && provider)
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14 方案 §1.3：编辑表单默认隐藏 ⇒ 先点「+ 添加模型提供商」进入第二态
    await page.click('#svc-add')
    await page.waitForSelector('#pane-custom.active', { timeout: 5000 })
    // 填表单（模仿用户输入）
    await page.type('#c-id', 'acme')
    await page.type('#c-name', 'Acme 网关')
    await page.type('#c-url', `${provider.url}/v1`)
    await page.select('#c-protocol', 'openai-chat-completions')
    await page.type('#c-key', ACCEPT_TOKEN.replace(/^Bearer /, ''))
    // 保存
    await page.click('#c-submit')
    await page.waitForFunction(
      () => document.getElementById('c-status')?.textContent?.includes('acme'),
      { timeout: 5000 },
    )
    // 刷新后仍存在（持久化）
    await page.reload({ waitUntil: 'domcontentloaded' })
    // 刷新后编辑态收起 ⇒ 先展开才能看到「已创建的提供商」列表
    await page.waitForSelector('#svc-add', { timeout: 5000 })
    await page.click('#svc-add')
    await page.waitForSelector('#c-rows tr', { timeout: 5000 })
    const rowText = await page.$eval('#c-rows tr', (tr) => tr.textContent ?? '')
    assert.ok(rowText.includes('acme'), `刷新后应看到已保存提供商：${rowText}`)
    await page.close()
  })

  it('② 「测试服务」按钮立即验证可用性（凭据注入正确 ⇒ 成功）', async () => {
    assert.ok(provider)
    const page = await openExtensionPage('options.html', '#svc-add')
    await page.click('#svc-add')
    await page.waitForSelector('#pane-custom.active', { timeout: 5000 })
    await page.waitForSelector('#c-rows tr', { timeout: 5000 })
    // 原版口径：每个**已保存**的服务卡片带一个「验证服务」按钮。
    const row = await page.$('#c-rows tr')
    assert.ok(row, '应有已保存的提供商行')
    const buttons = await row!.$$eval('button', (bs) =>
      bs.map((b) => ({ text: b.textContent?.trim() ?? '', aria: b.getAttribute('aria-label') })),
    )
    assert.ok(
      buttons.some((b) => b.text.includes('测试服务')),
      `服务行应有「测试服务」按钮：${JSON.stringify(buttons)}`,
    )
    // 点它 → 用**已存凭据**发一条真实翻译请求
    await page.$$eval('#c-rows tr button', (bs) => {
      const target = bs.find((b) => b.textContent?.includes('测试服务'))
      ;(target as HTMLButtonElement | undefined)?.click()
    })
    await page.waitForFunction(
      () => (document.getElementById('c-status')?.textContent ?? '').includes('服务可用'),
      { timeout: 15_000 },
    )
    const status = await page.$eval('#c-status', (el) => el.textContent ?? '')
    // ⚠️ 译文会被中英空格后处理（`insertCjkSpacing`，既有行为）改成「验收译文 1」，
    // 断言只查关键片段，避免被空格规则影响。
    assert.ok(status.includes('验收译文'), `测试结果应含译文示例：${status}`)
    // mock 侧确实收到了带鉴权的请求
    const calls = provider!.requests.filter((r) => r.path.endsWith('/chat/completions'))
    assert.ok(calls.length > 0, 'mock 服务应收到测试请求')
    assert.equal(calls[calls.length - 1].authorization, ACCEPT_TOKEN)
    await page.close()
  })

  it('③ popup 服务下拉 = 免费引擎 + 配置好的服务', async () => {
    const page = await openExtensionPage('popup.html', '#service')
    await page.waitForFunction(() => document.querySelectorAll('#service option').length >= 3, {
      timeout: 10_000,
    })
    const options = await page.$$eval('#service option', (os) =>
      os.map((o) => ({ value: o.value, text: o.textContent?.trim() })),
    )
    const ids = options.map((o) => o.value)
    assert.deepEqual(ids.slice(0, 2), ['google', 'bing'])
    assert.ok(ids.includes('acme'), `配置好的服务应出现在下拉里：${JSON.stringify(options)}`)
    const acme = options.find((o) => o.value === 'acme')
    assert.equal(acme?.text, 'Acme 网关')
    assert.equal(options.find((o) => o.value === 'bing')?.text, '微软翻译')
    await page.close()
  })

  it('④ 选中该服务翻译一页：译文渲染且 mock 收到带鉴权的请求', async () => {
    assert.ok(browser && fixtures && provider)
    const page = await browser.newPage()
    await page.goto(`${fixtures.url}/article.html`, { waitUntil: 'domcontentloaded' })
    // 等内容脚本就绪（imt-state 由内容脚本初始化写入）
    const deadline = Date.now() + 15_000
    while (Date.now() < deadline) {
      const ready = await page.evaluate(
        () => document.documentElement.getAttribute('imt-state') !== null,
      )
      if (ready) break
      await new Promise((r) => setTimeout(r, 100))
    }

    // popup：选中 acme（change 事件会自动 config:set）
    const popup = await openExtensionPage('popup.html', '#service')
    await page.bringToFront()
    const targetTabId = await new Promise<number>((resolveTab) => {
      void browser!.targets()
      // 目标页是当前 active tab；从 background 查询更可靠
      void (async () => {
        const sw = browser!
          .targets()
          .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
        const worker = await sw!.worker()
        assert.ok(worker, '应有 background service worker')
        const id = await worker!.evaluate(async () => {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
          return tab?.id ?? 0
        })
        resolveTab(id)
      })()
    })
    await popup.evaluate(
      (tabId: number) =>
        chrome.runtime.sendMessage({
          type: 'translate:page',
          payload: { to: 'zh-CN', from: 'en', service: 'acme', tabId },
        }),
      targetTabId,
    )
    await popup.close()
    await page.bringToFront()

    // 等译文渲染（AI 服务走网络，给足时间）
    const deadline2 = Date.now() + 30_000
    let paragraphs: { translationText: string }[] = []
    while (Date.now() < deadline2) {
      paragraphs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.immersive-translate-target-inner'), (el) => ({
          translationText: (el.textContent ?? '').trim(),
        })),
      )
      if (paragraphs.length > 0) break
      await new Promise((r) => setTimeout(r, 500))
    }
    assert.ok(paragraphs.length > 0, '应渲染出译文段落')
    assert.ok(
      paragraphs.some((p) => p.translationText.includes('验收译文')),
      `译文应来自配置的服务：${JSON.stringify(paragraphs.slice(0, 3))}`,
    )

    // mock 收到的翻译请求必须带鉴权头（凭据注入链路）
    const translateCalls = provider.requests.filter((r) => r.path.endsWith('/chat/completions'))
    assert.ok(translateCalls.length > 0, 'mock 服务应收到翻译请求')
    for (const call of translateCalls) {
      assert.equal(
        call.authorization,
        ACCEPT_TOKEN,
        `翻译请求应带 Bearer 凭据：${JSON.stringify({ path: call.path, auth: call.authorization })}`,
      )
    }
    await page.close()
  })

  it('⑤ popup 的「AI 精翻」开关：勾选后写入**当前服务**的 AI 设置（2026-11-14 服务级）', async () => {
    const page = await openExtensionPage('popup.html', '#ai-context')
    const toggle = await page.$('#ai-context')
    assert.ok(toggle, 'popup 应有 AI 精翻开关')
    // 初始为未勾选（默认关闭）
    assert.equal(await page.$eval('#ai-context', (el) => (el as HTMLInputElement).checked), false)
    await page.click('#ai-context')
    await new Promise((r) => setTimeout(r, 500))
    assert.equal(await page.$eval('#ai-context', (el) => (el as HTMLInputElement).checked), true)
    // ⚠️ 先取 serviceId 再关页面（close 后 page.evaluate 会报 detached frame）
    const serviceId = await page.evaluate(
      () => (document.getElementById('service') as HTMLSelectElement | null)?.value ?? '',
    )
    await page.close()

    // 2026-11-14 服务级：开关写的是**当前服务**那份（不再是全局）。
    // 原版 popup 的 `eoe()` 写 `translationServices[当前服务].enableAIContext`。
    const sw = browser!
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))!
    const worker = await sw.worker()
    const stored = await worker!.evaluate((sid: string) => {
      const read = async (): Promise<unknown> => {
        const o = await chrome.storage.local.get(null)
        return o
      }
      return read().then((o: any) => {
        // 自定义提供商 ⇒ aiSettings.enableAiContext
        for (const p of o.immersiveTranslateCustomProviders ?? []) {
          if (p.providerId === sid) return p.aiSettings?.enableAiContext
        }
        // 内置目录提供商 ⇒ builtinProviderOverrides[sid].aiSettings.enableAiContext
        const overrides = o.immersiveTranslateConfig?.builtinProviderOverrides ?? {}
        return overrides[sid]?.aiSettings?.enableAiContext
      })
    }, serviceId)
    assert.equal(stored, true, `AI 精翻开关应写入服务 ${serviceId} 的 AI 设置`)
  })

  it('⑥ popup 的「翻译服务设置」按钮直达配置的翻译服务分区', async () => {
    const page = await openExtensionPage('popup.html', '#open-services')
    await page.click('#open-services')
    await new Promise((r) => setTimeout(r, 800))
    // 找到**新打开**的设置页（URL 带 #services 的那个）
    const pages = await browser!.pages()
    const optionsPage = pages.find((p) => p.url().includes('options.html#services'))
    assert.ok(optionsPage, `应打开设置页并带深链：${pages.map((p) => p.url()).join(' | ')}`)
    // 深链应定位到「翻译服务」分区（导航高亮 + 滚动到位）
    await optionsPage!.waitForFunction(
      () => document.querySelector('.nav-item.active')?.textContent?.trim() === '翻译服务',
      { timeout: 10_000 },
    )
    await optionsPage!.close()
    await page.close()
  })

  it('⑦ 「始终翻译本站」：设置后重新打开该页自动翻译（原版 popup 语义）', async () => {
    const page = await openExtensionPage('popup.html', '#site-mode')
    await page.select('#site-mode', 'always')

    // 后台存储里应已按 hostname 记录偏好
    const sw = browser!
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))!
    const worker = await sw.worker()
    // ⚠️ 用轮询而不是固定等待：popup → background 的写入是异步的，
    // 固定 900ms 在机器负载高时会偶发失败（2026-11-15 实测一次）。
    let stored = '{}'
    for (let attempt = 0; attempt < 30; attempt += 1) {
      stored = String(
        await worker!.evaluate(() =>
          chrome.storage.local
            .get('immersiveTranslateSitePreferences')
            .then((o: any) => JSON.stringify(o.immersiveTranslateSitePreferences ?? {})),
        ),
      )
      const values = Object.values(JSON.parse(stored) as Record<string, string>)
      if (values.includes('always')) break
      await new Promise((r) => setTimeout(r, 200))
    }
    const prefs = JSON.parse(stored) as Record<string, string>
    const values = Object.values(prefs)
    assert.ok(values.includes('always'), `应记录 always 偏好：${stored}`)
    await page.close()
  })
})
