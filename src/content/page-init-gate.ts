/**
 * 页面初始化门禁（批 4 / 批 5）。
 *
 * 原版 v1.34.4 的**页面初始化时序**共三道门，本项目此前一道都没有：
 *
 * | # | 原版 | 出处 | 出厂值 | 默认是否生效 |
 * |---|---|---|---|---|
 * | 1 | **domready 竞速**：`Promise.race([domready, timeout(domCheckTimeout \|\| 100)])` | `entry.js:113494-113498` | `domCheckTimeout = 500` | ✅ 生效 |
 * | 2 | **主框架文本门槛**：正文文本不足 `mainFrameMinTextCount` / `mainFrameMinWordCount` 时**推迟开翻** | `entry.js:112683-112710`（`H9e()`） | `50` / `5` | ✅ 生效 |
 * | 3 | **开翻前初始等待**：`if (e.rule.urlChangeDelay) await dn(e.rule.urlChangeDelay)` | `entry.js:110609-110610` | `50` | ✅ 生效 |
 *
 * ⚠️ **本项目的内容脚本是 `document_start`**（`public/manifest.json`
 * `run_at`），与原版一致 ⇒ 第 1 道的 domready 竞速**真的会等**
 * （不是空转）。
 *
 * 取舍：
 * - 第 2 道用原版的**重试执行器**语义（`EH`，`entry.js:112544-112677`）：
 *   首次**立即**执行，不满足则每 100 ms 重试，直到超过 timeout；
 *   超时后**继续翻**（非 iframe）—— 不因门槛不足而放弃翻译。
 * - 第 3 道只影响**开始翻译的时刻**，不改请求体。
 *
 * 复刻清单与取舍见 `docs/delivery/DESIGN.md` §17.1（原文 `docs/process/archive/F-043-CONFIG-GAP-MASTER-PLAN.md` §2）；
 * 实施记录见 `docs/process/ALIGNMENT-ORIGINAL.md` F-053。
 */

import { meetsParagraphThreshold } from '../shared/text.ts'

/** 原版 `dn(ms)`：延时（`entry.js:110610`）。 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 原版 `iv("domready", resolve)`（`entry.js:112465-112472`）。
 *
 * `document.readyState` 已是 `interactive` / `complete` ⇒ **立即 resolve**；
 * 否则等 `DOMContentLoaded`。
 */
export function domReadyPromise(doc: Document): Promise<void> {
  const state = doc.readyState
  if (state === 'interactive' || state === 'complete') return Promise.resolve()
  return new Promise<void>((resolve) => {
    doc.addEventListener('DOMContentLoaded', () => resolve(), { once: true })
  })
}

/**
 * 原版 `init_page_daily` 的 domready 竞速（`entry.js:113494-113498`）：
 * ```js
 * await Promise.race([
 *     U9e?.domready,
 *     new Promise((resolve)=>setTimeout(resolve, a.rule.domCheckTimeout || 100))
 * ])
 * ```
 *
 * ⚠️ **竞速的结果被丢弃**（后面紧跟 `!await H9e(a)`）⇒
 * 它的作用只是「**最多等到 domready**」的时序门。
 *
 * @param timeoutMs `domCheckTimeout`（原版 `|| 100` 兜底）
 */
export async function waitForDomReady(doc: Document, timeoutMs: number): Promise<void> {
  await Promise.race([
    domReadyPromise(doc),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ])
}

/**
 * 原版 `qvt(e, t = 3e3)`：**等站点规则要求的选择器全部出现**再开始翻译。
 *
 * 出处：`content_main.js` 的 `initPage()` 时序片段，紧跟在
 * `if (e.rule.urlChangeDelay && await pn(e.rule.urlChangeDelay), …)` 之后：
 *
 * ```js
 * function qvt(e, t = 3e3) {
 *   return new Promise((n, r) => {
 *     let i = t ? setTimeout(() => { n(new Error('timeout')) }, t) : void 0,
 *         o = setInterval(() => {
 *           e.every((s) => document.querySelector(s) !== null) &&
 *             (clearInterval(o), i && clearTimeout(i), n(null))
 *         }, 50)
 *   })
 * }
 * ```
 *
 * 逐条照抄原版语义（**不改良**）：
 * - 每 **50 ms** 轮询一次，`every` ⇒ **全部**命中才算通过；
 * - 超时（`t` 毫秒，出厂 `waitForSelectorsTimeout = 3000`）时**resolve 一个
 *   `Error('timeout')`**，不是 reject ⇒ 调用方 `await` 不抛错，**继续翻译**；
 * - `t = 0` ⇒ 不设超时（`t ? … : void 0`），只靠轮询；
 * 与原版的**唯一差异**（F-336）：原版超时分支不 `clearInterval` ⇒ 定时器泄漏，
 * 在 Node 里会让进程**永不退出**（单测实测挂死）。本项目超时时同样
 * `clearInterval` ⇒ 行为对外等价（都 resolve 一个 `Error('timeout')`、都继续翻译），
 * 只是不再泄漏。
 */
export function waitForSelectors(
  selectors: readonly string[],
  timeoutMs = 3000,
  root: ParentNode = document,
): Promise<unknown> {
  return new Promise((resolve) => {
    const poll = setInterval(() => {
      if (selectors.every((selector) => root.querySelector(selector) !== null)) {
        clearInterval(poll)
        if (timer !== undefined) clearTimeout(timer)
        resolve(null)
      }
    }, 50)
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            clearInterval(poll)
            resolve(new Error('timeout'))
          }, timeoutMs)
        : undefined
  })
}

/**
 * 读取主框架的可见文本（原版 `(e.mainFrame || document.body)?.innerText || ""`）。
 *
 * ⚠️ **用 `??` 而不是 `||`**：原版取 `innerText`（可见文本）。
 * 浏览器里 `innerText` **永远是字符串**（隐藏元素是 `''`）⇒
 * `??` 永远不会落到 `textContent` ⇒ **与原版逐字等价**；
 * 而 `||` 会把「空串」也换成 `textContent`（那是**可见文本**与
 * **源码文本**的差异 ⇒ 原版要的就是可见文本）。
 *
 * ⚠️ **jsdom 没有 `innerText`**（实测 `undefined`）⇒ 用 `??` 兜到
 * `textContent`，否则单测环境下这道门会**永远不通过**（等满 3 秒超时）。
 * 这只影响**测试环境**，浏览器里行为与原版一致。
 */
export function mainFrameText(doc: Document): string {
  const body = doc.body
  if (!body) return ''
  return body.innerText ?? body.textContent ?? ''
}

/**
 * 原版 `F0()` 口径（`mK_2.js:11568-11574`）的主框架文本门槛。
 *
 * ```js
 * export function F0(e, t, n) {
 *     if (!e) return false;
 *     let r = e.trim();
 *     return !Nee(r) && r.length >= n || r.length >= t;
 * }
 * ```
 * ⇒ **ASCII 文本**比 `minTextCount`；**非 ASCII 文本**比 `minWordCount`
 * （两者都比的是**字符长度**，不是词数 —— 照抄原版）。
 *
 * 本项目的 `meetsParagraphThreshold()` 已逐字复刻该口径，只是阈值字段名不同
 * ⇒ 这里做一次字段映射。
 */
export function meetsMainFrameThreshold(
  text: string,
  thresholds: { mainFrameMinTextCount: number; mainFrameMinWordCount: number },
): boolean {
  return meetsParagraphThreshold(text, {
    paragraphMinTextCount: thresholds.mainFrameMinTextCount,
    paragraphMinWordCount: thresholds.mainFrameMinWordCount,
  })
}

/**
 * 原版重试执行器 `EH`（`entry.js:112544-112677`）的最小复刻。
 *
 * 语义（逐条照抄）：
 * - `execute(fn)` **立即**跑第一次（不等 interval）；
 * - `fn` 返回 `false` ⇒ 等 `interval` ms 后再试；
 * - `fn` 抛错 ⇒ 记为 lastError，等 `interval` ms 后再试
 *   （`stopOnFailure` 为真则直接抛）；
 * - 每次重试**之前**检查 `已用时间 > timeout` ⇒ 超时则拒绝
 *   （⇒ timeout = 0 时：第一次立即跑，之后约一个 interval 就放弃）。
 *
 * ⚠️ 与原版的差别：原版用 `setTimeout` 调度、拒绝时抛的是包装过的
 * 错误（带「等待失败」后缀）；本项目抛**最后一次的真实错误**
 * ⇒ 对调用方（`waitForMainFrameText`）**行为等价**。
 */
export async function retryUntil(
  fn: () => Promise<unknown> | unknown,
  options: { interval?: number; timeout: number; stopOnFailure?: boolean },
): Promise<unknown> {
  const interval = options.interval ?? 100
  const stopOnFailure = options.stopOnFailure ?? false
  const start = Date.now()
  let lastError: unknown = null
  for (;;) {
    if (Date.now() - start > options.timeout) {
      throw lastError ?? new Error(`retryUntil 超时（${options.timeout}ms）`)
    }
    try {
      const result = await fn()
      if (result === false) {
        await delay(interval)
        continue
      }
      return result
    } catch (error) {
      if (stopOnFailure) throw error
      lastError = error
      await delay(interval)
    }
  }
}

/**
 * 原版 `H9e()`（`entry.js:112683-112710`）：等待主框架文本达到门槛。
 *
 * ```js
 * async function H9e(e) {
 *     if (e.rule.subtitleRule?.type && e.rule.mainFrameMinTextCount === 0 && e.rule.mainFrameMinWordCount === 0) return true;
 *     try {
 *         await z9e(()=>{
 *             let r = (e.mainFrame || document.body)?.innerText || "";
 *             if (F0(r, e.rule.mainFrameMinTextCount, e.rule.mainFrameMinWordCount)) return true;
 *             throw new Error("there is no main text");
 *         }, { timeout: e.config.domReadyDetectTimeout ?? 3000 });
 *         return true;
 *     } catch (error) {
 *         if (Xe()) throw error;      // iframe ⇒ 抛出去（不翻）
 *         return true;                 // 顶层页面 ⇒ 继续翻
 *     }
 * }
 * ```
 *
 * @returns `true` = 可以开翻；`false` = **iframe 且正文始终不够**
 *   （原版抛错 ⇒ 该 frame 不翻译）。
 */
export async function waitForMainFrameText(options: {
  thresholds: { mainFrameMinTextCount: number; mainFrameMinWordCount: number }
  /** `config.domReadyDetectTimeout`（原版 `?? 3000`）。 */
  timeout: number
  /** 读取主框架文本（原版 `(e.mainFrame || document.body)?.innerText`）。 */
  readText: () => string
  /** 是否在 iframe 内（原版 `Xe()`）—— iframe 失败时**不继续翻**。 */
  isFrame: boolean
}): Promise<boolean> {
  try {
    await retryUntil(
      () => {
        const text = options.readText()
        if (meetsMainFrameThreshold(text, options.thresholds)) return true
        throw new Error('there is no main text')
      },
      { interval: 100, timeout: options.timeout },
    )
    return true
  } catch {
    // 原版：顶层页面失败也**继续翻**；iframe 抛出去。
    return !options.isFrame
  }
}
