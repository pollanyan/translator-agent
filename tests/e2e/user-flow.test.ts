/**
 * 用户行为端到端测试（真浏览器）：网页翻译 / 划词翻译 / 鼠标悬停翻译。
 *
 * 与旧 e2e 的区别：**完全走用户真实操作路径**，不绕过 UI 直接 `config:set`：
 * - 配置：打开 `options.html`，点击导航 + 真实鼠标点击开关/下拉；
 * - 网页翻译：打开真实 action popup（`chrome.action.openPopup()`），真实鼠标点击 `#mt-translate-button`；
 * - 划词翻译：真实鼠标拖选文字 → 点击 Shadow DOM 浮标 → 验证弹窗译文；
 * - 悬停翻译：真实鼠标悬停段落 → 真实键盘按放 Ctrl → 验证译文插入与 Ctrl 还原。
 *
 * 这套用例专门捕获「单测/绕过 UI 的 e2e 全绿但用户实际点不动」的问题：
 * - `#sel-enable` 未绑定保存；
 * - 划词/悬停保存用旧 `generalRule` 快照互相覆盖。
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

const PATCH_FETCH = `(() => {
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    const json = (v) => new Response(JSON.stringify(v), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
    let count = 1
    try {
      const body = JSON.parse((args[1] && args[1].body) || 'null')
      if (Array.isArray(body)) count = body.length
      else if (Array.isArray(body[0]) && Array.isArray(body[0][0])) count = body[0][0].length
    } catch {}
    if (url.includes('translate.googleapis.com') || url.includes('translate-pa.googleapis.com')) {
      return json({ data: [[Array.from({ length: count }, () => ['用户流译文', 'source', null, null, 1])]] })
    }
    if (url.includes('edge.microsoft.com/translate')) {
      return json(Array.from({ length: count }, () => ({ translations: [{ text: '用户流译文' }] })))
    }
    return orig.apply(this, args)
  }
})()`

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
  await worker.evaluate(PATCH_FETCH)
  return { browser, server, extId: new URL(target.url()).host, worker }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

/** 打开设置页并导航到目标控件所在分区。 */
async function openOptionsAt(env: Env, selector: string): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${env.extId}/options.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector(selector, { timeout: 15_000 })
  const section = await page.evaluate(
    (__sel) =>
      ((el) => el.closest('[data-section]')?.getAttribute('data-section') ?? '')(
        document.querySelector(__sel),
      ),
    selector,
  )
  if (section) {
    await page.evaluate((id: string) => {
      const nav = document.querySelector<HTMLElement>(
        `.settings-v2-nav-item[data-section-target="${id}"]`,
      )
      nav?.click()
    }, section)
    await new Promise((r) => setTimeout(r, 250))
  }
  return page
}

/** 用真实鼠标点击设置页开关（优先点 label/开关可见中心）。 */
async function clickSwitch(page: Page, inputId: string): Promise<void> {
  const point = await page.evaluate((__sel) => {
    const el = document.querySelector(__sel)
    {
      const input = el as HTMLInputElement
      const label =
        input.id === 'sel-enable'
          ? document.querySelector<HTMLElement>('label[for="sel-enable"]')
          : input.closest<HTMLElement>('label')
      const target = label ?? input
      target.scrollIntoView({ block: 'center', inline: 'center' })
      const rect = target.getBoundingClientRect()
      return {
        x: rect.left + Math.min(Math.max(rect.width - 12, 8), Math.max(rect.width / 2, 8)),
        y: rect.top + rect.height / 2,
      }
    }
  }, `#${inputId}`)
  await page.mouse.click(point.x, point.y)
  await new Promise((r) => setTimeout(r, 400))
}

/** 打开真实 action popup（原生外壳）并返回 raw CDP 会话。 */
async function openActionPopup(env: Env): Promise<{
  evaluate: <T>(expression: string) => Promise<T>
  clickPoint: (x: number, y: number) => Promise<void>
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
  const clickPoint = async (x: number, y: number): Promise<void> => {
    await raw('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId)
    await raw(
      'Input.dispatchMouseEvent',
      { type: 'mousePressed', x, y, button: 'left', clickCount: 1 },
      sessionId,
    )
    await raw(
      'Input.dispatchMouseEvent',
      { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 },
      sessionId,
    )
  }
  return {
    evaluate,
    clickPoint,
    close: async () => {
      await raw('Target.closeTarget', { targetId: info.targetId }).catch(() => {})
      ws.close()
    },
  }
}

async function openFixture(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.getAttribute('imt-state') !== null, {
    timeout: 15_000,
  })
  await page.bringToFront()
  return page
}

describeE2E('用户行为 E2E（设置页 → 页面真实操作）', () => {
  it('设置页真实点击：划词 + 悬停开关都能保存，刷新后仍生效且互不覆盖', async () => {
    const env = await setup()
    try {
      const options = await openOptionsAt(env, '#sel-enable')
      await clickSwitch(options, 'sel-enable')
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#sel-enable',
        ),
        true,
        '鼠标点击后划词开关应为开启',
      )

      await options.evaluate(() => {
        const nav = document.querySelector<HTMLElement>(
          '.settings-v2-nav-item[data-section-target="mouse_hover"]',
        )
        nav?.click()
      })
      await new Promise((r) => setTimeout(r, 250))
      await clickSwitch(options, 'mh-enable')
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#mh-enable',
        ),
        true,
        '鼠标点击后悬停开关应为开启',
      )

      const rule = await options.evaluate(async () => {
        const response = (await chrome.runtime.sendMessage({
          type: 'config:get',
          payload: { url: 'https://example.com/' },
        })) as { data?: { value?: { generalRule?: Record<string, unknown> } } }
        return response?.data?.value?.generalRule ?? {}
      })
      assert.equal(
        (rule.selectionTranslation as Record<string, unknown>).enable,
        true,
        '划词 enable 应落盘',
      )
      assert.equal(rule.mouseHoverHoldKey, 'Ctrl', '悬停 holdKey 应落盘，不能被划词保存覆盖')

      // 刷新设置页验证：持久化后的 UI 状态同步（真实用户重新打开设置页）
      await options.reload({ waitUntil: 'domcontentloaded' })
      await options.waitForSelector('#sel-enable', { timeout: 10_000 })
      await new Promise((r) => setTimeout(r, 400))
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#sel-enable',
        ),
        true,
        '刷新后划词开关仍应为开启',
      )
      await options.evaluate(() => {
        document
          .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="mouse_hover"]')
          ?.click()
      })
      await new Promise((r) => setTimeout(r, 250))
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#mh-enable',
        ),
        true,
        '刷新后悬停开关仍应为开启',
      )
      await options.close()
    } finally {
      await teardown(env)
    }
  })

  it('网页翻译用户路径：真实 action popup 点击翻译按钮 ⇒ 页面出现译文', async () => {
    const env = await setup()
    try {
      const page = await openFixture(env)
      const popup = await openActionPopup(env)
      try {
        const button = await popup.evaluate<{ x: number; y: number; disabled: boolean } | null>(
          `(() => {
            const el = document.querySelector('#mt-translate-button')
            if (!el) return null
            const r = el.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, disabled: el.disabled }
          })()`,
        )
        assert.ok(button, '真实 popup 应渲染 #mt-translate-button 按钮')
        assert.equal(button.disabled, false, 'popup 翻译按钮应可用（已识别 active tab）')
        await popup.clickPoint(button.x, button.y)
      } finally {
        await popup.close()
      }

      const translated = await page
        .waitForFunction(
          () =>
            Array.from(document.querySelectorAll('p')).some((p) =>
              (p.textContent || '').includes('用户流译文'),
            ),
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(translated, '点击真实 popup 翻译后页面应出现译文')
      const html = await page.evaluate(() => document.body.innerHTML)
      assert.match(html, /immersive-translate-target-wrapper/, '页面译文应使用原版目标容器结构')
      await page.close()
    } finally {
      await teardown(env)
    }
  })

  it('划词翻译用户路径：设置页启用 → 真实鼠标拖选 → 点击浮标 → Shadow DOM 弹窗译文', async () => {
    const env = await setup()
    try {
      const options = await openOptionsAt(env, '#sel-enable')
      await clickSwitch(options, 'sel-enable')
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#sel-enable',
        ),
        true,
      )
      await options.close()

      const page = await openFixture(env)
      // 计算 #p1 中一段文字的屏幕坐标，用真实鼠标拖选（不是 JS 造 Selection）。
      const drag = await page.evaluate(() => {
        const p = document.querySelector('#p1') ?? document.querySelector('p')
        if (!p) throw new Error('fixture 无段落')
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
        let node = walker.nextNode() as Text | null
        while (node && !/This paragraph/i.test(node.textContent || '')) {
          node = walker.nextNode() as Text | null
        }
        if (!node) throw new Error('找不到原文文本节点')
        const text = node.textContent || ''
        const start = text.indexOf('This paragraph')
        const end = Math.min(start + 48, text.length)
        const range = document.createRange()
        range.setStart(node, start)
        range.setEnd(node, end)
        const r = range.getBoundingClientRect()
        return {
          x1: r.left + 1,
          y: r.top + r.height / 2,
          x2: r.right - 1,
        }
      })
      await page.mouse.move(drag.x1, drag.y)
      await page.mouse.down()
      await page.mouse.move((drag.x1 + drag.x2) / 2, drag.y, { steps: 6 })
      await page.mouse.move(drag.x2, drag.y, { steps: 6 })
      await page.mouse.up()

      const buttonPoint = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-selection-translation-button')
            const button = host?.shadowRoot?.querySelector<HTMLElement>(
              '.imt-selection-translation-button',
            )
            if (!button) return null
            const r = button.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          },
          { timeout: 10_000 },
        )
        .then((handle) => handle.jsonValue() as Promise<{ x: number; y: number }>)
        .catch(() => null)
      assert.ok(buttonPoint, '真实拖选后应出现划词浮标')
      await page.mouse.click(buttonPoint.x, buttonPoint.y)

      const modalFound = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-modal-selection-root')
            const modal = host?.shadowRoot?.querySelector('.immersive-translate-modal')
            return Boolean(modal && (modal.textContent || '').includes('用户流译文'))
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(modalFound, '点击浮标后应打开 Shadow DOM 弹窗并展示译文')

      const modalInfo = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-modal-selection-root')
        const modal = host?.shadowRoot?.querySelector('.immersive-translate-modal')
        return {
          text: modal?.textContent ?? '',
          isSelectionModal: Boolean(modal?.classList.contains('selection-text-modal')),
        }
      })
      assert.match(modalInfo.text, /用户流译文/)
      assert.ok(modalInfo.isSelectionModal, '弹窗应使用原版 selection-text-modal 结构')
      await page.close()
    } finally {
      await teardown(env)
    }
  })

  it('鼠标悬停翻译用户路径：设置页启用 → 真实鼠标悬停 + Ctrl ⇒ 译文插入并可按 Ctrl 还原', async () => {
    const env = await setup()
    try {
      const options = await openOptionsAt(env, '#mh-enable')
      const section = await options.evaluate(() => {
        document
          .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="mouse_hover"]')
          ?.click()
        return true
      })
      assert.equal(section, true)
      await new Promise((r) => setTimeout(r, 250))
      await clickSwitch(options, 'mh-enable')
      assert.equal(
        await options.evaluate(
          (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
          '#mh-enable',
        ),
        true,
      )
      await options.close()

      const page = await openFixture(env)
      const point = await page.evaluate(() => {
        const p = document.querySelector('#p2') ?? document.querySelector('p')
        if (!p) throw new Error('fixture 无段落')
        p.scrollIntoView({ block: 'center' })
        const r = p.getBoundingClientRect()
        return { x: r.left + Math.min(80, r.width / 2), y: r.top + r.height / 2 }
      })
      await page.mouse.move(point.x, point.y)
      await new Promise((r) => setTimeout(r, 120))
      // 真实键盘按下/抬起 Ctrl（原版默认 holdKey=Ctrl）。
      await page.keyboard.down('Control')
      await page.keyboard.up('Control')

      const translated = await page
        .waitForFunction(
          () => {
            const p = document.querySelector('#p2') ?? document.querySelector('p')
            return Boolean(p && (p.textContent || '').includes('用户流译文'))
          },
          { timeout: 12_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(translated, '鼠标悬停段落并按 Ctrl 后应插入译文')

      const hoverInfo = await page.evaluate(() => {
        const p = document.querySelector('#p2') ?? document.querySelector('p')
        const wrapper = p?.querySelector('.immersive-translate-target-wrapper')
        return {
          hasWrapper: Boolean(wrapper),
          text: wrapper?.textContent ?? '',
        }
      })
      assert.ok(hoverInfo.hasWrapper, '悬停译文应使用原版 target-wrapper 结构')
      assert.match(hoverInfo.text, /用户流译文/)

      // translateRestore：再次按 Ctrl 应还原原文（消化悬停还原动作路径）
      await page.mouse.move(point.x + 4, point.y)
      await page.keyboard.down('Control')
      await page.keyboard.up('Control')
      const restored = await page
        .waitForFunction(
          () => {
            const p = document.querySelector('#p2') ?? document.querySelector('p')
            return Boolean(p && !(p.textContent || '').includes('用户流译文'))
          },
          { timeout: 8_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(restored, '再次按 Ctrl 应还原悬停段落（translateRestore）')
      await page.close()
    } finally {
      await teardown(env)
    }
  })
})
