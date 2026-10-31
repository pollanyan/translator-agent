/**
 * 译文 DOM 采集。
 *
 * 契约见 docs/COMPARISON.md §3（采集脚本、时序、输出格式）。
 *
 * **双方用同一份注入代码**（`COLLECT_SCRIPT`），只依赖类名契约
 * （docs/DESIGN.md §12.1），不依赖任一方的内部实现。
 *
 * 采集两样东西：
 *  1. `paragraphs` —— 译文 DOM（双语模式双方都有）
 *  2. `visible` —— 每个内容块的**可见文本**（仅译文模式用：原版在仅译文
 *     模式下把译文写回原文的文本节点，自己的 wrapper 被删掉，只能靠可见文本比对）
 */

import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import puppeteer, { type Browser, type Page, type WebWorker } from 'puppeteer-core'

/** 原插件安装目录（逆向来源，不作再分发）。 */
export const ORIGINAL_PATH =
  '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0'

export type Side = 'original' | 'ours'
export type Engine = 'google' | 'bing'
export type Mode = 'dual' | 'translation'

export interface CollectParams {
  side: Side
  browser: 'edge' | 'chrome'
  url: string
  engine: Engine
  mode: Mode
  /** 扩展目录：默认为本项目 `dist/` 或原插件安装目录。 */
  extensionPath?: string
  /** 等待翻译完成的超时（毫秒）。 */
  timeoutMs?: number
  /** 有头模式（调试用）。 */
  headed?: boolean
  /**
   * 接管一个**已在运行**的浏览器（CDP 端点，如 `http://127.0.0.1:9222`）。
   *
   * 品牌版 Google Chrome 153 起**无条件禁止**加载未打包扩展
   * （命令行 `--load-extension`、CDP `Extensions.loadUnpacked`、
   * BiDi `webExtension.install` 三条路都装不上），
   * 因此 Chrome 侧改为：人工在浏览器里「加载已解压的扩展程序」，
   * 浏览器用 `--remote-debugging-port=9222` 启动，采集器接管它。
   * 接管模式**不会关闭**用户的浏览器。
   */
  attach?: string
}

export interface CollectedParagraph {
  index: number
  translationText: string
  sourceText: string
  anchorPath: string
  wrapperPath: string | null
  kind: 'inline' | 'block'
}

export interface CollectedBlock {
  index: number
  path: string
  text: string
}

export interface CollectResult {
  side: Side
  browser: string
  url: string
  engine: Engine
  mode: Mode
  capturedAt: string
  paragraphs: CollectedParagraph[]
  visible: CollectedBlock[]
}

/**
 * 注入页面的采集脚本（双方完全相同）。
 *
 * 原版译文 DOM 是**四层**（docs/DESIGN.md §12.1）：
 *   外层落点 wrapper（`immersive-translate-target-wrapper`）
 *     └ 中层译文容器（带 `block/inline-wrapper` 与主题类名）
 *        └ 内层正文容器（`immersive-translate-target-inner`）
 *
 * 因此：落点路径取**外层**，块级/行级判定与样式类名取**中层**。
 */
export const COLLECT_SCRIPT = `(() => {
  const SEL_ANCHOR = '.immersive-translate-target-wrapper'
  const SEL_BOX = '.immersive-translate-target-translation-block-wrapper, .immersive-translate-target-translation-inline-wrapper'
  const SEL_INNER = '.immersive-translate-target-inner'
  const SEL_BLOCK = 'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary, pre'

  const isTranslation = (node) =>
    node.nodeType === 1 && (node.matches(SEL_ANCHOR) || node.matches(SEL_BOX) || node.matches('mt-x, mt-para'))
  const anchorPath = (el) => {
    const parts = []
    let cur = el
    while (cur && cur !== document.body && cur.nodeType === 1) {
      const parent = cur.parentElement
      // 序号只数**页面原有**的子节点：双方各自插入译文元素会打乱
      // :nth-child，不排除的话同一元素在两侧的路径不同
      let index = 0
      if (parent) {
        for (const child of parent.children) {
          if (isTranslation(child)) continue
          index += 1
          if (child === cur) break
        }
      }
      parts.unshift(cur.tagName + (index ? ':nth-child(' + index + ')' : ''))
      cur = parent
    }
    return parts.join('>')
  }

  const paragraphs = []
  document.querySelectorAll(SEL_INNER).forEach((inner, index) => {
    const box = inner.closest(SEL_BOX)
    const anchor = inner.closest(SEL_ANCHOR)
    const container = anchor?.parentElement ?? null
    // 源文本：容器里除译文之外的内容（仅译文模式下原版已把译文写回原文，
    // 此时源文本为空）
    let sourceText = ''
    if (container) {
      for (const node of container.childNodes) {
        if (node.nodeType === 1 && node.matches && node.matches(SEL_ANCHOR)) continue
        sourceText += node.textContent ?? ''
      }
    }
    paragraphs.push({
      index,
      translationText: (inner.innerText ?? '').trim(),
      sourceText: sourceText.replace(/\\s+/g, ' ').trim(),
      anchorPath: anchorPath(container ?? anchor ?? inner),
      wrapperPath: box ? anchorPath(box) : null,
      kind: box && box.className.includes('inline-wrapper') ? 'inline' : 'block',
    })
  })

  // 可见文本：内容块的 innerText（display:none 的原文不计入）
  const visible = []
  document.querySelectorAll(SEL_BLOCK).forEach((block, index) => {
    visible.push({
      index,
      path: anchorPath(block),
      text: (block.innerText ?? '').replace(/\\s+/g, ' ').trim(),
    })
  })

  return {
    mode: document.documentElement.getAttribute('imt-state'),
    position: document.documentElement.getAttribute('imt-trans-position'),
    paragraphs,
    visible,
  }
})()`

/** 浏览器可执行文件。 */
function executableFor(browser: 'edge' | 'chrome'): string {
  return browser === 'chrome' ? '/usr/bin/google-chrome' : '/usr/bin/microsoft-edge'
}

/**
 * 等待翻译收敛。
 *
 * 双方都没有「翻译完成」的统一信号（原版用 loading 主题类，本项目暂无），
 * 因此判据是：**页面上没有 loading 标记，且译文数量连续两次采样不再变化**。
 */
async function waitForTranslation(page: Page, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs
  let previous = -1
  let stable = 0
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => ({
      loading: document.querySelectorAll(
        '[data-immersive-translation-loading-id], [class*="immersive-translate-loading"]',
      ).length,
      count: document.querySelectorAll('.immersive-translate-target-inner').length,
    }))
    if (state.loading === 0 && state.count === previous) {
      stable += 1
      if (stable >= 2) return
    } else {
      stable = 0
    }
    previous = state.count
    await new Promise((resolve) => setTimeout(resolve, 700))
  }
}

/**
 * 滚到底再回顶：双方都按视口增量翻译（DESIGN §9），
 * 不滚动的话两侧的译文数量不可比。
 */
async function scrollThrough(page: Page): Promise<void> {
  // 原版对视口外的段落**延迟渲染**（`enableDeferredRender` +
  // `deferredRenderRootMargin`）：滚到才生成译文。滚动必须比原版的渲染
  // 延迟慢，否则采到的原版译文只有首屏那些。
  await page.evaluate(async () => {
    const step = window.innerHeight
    const height = document.body.scrollHeight
    for (let y = 0; y < height; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 900))
    }
    window.scrollTo(0, 0)
    await new Promise((resolve) => setTimeout(resolve, 800))
  })
}

/** 设置原插件的用户配置（引擎 + 模式 + 目标语言）。 */
async function configureOriginal(
  worker: WebWorker,
  engine: Engine,
  mode: Mode,
): Promise<void> {
  const keys = await worker.evaluate(async () => Object.keys(await chrome.storage.local.get(null)))
  const configKey = 'fullLocalUserConfig'
  console.log('[collect] 原版配置键：', configKey, '· 全部键：', keys.join(','))
  await worker.evaluate(
    async (key, patch) => {
      const all = await chrome.storage.local.get(null)
      const current = all[key] && typeof all[key] === 'object' ? all[key] : {}
      await chrome.storage.local.set({ [key]: { ...current, ...patch } })
    },
    configKey,
    {
      translationService: engine,
      translationMode: mode,
      targetLanguage: 'zh-CN',
      translationPosition: 'after',
    },
  )
  // 写完 storage 再**重启扩展**：原版 service worker 启动时把配置读进内存，
  // 只写 storage 未必立刻生效 —— 实测 2026-10-27 的采集里，
  // 「双语×Google」与「双语×Bing」两侧输出**完全相同**
  //（都是原版默认的 bing），措辞指标因此失真。
  // 延迟重启：evaluate 里直接 reload 会把当前 worker 上下文拆掉 → 调用超时
  await worker.evaluate(() => {
    setTimeout(() => chrome.runtime.reload(), 100)
  })
  // 给扩展一点时间重新起来
  await new Promise((resolve) => setTimeout(resolve, 3000))
}

/** 设置本项目的用户配置。 */
async function configureOurs(
  worker: WebWorker,
  engine: Engine,
  mode: Mode,
): Promise<void> {
  await worker.evaluate(
    async (patch) => {
      await chrome.storage.local.set({ immersiveTranslateConfig: patch })
    },
    { translationService: engine, translationMode: mode, targetLanguage: 'zh-CN', translationPosition: 'after' },
  )
}

/**
 * 触发整页翻译。
 *
 * - 本项目：走正式入口 popup → background → content（DESIGN §11.3）。
 * - 原版：其开关由快捷键驱动（Alt+W），无头环境下偶发不生效，需重试。
 */
async function triggerTranslation(
  browser: Browser,
  url: string,
  side: Side,
  tabId: number | undefined,
): Promise<void> {
  if (side === 'ours') {
    const worker = await serviceWorker(browser)
    const extensionId = new URL(worker.url()).host
    if (tabId === undefined) throw new Error('缺少目标标签页')
    const popup = await browser.newPage()
    await popup.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'domcontentloaded' })
    await popup.evaluate(
      async (id) => {
        await chrome.runtime.sendMessage({ type: 'translate:page', payload: { tabId: id } })
      },
      tabId,
    )
    await popup.close()
    return
  }
  // 按 URL 找目标页：原版首次运行会打开自己的 onboarding 教程页，
  // 「第一个 http 页面」未必是被测页面。
  const pages = await browser.pages()
  const page =
    pages.find((item) => item.url().startsWith(url)) ??
    pages.find((item) => item.url().startsWith('http'))
  if (!page) throw new Error('未找到目标页面')
  const state = () =>
    page.evaluate(() => ({
      mode: document.documentElement.getAttribute('imt-state') ?? '',
      wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
      loading: document.querySelectorAll('[class*="immersive-translate-loading"]').length,
    }))
  /**
   * 可见文本指纹（仅译文模式用）。
   *
   * 仅译文模式下原版把译文**写回原文文本节点**并删掉自己的译文元素 →
   * DOM 里没有译文元素可数，只有可见文本变了才算翻译成功。
   */
  const visibleFingerprint = () =>
    page.evaluate(() => {
      const sel = 'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary, pre'
      let hash = 0
      for (const el of document.querySelectorAll(sel)) {
        const text = ((el as HTMLElement).innerText || '').replace(/\s+/g, ' ').trim()
        for (let i = 0; i < text.length; i += 1) {
          hash = (hash * 31 + text.charCodeAt(i)) | 0
        }
        hash = (hash * 31 + 10) | 0
      }
      return hash
    })

  const beforeText = await visibleFingerprint()
  for (let attempt = 1; attempt <= 6; attempt++) {
    await page.bringToFront()
    await page.keyboard.down('Alt')
    await page.keyboard.press('w')
    await page.keyboard.up('Alt')
    await new Promise((resolve) => setTimeout(resolve, 8000))
    const now = await state()
    console.log(`[collect] 第 ${attempt} 次按后：`, JSON.stringify(now), '· 页面', page.url().slice(0, 60))
    // 快捷键是**开关**：按下去可能把正在进行的翻译**取消**。
    //
    // ⚠️ 不能用「`imt-state` 属性变了」当成功判据 —— 该属性在页面加载时
    // 就被写成**配置里的模式**（`dual` / `translation`），
    // 与「是否正在翻译」无关。原实现据此判「未生效」→ 再按一次
    // → 把刚起来的翻译**取消**了（2026-10-30 在 en.wikipedia 上踩到：
    // 原版侧采到 0 段译文）。
    //
    // 判据（有先后）：
    //   1. `mode === 'original'` → 这次按下把翻译**关掉**了 → 再按一次开回来；
    //   2. 有译文元素（`wrappers > 0`）→ 翻译已启动；
    //   3. 仅译文模式：译文元素会消失 → 用可见文本指纹判断。
    if (now.mode === 'original') {
      console.warn(`[collect] 第 ${attempt} 次按后翻译被关闭，再按一次`)
      continue
    }
    if (now.wrappers > 0) return
    if ((await visibleFingerprint()) !== beforeText) return
    console.warn(`[collect] 快捷键未生效（第 ${attempt} 次）：${JSON.stringify(now)}`)
  }
  throw new Error('原版未响应翻译触发')
}

/**
 * 取 service worker（可能被挂起后重启，需重新获取）。
 *
 * MV3 的 service worker 空闲 30 秒会被挂起；接管模式下尤其容易碰上，
 * 因此这里轮询等待它重新起来。
 */
async function serviceWorker(
  browser: Browser,
  extensionId?: string,
  excludeTargetId?: string,
): Promise<WebWorker> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const target = browser
      .targets()
      .find(
        (item) =>
          item.type() === 'service_worker' &&
          item.url().startsWith('chrome-extension://') &&
          (!extensionId || item.url().includes(extensionId)) &&
          // 扩展重启后旧 target 还在列表里，但它的上下文已被拆掉
          // → evaluate 会超时。排除它，等新的那个。
          (!excludeTargetId || targetIdOf(item) !== excludeTargetId),
      )
    if (target) {
      const worker = await target.worker()
      if (worker) return worker
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('未找到扩展的 service worker')
}

/** puppeteer 25 的 Target 只有私有 `_targetId`。 */
function targetIdOf(target: unknown): string | undefined {
  return (target as { _targetId?: string })._targetId
}

/**
 * 加载扩展并等它的 service worker 出现。
 *
 * Chrome 137+ 禁用了命令行 `--load-extension`，官方路径是 CDP 的
 * `Extensions.loadUnpacked`（puppeteer 的 `installExtension`），
 * 需要启动时带 `--enable-unsafe-extension-debugging`。
 * Edge 仍认命令行参数，两边都试：CDP 失败则回退命令行。
 */
async function installExtension(
  browser: Browser,
  extensionPath: string,
): Promise<string | undefined> {
  try {
    const id = await browser.installExtension(extensionPath)
    // service worker 可能稍后才起来
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const target = browser
        .targets()
        .find(
          (item) =>
            item.type() === 'service_worker' && item.url().includes(id),
        )
      if (target) return id
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    return id
  } catch {
    return undefined
  }
}

/**
 * 接管模式下识别两侧的扩展 id。
 *
 * 判据：`chrome-extension://<id>/manifest.json` 里的 `name` ——
 * 我们的 manifest 名字带 `translator-agent`，原版是 `__MSG_brandName__`。
 */
async function findExtensionId(browser: Browser, side: Side): Promise<string | undefined> {
  const ids = new Set<string>()
  for (const target of browser.targets()) {
    const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
    if (match) ids.add(match[1])
  }
  for (const id of ids) {
    let name = ''
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${id}/manifest.json`, { waitUntil: 'domcontentloaded' })
      const raw = await page.evaluate(() => document.body?.innerText ?? '')
      name = (JSON.parse(raw) as { name?: string }).name ?? ''
    } catch {
      name = ''
    } finally {
      await page.close().catch(() => undefined)
    }
    if (side === 'ours' && name.includes('translator-agent')) return id
    if (side === 'original' && name && !name.includes('translator-agent')) return id
  }
  return undefined
}

/** 采集一次。 */
export async function collect(params: CollectParams): Promise<CollectResult> {
  const {
    side,
    browser,
    url,
    engine,
    mode,
    timeoutMs = 60_000,
    headed = false,
  } = params

  const extensionPath =
    params.extensionPath ?? (side === 'ours' ? join(process.cwd(), 'dist') : ORIGINAL_PATH)
  if (!existsSync(join(extensionPath, 'manifest.json'))) {
    throw new Error(`扩展不存在：${extensionPath}`)
  }

  const attached = Boolean(params.attach)
  const instance = attached
    ? await puppeteer.connect({ browserURL: params.attach as string, defaultViewport: null })
    : await puppeteer.launch({
        executablePath: executableFor(browser),
        headless: headed ? false : true,
        args: [
          '--disable-dev-shm-usage',
          '--no-first-run',
          // Chrome 137+ 加载未打包扩展需要这两个开关（CDP `Extensions.loadUnpacked` 方案）。
          // 只作用于 puppeteer 启动的临时 profile，不改系统/用户级浏览器配置。
          '--disable-features=DisableLoadExtensionCommandLineSwitch',
          '--enable-unsafe-extension-debugging',
          `--disable-extensions-except=${extensionPath}`,
          `--load-extension=${extensionPath}`,
        ],
      })

  try {
    await new Promise((resolve) => setTimeout(resolve, attached ? 500 : 3000))
    // 识别扩展实例。
    //
    // 优先按 manifest 的 name 找**已经加载**的实例：
    // 启动参数 `--load-extension` 已经把扩展装上了（Edge 认这个参数），
    // 而 puppeteer 的 `installExtension`（CDP `Extensions.loadUnpacked`）
    // 会**另起一个实例**，那个实例的 service worker 很快被销毁，
    // 后续 attach 会报 `No target with given id found`（Edge 155 实测）。
    let extensionId = await findExtensionId(instance, side)
    if (!extensionId && !attached) {
      extensionId = await installExtension(instance, extensionPath)
    }
    if (!extensionId) throw new Error(`未找到${side === 'ours' ? '本项目' : '原版'}扩展`)
    let worker = await serviceWorker(instance, extensionId)

    if (side === 'ours') await configureOurs(worker, engine, mode)
    else {
      // 扩展重启后 service worker 会换新 → 排除旧的 target 再取
      const oldTargetId = targetIdOf(
        instance
          .targets()
          .find(
            (item) =>
              item.type() === 'service_worker' &&
              item.url().startsWith('chrome-extension://') &&
              item.url().includes(extensionId),
          ),
      )
      await configureOriginal(worker, engine, mode)
      worker = await serviceWorker(instance, extensionId, oldTargetId)
    }

    const page = await instance.newPage()
    let logged = 0
    page.on('console', (message) => {
      if (logged++ > 25) return
      console.log('[page]', message.text().slice(0, 200))
    })
    // 接管模式下浏览器窗口由用户控制，改视口可能失败（失败不影响采集）
    await page
      .setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
      .catch(() => undefined)
    // `networkidle2` 在有长连接的文档站（code.claude.com）永远等不到，
    // 用 domcontentloaded + 固定等待更稳
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await new Promise((resolve) => setTimeout(resolve, 5000))

    let tabId: number | undefined
    if (side === 'ours') {
      const tabs = await worker.evaluate(async () =>
        (await chrome.tabs.query({})).map((tab) => ({ id: tab.id, url: tab.url })),
      )
      tabId = tabs.find((tab) => tab.url?.startsWith(url.slice(0, 40)))?.id
      if (tabId === undefined) throw new Error('未找到目标标签页')
    }

    await triggerTranslation(instance, url, side, tabId)

    await waitForTranslation(page, timeoutMs)
    // 滚动到底触发双方的增量翻译，再等收敛
    await scrollThrough(page)
    await new Promise((resolve) => setTimeout(resolve, 8000))
    await waitForTranslation(page, timeoutMs)
    await new Promise((resolve) => setTimeout(resolve, 3000))

    const collected = (await page.evaluate(COLLECT_SCRIPT)) as {
      mode: string | null
      position: string | null
      paragraphs: CollectedParagraph[]
      visible: CollectedBlock[]
    }

    return {
      side,
      browser,
      url,
      engine,
      mode,
      capturedAt: new Date().toISOString(),
      paragraphs: collected.paragraphs,
      visible: collected.visible,
    }
  } finally {
    // 接管模式不能关用户的浏览器，只断开连接
    if (attached) await instance.disconnect()
    else await instance.close()
  }
}

/** 采集并落盘（docs/COMPARISON.md §3.4）。 */
export async function collectToFile(
  params: CollectParams,
  outPath: string,
): Promise<CollectResult> {
  const result = await collect(params)
  await mkdir(dirname(outPath), { recursive: true })
  await writeFile(outPath, JSON.stringify(result, null, 2), 'utf8')
  return result
}
