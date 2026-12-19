/**
 * 用户验收测试（真浏览器，2026-11-13）。
 *
 * 模仿典型使用场景走完整链路（用户反馈：单测全绿但配置「逻辑不通」，
 * 要求做打通 UI 与翻译逻辑的集成/验收测试）：
 *
 *   ① options 里按原插件「添加模型提供商」方式配置一个自定义 AI 服务；
 *   ② 点「检测连通」按钮立即验证可用性；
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

async function clickDom(page: Page, selector: string): Promise<void> {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector<HTMLElement>(sel)
      const rect = el?.getBoundingClientRect()
      return !!rect && rect.width > 0 && rect.height > 0
    },
    { timeout: 10_000, polling: 100 },
    selector,
  )
  await page.evaluate((sel) => {
    document.querySelector<HTMLElement>(sel)?.click()
  }, selector)
}

async function clickDrawerTab(page: Page, panel: string): Promise<void> {
  const selector = `.tab[data-panel="${panel}"]`
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector<HTMLElement>(sel)
      const rect = el?.getBoundingClientRect()
      return !!rect && rect.width > 0 && rect.height > 0
    },
    { timeout: 10_000, polling: 100 },
    selector,
  )
  await page.evaluate((sel) => {
    document.querySelector<HTMLElement>(sel)?.click()
  }, selector)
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
  if (file === 'options.html') {
    await page.evaluate((selector) => {
      const sectionId = document
        .querySelector(selector)
        ?.closest<HTMLElement>('.settings-v2-panel[data-section]')?.dataset.section
      if (!sectionId) return
      document
        .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${sectionId}"]`)
        ?.click()
    }, readySelector)
  }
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
    await clickDom(page, '#svc-add')
    await page.waitForSelector('#pane-catalog.active', { timeout: 60_000 })
    await clickDrawerTab(page, 'pane-custom')
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })
    // 填表单（模仿用户输入）
    await page.type('#c-id', 'acme')
    await page.type('#c-name', 'Acme 网关')
    await page.type('#c-url', `${provider.url}/v1`)
    await page.select('#c-protocol', 'openai-chat-completions')
    await page.type('#c-key', ACCEPT_TOKEN.replace(/^Bearer /, ''))
    // 2026-12-12（F-360）：保存前要求模型目录非空并测速通过
    await clickDom(page, '#c-add')
    await page.waitForSelector('#c-models .m-id', { timeout: 10_000 })
    await page.$eval('#c-models .m-id', (el) => {
      const input = el as HTMLInputElement
      input.value = 'acme-large'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    // 保存
    await clickDom(page, '#c-submit')
    // 2026-11-29：保存后自动测速（对真实 mock 服务会成功，但不再断言具体文案）；
    // 创建结果看「翻译服务」服务行（「已创建的提供商」列表已按用户要求删除）。
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme 网关',
        ),
      { timeout: 15_000 },
    )
    // 刷新后仍存在（持久化）
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme 网关',
        ),
      { timeout: 15_000 },
    )
    await page.close()
  })

  it('② 服务行「测速」立即验证可用性（凭据注入正确 ⇒ 成功）', async () => {
    assert.ok(provider)
    const page = await openExtensionPage('options.html', '#svc-list')
    // 2026-11-29：删除「已创建的提供商」列表 + 「检测连通」改名「测速」；
    // 已保存服务的测速入口在「翻译服务」服务行。
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme 网关',
        ),
      { timeout: 15_000 },
    )
    const buttons = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme 网关')
      return [...(row?.querySelectorAll('button') ?? [])].map((b) => (b.textContent ?? '').trim())
    })
    assert.ok(buttons.includes('测速'), `服务行应有「测速」按钮：${JSON.stringify(buttons)}`)
    // 点它 → 用**已存凭据**发一条真实翻译请求
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme 网关')
      ;[...(row?.querySelectorAll('button') ?? [])]
        .find((b) => (b.textContent ?? '').trim() === '测速')
        ?.click()
    })
    // 2026-12-16：服务行测速提示就近显示在该行的「响应时间」列，
    // 统一格式为「你好世界 {时延} ms」（不再写到页面末尾）。
    await page.waitForFunction(
      () =>
        document
          .querySelector('.settings-v2-service-latency[data-service-id="acme"]')
          ?.textContent?.includes('你好世界') ?? false,
      { timeout: 15_000 },
    )
    const status =
      (await page.$eval(
        '.settings-v2-service-latency[data-service-id="acme"]',
        (el) => el.textContent ?? '',
      )) ?? ''
    assert.match(status, /^你好世界 \d+ ms$/, `统一提示格式应为「你好世界 {时延} ms」：${status}`)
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
    // 先按用户路径把 popup 当前服务切到刚配置的 acme（非 AI 服务下开关禁用且不写入）。
    // 服务下拉已换成自绘替身（原生 #service 是隐藏同步载体），必须点替身触发器。
    await page.evaluate(() => {
      const select = document.getElementById('service')
      const root = select?.nextElementSibling
      root?.querySelector<HTMLElement>('.settings-v2-select-trigger')?.click()
    })
    await page.waitForFunction(
      () => {
        const select = document.getElementById('service')
        const item = select?.nextElementSibling?.querySelector<HTMLElement>('li[data-value="acme"]')
        return !!item && item.getBoundingClientRect().height > 0
      },
      { timeout: 10_000, polling: 100 },
    )
    await page.evaluate(() => {
      const select = document.getElementById('service')
      select?.nextElementSibling?.querySelector<HTMLElement>('li[data-value="acme"]')?.click()
    })
    await new Promise((r) => setTimeout(r, 500))
    const toggle = await page.$('#ai-context')
    assert.ok(toggle, 'popup 应有 AI 精翻开关')
    assert.equal(await page.$eval('#ai-context', (el) => (el as HTMLInputElement).disabled), false)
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

  it('⑥ 2026-11-17：popup 已移除冗余的「翻译服务设置」按钮，设置入口在 footer', async () => {
    const page = await openExtensionPage('popup.html', '#mt-translate-button')
    // 冗余按钮已删（用户标注「完全冗余」），服务配置统一从 footer「设置」进入
    assert.equal(await page.$('#open-services'), null)
    assert.ok(await page.$('#mt-open-options'), 'footer 设置入口应保留')
    await page.close()
  })
})
