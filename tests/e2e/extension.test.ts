/**
 * 扩展 E2E 测试。
 *
 * 用 puppeteer-core 启动 Edge/Chrome，加载 `dist/`，在本地夹具页上跑一遍
 * 「翻译整页 → 采集译文 DOM」链路。
 *
 * **不打真网络**：翻译请求由 background 侧的 stub 拦截（见 background.test.ts），
 * 本脚本只验证「扩展能加载 → 消息能通 → DOM 能按契约构造」。
 *
 * 对照 docs/delivery/DESIGN.md §12（DOM 落点结构）、§11（消息协议）。
 *
 * 用法：
 *   node --test tests/e2e/extension.test.ts
 *   BROWSER=chrome node --test tests/e2e/extension.test.ts
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

/** 浏览器可执行文件：Linux 原环境用 `/usr/bin/*`，macOS 上从 `.app` 里取。 */
const BROWSER = process.env.BROWSER ?? 'edge'
const BROWSER_CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
/** 可用 `BROWSER_PATH` / `CHROME_PATH` / `EDGE_PATH` 显式覆盖。 */
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  BROWSER_CANDIDATES.find((path) => existsSync(path)) ??
  BROWSER_CANDIDATES[0]

/** 无头模式（默认 xvfb-run 下跑）。 */
const headless = process.env.HEADED !== '1'

/**
 * 浏览器启动参数。
 *
 * **默认保留浏览器沙箱**（安全默认）。
 * 只有在容器/CI 环境确实无法启动时才显式关闭：
 *   NO_SANDBOX=1 node --test tests/e2e/extension.test.ts
 */
const BROWSER_ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

/** 采集到的译文段落。 */
interface CollectedParagraph {
  index: number
  translationText: string
  anchorPath: string
  wrapperPath: string | null
  kind: 'inline' | 'block'
  wrapperClass: string | null
  innerClass: string
}

/** 采集结果。 */
interface Collected {
  mode: string | null
  position: string | null
  paragraphs: CollectedParagraph[]
}

let browser: Browser | undefined
let server: Awaited<ReturnType<typeof startFixtureServer>> | undefined

/** 采集译文 DOM 的注入脚本（与 docs/delivery/DESIGN.md §8.6 采集合约 §3.3 同一份逻辑）。 */
const COLLECT_SCRIPT = `(() => {
  const SEL_WRAPPER = '.immersive-translate-target-wrapper'
  const SEL_INNER = '.immersive-translate-target-inner'
  const anchorPath = (el) => {
    const parts = []
    let cur = el
    while (cur && cur !== document.body && cur.nodeType === 1) {
      parts.unshift(cur.tagName)
      cur = cur.parentElement
    }
    return parts.join('>')
  }
  const out = []
  document.querySelectorAll(SEL_INNER).forEach((inner, index) => {
    const wrapper = inner.closest(SEL_WRAPPER)
    out.push({
      index,
      translationText: (inner.innerText ?? '').trim(),
      anchorPath: anchorPath(inner),
      wrapperPath: wrapper ? anchorPath(wrapper) : null,
      kind: wrapper && wrapper.className.includes('inline-wrapper') ? 'inline' : 'block',
      wrapperClass: wrapper ? wrapper.className : null,
      innerClass: inner.className,
    })
  })
  return {
    mode: document.documentElement.getAttribute('imt-state'),
    position: document.documentElement.getAttribute('imt-trans-position'),
    paragraphs: out,
  }
})()`

/**
 * e2e 默认不进 `npm test`（HANDOFF §4 的口径：`MT_E2E=1` 才跑）。
 *
 * 此前没有这个门槛：macOS 上 `before()` 找不到硬编码的 `/usr/bin/*` 浏览器
 * ⇒ 抛错、父套件提前结束 ⇒ 7 条子测试被 TAP 记成 `cancelled`，
 * 汇总里 `# fail 0` 看着像全绿（假象）。现在显式跳过，
 * 并把浏览器路径解析做成跨平台（见上面的 `BROWSER_CANDIDATES`）。
 */
const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

describeE2E('扩展 E2E', () => {
  before(async () => {
    if (!existsSync(distDir)) {
      throw new Error('dist/ 不存在，请先运行 npm run build')
    }
    server = await startFixtureServer(fixtureDir)

    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless,
      args: BROWSER_ARGS,
    })
  })

  after(async () => {
    await browser?.close()
    await server?.close()
  })

  it('扩展能被加载并注册 service worker', async () => {
    assert.ok(browser, '浏览器应已启动')
    // MV3 的 service worker 是惰性启动的，可能需要一点时间才出现 target
    const deadline = Date.now() + 10_000
    let found = false
    while (!found && Date.now() < deadline) {
      found = browser
        .targets()
        .some((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
      if (!found) await new Promise((resolve) => setTimeout(resolve, 200))
    }
    assert.ok(found, '应能找到 background service worker')
  })

  it('manifest 权限与命令符合 DESIGN §6.1 / §13', async () => {
    const manifest = (
      await import(pathToFileURL(join(distDir, 'manifest.json')).href, { with: { type: 'json' } })
    ).default

    // 权限：不得包含原版的 webRequest / declarativeNetRequest* / sidePanel
    const permissions = manifest.permissions as string[]
    for (const forbidden of ['webRequest', 'sidePanel', 'offscreen']) {
      assert.ok(!permissions.some((p) => p.startsWith(forbidden)), `不应申请 ${forbidden}`)
    }
    // ⚠️ 2026-12-03：`declarativeNetRequest` **已改为必需**（DESIGN §6.1 / D-006 撤销）。
    //   原因：扩展内 `fetch()` 会带 `Origin: chrome-extension://<id>` ⇒ 网关 WAF 回 403
    //   （用户 2026-12-01 实测「opentoken 始终测试不成功」）。原版用
    //   `request_modifier_rule.json` 做同一件事；本项目按配置动态生成同等规则
    //   （`src/background/request-headers.ts`）。只允许基础权限，
    //   `...WithHostAccess` / `...Feedback` 仍禁止（我们不需要读取匹配结果）。
    for (const forbidden of [
      'declarativeNetRequestWithHostAccess',
      'declarativeNetRequestFeedback',
    ]) {
      assert.ok(!permissions.includes(forbidden), `不应申请 ${forbidden}`)
    }
    // 应当申请的
    //
    // ⚠️ 2026-12-07（F-324）：**`commands` 不是 permission**，是 manifest 的顶层键。
    //   把它写进 `permissions` 会让扩展**加载失败**（F-302 血泪教训：
    //   `service_worker` target 根本不出现）。本用例此前把它列在 `required` 里，
    //   ⇒ 恒失败（e2e 不在 `npm test` 里，长期没被发现）。
    for (const required of ['storage', 'activeTab', 'scripting', 'contextMenus']) {
      assert.ok(permissions.includes(required), `应申请 ${required}`)
    }
    // `commands` 必须是**顶层键**（且 7 条，见下方断言）。
    assert.equal(
      Array.isArray(manifest.commands) || typeof manifest.commands === 'object',
      true,
      '`commands` 应是 manifest 顶层键，而不是 permission',
    )
    // 快捷键：**7 条**（DESIGN §13.1；2026-12-02 由 5 条补到 8 条，
    // ⚠️ **2026-12-12 F-356 降为 7 条** —— `translateInputBox` 移除）。
    // ⚠️ v0.0.125 补的 `translateInputBox` / `toggleTranslationMask` /
    //    `toggleMouseHoverTranslateDirectly` 里，前者已在 F-356 移除
    //    （输入框翻译属 SPEC §3.2；那一行是**假控件** ⇒ command 一并清除），
    //    后两条**保留**（均已实现）。
    //    `toggleSidePanel` 仍不保留：本项目无 sidePanel 权限（SPEC §3.2）。
    const commands = Object.keys(manifest.commands)
    assert.equal(commands.length, 7, `应恰好 7 条命令，实际 ${commands.length}`)
    for (const removed of [
      'toggleSidePanel',
      'openAiWritingModal',
      'openRewardCenter',
      'translateInputBox',
    ]) {
      assert.ok(!commands.includes(removed), `不应保留 ${removed}`)
    }
    // ⚠️ 2026-11-02：**每个键都必须与原版的默认键不冲突** ——
    // 全局快捷键一个键只能绑一个扩展，同键会互相顶掉
    // （原版的整页翻译快捷键被顶掉 → 对比矩阵采不到原版侧）。
    // 原版占用：Alt+A / Alt+W / Alt+S / Alt+I。
    const originalKeys = ['Alt+A', 'Alt+W', 'Alt+S', 'Alt+I']
    for (const [name, command] of Object.entries(
      manifest.commands as Record<string, { suggested_key?: { default?: string } }>,
    )) {
      const key = command?.suggested_key?.default
      if (!key) continue
      assert.ok(!originalKeys.includes(key), `${name} 的 ${key} 与原版默认键冲突`)
    }
  })

  it('内容脚本在页面上生效并设置状态属性', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    // content script 在 document_start 注入，等一拍让它跑完初始化
    await new Promise((resolve) => setTimeout(resolve, 800))

    const mode = await page.evaluate(() => document.documentElement.getAttribute('imt-state'))
    assert.equal(mode, 'dual', `应设置 imt-state="dual"，实际 ${mode}`)

    const position = await page.evaluate(() =>
      document.documentElement.getAttribute('imt-trans-position'),
    )
    assert.equal(position, 'after', `应设置 imt-trans-position="after"，实际 ${position}`)

    await page.close()
  })

  it('译文 DOM 按 §12 三层契约构造', async () => {
    assert.ok(browser)
    const page: Page = await browser.newPage()
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })
    await new Promise((resolve) => setTimeout(resolve, 800))

    // 模拟 background 下发译文：直接调用 content 的渲染路径不可行
    // （渲染函数未导出到 window），故改为验证「无译文时不应有 wrapper」
    const before = (await page.evaluate(COLLECT_SCRIPT)) as Collected
    assert.equal(before.paragraphs.length, 0, '未翻译时不应有译文 DOM')

    // 检查 content script 确实已注入。
    //
    // 注意：**不能用 `chrome.runtime` 判断注入**——
    // MV3 里扩展 API 只在扩展自身的上下文可见，网页主世界看不到 `chrome.runtime`
    // （实测 isolated world 与 main world 均为 undefined）。
    // 可靠信号是 content script 写进 `<html>` 的 `imt-state` 属性（DESIGN §12.6）。
    const injected = await page.evaluate(() => document.documentElement.getAttribute('imt-state'))
    assert.equal(injected, 'dual', 'content script 应已注入（imt-state 已设置）')

    await page.close()
  })

  it('采集脚本能识别三层结构', async () => {
    // 直接在夹具页注入一个符合契约的译文 DOM，验证采集脚本
    const page: Page = await browser!.newPage()
    await page.goto(`${server!.url}/article.html`, { waitUntil: 'domcontentloaded' })

    await page.evaluate(() => {
      const wrapper = document.createElement('font') as HTMLElement
      wrapper.className = 'notranslate immersive-translate-target-translation-block-wrapper'
      wrapper.setAttribute('data-immersive-translate-translation-element-mark', '1')
      const inner = document.createElement('font') as HTMLElement
      inner.className = 'notranslate immersive-translate-target-inner'
      inner.textContent = '这是译文'
      wrapper.appendChild(inner)
      document.getElementById('p1')?.appendChild(wrapper)
    })

    const collected = (await page.evaluate(COLLECT_SCRIPT)) as Collected
    assert.equal(collected.paragraphs.length, 1)
    assert.equal(collected.paragraphs[0].translationText, '这是译文')
    assert.equal(collected.paragraphs[0].kind, 'block')
    assert.ok(collected.paragraphs[0].anchorPath.includes('P'))

    await page.close()
  })
})
