/**
 * AI 精翻 / AI 专家服务能力门控 E2E（真浏览器 + 真实扩展上下文）。
 *
 * 用户路径：
 * ① 设置页：默认服务为免费引擎时「启用 AI 精翻」置灰禁用；切到 AI 服务后可用并能真实点开；
 * ② action popup：非 AI 服务下「AI 精翻 / AI 专家」置灰禁用，切回 AI 服务后恢复可用。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import puppeteer, { type Browser, type Page, type WebWorker } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

const BROWSER = process.env.BROWSER ?? 'edge'
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((p) => existsSync(p)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

interface Env {
  browser: Browser
  server: Awaited<ReturnType<typeof startFixtureServer>>
  extId: string
  worker: WebWorker
}

async function setup(): Promise<Env> {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED === '1' ? false : true,
    args: ARGS,
  })) as Browser
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应取得 service worker')
  return { browser, server, extId: new URL(target.url()).host, worker }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

/** 通过扩展协议写入一个自定义 AI 服务（仅作为测试前置数据）。 */
async function seedAiService(env: Env, options: Page): Promise<void> {
  await options.evaluate(async () => {
    const response = (await chrome.runtime.sendMessage({
      type: 'provider:create',
      payload: {
        provider: {
          providerId: 'acme',
          displayName: 'Acme AI',
          apiUrl: 'https://acme.example.com/v1',
          apiProtocol: 'openai-chat-completions',
          models: [{ modelId: 'acme-model' }],
          model: 'acme-model',
        },
      },
    })) as { ok?: boolean }
    if (!response?.ok) throw new Error('seed provider failed')
  })
}

async function openOptions(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${env.extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#air-enabled', { timeout: 15_000 })
  await new Promise((r) => setTimeout(r, 600))
  return page
}

async function selectSceneService(page: Page, serviceId: string): Promise<void> {
  await page.evaluate((id: string) => {
    const select = document.getElementById('scene-service-services.webpage') as HTMLSelectElement
    select.value = id
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }, serviceId)
  await new Promise((r) => setTimeout(r, 700))
}

async function readAirState(page: Page): Promise<{
  checked: boolean
  disabled: boolean
  rowDisabled: boolean
}> {
  return page.evaluate((__sel) => {
    const el = document.querySelector(__sel)
    {
      const input = el as HTMLInputElement
      return {
        checked: input.checked,
        disabled: input.disabled,
        rowDisabled: Boolean(
          input.closest('.settings-v2-form-row')?.classList.contains('is-disabled'),
        ),
      }
    }
  }, '#air-enabled')
}

/** 打开真实 action popup（原生外壳）并返回 raw CDP 会话。 */
async function openActionPopup(env: Env): Promise<{
  evaluate: <T>(expression: string) => Promise<T>
  close: () => Promise<void>
}> {
  await env.worker.evaluate(async () => {
    await chrome.action.openPopup()
  })
  await env.browser.waitForTarget((t) => t.url().includes('/popup.html'), { timeout: 10_000 })
  const ws = new WebSocket(env.browser.wsEndpoint())
  await new Promise<void>((res, rej) => {
    ws.onopen = () => res()
    ws.onerror = () => rej(new Error('CDP WebSocket 连接失败'))
  })
  let seq = 0
  const pending = new Map<number, (message: { result?: unknown; error?: unknown }) => void>()
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: unknown }
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg)
      pending.delete(msg.id)
    }
  }
  const raw = (method: string, params: Record<string, unknown> = {}, sessionId?: string) =>
    new Promise<Record<string, unknown>>((res, rej) => {
      const id = ++seq
      pending.set(id, (msg) =>
        msg.error
          ? rej(new Error(`${method}: ${JSON.stringify(msg.error)}`))
          : res(msg.result as Record<string, unknown>),
      )
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
  const { targetInfos } = (await raw('Target.getTargets')) as {
    targetInfos: Array<{ targetId: string; url: string }>
  }
  const info = targetInfos.find((t) => t.url.includes('/popup.html'))
  assert.ok(info, '应找到 action popup target')
  const { sessionId } = (await raw('Target.attachToTarget', {
    targetId: info.targetId,
    flatten: true,
  })) as { sessionId: string }
  const evaluate = async <T>(expression: string): Promise<T> => {
    const result = (await raw(
      'Runtime.evaluate',
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    )) as { result: { value: T } }
    return result.result.value
  }
  return {
    evaluate,
    close: async () => {
      await raw('Target.closeTarget', { targetId: info.targetId }).catch(() => {})
      ws.close()
    },
  }
}

describeE2E('AI 精翻 / AI 专家服务能力门控（真浏览器）', () => {
  it('设置页 + action popup：非 AI 服务置灰禁用，AI 服务可用', async () => {
    const env = await setup()
    try {
      const options = await openOptions(env)
      await seedAiService(env, options)
      await options.reload({ waitUntil: 'domcontentloaded' })
      await options.waitForSelector('#air-enabled', { timeout: 15_000 })
      await new Promise((r) => setTimeout(r, 600))

      // 初始默认服务是免费引擎（bing）⇒ 置灰禁用。
      const initial = await readAirState(options)
      assert.equal(initial.disabled, true, '免费引擎下设置页 AI 精翻应禁用')
      assert.equal(initial.rowDisabled, true)

      // 切到 AI 服务 ⇒ 可用；真实点击后服务级 enableAiContext 生效。
      await selectSceneService(options, 'acme')
      const aiOn = await readAirState(options)
      assert.equal(aiOn.disabled, false, 'AI 服务下设置页 AI 精翻应可用')
      assert.equal(aiOn.rowDisabled, false)
      // 设置页是分面板导航：先切到「AI 精翻」面板再真实点击开关。
      await options.evaluate(() => {
        const nav = document.querySelector<HTMLElement>(
          '.settings-v2-nav-item[data-section-target="ai_refined"]',
        )
        nav?.click()
      })
      await new Promise((r) => setTimeout(r, 350))
      await options.click('#air-enabled')
      await new Promise((r) => setTimeout(r, 500))
      assert.equal((await readAirState(options)).checked, true, '真实点击应打开开关')
      const aiSetting = await options.evaluate(async () => {
        const res = (await chrome.runtime.sendMessage({
          type: 'service-ai-settings:get',
          payload: { serviceId: 'acme' },
        })) as { data?: { enableAiContext?: boolean; value?: { enableAiContext?: boolean } } }
        return res?.data?.value?.enableAiContext ?? res?.data?.enableAiContext
      })
      assert.equal(aiSetting, true, '服务级设置应写入 enableAiContext=true')

      // 切回谷歌 ⇒ 置灰且强制关闭。
      await selectSceneService(options, 'google')
      const off = await readAirState(options)
      assert.equal(off.disabled, true, '谷歌翻译下设置页 AI 精翻应禁用')
      assert.equal(off.checked, false, '非 AI 服务下应取消勾选')
      await options.close()

      // action popup：AI 服务（当前已切到 google，先在 options 保存为 acme 更直观）
      const options2 = await openOptions(env)
      await selectSceneService(options2, 'acme')
      await options2.close()

      const page = await env.browser.newPage()
      await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
      await page.bringToFront()
      const popup = await openActionPopup(env)
      try {
        await new Promise((r) => setTimeout(r, 800))
        const readPopup = () =>
          popup.evaluate<{
            aiDisabled: boolean
            aiRowDisabled: boolean
            assistantDisabled: boolean
            assistantRowDisabled: boolean
          }>(`(() => {
            const ai = document.getElementById('ai-context')
            const assistant = document.getElementById('assistant')
            return {
              aiDisabled: ai.disabled,
              aiRowDisabled: document.getElementById('ai-context-row').classList.contains('is-disabled'),
              assistantDisabled: assistant.disabled,
              assistantRowDisabled: document.getElementById('assistant-row').classList.contains('is-disabled'),
            }
          })()`)
        const aiState = await readPopup()
        assert.equal(aiState.aiDisabled, false, 'AI 服务下 popup AI 精翻应可用')
        assert.equal(aiState.assistantDisabled, false, 'AI 服务下 popup AI 专家应可用')

        await popup.evaluate(`(() => {
          const select = document.getElementById('service')
          select.value = 'google'
          select.dispatchEvent(new Event('change', { bubbles: true }))
        })()`)
        await new Promise((r) => setTimeout(r, 800))
        const nonAi = await readPopup()
        assert.equal(nonAi.aiDisabled, true, '谷歌翻译下 popup AI 精翻应禁用')
        assert.equal(nonAi.aiRowDisabled, true)
        assert.equal(nonAi.assistantDisabled, true, '谷歌翻译下 popup AI 专家应禁用')
        assert.equal(nonAi.assistantRowDisabled, true)

        await popup.evaluate(`(() => {
          const select = document.getElementById('service')
          select.value = 'acme'
          select.dispatchEvent(new Event('change', { bubbles: true }))
        })()`)
        await new Promise((r) => setTimeout(r, 800))
        const backAi = await readPopup()
        assert.equal(backAi.aiDisabled, false, '切回 AI 服务后 popup AI 精翻应恢复可用')
        assert.equal(backAi.assistantDisabled, false, '切回 AI 服务后 popup AI 专家应恢复可用')
      } finally {
        await popup.close()
        await page.close()
      }
    } finally {
      await teardown(env)
    }
  })
})
