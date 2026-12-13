/**
 * 取消翻译 / 还原原文（原版 `Uc()` @2368435 → `ro("Original")`）。
 *
 * 走读 v1.34.4 `content_main.js` 发现的功能缺口：`translate:cancel` 此前只在
 * background 里 `session.controller.abort()`，**content 侧没有任何消息分支**，
 * 于是 popup 的「取消翻译」按钮按下后：在途请求停了，`status` 变回未翻译，
 * 但页面上已插入的译文 wrapper / in-place 改写 / 标题译文 / loading 指示器
 * 全部残留 —— 与原版「显示原文」的行为不符。
 *
 * 抽成纯函数（DOM 与模块级副作用由依赖注入），这样可以在 JSDOM 里直接验证
 * 「所有成对操作都被撤销」，不需要加载整个 content script。
 *
 * 成对操作清单（缺一条就会在下次重译时留下脏状态，参见 in-place-marks 的教训）：
 * - `renders` → 每个 render 都要 `restoreParagraph()`，再清空 Map；
 * - `controller.abort()` → 置 null，防止二次 abort；
 * - `originalTitle` → 还原 `document.title`，再置 null；
 * - 段落集合 / 去重集合 / 可见性队列 / loading → 全清，否则重译会被跳过。
 */

/** 取消流程需要清理的会话状态（结构子集，便于单测构造）。 */
export interface CancelableSessionState<R> {
  pending: Set<number>
  inFlight: number
  translated: Set<number>
  /** 原版 `Mo("Original")`（`$d()` @26230）：页面状态回到 `Original`。 */
  sessionActive: boolean
  /** 用 `length = 0` 原地清空，避免改变数组引用导致的类型不匹配。 */
  paragraphs: { length: number }
  errorCount: number
  controller: { abort: (reason?: unknown) => void } | null
  originalTitle: string | null
  renders: Map<number, R>
}

export interface CancelDeps<R> {
  /** 还原一条渲染记录（content 侧传 `restoreParagraph`）。 */
  restoreRender: (render: R) => void
  /** 还原标题（content 侧写 `document.title`）。 */
  restoreTitle: (title: string) => void
  /** 清掉 `<html>` 状态属性 / loading 指示器 / 可见性队列等瞬态 UI。 */
  clearTransientUi: () => void
  /** 清掉源文本去重集合并重建容器弱集合（WeakSet 没有 clear）。 */
  clearDedup: () => void
}

/**
 * 取消当前翻译会话并还原页面。
 *
 * 幂等：重复调用不会重复还原（`renders` 已空、`controller` 已为 null、
 * `originalTitle` 已为 null）。
 */
export function resetSessionState<R>(state: CancelableSessionState<R>, deps: CancelDeps<R>): void {
  state.controller?.abort('cancelled')
  state.controller = null

  for (const render of state.renders.values()) deps.restoreRender(render)
  state.renders.clear()

  if (state.originalTitle !== null) {
    deps.restoreTitle(state.originalTitle)
    state.originalTitle = null
  }

  deps.clearTransientUi()
  deps.clearDedup()

  state.pending.clear()
  state.inFlight = 0
  state.translated.clear()
  state.sessionActive = false
  state.paragraphs.length = 0
  state.errorCount = 0
}

/** 原版 `ro("Original")`：`imt-state` / `imt-trans-position` 不再生效。 */
export function clearPageStateAttributes(
  documentElement: Element,
  stateAttr: string,
  positionAttr: string,
): void {
  documentElement.removeAttribute(stateAttr)
  documentElement.removeAttribute(positionAttr)
}
