/**
 * 译文 DOM 采集。
 *
 * 契约见 docs/process/COMPARISON.md §3（采集脚本、时序、输出格式）。
 *
 * **双方用同一份注入代码**（`COLLECT_SCRIPT`），只依赖类名契约
 * （docs/delivery/DESIGN.md §12.1），不依赖任一方的内部实现。
 *
 * 采集两样东西：
 *  1. `paragraphs` —— 译文 DOM（双语模式双方都有）
 *  2. `visible` —— 每个内容块的**可见文本**（仅译文模式用：原版在仅译文
 *     模式下把译文写回原文的文本节点，自己的 wrapper 被删掉，只能靠可见文本比对）
 */

import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import puppeteer, { type Browser, type Page, type Target, type WebWorker } from 'puppeteer-core'

const execFileAsync = promisify(execFile)

/** 原插件安装目录（逆向来源，不作再分发）。 */
/** `WebWorker.client` 的最小形状（puppeteer 不导出 `CDPSession` 类型在这里能用）。 */
interface CDPClient {
  send(method: string, params?: Record<string, unknown>): Promise<unknown>
}

const LINUX_ORIGINAL_PATH =
  '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0'
/** macOS 上把原版插件解包到 ~/translator-agent-original-plugin（实测路径）。 */
const MACOS_ORIGINAL_PATH = join(homedir(), 'translator-agent-original-plugin')
export const ORIGINAL_PATH =
  process.env.ORIGINAL_PLUGIN_PATH ??
  [MACOS_ORIGINAL_PATH, LINUX_ORIGINAL_PATH].find((p) => existsSync(p)) ??
  LINUX_ORIGINAL_PATH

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
 * 原版译文 DOM 是**四层**（docs/delivery/DESIGN.md §12.1）：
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
  // （原版证据：recovery-v1.34.4-unpack/deobfuscated/content_main/T.js:4286 的主题 CSS 选择器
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

/** 浏览器可执行文件（Linux / macOS，支持 `CHROME_PATH` / `EDGE_PATH` 覆盖）。 */
function executableFor(browser: 'edge' | 'chrome'): string {
  const override = browser === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH
  if (override) return override
  const linux = browser === 'chrome' ? '/usr/bin/google-chrome' : '/usr/bin/microsoft-edge'
  const mac =
    browser === 'chrome'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
  // macOS worktree 上 `/usr/bin/*` 不存在；Linux 原环境仍优先走老路径。
  const candidates = process.platform === 'darwin' ? [mac, linux] : [linux, mac]
  return candidates.find((path) => existsSync(path)) ?? candidates[0]
}

/**
 * Chrome / Edge 的 profile 候选目录（`CHROME_PROFILE` 优先）。
 *
 * 原实现只有 Linux 的 `~/.config/*`；macOS 的 `DevToolsActivePort` 与
 * `Default/Preferences` 在 `~/Library/Application Support/...`，
 * 不加上就永远走不到「从 profile 反查扩展 id」的兜底。
 */
function profileCandidates(): string[] {
  return [
    process.env.CHROME_PROFILE,
    join(homedir(), '.config', 'google-chrome'),
    join(homedir(), '.config', 'chromium'),
    join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome'),
    join(homedir(), 'Library', 'Application Support', 'Microsoft Edge'),
  ].filter((dir): dir is string => Boolean(dir))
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
 * 滚到底 → **在底部停留** → 再回顶：双方都按视口增量翻译（DESIGN §9），
 * 不滚动的话两侧的译文数量不可比。
 *
 * **底部停留开关（默认关闭）**：为排查 D-019「多译」曾假设「滚到底立刻
 * 回顶 → 尾部延迟渲染批次没启动」。`COLLECT_SCROLL_BOTTOM_MS` 控制在底部
 * 停留的毫秒数。2026-11-06 A/B 实测（P4-C1 原版侧，Chrome attach）：
 *   | 配置 | wrapper | `[data-imt-p]` | 参考条目译文 |
 *   |---|---|---|---|
 *   | 旧行为（立刻回顶） | 421 | 439 | 0 |
 *   | 停 8 秒 | 421 | **916** | 0 |
 *   | 停 8 秒 + 额外等 30 秒 | 421 | 916 | 0 |
 * ⇒ 停留确实让**遍历**跑满（439 → 916），但**译文数完全不变**，
 *   时序/视口假设被证伪 ⇒ 默认保持旧行为，不给每组白加 8 秒。
 * 对照组 `tools/probe-original-reference-marks.mjs`（全新 Edge profile、
 * 只装原版）得到 507 wrapper / 871 mark / 115 个参考条目中文译文，
 * 说明差异在**采集环境的配置/状态**，不是渲染时序。
 */
async function scrollThrough(page: Page): Promise<void> {
  // 原版对视口外的段落**延迟渲染**（`enableDeferredRender` +
  // `deferredRenderRootMargin`）：滚到才生成译文。滚动必须比原版的渲染
  // 延迟慢，否则采到的原版译文只有首屏那些。
  const bottomHoldMs = Number(process.env.COLLECT_SCROLL_BOTTOM_MS ?? 0)
  await page.evaluate(async (holdMs) => {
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
    // 停在底部，让最后一批视口外段落真正进入渲染队列
    if (holdMs > 0) await new Promise((resolve) => setTimeout(resolve, holdMs))
    window.scrollTo(0, 0)
    await new Promise((resolve) => setTimeout(resolve, 800))
  }, bottomHoldMs)
}

/** 设置原插件的用户配置（引擎 + 模式 + 目标语言）。 */
async function configureOriginal(
  worker: WebWorker,
  engine: Engine,
  mode: Mode,
  restartAfterConfig = false,
): Promise<void> {
  const keys = await workerEval<string[]>(worker, async () =>
    Object.keys(await chrome.storage.local.get(null)),
  )
  const configKey = 'fullLocalUserConfig'
  console.log('[collect] 原版配置键：', configKey, '· 全部键：', keys.join(','))
  // ⚠️ **先清「这个 URL 已翻译」的缓存，再重启扩展**（2026-11-02 实测）：
  // 原版 SW 启动时会把 storage 里的「已翻译 URL」读进**内存**；
  // 只清 storage 不够（SW 内存里的旧值还在）→ 它仍然认为该页已翻过
  // → `getPageStatus` 返回 `Translated` → 翻译指令被跳过。
  // 顺序：清缓存 → 写配置 → 重启扩展（新 SW 读到的就是干净的值）。
  const killed = await workerEval<string[]>(worker, async () => {
    const all = await chrome.storage.local.get(null)
    const kill = Object.keys(all).filter((k) => /activeTabTranslated/i.test(k))
    if (kill.length) await chrome.storage.local.remove(kill)
    return kill
  })
  if (killed.length) console.log('[collect] 原版已清「已翻译 URL」缓存：', killed.join(','))
  // **取证开关（默认关闭）**：F-030 要定位「干净探针翻 507 段 /
  // 采集器只有 421 段」到底由 `fullLocalUserConfig` patch 的哪个字段造成。
  //   - `COLLECT_SKIP_ORIGINAL_PATCH=1` → 整个 patch 不写（保留清缓存 + reload）
  //   - `COLLECT_ORIGINAL_PATCH_OMIT=fieldA,fieldB` → 省略指定字段
  //     （同时从 storage 旧值里删掉，确保「不设置」而不是「沿用上次」）
  const patch: Record<string, unknown> = {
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
  }
  const omitFields = (process.env.COLLECT_ORIGINAL_PATCH_OMIT ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  for (const field of omitFields) delete patch[field]
  if (omitFields.length) {
    console.log('[collect] 取证：省略配置字段', omitFields.join(','))
  }
  if (process.env.COLLECT_SKIP_ORIGINAL_PATCH) {
    console.log('[collect] 取证：跳过 configureOriginal 配置 patch')
  } else {
    await workerEval(
      worker,
      async ({ key, value, omit }: { key: string; value: unknown; omit: string[] }) => {
        const all = (await chrome.storage.local.get(null)) as Record<string, unknown>
        const current: Record<string, unknown> =
          all[key] && typeof all[key] === 'object'
            ? { ...(all[key] as Record<string, unknown>) }
            : {}
        for (const field of omit) delete current[field]
        await chrome.storage.local.set({ [key]: { ...current, ...(value as object) } })
      },
      { key: configKey, value: patch, omit: omitFields },
    )
  }
  // 写完 storage 再**重启扩展**：原版 service worker 启动时把配置读进内存，
  // 只写 storage 未必立刻生效 —— 实测 2026-10-27 的采集里，
  // 「双语×Google」与「双语×Bing」两侧输出**完全相同**
  //（都是原版默认的 bing），措辞指标因此失真。
  // ⚠️ 2026-12-07（CFT 131 实测，**已定案**）：`chrome.runtime.reload()` 会让
  // puppeteer 的 CDP 会话失效 —— 之后 `newPage()` 报
  // `Attempted to use detached Frame` / `Connection closed`，采集直接崩。
  //
  // 正确做法是**重启浏览器实例**（同一 profile，配置已在 storage 里，
  // 新 SW 启动时读到），即上面 `restartAfterConfig` 那条路。
  //
  // 这里保留 `COLLECT_FORCE_ORIGINAL_RELOAD=1` 仅供 A/B 取证（默认关闭）。
  if (process.env.COLLECT_FORCE_ORIGINAL_RELOAD === '1') {
    console.log('[collect] 取证：强制原版 SW reload（会破坏 CDP 会话）')
    await workerEval(worker, () => {
      setTimeout(() => chrome.runtime.reload(), 100)
    })
    await new Promise((resolve) => setTimeout(resolve, 3000))
  } else if (!restartAfterConfig) {
    console.log(
      '[collect] 注意：未启用 COLLECT_RESTART_AFTER_CONFIG=1 ⇒ 原版配置可能未生效；' +
        '原版采集**建议**带该变量（走「重启实例」路径）',
    )
  }
}

/** 设置本项目的用户配置。 */
async function configureOurs(
  browser: Browser,
  worker: WebWorker,
  engine: Engine,
  mode: Mode,
): Promise<void> {
  /**
   * ⚠️ 2026-12-07 实测（CFT 131）：**直接写 `chrome.storage.local` 不生效**。
   *
   * 对照实验（同一个本地页面、同一个扩展）：
   * | 方式 | 结果 |
   * |---|---|
   * | `chrome.storage.local.set({immersiveTranslateConfig: …})` | 0 wrapper（内存态没刷新）|
   * | 直接向 content 发 `translate:start` | 0 wrapper |
   * | **`config:set` → background → `translate:page`** | **1 wrapper，8 秒** |
   *
   * 原因：background 与 content 各自缓存配置，只改 storage 不会让它们重读。
   * 走 `config:set` 时 background 会**主动刷新自己的状态并广播**，这才是真实用户路径
   * （popup 改配置就是这么走的）。
   */
  /**
   * ⚠️ **必须从扩展页发**，不能在 SW 里 `chrome.runtime.sendMessage` ——
   * SW 发给自己的消息没有接收端（实测报
   * `Could not establish connection. Receiving end does not exist`）。
   * 扩展页（`options.html`）发 `chrome.runtime.sendMessage({type:'config:set'})`
   * 能直达 background —— 正是最小复现里成功的那条路径（8 秒出 1 个 wrapper）。
   */
  const extensionId = new URL(worker.url()).host
  const proxy = await browser.newPage().catch(() => null)
  let result = 'skipped:no-page'
  if (proxy) {
    try {
      await proxy.goto(`chrome-extension://${extensionId}/options.html`, {
        waitUntil: 'domcontentloaded',
        timeout: 15_000,
      })
      result = (await proxy.evaluate(
        async (patch: Record<string, unknown>) => {
          const response = (await chrome.runtime.sendMessage({
            type: 'config:set',
            payload: { patch },
          })) as { ok?: boolean; error?: { message?: string } } | undefined
          return response?.ok === true ? 'ok' : `fail:${response?.error?.message ?? 'unknown'}`
        },
        {
          translationService: engine,
          translationMode: mode,
          targetLanguage: 'zh-CN',
          translationPosition: 'after',
        },
      )) as string
    } finally {
      await proxy.close().catch(() => undefined)
    }
  }
  console.log('[collect] 我们侧配置（config:set via 扩展页）：', result)

  /**
   * **不再 reload 扩展**。
   *
   * 旧实现写 storage 后 `chrome.runtime.reload()`，靠「新 SW 读新配置」生效。
   * 但实测 reload 后 SW 需要重新唤醒，而唤醒期间采集已经在跑 ⇒ 时序不稳
   * （也是「卡点每次不同」的来源之一）。改用 `config:set` 后**不需要 reload**。
   *
   * 保留开关供 A/B 取证：`COLLECT_RESTART_AFTER_CONFIG=1` 时走「重启实例」路径。
   */
  if (process.env.COLLECT_RESTART_AFTER_CONFIG === '1') {
    console.log('[collect] 重启实例路径：跳过本项目 SW reload')
  }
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
    // ⚠️ **口径必须显式指定，不能靠产品默认值**（2026-11-24 起）：
    // 产品默认值已对齐原版 = `"main"`（`content_main/MG.js:71`），
    // 但**采集两侧跑的是同一条命令 ——「整页翻译」**：
    // 原版侧发 SW 指令 `translateTheWholePage`
    // （原版 `yH()` @4229848 显式 `Kt(Un(),{translationArea:"body"})`），
    // 我们侧显式带 `area: 'body'` ⇒ 两侧口径一致、可比。
    // 原版 `DQe()` 只在 `translationArea === "main"` 时打 `default-translate`，
    // `Si()` 在 `"body"` 时清空白名单/排除项。
    // `COLLECT_OURS_AREA` 仍是 A/B 取证开关（可覆盖成 `main` 等其它口径），
    // 不改变比较器、归一化与阈值。
    const areaOverride = process.env.COLLECT_OURS_AREA ?? 'body'
    const sent = await workerEval(
      worker,
      async ({ id, area }: { id: number; area?: string }) => {
        try {
          const r = await chrome.tabs.sendMessage(id, {
            type: 'translate:start',
            payload: { to: 'zh-CN', ...(area ? { area } : {}) },
          })
          return 'sent:' + JSON.stringify(r ?? null)
        } catch (e) {
          return 'err:' + String((e as Error)?.message ?? e).slice(0, 200)
        }
      },
      { id: tabId, area: areaOverride },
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
  const page: Page =
    targetPage ??
    (() => {
      throw new Error('缺少采集目标页')
    })()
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
      const sel =
        'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary, pre'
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
  //  （证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:26358-26361）。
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
      // 发信方：**优先用原版 service worker**（不开标签页，符合用户要求）；
      // SW 刚重启偶尔不响应时才退到 popup 页（一次采集只开一个、用完即关）。
      const swTarget =
        (await originalServiceWorker(browser, originalExtensionId)) ??
        (await openOriginalPopupSender(browser, originalExtensionId))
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
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 }).catch(() => undefined)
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
      console.log(
        '[collect] 原版上下文初始化：',
        await initOriginalContext(swTarget, originalTabId),
      )
      console.log('[collect] 原版页面状态：', await getOriginalPageStatus(swTarget, originalTabId))
      // 翻译指令可能被别的扩展抢答 → **换几个 method 都试**，
      // 每次都只看 DOM 效果（响应不可信）
      //
      // ⚠️ **口径必须两侧一致**（2026-11-24 D-019 第二步）：
      // 默认 `body`（整页）：原版 `translateTheWholePage`
      // （`Kt(Un(),{translationArea:"body"})`）vs 我们 `area:'body'`。
      // `COLLECT_ORIGINAL_AREA=main` 时原版走 `translateTheMainPage`
      // （`Kt(Un(),{translationArea:"main"})`，原版 `entry.js:111120`），
      // 与我们 `COLLECT_OURS_AREA=main` 配对 ⇒ 两侧同为「正文」口径。
      const originalArea = process.env.COLLECT_ORIGINAL_AREA ?? 'body'
      const methods =
        originalArea === 'main'
          ? [
              'translateTheMainPage',
              'translateTheWholePage',
              'toggleTranslatePage',
              'translatePage',
            ]
          : ['translateTheWholePage', 'toggleTranslatePage', 'translatePage']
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
            console.log(
              `[collect] 原版已开始翻译（第 ${round} 轮，${method}）`,
              JSON.stringify(now),
            )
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
    console.log(
      `[collect] 第 ${attempt} 次按后：`,
      JSON.stringify(now),
      '· 页面',
      page.url().slice(0, 60),
    )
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
 * 在扩展的 **service worker** 里执行一段函数（**走 CDP，不用 `worker.evaluate()`**）。
 *
 * ⚠️ 2026-12-07（CFT 131 实测）：puppeteer 的 `worker.evaluate()` 在这个环境里
 * **永远不返回**（15 s 实测超时），而同一 target 走 CDP `Runtime.evaluate`
 * 立即返回。文件里 `evaluateInTarget()` 早就因此弃用了它，但下列调用点漏改
 * ⇒ 采集器判定「SW 没活」⇒ 报「未找到扩展的 service worker」，整张对比矩阵跑不起来。
 *
 * 语义对齐 `worker.evaluate(fn, ...args)`：
 * - 函数被序列化成源码、以 IIFE 形式在**扩展主世界**（`Runtime.evaluate`）里跑
 *   （所以 `chrome.storage` 可用，而 puppeteer 的隔离世界不可用）；
 * - 返回值经 `returnByValue: true` 序列化回来；
 * - `awaitPromise: true` ⇒ 支持 async 函数。
 *
 * @param target SW 的 CDP target（不是 `WebWorker`）
 * @param fn 要在扩展上下文里执行的函数
 * @param args 序列化成 JSON 后注入的参数
 */
/**
 * 在扩展的 **service worker** 里执行一段函数（**走 CDP，不用 `worker.evaluate()`**）。
 *
 * ⚠️ 2026-12-07（CFT 131 实测）：puppeteer 的 `worker.evaluate()` 在这个环境里
 * **永远不返回**（15 s 实测超时），而同一个 worker 用它的 `client`
 * （CDP 连接）发 `Runtime.evaluate` **立即返回**。
 *
 * `WebWorker` 的公开 API 只有 `{ url, client, evaluate, evaluateHandle }`
 * （实测：没有 `target()`、没有 `_target`、没有 `browser()`），
 * 所以这里直接复用它的 `client`，不反查 target。
 *
 * 语义对齐 `worker.evaluate(fn, ...args)`：
 * - 函数序列化成源码、以 IIFE 形式在**扩展主世界**里跑（`chrome.storage` 可用）；
 * - `awaitPromise: true` 支持 async；`returnByValue: true` 把结果序列化回来。
 */
async function workerEval<T = unknown>(
  worker: WebWorker,
  fn: ((...args: never[]) => unknown) | (() => unknown),
  ...args: unknown[]
): Promise<T> {
  const client = (worker as unknown as { client?: CDPClient }).client
  if (!client) throw new Error(`worker 没有 client：${worker.url()}`)
  const source = `(${fn.toString()})(...${JSON.stringify(args)})`
  await client.send('Runtime.enable').catch(() => undefined)
  const res = (await Promise.race([
    client.send('Runtime.evaluate', {
      expression: source,
      awaitPromise: true,
      returnByValue: true,
    }),
    new Promise((resolve) => setTimeout(() => resolve({ timedOut: true }), 20_000)),
  ])) as {
    result?: { value?: unknown }
    timedOut?: boolean
    exceptionDetails?: { text?: string; exception?: { description?: string } }
  }
  if (res.timedOut) throw new Error('SW 执行超时（Runtime.evaluate 未在 20s 内返回）')
  if (res.exceptionDetails) {
    throw new Error(
      `SW 执行出错：${String(
        res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? '',
      ).slice(0, 200)}`,
    )
  }
  return (res.result as { value?: unknown } | undefined)?.value as T
}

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
    const value = await workerEval(
      worker,
      async (prefix: string) => {
        const tabs = await chrome.tabs.query({})
        const matches = tabs.filter((tab) => (tab.url || '').startsWith(prefix))
        // 同 URL 可能有好几个标签页（上一组残留的）→ 取**最新开的**那个
        const tab = matches.sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0]
        return tab?.id ?? null
      },
      url.slice(0, 60),
    )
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
      new Promise((resolve) => setTimeout(() => resolve({ timedOut: true }), timeoutMs)),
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
    const candidates = browser
      .targets()
      .filter((item) => item.type() === 'service_worker' && item.url().includes(extensionId))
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
async function startExtensionServiceWorker(browser: Browser, extensionId: string): Promise<void> {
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
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:26358-26361
 *   —— `DO(e)` 里 `method === 'translateTheWholePage'` → `Ft.translateTheWholePage(data)`；
 *   content 的 onMessage 监听（`content_main.js` 的 `GLe()`）按 `to` 的 channel 分发。
 *
 * ⚠️ 页面上的**另一个翻译扩展**（v0.8.1）也会回 `runtime.onMessage`，
 * 而且它回得更快 → 我们经常拿到 `null`（它的响应顶掉了原版的）。
 * ⇒ **不能靠响应判断成功**，只能看 DOM 有没有译文。
 */
/**
 * 本轮采集打开过的 popup 标签页 —— `collect()` 的 finally 统一关闭。
 *
 * ⚠️ 用户 2026-11-03 / 2026-11-05 两次明确要求：**popup 要按正常方式打开，
 * 别开成独立标签页堆在浏览器里**。作为标签页打开的 popup 没有 activeTab
 * 权限、也干不了活（2026-11-05 实测：3 轮触发循环开了 3 个标签全残留）。
 * ⇒ 现在优先用 service worker 发信；popup 仅作兜底，一次采集最多复用一个，
 * 且在 finally 里关掉。
 */
let cachedPopupSender: { extensionId: string; page: Page } | null = null
const popupSenderPages: Page[] = []

/**
 * 打开原版的 popup 页（当标签页）当**兜底发信方**。
 *
 * 原实现每轮触发都新开一个、成功时不关闭 ⇒ 标签堆积。现在一次采集复用一个，
 * 由 `popupSenderPages` 登记、finally 统一关闭。
 *
 * ⚠️ popup 作为标签页**没有 activeTab 权限** —— 但我们用**显式 tabId** 发消息，
 * 只要扩展有 host 权限就行（原版有）⇒ 不需要 activeTab。
 */
async function openOriginalPopupSender(
  browser: Browser,
  extensionId: string,
): Promise<Target | undefined> {
  // 3 轮触发循环复用同一个页，不再每轮开一个新标签。
  if (cachedPopupSender?.extensionId === extensionId) return cachedPopupSender.page.target()
  const page = await browser.newPage()
  try {
    await page.goto(`chrome-extension://${extensionId}/popup.html`, {
      waitUntil: 'domcontentloaded',
      timeout: 30_000,
    })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    cachedPopupSender = { extensionId, page }
    popupSenderPages.push(page)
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
async function pingOriginalContentScript(
  target: Target,
  tabId: number | undefined,
): Promise<string> {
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
 * 证据：原版 `DO()`（`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:26348-26356`）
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
  const profiles = profileCandidates()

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
      '请用 CHROME_PROFILE=<浏览器 profile 目录> 指定（会读里面的 DevToolsActivePort）',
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
    const candidates = browser
      .targets()
      .filter(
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
      // ⚠️ 2026-12-07（CFT 131 实测）：puppeteer 的 `worker.evaluate()` 在这里
      //    **永远不返回**（15s 实测超时），但同一 target 走 CDP
      //    `Runtime.evaluate` 立即返回 `2`。
      //    文件里其它地方（`evaluateInTarget()`，:786）早就因为这个原因
      //    弃用了 `worker.evaluate()`，只有这个存活探测漏改 ⇒ 采集器在这里
      //    一直判定「SW 没活」⇒ 报「未找到扩展的 service worker」，
      //    **整张对比矩阵跑不起来**。
      const alive = await evaluateInTarget(target, '1 + 1', 3000).catch(() => undefined)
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
        .find((item) => item.type() === 'service_worker' && item.url().includes(id))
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
 * 是不是**我们**（象译）？判据 = `toggleTranslateTheWholePage` 绑的键是 **Alt+Shift+W**。
 *
 * ⚠️ 2026-11-27 品牌改名后**不能用 name 判别**（原判据是「name 含 translator-agent」，
 * 而 manifest 的 `name` 现在是 `__MSG_extensionName__` = 「象译 · 翻页通事」）。
 * ⇒ 改用**按键值**：我们让出 `Alt+W`（原版用它做整页翻译），绑 `Alt+Shift+W`。
 *
 * 证据：public/manifest.json 的 `commands.toggleTranslateTheWholePage.suggested_key`
 * = `{"default": "Alt+Shift+W"}`。
 */
function isOursTranslateCommand(commands: Record<string, unknown>): boolean {
  const command = commands.toggleTranslateTheWholePage as
    { suggested_key?: { default?: string } } | undefined
  return normalizeShortcut(command?.suggested_key?.default) === 'alt+shift+w'
}

/**
 * 把 Chrome 返回的快捷键归一化成小写英文形式。
 *
 * ⚠️ 2026-12-07 实测（CFT 131 / macOS）：`chrome.commands.getAll()` 返回的是
 * **平台符号**（`⌥⇧W` = Option+Shift+W、`⇧` = Shift、`⌘` = Command、`⌃` = Control），
 * 而 manifest 的 `suggested_key.default` 是英文（`Alt+Shift+W`）。两者直接比字符串
 * **永远不相等** ⇒ 采集器认不出扩展 id ⇒ 后续走 `installExtension` 另起实例
 * （那个实例的 SW 很快被销毁）⇒ 报「未找到扩展的 service worker」。
 *
 * 这个缺陷此前一直没暴露，是因为采集器走的是 `chrome-extension://<id>/manifest.json`
 * 那条路 —— **Chrome 在通过该 URL 读取时会剥离 `commands[*].suggested_key`**
 * （实测：返回的 `commands` 只有键名，没有键值）⇒ 两个判据都拿到 `undefined`。
 */
function normalizeShortcut(value: unknown): string {
  if (typeof value !== 'string') return ''
  const symbols: Record<string, string> = {
    '⌥': 'alt+',
    '⌘': 'cmd+',
    '⇧': 'shift+',
    '⌃': 'ctrl+',
  }
  return value
    .replace(/[⌥⌘⇧⌃]/g, (s) => symbols[s] ?? s)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/command/g, 'cmd')
    .replace(/option/g, 'alt')
    .replace(/control/g, 'ctrl')
}

/**
 * 是不是原版（沉浸式翻译）？判据 = `toggleTranslateTheWholePage` 绑的键是 **Alt+W**。
 *
 * 原版 manifest：`"toggleTranslateTheWholePage": {"suggested_key": {"default": "Alt+W"}}`
 * 我们：同名命令绑 `Alt+Shift+W`（让出 Alt+W / Alt+A，见 DESIGN §13.1）→ 不能混淆。
 */
function isOriginalTranslateCommand(commands: Record<string, unknown>): boolean {
  const command = commands.toggleTranslateTheWholePage as
    { suggested_key?: { default?: string } } | undefined
  return normalizeShortcut(command?.suggested_key?.default) === 'alt+w'
}

/**
 * 从 `chrome://extensions` 的 WebUI 读已启用扩展的 id。
 *
 * MV3 的 service worker 空闲 30 秒会被挂起 ⇒ CDP `browser.targets()` 里可能
 * **一个扩展 target 都没有**（2026-11-05 实测：清空标签后全部休眠，
 * 旧实现报「未找到原版扩展」）。扩展管理页本身一定能列出已加载的扩展，
 * 页面用完立即关闭，不留标签。
 */
async function extensionIdsFromWebUI(browser: Browser): Promise<string[]> {
  const page = await browser.newPage()
  try {
    await page.goto('chrome://extensions/', { waitUntil: 'domcontentloaded', timeout: 15_000 })
    await new Promise((resolve) => setTimeout(resolve, 800))
    return await page.evaluate(() => {
      const mgr = document.querySelector('extensions-manager')
      const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
      return Array.from(list?.shadowRoot?.querySelectorAll('extensions-item') ?? [])
        .filter(
          (item) => (item as HTMLElement & { data?: { state?: string } }).data?.state === 'ENABLED',
        )
        .map((item) => item.id)
    })
  } catch {
    return []
  } finally {
    await page.close().catch(() => undefined)
  }
}

/**
 * 从扩展页读 `chrome.commands.getAll()` 里 `toggleTranslateTheWholePage` 的**真实键位**。
 *
 * 为什么需要它：`chrome-extension://<id>/manifest.json` 拿到的 `commands` **不含
 * `suggested_key`**（Chrome 剥离），而 manifest 文件本身是有键值的。MV3 扩展页
 * 里 `chrome.commands.getAll()` 返回 `{name, shortcut}`，`shortcut` 在 macOS 上是
 * **平台符号**（`⌥⇧W`）⇒ 由 `normalizeShortcut()` 归一化后再比。
 *
 * @returns 归一化后的键位串（如 `alt+shift+w`）；取不到时返回 `undefined`。
 */
async function readLiveShortcuts(
  browser: Browser,
  extensionId: string,
): Promise<string | undefined> {
  for (const relative of ['options.html', 'popup.html']) {
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${extensionId}/${relative}`, {
        waitUntil: 'domcontentloaded',
        timeout: 10_000,
      })
      const shortcut = await page.evaluate(async () => {
        const api = (
          globalThis as { chrome?: { commands?: { getAll?: () => Promise<unknown[]> } } }
        ).chrome?.commands
        if (!api?.getAll) return undefined
        const all = (await api.getAll()) as { name?: string; shortcut?: string }[]
        const hit = all.find((item) => item.name === 'toggleTranslateTheWholePage')
        return hit?.shortcut || undefined
      })
      if (shortcut) return normalizeShortcut(shortcut)
    } catch {
      // 换下一个候选页
    } finally {
      await page.close().catch(() => undefined)
    }
  }
  return undefined
}

async function findExtensionId(browser: Browser, side: Side): Promise<string | undefined> {
  const ids = new Set<string>()
  for (const target of browser.targets()) {
    const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
    if (match) ids.add(match[1])
  }
  // SW 休眠时 targets 里没有扩展 → 从扩展管理页补一份 id。
  for (const id of await extensionIdsFromWebUI(browser)) ids.add(id)
  for (const id of ids) {
    let commands: Record<string, unknown> = {}
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${id}/manifest.json`, { waitUntil: 'domcontentloaded' })
      const raw = await page.evaluate(() => document.body?.innerText ?? '')
      const manifest = JSON.parse(raw) as { commands?: Record<string, unknown> }
      commands = manifest.commands ?? {}
    } catch {
      commands = {}
    } finally {
      await page.close().catch(() => undefined)
    }
    // ⚠️ 2026-12-07：`chrome-extension://<id>/manifest.json` **不返回
    //    `commands[*].suggested_key`**（Chrome 剥离），上面的 `commands` 只有键名
    //    ⇒ 两个判据都拿不到键值、都返回 false ⇒ id 找不到 ⇒ 走 `installExtension`
    //    另起实例（SW 很快被销毁）⇒ 报「未找到扩展的 service worker」。
    //    ⇒ 改用扩展页里的 `chrome.commands.getAll()` 拿**真实绑定的键值**。
    if (
      !commands.toggleTranslateTheWholePage ||
      !('suggested_key' in (commands.toggleTranslateTheWholePage as object))
    ) {
      const live = await readLiveShortcuts(browser, id)
      if (live) {
        commands = {
          ...commands,
          toggleTranslateTheWholePage: { suggested_key: { default: live } },
        }
      }
    }
    // 2026-11-27 品牌改名：判据改用「只有我们才有的命令按键」（见 isOursTranslateCommand）。
    if (side === 'ours' && isOursTranslateCommand(commands)) return id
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
  const profiles = profileCandidates()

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
        let commands: Record<string, unknown> = {}
        try {
          const manifest = JSON.parse(readFileSync(join(value.path, 'manifest.json'), 'utf-8')) as {
            commands?: Record<string, unknown>
          }
          commands = manifest.commands ?? {}
        } catch {
          continue
        }
        // 2026-11-27 品牌改名：判据改用「只有我们才有的命令按键」（见 isOursTranslateCommand）。
        if (side === 'ours' && isOursTranslateCommand(commands)) return id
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
            (HTMLElement & { click: () => void; checked?: boolean }) | null
          if (!toggle) return 'not-found' as const
          // ⚠️ Chrome 156 的 `cr-toggle` 用 `checked` 暴露状态，`aria-pressed`
          // 恒为 null。旧判据会把**已启用**误判成禁用 → 点一下开关把本侧
          // 扩展反手禁用 → `serviceWorker()` 找不到 SW → 整组采集失败，
          // 且下一轮又重复（2026-11-05 实测，ALIGNMENT F-019）。
          const on =
            toggle.checked === true ||
            toggle.hasAttribute('checked') ||
            toggle.getAttribute('aria-pressed') === 'true'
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
  const { side, browser, url, engine, mode, timeoutMs = 60_000, headed = false } = params
  /** 本次采集打开的页（`finally` 里要关掉，见那里的注释）。 */
  let collectedPage: Page | null = null

  const attached = Boolean(params.attach)
  const extensionPath =
    params.extensionPath ?? (side === 'ours' ? join(process.cwd(), 'dist') : ORIGINAL_PATH)
  // **接管模式不加载扩展**（浏览器里已经装好了，原版也可以是从商店装的）——
  // `ORIGINAL_PATH` 默认是 Linux 上的原版安装目录，在 macOS worktree 上不存在；
  // 此前它在 puppeteer.connect 之前就抛「扩展不存在」，导致商店版原版根本用不了。
  // 非接管模式要靠 `--load-extension` 装扩展，仍必须校验目录。
  if (!attached && !existsSync(join(extensionPath, 'manifest.json'))) {
    throw new Error(`扩展不存在：${extensionPath}`)
  }
  // ⚠️ **Chrome for Testing 157 的 reload 死路**（2026-11-09 实测）：
  // 命令行 `--load-extension` 加载的 unpacked 扩展一旦执行
  // `chrome.runtime.reload()` 就会被**不可逆停用**：WebUI `checked:false`、
  // 扩展页 `ERR_BLOCKED_BY_CLIENT`、SW target 还在但 `evaluate` 超时；
  // WebUI 重新点开关与 CDP `installExtension` 重装都救不回来。
  // ⇒ 改用「写完 storage → 关闭实例 → 同一 userDataDir 重启」代替 reload，
  // 新 SW 会读到干净配置（实测重启后 `checked:true`、`evaluate` 可用、
  // storage 读到 `google`/`dual`）。**默认关闭**，Edge 行为完全不变。
  const restartAfterConfig = !attached && process.env.COLLECT_RESTART_AFTER_CONFIG === '1'
  const profileDir = restartAfterConfig ? mkdtempSync(join(tmpdir(), 'imt-collect-')) : undefined
  const launchInstance = (): Promise<Browser> =>
    puppeteer.launch({
      executablePath: executableFor(browser),
      headless: headed ? false : true,
      ...(profileDir ? { userDataDir: profileDir } : {}),
      args: [
        // macOS 的 Agent 执行环境里浏览器 sandbox 初始化会失败
        // （`sandbox initialization failed: Operation not permitted`），
        // GPU 进程也会拖垮启动 ⇒ 实测 Chrome 156 必须带这两个参数。
        // 环境变量驱动，Linux / 用户自己终端的行为完全不变。
        ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-gpu'] : []),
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
  let instance = attached
    ? await puppeteer.connect({
        // Chrome 153 **删掉了 HTTP 发现端点**（`/json/version` 返回 404）
        // → `browserURL` 连不上。改用 WebSocket 端点：
        // 优先读浏览器 profile 里的 `DevToolsActivePort`（端口 + WS 路径）。
        ...(await resolveAttachEndpoint(params.attach as string)),
        defaultViewport: null,
        // 接管模式下浏览器里可能有卡住的页面 → evaluate 不能无限等
        protocolTimeout: 180_000,
      })
    : await launchInstance()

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
      await configureOurs(instance, worker, engine, mode)
      // ⚠️ 2026-12-07：**不再重新取 SW**。
      //
      // 旧流程是「写 storage → `chrome.runtime.reload()` → SW 换新 → 排除旧 target
      // 再取」。现在改成 `config:set`（background 主动刷新状态，无需 reload），
      // SW 还是同一个 ⇒ 这里若照旧「排除旧 target 再找」，会把**唯一活着的 SW**
      // 排除掉 → 误报「未找到扩展的 service worker」（实测就是这条）。
      // 原版分支的注释（下面 1893-1894 行）早就写明了这个坑，本项目分支漏改。
      void restartAfterConfig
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
      await configureOriginal(worker, engine, mode, restartAfterConfig)
      if (process.env.COLLECT_SKIP_ORIGINAL_RELOAD || restartAfterConfig) {
        // 取证：没有 reload ⇒ 当前 worker 仍有效。若照常按「排除旧 target」
        // 重找，会把唯一活着的 SW 排除掉 → 误报「未找到 service worker」。
        console.log('[collect] 取证：跳过 reload，沿用当前 SW')
      } else {
        await wakeUpExtension(instance, myExtensionId)
        worker = await serviceWorker(instance, myExtensionId, oldTargetId)
      }
    }

    if (restartAfterConfig) {
      // 用「重启实例」代替 `chrome.runtime.reload()`：新 SW 从 storage
      // 读到刚写入的引擎/模式配置与清干净的「已翻译 URL」缓存。
      console.log('[collect] 重启同一 profile 的浏览器实例以应用配置')
      await instance.close().catch(() => undefined)
      instance = await launchInstance()
      await new Promise((resolve) => setTimeout(resolve, 3000))
      await wakeUpExtension(instance, myExtensionId)
      worker = await serviceWorker(instance, myExtensionId)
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
        .filter((item) => item.type() === 'service_worker' && item.url().includes(myExtensionId))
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
    // —— 页面稳定化（可选，默认关闭）——
    // `COLLECT_SNAPSHOT` 指向 `tools/capture-page-snapshot.mjs` 生成的 HTML。
    // 用 CDP `Fetch` 把**主文档响应**替换成这份逐字节固定的快照：
    //  · URL / hostname 完全不变 ⇒ 801 条站点规则照常按域名匹配；
    //  · 两侧拿到相同 DOM ⇒ F-032/F-034 的「页面 DOM 不对称」噪声归零；
    //  · 快照已在生成时剥离全部 `<script>` 标签 ⇒ 页面自身不会再跑动态脚本；
    //    其余请求（含扩展注入的 content script）一律放行 ——
    //    ⚠️ 早期版本 abort 了 Script，把原版注入的 content script 一起杀掉
    //    （`ERR_BLOCKED_BY_CLIENT.Inspector` + `mode=""` + 探活失败），已修正。
    // 样式与图片仍放行以保持布局（文本集合不受其影响）。
    const snapshotPath = process.env.COLLECT_SNAPSHOT
    if (snapshotPath) {
      if (!existsSync(snapshotPath)) {
        throw new Error(`[snapshot] 快照文件不存在：${snapshotPath}`)
      }
      const snapshotHtml = readFileSync(snapshotPath, 'utf8')
      const session = await page.createCDPSession()
      await session.send('Fetch.enable', {
        patterns: [{ urlPattern: '*', requestStage: 'Request' }],
      })
      // ⚠️ 原版分支会 `page.reload()`：若只 fulfill 第一个 Document，
      // reload 会走真实网络 ⇒ 页面又变回动态 DOM，稳定化失效。
      // 因此按「URL 与目标页一致」判定主文档，每次导航都返回快照；
      // iframe / about:blank 的 Document 因 URL 不同不会命中。
      const normalized = (value: string): string => value.split('#')[0].replace(/\/$/, '')
      const mainDocumentUrl = normalized(url)
      let fulfilledCount = 0
      session.on('Fetch.requestPaused', (raw: unknown) => {
        const event = raw as {
          requestId: string
          resourceType?: string
          request?: { url?: string }
        }
        void (async () => {
          try {
            const isMainDocument =
              event.resourceType === 'Document' &&
              normalized(event.request?.url ?? '') === mainDocumentUrl
            if (isMainDocument) {
              fulfilledCount += 1
              await session.send('Fetch.fulfillRequest', {
                requestId: event.requestId,
                responseCode: 200,
                responseHeaders: [
                  { name: 'content-type', value: 'text/html; charset=utf-8' },
                  { name: 'cache-control', value: 'no-store' },
                ],
                body: Buffer.from(snapshotHtml, 'utf8').toString('base64'),
              })
              console.log(`[snapshot] 主文档 #${fulfilledCount} 已固定`)
              return
            }
            // 只替换主文档，其它一律放行：快照无 script，
            // 动态内容不会二次插入；扩展注入脚本必须能加载。
            await session.send('Fetch.continueRequest', { requestId: event.requestId })
          } catch (error) {
            // 页面可能在响应落地前就导航走了，请求已失效属正常现象
            console.warn('[snapshot] 请求处理失败：', String(error).slice(0, 160))
          }
        })()
      })
      console.log(`[collect] 页面稳定化：主文档固定为 ${snapshotPath}`)
    }

    // `networkidle2` 在有长连接的文档站（code.claude.com）永远等不到，
    // 用 domcontentloaded + 固定等待更稳
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await new Promise((resolve) => setTimeout(resolve, 5000))

    let tabId: number | undefined
    if (side === 'ours') {
      const tabs = await workerEval<
        { id?: number; url?: string; index?: number; windowId?: number }[]
      >(worker, async () =>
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
        .sort((a, b) => (b.index ?? 0) - (a.index ?? 0))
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
            const out = await workerEval(
              worker,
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
    // **取证开关（默认关闭，不改变既有采集口径）**：
    // 原版对视口外段落延迟渲染，尾部批次可能晚于「译文数稳定」判据。
    // 设 COLLECT_EXTRA_SETTLE_MS 再等一段并重新收敛，用于区分
    // 「原版真的不译尾部」与「采集器提前收工」（D-019 多译）。
    const extraSettle = Number(process.env.COLLECT_EXTRA_SETTLE_MS ?? 0)
    if (extraSettle > 0) {
      await new Promise((resolve) => setTimeout(resolve, extraSettle))
      await waitForTranslation(page, timeoutMs, oursStillRunning)
      console.log(`[collect] 额外稳定等待 ${extraSettle}ms 完成`)
    }

    // **DOM 诊断开关（默认关闭，不改变既有采集口径）**：
    // 打印页面上原版/我们的 wrapper 总数、含 inner 的数量、遍历标记数，
    // 用于区分「没翻到尾部」与「翻了但 COLLECT_SCRIPT 抽不到」（D-019 多译）。
    if (process.env.COLLECT_DEBUG_WRAPPERS) {
      const diag = await page.evaluate(() => {
        const wrappers = Array.from(
          document.querySelectorAll('.immersive-translate-target-wrapper'),
        )
        const withInner = wrappers.filter((w) =>
          w.querySelector('.immersive-translate-target-inner'),
        ).length
        const ours = wrappers.filter((w) => w.hasAttribute('data-imt-agent')).length
        const refs = Array.from(
          document.querySelectorAll(
            'span.mw-reference-text, span.reference-text, ol.references cite',
          ),
        )
        const refsWithWrapper = refs.filter((r) =>
          r.querySelector('.immersive-translate-target-wrapper'),
        ).length
        const markedNodes = Array.from(document.querySelectorAll('[data-imt-p]'))
        // **标记了却没产生译文的节点**：区分「原版在扫描/预过滤阶段排除」
        // 与「渲染了但被抽取脚本漏掉」（后者 wrappers 数会大于抽取数）。
        const unwrapped = markedNodes
          .filter(
            (n) =>
              !n.querySelector('.immersive-translate-target-wrapper') &&
              !n.parentElement?.querySelector('.immersive-translate-target-wrapper'),
          )
          .slice(0, 50)
          .map((n) => {
            // 原版 `EO()` @2379237 / `i2()` @2331011 / 渲染时 `b()` @2348990：
            // `imtExpectedVersion` 是挂在 DOM 元素上的 JS 属性（非 attribute），
            // 沿父链继承；渲染时若 `i2(container) > expected` 就
            // `version outdated, skip render`（@2349150）⇒ 标记了却没译文。
            type Versioned = Element & { imtExpectedVersion?: number }
            const expected = (n as Versioned).imtExpectedVersion
            let ancestor: Element | null = n.parentElement
            let current: number | undefined
            while (ancestor) {
              const value = (ancestor as Versioned).imtExpectedVersion
              if (value !== undefined) {
                current = value
                break
              }
              if (ancestor.nodeName === 'BODY' || ancestor.nodeName === 'HTML') break
              ancestor = ancestor.parentElement
            }
            return {
              tag: n.tagName,
              cls: String(n.className ?? '').slice(0, 50),
              text: String(n.textContent ?? '')
                .replace(/\s+/g, ' ')
                .slice(0, 110),
              expected,
              current,
              outdated: expected !== undefined && current !== undefined && current > expected,
            }
          })
        const initialAttrNodes = Array.from(document.querySelectorAll('[default-translate]'))
        const structuralNodes = Array.from(document.querySelectorAll('header,footer,nav'))
        // 原版 `c1()` @2329647 / 渲染提交 @2349602：插入失败时把原因写进
        // 容器的 HTML attribute `data-imt_insert_failed_reason`
        // （`fs = "imt"` @147356；值如 `same_text` / `dom_cleared` /
        // `no_target_nodes` / `skip_mark_element`）。这是 **attribute**，
        // 主页面可读（不像 isolated world 里的 `imtExpectedVersion`）。
        const failedNodes = Array.from(document.querySelectorAll('[data-imt_insert_failed_reason]'))
        const reasonCounts: Record<string, number> = {}
        for (const n of failedNodes) {
          const key = n.getAttribute('data-imt_insert_failed_reason') || 'unknown'
          reasonCounts[key] = (reasonCounts[key] ?? 0) + 1
        }
        return {
          wrappers: wrappers.length,
          withInner,
          ours,
          originals: wrappers.length - ours,
          marked: markedNodes.length,
          unwrapped: unwrapped.length,
          unwrappedSample: unwrapped,
          refs: refs.length,
          refsWithWrapper,
          // **E-002 / 页脚多译取证**：原版 `DQe()` → `Cce()` 会在扫描前
          // 给 header / footer / nav 打 `default-translate="no"`，
          // 与 `excludeSelectors: ["[default-translate]"]` 配套排除。
          // 这里记录「属性是否真的落到了 DOM 上」以及这些结构里
          // 有没有遍历标记 / 译文 —— 用于区分「压根没扫」与「扫了没渲染」。
          initialAttrTotal: initialAttrNodes.length,
          insertFailedTotal: failedNodes.length,
          insertFailedReasons: reasonCounts,
          insertFailedSample: failedNodes.slice(0, 60).map((n) => ({
            tag: n.tagName,
            cls: String(n.className ?? '').slice(0, 40),
            reason: n.getAttribute('data-imt_insert_failed_reason'),
            text: String(n.textContent ?? '')
              .replace(/\s+/g, ' ')
              .slice(0, 70),
          })),
          initialAttrSample: initialAttrNodes.slice(0, 8).map((n) => ({
            tag: n.tagName,
            cls: String(n.className ?? '').slice(0, 45),
            value: n.getAttribute('default-translate'),
          })),
          structural: {
            total: structuralNodes.length,
            withAttr: structuralNodes.filter((n) => n.hasAttribute('default-translate')).length,
            withMark: structuralNodes.filter((n) => n.querySelector('[data-imt-p]')).length,
            withWrapper: structuralNodes.filter((n) =>
              n.querySelector('.immersive-translate-target-wrapper'),
            ).length,
          },
        }
      })
      console.log(`[collect:diag] side=${side} ${JSON.stringify(diag)}`)
    }

    /**
     * **尾段渲染取证（默认关闭）**：`COLLECT_DEBUG_TAIL=1`。
     *
     * 第三十一轮固定 DOM 快照下的硬证据：P4-C1 的 75 条多译逐条全在
     * 「See also / Notes / References」，原版可见块最后一个含中文的
     * index 是 572、我方是 663 ⇒ 原版**整段尾部一个译文都没渲染**。
     * 需要区分三种互斥情况：
     *   ① 原版压根没扫到（无 `data-imt-p` 标记）⇒ 扫描/规则口径差异；
     *   ② 扫到了但没进队列（有标记、无 wrapper、无插入失败原因）⇒ 视口/会话；
     *   ③ 扫到也请求了、但插入被跳过（有 `data-imt_insert_failed_reason`）。
     * 同时记录滚动位置与视口几何，用来判断「尾部容器是否曾进入视口」。
     *
     * ⚠️ 纯取证：不改等待判据、不改比较器 / 归一化 / 阈值、不改 DOM。
     */
    if (process.env.COLLECT_DEBUG_TAIL) {
      const tail = await page.evaluate(() => {
        const seeAlso = Array.from(
          document.querySelectorAll('div.div-col ul li a, .mw-parser-output ul li a'),
        )
        const refTexts = Array.from(
          document.querySelectorAll(
            'span.mw-reference-text, span.reference-text, ol.references cite',
          ),
        )
        const describe = (nodes: Element[]) =>
          nodes.slice(0, 12).map((n) => {
            const rect = n.getBoundingClientRect()
            const style = getComputedStyle(n)
            const container = n.closest('li, p, dd, div') ?? n
            return {
              tag: n.tagName,
              cls: String(n.className ?? '').slice(0, 40),
              text: String(n.textContent ?? '')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 80),
              marked: container.hasAttribute('data-imt-p') || n.hasAttribute('data-imt-p'),
              hasWrapper: !!container.querySelector('.immersive-translate-target-wrapper'),
              failedReason:
                container.getAttribute('data-imt_insert_failed_reason') ??
                n.getAttribute('data-imt_insert_failed_reason'),
              rect: { top: Math.round(rect.top), height: Math.round(rect.height) },
              display: style.display,
              visibility: style.visibility,
            }
          })
        const count = (nodes: Element[], predicate: (n: Element) => boolean) =>
          nodes.filter(predicate).length
        const wrapperOf = (n: Element) =>
          (n.closest('li, p, dd, div') ?? n).querySelector(
            '.immersive-translate-target-wrapper',
          ) !== null
        const failedOf = (n: Element) =>
          (n.closest('li, p, dd, div') ?? n).hasAttribute('data-imt_insert_failed_reason') ||
          n.hasAttribute('data-imt_insert_failed_reason')
        return {
          imtState: document.documentElement?.getAttribute('imt-state') ?? null,
          scrollY: Math.round(window.scrollY),
          innerHeight: window.innerHeight,
          docHeight: document.documentElement?.scrollHeight ?? 0,
          seeAlso: {
            total: seeAlso.length,
            withWrapper: count(seeAlso, wrapperOf),
            withFailed: count(seeAlso, failedOf),
            sample: describe(seeAlso),
          },
          refTexts: {
            total: refTexts.length,
            withWrapper: count(refTexts, wrapperOf),
            withFailed: count(refTexts, failedOf),
            sample: describe(refTexts),
          },
          markedTotal: document.querySelectorAll('[data-imt-p]').length,
          failedTotal: document.querySelectorAll('[data-imt_insert_failed_reason]').length,
          wrapperTotal: document.querySelectorAll('.immersive-translate-target-wrapper').length,
          loadingTotal: document.querySelectorAll('[class*="immersive-translate-loading"]').length,
        }
      })
      console.log(`[collect:diag] tail side=${side} ${JSON.stringify(tail)}`)
    }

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
    // **关掉本轮开过的 popup 标签页**（用户 2026-11-03 / 11-05 两次要求：
    // 别把 popup 开成独立标签页堆在浏览器里；它也没有 activeTab 权限）。
    for (const p of popupSenderPages) {
      await Promise.race([
        p.close().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ])
    }
    popupSenderPages.length = 0
    cachedPopupSender = null
    // **恢复对侧扩展的启用状态**（别把用户的浏览器留在「扩展被禁用」）。
    if (disabledOpposite && attached) {
      const state = await setExtensionEnabled(instance, disabledOpposite, true)
      console.log('[collect] 已恢复对侧扩展：', disabledOpposite, `（${state}）`)
    }
    // 接管模式不能关用户的浏览器，只断开连接
    if (attached) await instance.disconnect()
    else await instance.close()
    if (profileDir) rmSync(profileDir, { recursive: true, force: true })
  }
}

/** 采集并落盘（docs/process/COMPARISON.md §3.4）。 */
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
    await writeFile(
      outPath.replace(/\.json$/, '.console.log'),
      result.consoleLines.join('\n'),
      'utf8',
    )
  }
  return result
}
