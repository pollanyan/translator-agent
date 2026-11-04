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

import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import puppeteer, { type Browser, type Page, type Target, type WebWorker } from 'puppeteer-core'

const execFileAsync = promisify(execFile)

/** 原插件安装目录（逆向来源，不作再分发）。 */
export const ORIGINAL_PATH =
  process.env.ORIGINAL_PLUGIN_PATH ??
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
  /** 页面 console 输出（诊断用，落盘到同名 `.console.log`）。 */
  consoleLines?: string[]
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
  // 采集哪一侧：由采集器在采集前写到 <html data-capture-side> 上
  // （page.evaluate 传字符串表达式时**不会传参**，所以不走参数）
  const side = document.documentElement?.getAttribute('data-capture-side') || 'original'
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
  // ⚠️ **只取 wrapper 内部的 inner**（旧实现按 '.immersive-translate-target-inner'
  // 全局取）——
  // 仅译文模式 in-place 成功后，原版与我们都给**段落的公共祖先**加
  // 'immersive-translate-target-inner' 类 + 'data-imt-translation-only="1"'
  // （原版证据：recovery/deobfuscated/content_main/T.js:4286 的主题 CSS 选择器
  //  '[data-imt-translation-only="1"].immersive-translate-target-inner.…'；
  // 原版页面实测：<span data-imt-translation-only="1" class="immersive-translate-target-inner">捐</span>）。
  // 那个元素**不是译文元素**，只是被标记的原文容器 ——
  // 旧实现把它算成「译文段落」，两侧都被污染
  // （实测 Chrome P4 仅译文：我们 802 条里 287 条是这种假元素）。
  document.querySelectorAll(SEL_ANCHOR).forEach((anchor, index) => {
    // **按归属标记区分两侧**（2026-11-02）：
    // 原版的译文元素标记我们是照原版复刻的 → DOM 上分不清是谁的。
    // 我们的译文元素额外带 data-imt-agent="1"（见 constants.ts），
    // 原版没有 → 用它把两侧分开。
    const ours = anchor.getAttribute('data-imt-agent') !== null
    if ((side === 'ours') !== ours) return
    const inner = anchor.querySelector(SEL_INNER)
    if (!inner) return
    const box = inner.closest(SEL_BOX)
    const container = anchor.parentElement ?? null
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
    // 导航途中文档可能还没建好 → documentElement 为 null →  ?. 兜底
    mode: document.documentElement?.getAttribute('imt-state') ?? '',
    position: document.documentElement?.getAttribute('imt-trans-position') ?? '',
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
/**
 * 等翻译结束。
 *
 * ⚠️ **只看「译文块数量不再变化」是不够的**（2026-11-04 修）：
 * 原版在翻译期间会渲染 **loading 指示器**
 * （`[data-immersive-translation-loading-id]`），所以「数量不变」时它一定译完了；
 * **我们没有 loading 指示器** ⇒ 数量在「等下一批」的间隙里也不变
 * ⇒ 采集器会**提前返回** → 采到半张页面 → **假的漏译**
 * （实测 Chrome P3-C1：MDN 第 6～9 节整段没译，
 *  换个时段重采又变成第 10～12 节没译 ⇒ 典型的竞态）。
 *
 * ⇒ 我们这一侧额外等**我们自己的 SW 报 `running === false`**。
 */
async function waitForTranslation(
  page: Page,
  timeoutMs: number,
  /** 我们这一侧：SW 说还在跑就继续等（null = 不查）。 */
  isRunning?: () => Promise<boolean>,
): Promise<void> {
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
    const busy = isRunning ? await isRunning().catch(() => false) : false
    if (state.loading === 0 && state.count === previous && !busy) {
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
    // ⚠️ `document.body` 可能为 null（导航刚完成、body 还没建好）——
    // 直接读 `scrollHeight` 会抛 `Cannot read properties of null`，
    // 整组采集就废了。等 body 出现再读。
    for (let i = 0; i < 40 && !document.body; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    if (!document.body) return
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
  // ⚠️ **先清「这个 URL 已翻译」的缓存，再重启扩展**（2026-11-02 实测）：
  // 原版 SW 启动时会把 storage 里的「已翻译 URL」读进**内存**；
  // 只清 storage 不够（SW 内存里的旧值还在）→ 它仍然认为该页已翻过
  // → `getPageStatus` 返回 `Translated` → 翻译指令被跳过。
  // 顺序：清缓存 → 写配置 → 重启扩展（新 SW 读到的就是干净的值）。
  const killed = await worker.evaluate(async () => {
    const all = await chrome.storage.local.get(null)
    const kill = Object.keys(all).filter((k) => /activeTabTranslated/i.test(k))
    if (kill.length) await chrome.storage.local.remove(kill)
    return kill
  })
  if (killed.length) console.log('[collect] 原版已清「已翻译 URL」缓存：', killed.join(','))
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
      // ⚠️ 必须清掉「用户翻译服务」：原版默认
      // `userTranslationServices = {translationService: "free-model"}`
      // （沉浸式自己的免费模型服务），它会**覆盖** `translationService`
      // → 实际请求打到 free-model 端点（本机该服务不可用 →
      // 原版只译出 2 段，几乎等于没翻）。
      userTranslationServices: {},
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
  // **重启扩展**：unpacked 扩展的 service worker 与 content script
  // 都**缓存着构建产物** —— 重新 `npm run build` 之后不重启，
  // 浏览器里跑的还是旧代码（2026-11-01 实测踩到）。
  // 重启后 SW 换新 → 调用方要排除旧 target 再取。
  await worker.evaluate(() => {
    setTimeout(() => chrome.runtime.reload(), 100)
  })
  await new Promise((resolve) => setTimeout(resolve, 3000))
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
  knownExtensionId?: string,
  /** 接管模式（有头浏览器）→ 走 X11 真实按键触发原版快捷键。 */
  attached = false,
  /** 原版扩展 id（从它的 service worker 给目标标签页发翻译指令）。 */
  originalExtensionId?: string,
  /** 采集目标页 —— **触发与采集必须是同一个页面**（2026-11-02 修）。 */
  targetPage?: Page,
  /** **我们**自己的扩展 id —— 用它的 SW 查 tabId（原版的 SW 可能卡住）。 */
  ourExtensionId?: string,
): Promise<void> {
  /** 我们侧？（`side` 在下面被窄化，这里先存一份） */
  const isOurs = side === 'ours'
  if (side === 'ours') {
    // ⚠️ 必须按**扩展 id**取 worker —— 否则会抓到别的扩展的 service worker
    // （Chrome 里常有别的扩展在跑）→ 打开它的 popup.html → ERR_FILE_NOT_FOUND。
    const worker = await serviceWorker(browser, knownExtensionId)
    if (tabId === undefined) throw new Error('缺少目标标签页')
    // **从 service worker 上下文直接给内容脚本发指令**（2026-11-03）。
    //
    // 为什么不再用「把 popup.html 开成标签页」：
    //  - 作为标签页打开的 popup **没有 activeTab 权限** → 它自己
    //    `tabs.query({active:true})` 拿到的是它自己 → 点「翻译」作用在 popup 页上；
    //  - 用户 2026-11-03 明确要求：popup 要按**正常方式**打开，别开成独立标签页。
    //
    // 内容脚本监听的就是 `translate:start`（src/content/index.ts），
    // 从我们自己的 SW 发 → 权限齐全、不需要任何 UI。
    const sent = await worker.evaluate(
      async (id: number) => {
        try {
          const r = await chrome.tabs.sendMessage(id, {
            type: 'translate:start',
            payload: { to: 'zh-CN' },
          })
          return 'sent:' + JSON.stringify(r ?? null)
        } catch (e) {
          return 'err:' + String((e as Error)?.message ?? e).slice(0, 200)
        }
      },
      tabId,
    )
    console.log('[collect] 我们侧触发（SW → content）:', sent)
    return
  }
  // **每次采集都新开一个页面**（2026-11-02 改）：
  // 两侧的 DOM 标记完全相同（`immersive-translate-target-wrapper` +
  // `data-immersive-translate-translation-element-mark` 都是照原版复刻的），
  // 复用旧页面会把**上一侧留下的译文**混进来
  // （原版侧采到我们侧的译文 → 「译文段落」数与措辞全错）。
  // 新页面 = 干净 DOM；本侧扩展不主动触发就不会产生译文。
  const page: Page = targetPage ?? (() => { throw new Error('缺少采集目标页') })()
  // 等页面稳定再触发 —— 原版的 content script 要时间初始化
  // （拉配置、建与 background 的通道）。**3 秒不够**：2026-11-02 实测
  // 等 6 秒后 popup 触发能翻出整页，等 3 秒则点了没反应。
  await new Promise((resolve) => setTimeout(resolve, 6000))
  const state = () =>
    page.evaluate((which: string) => {
      // ⚠️ **按归属标记过滤**（2026-11-02）：
      // 我们与原版的标记完全相同 → 同一页面里两边都在跑时，
      // 不加过滤会把**我们**的译文当成原版的（原版侧 inPlace 恒 > 0
      // → 采集器误判「原版已翻译」→ 提前采到未翻译的页面）。
      // 我们的译文元素 / in-place 公共祖先带 `data-imt-agent="1"`，
      // 原版的不带。
      const own = which === 'ours'
      const sel = (base: string): string =>
        own ? `${base}[data-imt-agent]` : `${base}:not([data-imt-agent])`
      return {
        // 导航途中 documentElement 可能为 null → ?. 兜底
        mode: document.documentElement?.getAttribute('imt-state') ?? '',
        wrappers: document.querySelectorAll(sel('.immersive-translate-target-wrapper')).length,
        // 仅译文模式 in-place 成功时，原版**不插译文元素**，只给公共祖先打
        // `data-imt-translation-only="1"` + inner 类 → 用它判断「原版已开始翻译」
        // （⚠️ 不能拿它当译文元素统计 —— 那是原文容器，不是译文）
        inPlace: document.querySelectorAll(sel('[data-imt-translation-only="1"]')).length,
        loading: document.querySelectorAll('[class*="immersive-translate-loading"]').length,
        // 页面上的中文字符数（仅译文模式 in-place 时译文直接写回文本节点，
        // 既没有译文元素也没有 in-place 标记 → 只能靠「中文变多了」判断）
        zh: (document.body?.innerText.match(/[一-鿿]/g) ?? []).length,
      }
    }, side)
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

  // **触发原版翻译：从原版的 service worker 直接发指令**（2026-11-02，全自动）。
  //
  // 为什么不用「像素点真 popup」（`tools/chrome-popup-translate.mjs`）：
  //  - 工具栏里那个**粉红色图标不是原版** —— 原版是 `amkb…`（沉浸式翻译 1.34.4，
  //    靠 `manifest.commands.toggleTranslateTheWholePage` 判定），粉色图标属于
  //    另一个 v0.8.1 的翻译扩展 → 点它当然没反应（2026-11-02 查实）；
  //  - popup 作为**标签页**打开没有 activeTab 权限 → 点了也无效
  //    （popup 自己会显示「暂无权限翻译当前页面」）。
  //
  // 为什么发消息能生效：
  //  原版 content script 的 onMessage 监听（`content_main.js` 的 `GLe()`）认
  //  `{to:'content:<channel>', from, payload:{method,data}}`；channel `main`
  //  由 `DO()` 处理，其中 `method === 'translateTheWholePage'` →
  //  `Ft.translateTheWholePage(data)`
  //  （证据：recovery/wakaru-unpack/content_main/entry.js:26358-26361）。
  //  从**原版的 service worker** 发（扩展上下文、权限齐全）：
  //  实测 2026-11-02 在 example.com 上翻译成功
  //  （真发 `edge.microsoft.com/translate/translatetext`，200）。
  //
  // 每轮先做两件事（都是 2026-11-02 实测踩出来的）：
  //  1. **清掉原版「这个 URL 已翻译」的缓存键** —— 原版把翻过的 URL 记在
  //     `immersiveTranslateCacheKey_activeTabTranslatedUrl` → 第二次采同一页时
  //     它认为「已经翻过了」直接跳过（`getPageStatus` 返回 `Translated`，
  //     页面却没有任何译文）。
  //  2. **刷新页面** —— 扩展重启后旧页面的 content script 已失效
  //     （`Could not establish connection`）；用户实测：手工刷新一下页面，
  //     原版 popup 的翻译按钮就正常了。
  if (originalExtensionId) {
    // **tabId 用我们自己的 SW 查**（原版扩展上下文里 `chrome.tabs.query` 会超时）。
    let originalTabId = tabId ?? (await resolveTabId(browser, ourExtensionId, url))
    const zhBefore = (await state()).zh
    for (let round = 1; round <= 3; round += 1) {
      // 发信方：**优先用原版 popup 页**（上下文全新、响应快）；
      // 它的 SW 刚被重启过，可能长时间不响应。
      const swTarget = (await openOriginalPopupSender(browser, originalExtensionId)) ??
        (await originalServiceWorker(browser, originalExtensionId))
      if (!swTarget) {
        console.warn('[collect] 原版发信方（popup 页 / service worker）都没起来')
        break
      }
      // ⚠️ **Edge（自启动的浏览器）里没装我们的扩展** → 上面的查询查不到 tabId
      // → 退回**原版自己的上下文**里查（慢，但能拿到）。
      if (originalTabId === undefined) {
        originalTabId = await resolveTabIdInTarget(swTarget, url)
        if (originalTabId !== undefined) {
          console.log('[collect] 用原版上下文查到 tabId:', originalTabId)
        }
      }
      if (originalTabId === undefined) {
        console.warn('[collect] 找不到目标标签页（tabId）→ 原版触发跳过')
        return
      }
      const cleared = await clearOriginalTranslatedCache(swTarget)
      await page
        .reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
        .catch(() => undefined)
      await new Promise((resolve) => setTimeout(resolve, 6000))
      // **探活**：只是确认「这个标签页里有人接消息」。
      //
      // ⚠️ 响应**不可信**：页面上另一个翻译扩展（v0.8.1）也会回消息，
      // 而且它回得更快（同步）→ 原版的响应被它顶掉（拿到 `null`）。
      // ⇒ 只要**有响应**（不是错误）就继续，别因为 `null` 就跳过本轮 ——
      // 原版照样收到了消息并执行了翻译。
      let alive = false
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const pong = await pingOriginalContentScript(swTarget, originalTabId)
        if (!pong.startsWith('err:') && pong !== 'no-tab') {
          alive = true
          break
        }
        console.warn(`[collect] 原版 content script 未就绪（第 ${attempt} 次探活：${pong}）`)
        await new Promise((resolve) => setTimeout(resolve, 4000))
      }
      if (!alive) {
        console.warn('[collect] 原版 content script 始终没出现，跳过本轮')
        continue
      }
      // **先建上下文**（否则 `translateTheWholePage` 会被原版自己短路掉）
      console.log('[collect] 原版上下文初始化：', await initOriginalContext(swTarget, originalTabId))
      console.log('[collect] 原版页面状态：', await getOriginalPageStatus(swTarget, originalTabId))
      // 翻译指令可能被别的扩展抢答 → **换几个 method 都试**，
      // 每次都只看 DOM 效果（响应不可信）
      const methods = ['translateTheWholePage', 'toggleTranslatePage', 'translatePage']
      for (const method of methods) {
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          const sent = await triggerOriginalViaServiceWorker(swTarget, originalTabId, method)
          console.log(
            `[collect] 原版 SW 指令 ${method}（第 ${round} 轮 / 第 ${attempt} 次）：`,
            sent,
            cleared.length ? `· 已清「已翻译 URL」缓存 ${cleared.length} 项` : '',
          )
          await new Promise((resolve) => setTimeout(resolve, 9000))
          const now = await state()
          // ⚠️ 别用 `wrappers > 0` / `inPlace > 0` 判成功：原版**只翻标题**时
          // 也会产生 1 个 wrapper + 1 个 in-place 标记 → 会把「只翻了标题」
          // 误判成「整页翻译已开始」（P4-C3 就这么假成功过）。
          if (now.wrappers > 2 || now.inPlace > 3 || now.zh > zhBefore + 20) {
            console.log(`[collect] 原版已开始翻译（第 ${round} 轮，${method}）`, JSON.stringify(now))
            return
          }
          console.warn(
            `[collect] 原版仍未开始翻译（${method} 第 ${attempt} 次）：`,
            JSON.stringify(now),
          )
        }
      }
    }
  }

  const beforeText = await visibleFingerprint()
  for (let attempt = 1; attempt <= 6; attempt++) {
    await page.bringToFront()
    // 触发方式：**接管模式（有头 Chrome）走 X11 真实按键**，
    // 否则走 CDP 合成键。原因见 `pressShortcutViaX11` 的注释。
    // 原版的两个整页翻译快捷键**轮流试**（2026-11-02 实测）：
    //   - `alt+w` = `toggleTranslateTheWholePage`（「翻译页面全部区域」）
    //   - `alt+a` = `toggleTranslatePage`（「翻译网页」）
    // 哪个先生效就用哪个 —— 二者在原版里都能触发整页翻译，
    // 但同一 profile 里快捷键可能被别的扩展占走
    // （我们的扩展已让出这两个键，见 public/manifest.json）。
    const pressed = attached
      ? await pressShortcutViaX11(attempt % 2 === 1 ? 'alt+w' : 'alt+a')
      : await pressShortcutViaCdp(page)
    if (!pressed) {
      console.warn(`[collect] 快捷键触发失败（第 ${attempt} 次）`)
      continue
    }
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
    // `imt-state` 是**我们**扩展写的标记 → 只有我们侧能拿它判断
    // 「这次按下把翻译关掉了」。原版侧拿它判会把我们的状态当成原版的。
    if (isOurs && now.mode === 'original') {
      console.warn(`[collect] 第 ${attempt} 次按后翻译被关闭，再按一次`)
      continue
    }
    if (now.wrappers > 0 || now.inPlace > 0) return
    // ⚠️ 「可见文本指纹变了」**只能用于我们侧** —— 原版侧采集时，
    // 我们的扩展也在同一个页面上（它自己也写 imt-state、改文本），
    // 用指纹判「原版翻译了」会误判（原版其实没翻，采集提前结束）。
    if (isOurs && (await visibleFingerprint()) !== beforeText) return
    console.warn(`[collect] 快捷键未生效（第 ${attempt} 次）：${JSON.stringify(now)}`)
    if (attempt === 1) {
      console.warn(
        '\n[collect] ⚠️ 自动快捷键无效（原版的快捷键在本机 profile 里失效）。\n' +
          '[collect]    请点一下工具栏的**「沉浸式翻译」扩展图标** → 弹出 popup → 点「翻译」。\n' +
          '[collect]    目标标签页会在等待开始时切到前台。\n',
      )
    }
  }

  // **自动按键无效 → 转半自动，等用户手动触发**（2026-11-02）。
  //
  // 背景：品牌版 Chrome 153 上，原版的 `chrome.commands` 快捷键
  // （Alt+W / Alt+A）在**自动化按下**时不响应 —— 但键位归属已确认正确
  // （我们的扩展已把 Alt+W/Alt+A 让给原版，键位表干净）。
  // ⇒ 采集器改为：打印提示，然后**继续轮询等待**译文出现，
  //    由人在 Chrome 窗口里手动按一次 Alt+W（或点扩展图标 →「翻译」）。
  console.warn(
    '\n[collect] ⚠️ 自动快捷键无效 —— 目标标签页已切到前台。\n' +
      '[collect]    请点一下工具栏的**「沉浸式翻译」扩展图标** → 弹出 popup → 点主按钮。\n' +
      '[collect]    ⚠️ 主按钮可能是「翻译」**或**「显示原文」（开关）：\n' +
      '[collect]       若是「显示原文」→ 先点它（关），再点一次图标 → 点「翻译」（开）。\n' +
      '[collect]    （原版的快捷键在本机 profile 里失效；作为标签页打开的 popup 没有\n' +
      '[collect]     activeTab 权限，也无法代替真实弹窗。）\n' +
      '[collect]    采集会继续等待（最多 5 分钟）…\n',
  )
  // 把目标页切到前台 —— 原版 popup 作用于「当前活动标签页」，
  // 用户点扩展图标时它必须就是采集目标页
  await page.bringToFront().catch(() => undefined)
  const deadline = Date.now() + 300_000
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000))
    const now = await state()
    if (now.wrappers > 0 || now.inPlace > 0) {
      console.log('[collect] 手动触发成功，原版开始翻译')
      return
    }
    if (isOurs && (await visibleFingerprint()) !== beforeText) {
      console.log('[collect] 手动触发成功（可见文本已变化）')
      return
    }
  }
  throw new Error('原版未响应翻译触发（自动按键与手动触发都试过了）')
}

/**
 * 在**目标 target 的主世界**里执行一段表达式。
 *
 * ⚠️ 为什么不用 puppeteer 的 `worker.evaluate()`：
 * 它跑在**隔离世界** → 扩展上下文里 `chrome` 未定义
 * （实测 `chrome.storage` 为 undefined，`Cannot read properties of undefined`）。
 * ⇒ 必须走 CDP 的 `Runtime.evaluate`（主世界）。
 */
/**
 * 用**我们自己的扩展的 service worker** 解析目标标签页的 tabId。
 *
 * 为什么绕这一圈：原版扩展上下文里（SW 或 popup 页）的 `chrome.tabs.query`
 * 会**超时**（扩展刚重启，SW 卡住；popup 页也 busy）→ 拿不到 tabId 就发不出消息。
 * 我们的扩展是纯本地实现、SW 一直活着 → 用它查。
 * tabId 是**浏览器级**的，跨扩展通用 ⇒ 查到的 id 原版也能用。
 */
/**
 * 在**目标扩展上下文**里查目标标签页的 tabId。
 *
 * 用途：Edge（自启动的浏览器）里只装了原版、没装我们 → 我们的 SW 查不到，
 * 这时用原版自己的上下文查（`chrome.tabs.query`）。
 */
async function resolveTabIdInTarget(target: Target, url: string): Promise<number | undefined> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const tabs = await chrome.tabs.query({});
      const hit = tabs
        .filter((t) => (t.url || '').startsWith(${JSON.stringify(url.slice(0, 60))}))
        .sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0];
      return hit?.id ?? null;
    })()`,
  ).catch(() => undefined)
  return typeof out === 'number' ? out : undefined
}

async function resolveTabId(
  browser: Browser,
  ourExtensionId: string | undefined,
  url: string,
): Promise<number | undefined> {
  if (!ourExtensionId) return undefined
  try {
    const worker = await serviceWorker(browser, ourExtensionId)
    const value = await worker.evaluate(async (prefix: string) => {
      const tabs = await chrome.tabs.query({})
      const matches = tabs.filter((tab) => (tab.url || '').startsWith(prefix))
      // 同 URL 可能有好几个标签页（上一组残留的）→ 取**最新开的**那个
      const tab = matches.sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0]
      return tab?.id ?? null
    }, url.slice(0, 60))
    return typeof value === 'number' ? value : undefined
  } catch {
    return undefined
  }
}

async function evaluateInTarget(
  target: Target,
  expression: string,
  timeoutMs = 15_000,
): Promise<unknown> {
  const session = await target.createCDPSession()
  await session.send('Runtime.enable').catch(() => undefined)
  try {
    // ⚠️ 扩展重启后**旧的 SW target 还在列表里**但上下文已拆掉 →
    // Runtime.evaluate 会一直挂到 protocolTimeout → 这里自己加超时。
    const res = (await Promise.race([
      session.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      }),
      new Promise((resolve) =>
        setTimeout(() => resolve({ timedOut: true }), timeoutMs),
      ),
    ])) as {
      result?: { value?: unknown }
      timedOut?: boolean
      exceptionDetails?: { text?: string; exception?: { description?: string } }
    }
    if (res.timedOut) return 'eval-timeout'
    if (res.exceptionDetails) {
      return `eval-error:${String(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? '').slice(0, 160)}`
    }
    const result = res.result as { value?: unknown } | undefined
    return result?.value
  } finally {
    await session.detach().catch(() => undefined)
  }
}

/**
 * 原版的 service worker target（MV3 懒启动，可能要等一会儿）。
 *
 * ⚠️ 扩展重启后旧 target 仍在列表里（上下文已拆掉）→ 逐个试，
 * 用「能回一句 1+1」的才算活的。
 *
 * ⚠️ `chrome.runtime.reload()` 之后新 SW **懒启动**，没人叫它就不醒
 * → 先用 CDP 的 `ServiceWorker.startWorker` 显式叫醒（2026-11-02 踩过：
 *   不叫醒就在这里空转好几分钟）。
 */
async function originalServiceWorker(
  browser: Browser,
  extensionId: string,
): Promise<Target | undefined> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidates = browser.targets().filter(
      (item) => item.type() === 'service_worker' && item.url().includes(extensionId),
    )
    for (const candidate of candidates) {
      const alive = await evaluateInTarget(candidate, '1 + 1', 2000).catch(() => undefined)
      if (alive === 2) return candidate
    }
    // 还没醒 → 显式启动
    if (attempt % 2 === 0) await startExtensionServiceWorker(browser, extensionId)
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return undefined
}

/** 用 CDP 的 ServiceWorker 域显式启动某个扩展的 service worker。 */
async function startExtensionServiceWorker(
  browser: Browser,
  extensionId: string,
): Promise<void> {
  const pages = await browser.pages()
  for (const page of pages.slice(0, 3)) {
    try {
      const session = await page.createCDPSession()
      await session.send('ServiceWorker.enable').catch(() => undefined)
      await session
        .send('ServiceWorker.startWorker', { scopeURL: `chrome-extension://${extensionId}/` })
        .catch(() => undefined)
      await session.detach().catch(() => undefined)
      return
    } catch {
      // 换下一个页面
    }
  }
}

/**
 * 让原版翻译目标页：**从原版的 service worker** 给目标标签页的 content script
 * 发消息。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:26358-26361
 *   —— `DO(e)` 里 `method === 'translateTheWholePage'` → `Ft.translateTheWholePage(data)`；
 *   content 的 onMessage 监听（`content_main.js` 的 `GLe()`）按 `to` 的 channel 分发。
 *
 * ⚠️ 页面上的**另一个翻译扩展**（v0.8.1）也会回 `runtime.onMessage`，
 * 而且它回得更快 → 我们经常拿到 `null`（它的响应顶掉了原版的）。
 * ⇒ **不能靠响应判断成功**，只能看 DOM 有没有译文。
 */
/**
 * 打开原版的 popup 页（当标签页）当**发信方**。
 *
 * 为什么不用 SW：扩展刚 `chrome.runtime.reload()` 之后，原版的 service worker
 * 可能长时间不响应（实测 `chrome.tabs.query` 直接超时）→ 采集器卡在发指令上。
 * popup 页是**全新上下文**，立刻可用。
 *
 * ⚠️ popup 作为标签页**没有 activeTab 权限** —— 但我们用**显式 tabId** 发消息，
 * 只要扩展有 host 权限就行（原版有）⇒ 不需要 activeTab。
 */
async function openOriginalPopupSender(
  browser: Browser,
  extensionId: string,
): Promise<Target | undefined> {
  const page = await browser.newPage()
  try {
    await page.goto(`chrome-extension://${extensionId}/popup.html`, {
      waitUntil: 'domcontentloaded',
      timeout: 30_000,
    })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return page.target()
  } catch {
    await page.close().catch(() => undefined)
    return undefined
  }
}

async function triggerOriginalViaServiceWorker(
  target: Target,
  tabId: number | undefined,
  method = 'translateTheWholePage',
): Promise<string> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const t = { id: ${tabId ?? null} }
      if (!t || typeof t.id !== 'number') return 'no-tab-id'
      const msg = {
        to: 'content:main',
        from: 'popup:main',
        payload: {
          method: ${JSON.stringify(method)},
          data: { trigger: 'popup', startedAt: Date.now(), currentPageStatus: 'Original' },
        },
      }
      try {
        const r = await chrome.tabs.sendMessage(t.id, msg, { frameId: 0 })
        return 'sent:' + JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String(e && e.message).slice(0, 160)
      }
    })()`,
  )
  return String(out)
}

/** 问原版这个页面的状态（`Original` / `Translated` / `Error`）。 */
async function getOriginalPageStatus(target: Target, tabId: number | undefined): Promise<string> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const t = { id: ${tabId ?? null} }
      if (!t || typeof t.id !== 'number') return 'no-tab-id'
      try {
        const r = await chrome.tabs.sendMessage(t.id, {
          to: 'content:main',
          from: 'popup:main',
          payload: { method: 'getPageStatus', data: {} },
        }, { frameId: 0 })
        return JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String(e && e.message).slice(0, 120)
      }
    })()`,
  )
  return String(out)
}

/**
 * 探活：原版的 content script 在不在这个标签页里。
 *
 * 原版的 content 脚本对任何消息都回 `{ok:true, data:...}`
 * （hub 统一包装，`content_main.js` 的 `GLe()`）→
 * 看到 `"ok"` 就说明**原版**的 content script 在应答。
 *
 * ⚠️ 为什么要探：页面上**还有另一个翻译扩展**（v0.8.1）也有 content script
 * 监听 `runtime.onMessage` → 我们的消息会先被它回掉（得到 `null`），
 * 看起来「消息发出去了」，其实**原版根本没处理**。
 */
async function pingOriginalContentScript(target: Target, tabId: number | undefined): Promise<string> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const t = { id: ${tabId ?? null} }
      if (!t || typeof t.id !== 'number') return 'no-tab-id'
      try {
        const r = await chrome.tabs.sendMessage(t.id, {
          to: 'content:main',
          from: 'popup:main',
          payload: { method: 'ping', data: {} },
        }, { frameId: 0 })
        return JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String(e && e.message).slice(0, 120)
      }
    })()`,
  )
  return String(out)
}

/**
 * 让原版**初始化它的全局上下文**（翻译指令的前置条件）。
 *
 * 证据：原版 `DO()`（`recovery/wakaru-unpack/content_main/entry.js:26348-26356`）
 *   —— `let i = cYe(method); ... let o = i ? getPureGlobalContext() : await Ft.updateGlobalContext();
 *      if (i && !o) return false;`
 *   ⇒ 上下文没建好时，`translateTheWholePage` **直接 return false**，
 *   消息照样回 `{ok:true}`（看着像成功了，其实什么都没做）。
 * `updateContextState` 会真正把上下文建起来
 * （同文件 `if (method === "updateContextState") await Ft.updateContextState(data)`）。
 */
async function initOriginalContext(target: Target, tabId: number | undefined): Promise<string> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const t = { id: ${tabId ?? null} }
      if (!t || typeof t.id !== 'number') return 'no-tab-id'
      try {
        const r = await chrome.tabs.sendMessage(t.id, {
          to: 'content:main',
          from: 'popup:main',
          payload: { method: 'updateContextState', data: { targetLanguage: 'zh-CN', trigger: 'popup' } },
        }, { frameId: 0 })
        return 'ctx:' + JSON.stringify(r ?? null)
      } catch (e) {
        return 'err:' + String(e && e.message).slice(0, 120)
      }
    })()`,
  )
  return String(out)
}

/**
 * 清掉原版「这个 URL 已经翻译过」的缓存键。
 *
 * 原版把翻过的 URL 记在 `immersiveTranslateCacheKey_activeTabTranslatedUrl`
 * → 第二次采同一页时它认为「已经翻过了」直接跳过
 * （2026-11-02 实测：`getPageStatus` 返回 `Translated`，页面却没有任何译文）。
 */
async function clearOriginalTranslatedCache(target: Target): Promise<string[]> {
  const out = await evaluateInTarget(
    target,
    `(async () => {
      const all = await chrome.storage.local.get(null)
      const kill = Object.keys(all).filter(k => /activeTabTranslated/i.test(k))
      if (kill.length) await chrome.storage.local.remove(kill)
      return kill
    })()`,
  )
  return Array.isArray(out) ? (out as string[]) : []
}

/**
 * 用 **X11 真实按键**触发原版整页翻译（Alt+W）。
 *
 * 为什么不能只用 CDP 合成键：
 * 原版的整页翻译入口是 `chrome.commands` 的 `toggleTranslateTheWholePage`
 * （Alt+W，见原版 `manifest.json` 的 `commands`）。
 * **CDP 的 `Input.dispatchKeyEvent` 只送到渲染器**，浏览器级 command 收不到
 * → 品牌版 Chrome（153）侧按 6 次全部无效（2026-11-01 实测：
 * 页面 `imt-state` 始终 `dual`、译文元素始终 0）。
 * Edge 无头模式下同一条 CDP 路径却生效 —— 差别在浏览器是否处理真实输入事件。
 *
 * 接管模式下的 Chrome 是**有头**的 → 用 `xdotool` 发真实按键。
 * 副作用：会抢 X 焦点（采集期间别操作别的窗口）。
 */
async function pressShortcutViaX11(key: string): Promise<boolean> {
  if (!process.env.DISPLAY) return false
  try {
    const { stdout } = await execFileAsync('xdotool', ['search', '--name', 'Google Chrome'])
    const wid = stdout.trim().split('\n')[0]
    if (!wid) return false
    await execFileAsync('xdotool', ['windowactivate', '--sync', wid]).catch(() => undefined)
    await new Promise((r) => setTimeout(r, 300))
    await execFileAsync('xdotool', ['key', '--clearmodifiers', key])
    return true
  } catch {
    return false
  }
}

/** CDP 合成按键（无头 Edge 用）。 */
async function pressShortcutViaCdp(page: Page): Promise<boolean> {
  try {
    await page.keyboard.down('Alt')
    await page.keyboard.press('w')
    await page.keyboard.up('Alt')
    return true
  } catch {
    return false
  }
}

/**
 * 解析接管端点。
 *
 * Chrome 153 起 HTTP 发现端点（`/json/version`）**返回 404**，
 * puppeteer 的 `browserURL` 连不上 → 改用 WebSocket 端点：
 * 浏览器 profile 目录里的 `DevToolsActivePort` 文件写着
 * 「端口\n/devtools/browser/<id>」。
 *
 * 候选 profile 目录：环境变量 `CHROME_PROFILE` → 默认的
 * `~/.config/google-chrome` 与 `~/.config/chromium`。
 */
async function resolveAttachEndpoint(
  attach: string,
): Promise<{ browserURL?: string; browserWSEndpoint?: string }> {
  try {
    const response = await fetch(`${attach.replace(/\/$/, '')}/json/version`)
    if (response.ok) return { browserURL: attach }
  } catch {
    // 继续走 WebSocket 兜底
  }

  const url = new URL(attach)
  const profiles = [
    process.env.CHROME_PROFILE,
    join(homedir(), '.config', 'google-chrome'),
    join(homedir(), '.config', 'chromium'),
  ].filter((dir): dir is string => Boolean(dir))

  for (const dir of profiles) {
    try {
      const content = await readFile(join(dir, 'DevToolsActivePort'), 'utf-8')
      const [port, path] = content.split('\n')
      if (port && path) {
        const host = url.hostname || '127.0.0.1'
        return { browserWSEndpoint: `ws://${host}:${port.trim()}${path.trim()}` }
      }
    } catch {
      // 试下一个
    }
  }
  throw new Error(
    `连不上 ${attach}：Chrome 153 的 /json/version 已失效，` +
      '请用 CHROME_PROFILE=<浏览器 profile 目录> 指定，或用 --attach-ws=<ws://…>',
  )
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
  // 扩展重启后**旧 target 还在列表里**，但它的上下文已被拆掉 →
  // 对它 evaluate 会一直挂到 protocolTimeout（180s）→ 整轮采集卡死。
  // ⇒ 逐个试，**确认它还能回话**（`1 + 1`）才算数。
  // ⚠️ **不要把探测超时的 target 永久拉黑** —— 刚重启的 SW 需要时间起来，
  // 拉黑了就永远等不到它（2026-11-03 实测踩过）。
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidates = browser.targets().filter(
      (item) =>
        item.type() === 'service_worker' &&
        item.url().startsWith('chrome-extension://') &&
        (!extensionId || item.url().includes(extensionId)) &&
        (!excludeTargetId || targetIdOf(item) !== excludeTargetId),
    )
    for (const target of candidates) {
      let worker: WebWorker | null = null
      try {
        worker = await target.worker()
      } catch {
        continue
      }
      if (!worker) continue
      const alive = await Promise.race([
        worker.evaluate(() => 1 + 1).catch(() => undefined),
        new Promise((resolve) => setTimeout(() => resolve(undefined), 3000)),
      ])
      if (alive === 2) return worker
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
 * 判据（不能只看 `name`）：
 * - 我们：`name` 含 `translator-agent`（manifest 里写死 `网页翻译（translator-agent）`）；
 * - 原版：`manifest.commands` 含 **`toggleTranslateTheWholePage`** ——
 *   沉浸式翻译特有的 command（Alt+W / 整页翻译）。
 *
 * ⚠️ 旧实现用「name 不含 translator-agent 就是原版」——
 * **错**：同一个 Chrome profile 里还装着别的扩展（实测有 TraeWork、Claude 等），
 * 只要它们先被遍历到就会被当成原版 → 读到错误的扩展、翻译触发打错地方。
 * 原版的 `name` 是 `__MSG_extName__`（未装 `_locales` 时保持原样），
 * 用 command 名做判据不受影响。
 */
/**
 * 是不是原版（沉浸式翻译）？判据 = `toggleTranslateTheWholePage` 绑的键是 **Alt+W**。
 *
 * 原版 manifest：`"toggleTranslateTheWholePage": {"suggested_key": {"default": "Alt+W"}}`
 * 我们：同名命令绑 `Alt+Shift+W`（让出 Alt+W / Alt+A，见 DESIGN §13.1）→ 不能混淆。
 */
function isOriginalTranslateCommand(commands: Record<string, unknown>): boolean {
  const command = commands.toggleTranslateTheWholePage as
    | { suggested_key?: { default?: string } }
    | undefined
  const key = command?.suggested_key?.default
  return typeof key === 'string' && key.toUpperCase() === 'ALT+W'
}

async function findExtensionId(browser: Browser, side: Side): Promise<string | undefined> {
  const ids = new Set<string>()
  for (const target of browser.targets()) {
    const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
    if (match) ids.add(match[1])
  }
  for (const id of ids) {
    let name = ''
    let commands: Record<string, unknown> = {}
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${id}/manifest.json`, { waitUntil: 'domcontentloaded' })
      const raw = await page.evaluate(() => document.body?.innerText ?? '')
      const manifest = JSON.parse(raw) as { name?: string; commands?: Record<string, unknown> }
      name = manifest.name ?? ''
      commands = manifest.commands ?? {}
    } catch {
      name = ''
    } finally {
      await page.close().catch(() => undefined)
    }
    if (side === 'ours' && name.includes('translator-agent')) return id
    // 原版判据：`toggleTranslateTheWholePage` **绑的是 Alt+W**
    // （原版 manifest 实测：`"suggested_key": {"default": "Alt+W"}`）。
    // ⚠️ **必须比对按键值，不能只判「有没有绑键」**：
    // 我们也声明了同名命令（`Alt+Shift+W`，见 DESIGN §13.1）→
    // 只判「有 suggested_key」会把**我们自己**认成原版
    // （2026-11-03 实测：采集「我们」这一侧时把**自己**禁用了 → SW 起不来）。
    if (side === 'original' && isOriginalTranslateCommand(commands)) return id
  }
  // 兜底：**按路径加载**的扩展（我们与原版都是 unpacked）在 service worker
  // 没起来之前**没有任何 target** → 上面的扫描找不到它。
  // 这时从浏览器 profile 的 Preferences 里反查（`extensions.settings[<id>].path`）。
  return findUnpackedExtensionIdByProfile(side)
}

/**
 * 唤醒扩展的 service worker（打开一次扩展页）。
 *
 * MV3 的 service worker 是懒启动的；用户加载扩展后没点过弹窗时，
 * 它根本没有 target → 采集器拿不到 worker。
 * 扩展页加载时会发消息（我们的 popup 会发 `config:get`）→ SW 随之启动。
 */
async function wakeUpExtension(browser: Browser, extensionId: string): Promise<void> {
  // ⚠️ **不要优先开 popup.html**（用户 2026-11-03）：popup 作为标签页打开
  // 没有 activeTab 权限、也不是「正常打开 popup 的方式」。
  // 唤醒 SW 用**任一扩展页**即可 → 优先 options.html。
  const candidates = ['options.html', 'popup.html', 'popup/index.html', 'index.html']
  for (const relative of candidates) {
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${extensionId}/${relative}`, {
        waitUntil: 'domcontentloaded',
        timeout: 10_000,
      })
      await new Promise((resolve) => setTimeout(resolve, 800))
      return
    } catch {
      // 试下一个候选路径
    } finally {
      await page.close().catch(() => undefined)
    }
  }
}

/**
 * 从浏览器 profile 的 `Preferences` 里找「按路径加载」的扩展 id。
 *
 * Chrome 153 的 HTTP 发现端点已失效（`/json/version` 404），
 * 只能靠 profile 目录：`~/.config/google-chrome/Default/Preferences`
 * → `extensions.settings[<id>].path`（再读该路径下的 manifest.json 取名字）。
 *
 * `side = 'ours'` → 名字含 `translator-agent` 的；
 * `side = 'original'` → manifest 里带 `commands.toggleTranslateTheWholePage` 的
 * （immersive translate 特有；**不能**用「名字不含 translator-agent」——
 * profile 里还有 Google 自带扩展（Gemini in Chrome 等），名字也不含它）。
 */
function findUnpackedExtensionIdByProfile(side: Side): string | undefined {
  const profiles = [
    process.env.CHROME_PROFILE,
    join(homedir(), '.config', 'google-chrome'),
    join(homedir(), '.config', 'chromium'),
  ].filter((dir): dir is string => Boolean(dir))

  for (const dir of profiles) {
    try {
      const raw = readFileSync(join(dir, 'Default', 'Preferences'), 'utf-8')
      const settings = (
        JSON.parse(raw) as {
          extensions?: { settings?: Record<string, { path?: string }> }
        }
      ).extensions?.settings
      if (!settings) continue
      for (const [id, value] of Object.entries(settings)) {
        if (!value.path) continue
        let name = ''
        let commands: Record<string, unknown> = {}
        try {
          const manifest = JSON.parse(
            readFileSync(join(value.path, 'manifest.json'), 'utf-8'),
          ) as { name?: string; commands?: Record<string, unknown> }
          name = manifest.name ?? ''
          commands = manifest.commands ?? {}
        } catch {
          continue
        }
        if (side === 'ours' && name.includes('translator-agent')) return id
        if (side === 'original' && isOriginalTranslateCommand(commands)) return id
      }
    } catch {
      // 试下一个 profile
    }
  }
  return undefined
}

/** 采集一次。 */
/**
 * 启用 / 禁用某个扩展。
 *
 * **为什么需要**：我们与原版的 DOM 标记**完全相同**
 * （`immersive-translate-target-wrapper` + `data-immersive-translate-translation-element-mark`
 * 都是照原版复刻的）→ 同一个页面里两侧的译文元素无法区分，
 * 采集到的「译文段落」是两侧混合的。
 * ⇒ 采一侧时把**对侧禁用**，页面里就只剩本侧的 DOM。
 *
 * 返回：`'toggled'`（本次点过开关）/ `'already'`（本来就是这个状态）/
 * `'not-found'`（列表里没有这个扩展）/ `'failed'`（页面打不开）。
 */
async function setExtensionEnabled(
  browser: Browser,
  extensionId: string,
  enabled: boolean,
): Promise<'toggled' | 'already' | 'not-found' | 'failed'> {
  const page = await browser.newPage()
  try {
    await page.goto(`chrome://extensions/?id=${extensionId}`, { waitUntil: 'domcontentloaded' })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return await page.evaluate(
      (id: string, want: boolean) => {
        const manager = document.querySelector('extensions-manager')
        const list = manager?.shadowRoot?.querySelector('extensions-item-list')
        const items = list?.shadowRoot?.querySelectorAll('extensions-item') ?? []
        for (const item of items) {
          if (item.id !== id) continue
          const toggle = item.shadowRoot?.querySelector('#enableToggle') as
            | (HTMLElement & { click: () => void })
            | null
          if (!toggle) return 'not-found' as const
          const on = toggle.getAttribute('aria-pressed') === 'true'
          if (on === want) return 'already' as const
          toggle.click()
          return 'toggled' as const
        }
        return 'not-found' as const
      },
      extensionId,
      enabled,
    )
  } catch {
    return 'failed'
  } finally {
    await page.close().catch(() => undefined)
  }
}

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
  /** 本次采集打开的页（`finally` 里要关掉，见那里的注释）。 */
  let collectedPage: Page | null = null

  const extensionPath =
    params.extensionPath ?? (side === 'ours' ? join(process.cwd(), 'dist') : ORIGINAL_PATH)
  if (!existsSync(join(extensionPath, 'manifest.json'))) {
    throw new Error(`扩展不存在：${extensionPath}`)
  }

  const attached = Boolean(params.attach)
  const instance = attached
    ? await puppeteer.connect({
        // Chrome 153 **删掉了 HTTP 发现端点**（`/json/version` 返回 404）
        // → `browserURL` 连不上。改用 WebSocket 端点：
        // 优先读浏览器 profile 里的 `DevToolsActivePort`（端口 + WS 路径）。
        ...(await resolveAttachEndpoint(params.attach as string)),
        defaultViewport: null,
        // 接管模式下浏览器里可能有卡住的页面 → evaluate 不能无限等
        protocolTimeout: 180_000,
      })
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

  /** 本侧扩展 id。 */
  let extensionId: string | undefined
  /** 本次采集里被禁用的对侧扩展 id（采完要恢复）。 */
  let disabledOpposite: string | undefined

  try {
    await new Promise((resolve) => setTimeout(resolve, attached ? 500 : 3000))
    // 识别扩展实例。
    //
    // 优先按 manifest 的 name 找**已经加载**的实例：
    // 启动参数 `--load-extension` 已经把扩展装上了（Edge 认这个参数），
    // 而 puppeteer 的 `installExtension`（CDP `Extensions.loadUnpacked`）
    // 会**另起一个实例**，那个实例的 service worker 很快被销毁，
    // 后续 attach 会报 `No target with given id found`（Edge 155 实测）。
    extensionId = await findExtensionId(instance, side)
    if (!extensionId && !attached) {
      extensionId = await installExtension(instance, extensionPath)
    }
    if (!extensionId) throw new Error(`未找到${side === 'ours' ? '本项目' : '原版'}扩展`)
    // 窄化后的常量（`let` 变量跨 await 不保留窄化）
    const myExtensionId: string = extensionId

    // ⚠️ **必须禁用对侧扩展**（2026-11-03 修正）。
    //
    // 之前这里写着「不禁用对侧扩展」—— 那是在**原版靠快捷键触发**的年代：
    // 禁用/启用扩展会让 Chrome 重算全局快捷键分配 → 原版的 Alt+W 变成未分配。
    // 现在原版侧的主触发路径是「从原版 SW 发消息」（不依赖快捷键），
    // 快捷键只是兜底 → 可以安全地做隔离。
    //
    // 为什么必须隔离（实测，Chrome，en.wikipedia.org/wiki/Translation）：
    // 原版在同一个页面上**自动翻译** → 污染我们这一侧：
    //  - 仅译文模式：它把英文**原地换成中文** → 我们扫到的段落已是中文
    //    → 逐段源语言判成 zh → 同语言跳过 → 几乎不译；
    //  - 双语模式：它的译文是**兄弟节点** → 我们的扫描器把它并进段落
    //    → 段落变中英混排 → 同样被同语言规则跳过。
    // ⇒ 原版开着我们只翻出 **266** 段；禁用原版后翻出 **483** 段。
    // ⇒ 2026-11-02 那版矩阵的「我们」侧数据全部作废（漏译/多译都被污染）。
    // **确保本侧扩展是启用状态**（2026-11-03 加）：
    // 上一轮采集若中途挂掉，扩展可能停在「禁用」→
    // 扩展页被 Chrome 拦（ERR_BLOCKED_BY_CLIENT）、SW 起不来 →
    // 采集直接报「未找到扩展的 service worker」。
    if (attached) {
      const state = await setExtensionEnabled(instance, myExtensionId, true)
      if (state === 'toggled') {
        console.log('[collect] 本侧扩展此前是禁用的 → 已启用：', myExtensionId)
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
    }

    // **对侧扩展**：我们这一侧的对侧 = 原版；原版这一侧的对侧 = **我们**。
    // ⚠️ `myExtensionId` 是「**本侧**」的 id（采原版时它就是原版）→
    // 直接拿它当对侧会把**要采的那一侧自己**禁用掉（2026-11-03 实测）。
    const projectExtensionId = await findExtensionId(instance, 'ours')
    const oppositeExtensionId =
      side === 'ours' ? await findExtensionId(instance, 'original') : projectExtensionId
    /**
     * 禁用对侧扩展。
     *
     * - **我们侧**：原版必须在**页面加载之前**就禁用 —— 否则它会在页面上
     *   自动翻译，把英文换成中文 / 把中文译文插进 DOM → 污染我们的扫描。
     * - **原版侧**：我们不能提前禁用（要用我们自己的 SW 查目标标签页的 tabId），
     *   改为**查完 tabId 再禁用**，随后原版分支里的 `page.reload()` 会把
     *   我们 content script 写下的 `imt-state` 一起清掉（干净的 DOM）。
     */
    const disableOpposite = async (): Promise<void> => {
      if (!attached || !oppositeExtensionId) return
      const state = await setExtensionEnabled(instance, oppositeExtensionId, false)
      // **不管之前是不是禁用的，采完都恢复成「启用」** ——
      // 对侧扩展本来就该是开着的（否则用户自己的浏览器就坏了）。
      disabledOpposite = oppositeExtensionId
      console.log('[collect] 禁用对侧扩展：', oppositeExtensionId, `（${state}）`)
      if (state === 'toggled') await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    if (side === 'ours') await disableOpposite()

    // **唤醒 service worker**：unpacked 扩展的 SW 可能还没起来
    //（用户加载后没点过弹窗）→ 后面 `serviceWorker()` 会一直找不到。
    // 打开一次扩展页（popup 会发 `config:get`）就能把它唤醒。
    await wakeUpExtension(instance, myExtensionId)

    let worker = await serviceWorker(instance, myExtensionId)

    if (side === 'ours') {
      // 扩展重启后 service worker 会换新 → 排除旧的 target 再取
      const oldTargetId = targetIdOf(
        instance
          .targets()
          .find(
            (item) =>
              item.type() === 'service_worker' &&
              item.url().startsWith('chrome-extension://') &&
              item.url().includes(myExtensionId),
          ),
      )
      await configureOurs(worker, engine, mode)
      // ⚠️ **重启后要再叫醒一次**（2026-11-03 实测）：
      // `chrome.runtime.reload()` 把 SW 干掉后，**没人叫它就不醒**
      // → target 列表里只剩那个已死的旧 target → evaluate 挂到 protocolTimeout。
      await wakeUpExtension(instance, myExtensionId)
      worker = await serviceWorker(instance, myExtensionId, oldTargetId)
    } else {
      // 扩展重启后 service worker 会换新 → 排除旧的 target 再取
      const oldTargetId = targetIdOf(
        instance
          .targets()
          .find(
            (item) =>
              item.type() === 'service_worker' &&
              item.url().startsWith('chrome-extension://') &&
              item.url().includes(myExtensionId),
          ),
      )
      await configureOriginal(worker, engine, mode)
      await wakeUpExtension(instance, myExtensionId)
      worker = await serviceWorker(instance, myExtensionId, oldTargetId)
    }

    // **清掉我们自己的残留页**（接管模式）：
    // 采集按 URL 找目标标签页 → 之前几轮留在浏览器里的同 URL 标签页
    // 会让「翻译发到旧页上」→ 采到的页面 0 段译文。
    // 只关**带我们扩展痕迹**的页面（`imt-state` 属性），
    // 用户自己开的同 URL 页面不动。
    if (attached) {
      for (const stale of await instance.pages()) {
        if (!stale.url().startsWith(url.slice(0, 60))) continue
        // 残留页可能正卡住（evaluate 会一直等到 protocolTimeout）→
        // 给个 5 秒上限，超时就当作「不是我们的页」。
        const ours = await Promise.race([
          stale
            .evaluate(
              () =>
                (document.documentElement?.getAttribute('imt-state') ?? null) !== null ||
                document.querySelector('.immersive-translate-target-wrapper') !== null,
            )
            .catch(() => false),
          new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
        ])
        if (ours) {
          // 关残留页也要有上限（页面卡住时 close 会等到 protocolTimeout）
          await Promise.race([
            stale.close().catch(() => undefined),
            new Promise((resolve) => setTimeout(resolve, 5000)),
          ])
        }
      }
    }

    const page = await instance.newPage()
    // 记下来，好在 `finally` 里关掉（页面堆多了会把渲染进程压垮）
    collectedPage = page
    let logged = 0
    // console 全量收集 → 落盘（诊断用）。
    // 我们侧的 content script 会打 `[imt-inplace]` 诊断日志
    // （in-place 配对失败的证据，见 D-018）→ 离线统计失败模式。
    const consoleLines: string[] = []
    page.on('console', (message) => {
      consoleLines.push(message.text())
      if (logged++ > 25) return
      console.log('[page]', message.text().slice(0, 200))
    })
    // ⚠️ **也要抓 service worker 的 console**（2026-11-04）：
    // 「翻译批次失败」这类错误只打在 **SW** 里（页面侧看不到），
    // 而它恰恰是「整段漏译」的直接原因（ALIGNMENT D-027）。
    // 只抓页面 console 会把这类问题彻底漏掉。
    if (side === 'ours') {
      // 可能有多个（重启前的旧 target 还在列表里）→ 逐个挂上，
      // 死掉的那个只是收不到消息，不影响。
      const swTargets = instance
        .targets()
        .filter(
          (item) => item.type() === 'service_worker' && item.url().includes(myExtensionId),
        )
      for (const swTarget of swTargets) {
        const swSession = await swTarget.createCDPSession().catch(() => null)
        if (!swSession) continue
        await swSession.send('Runtime.enable').catch(() => undefined)
        swSession.on('Runtime.consoleAPICalled', (event: { args?: unknown[] }) => {
          const text = (event.args ?? [])
            .map((arg) => {
              const value = arg as { value?: unknown; description?: unknown }
              return String(value.value ?? value.description ?? '')
            })
            .join(' ')
          consoleLines.push(`[sw] ${text}`)
          console.log('[sw]', text.slice(0, 200))
        })
      }
    }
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
        (await chrome.tabs.query({})).map((tab) => ({
          id: tab.id,
          url: tab.url,
          index: tab.index,
          windowId: tab.windowId,
        })),
      )
      // 同 URL 可能有好几个标签页（残留页 / 用户自己开的）→
      // 取**窗口内序号最大**的那个 —— 我们刚开的页是最新开的 ✓
      const candidates = tabs
        .filter((tab) => tab.url?.startsWith(url.slice(0, 40)))
        .sort((a, b) => b.index - a.index)
      tabId = candidates[0]?.id
      if (tabId === undefined) throw new Error('未找到目标标签页')
    } else {
      // 原版侧：tabId 也要有（发消息必须显式带 tabId）→
      // 优先用**我们自己的 SW**查（原版扩展上下文里的 `chrome.tabs.query` 会超时）。
      // ⚠️ **Edge（自启动的浏览器）里只装了原版、没装我们** →
      // 查不到时**不报错**，留到 `triggerTranslation()` 里用原版自己的上下文查。
      tabId = await resolveTabId(instance, await findExtensionId(instance, 'ours'), url)
      // 查到了 tabId → 现在可以把我们自己的扩展禁用了；
      // 原版分支里的 `page.reload()` 会把我们的 content script 清干净。
      await disableOpposite()
    }

    // 原版扩展 id（用它自己的 popup 页发翻译指令，不依赖快捷键）
    const originalExtensionId =
      side === 'original' ? extensionId : await findExtensionId(instance, 'original')
    await triggerTranslation(
      instance,
      url,
      side,
      tabId,
      extensionId,
      attached,
      originalExtensionId,
      page,
      await findExtensionId(instance, 'ours'),
    )

    // 我们这一侧：额外等**我们自己的 SW** 说这条会话跑完了
    // （我们没有原版那种 loading 指示器，只看译文数量会提前收工）。
    const oursStillRunning =
      side === 'ours' && typeof tabId === 'number'
        ? async (): Promise<boolean> => {
            const out = await worker.evaluate(
              async (id: number) => {
                try {
                  const r = await chrome.runtime.sendMessage({
                    type: 'status:query',
                    payload: { tabId: id },
                  })
                  const status = (r as { data?: { running?: boolean } })?.data
                  return status?.running === true
                } catch {
                  return false
                }
              },
              tabId,
            )
            return out === true
          }
        : undefined

    await waitForTranslation(page, timeoutMs, oursStillRunning)
    // 滚动到底触发双方的增量翻译，再等收敛
    await scrollThrough(page)
    await new Promise((resolve) => setTimeout(resolve, 8000))
    await waitForTranslation(page, timeoutMs, oursStillRunning)
    await new Promise((resolve) => setTimeout(resolve, 3000))

    // 告诉采集脚本「采哪一侧」（靠 <html data-capture-side>）
    await page.evaluate((value: string) => {
      document.documentElement?.setAttribute('data-capture-side', value)
    }, side)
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
      consoleLines,
    }
  } finally {
    // ⚠️ **必须关掉我们打开的那个页**（2026-11-04）：
    // 采集器每组都 `newPage()` 却不关 ⇒ 一轮 16 组会**堆 16 个页**，
    // 每个页里还跑着我们扩展的 content script（IntersectionObserver + 动态重扫）
    // ⇒ 渲染进程越堆越重 ⇒ 某一组开始 puppeteer 报
    // **`Runtime.callFunctionOn timed out` / `Network.enable timed out`**
    // ⇒ 整轮采集连续失败（实测：P1/P2 四组全废，而 P3/P4 正常）。
    // 关页要给上限（页面卡住时 `close()` 会等到 protocolTimeout）。
    if (collectedPage) {
      await Promise.race([
        collectedPage.close().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ])
    }
    // **恢复对侧扩展的启用状态**（别把用户的浏览器留在「扩展被禁用」）。
    if (disabledOpposite && attached) {
      const state = await setExtensionEnabled(instance, disabledOpposite, true)
      console.log('[collect] 已恢复对侧扩展：', disabledOpposite, `（${state}）`)
    }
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
  // console 日志不写进 JSON（体积大）→ 单独落盘
  const { consoleLines, ...payload } = result
  await writeFile(outPath, JSON.stringify(payload, null, 2), 'utf8')
  // console 日志单独落盘（`.console.log`）——
  // 我们侧的 `[imt-inplace]` 诊断日志是 D-018 的取证材料。
  if (result.consoleLines?.length) {
    await writeFile(outPath.replace(/\.json$/, '.console.log'), result.consoleLines.join('\n'), 'utf8')
  }
  return result
}
