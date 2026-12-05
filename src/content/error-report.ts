/**
 * 翻译失败的可见化出口 —— 原版 `showErrorModal` 的频控部分。
 *
 * ## 原版证据（`content_main/entry.js`）
 *
 * ```js
 * var gE = 0                                    // 全局错误计数
 * function Bv() { gE = 0; fz(false) }           // 重置（会话结束/成功）
 *
 * function sb(e, t, toastErrorMinTimes, r = false) {
 *   if (e.suppressAutoShow) return false        // 显式抑制 ⇒ 永不弹
 *   return r || t === (e.immediateShow ? 1 : toastErrorMinTimes)
 * }
 *
 * function Jnt(e, t) {
 *   let t_message = t.message
 *   if (t instanceof Te) {                      // Te = 扩展自定义错误类
 *     let r = t.uiConfig(e)
 *     t_message = JSON.stringify(r)
 *     if (!Mh(r) || (gE += 1, !sb(r, gE, e.rule.toastErrorMinTimes))) return t_message
 *     Je('showErrorModal', r)                   // ← 真正弹
 *   } else { gE += 1 }
 *   return t_message
 * }
 *
 * function z8e(e, t, n, r, i) {                 // 批量翻译收尾
 *   ...
 *   if (sb(o, n, t.rule.toastErrorMinTimes, r === e.length)) Je('showErrorModal', o)
 * }
 * ```
 *
 * ## 出厂值
 *
 * `generalRule.toastErrorMinTimes = 20` ⇒ **连续失败攒到第 20 次才弹一次窗**。
 * 这不是「敏感度」参数，是**抗刷屏**参数。
 * `immediateShow` 与「批量最后一条」会强制弹（绕过计数）。
 */

/** 错误的 UI 配置（原版 `Te.uiConfig()` 的返回值）。 */
export interface ErrorUiConfig {
  /** 错误原因（弹窗 body）。 */
  message: string
  /** 显式抑制自动弹窗（原版 `suppressAutoShow`）。 */
  suppressAutoShow?: boolean
  /** 第一次就弹（原版 `immediateShow`）。 */
  immediateShow?: boolean
}

/**
 * 频控判定 —— 原版 `sb()` **逐字对应**。
 *
 * @param config 错误的 UI 配置
 * @param count 当前累计次数（调用方已自增）
 * @param toastErrorMinTimes 阈值（出厂 20）
 * @param force 强制弹（原版 `r`：批量最后一条传 `true`）
 */
export function shouldShowErrorModal(
  config: ErrorUiConfig,
  count: number,
  toastErrorMinTimes: number,
  force = false,
): boolean {
  if (config.suppressAutoShow) return false
  return force || count === (config.immediateShow ? 1 : toastErrorMinTimes)
}

/** 错误上报器：维护全局计数（原版 `gE`）。 */
export interface ErrorReporter {
  /** 记一次错误；返回**是否应当弹窗**（已按 `sb()` 判定）。 */
  report(config: ErrorUiConfig, options?: { force?: boolean }): boolean
  /** 重置计数（原版 `Bv()`：成功 / 会话切换时调用）。 */
  reset(): void
  /** 当前累计次数（测试与诊断用）。 */
  count(): number
}

/**
 * 创建一个错误上报器。
 *
 * @param getThreshold 读取当前阈值（每次判定时读，配置变更即时生效 —— 原版
 *   也是每次从 `e.rule.toastErrorMinTimes` 现取）。
 */
export function createErrorReporter(
  getThreshold: () => number,
  /** 弹窗回调（原版 `Je('showErrorModal', r)` 的对应物）。 */
  show: (config: ErrorUiConfig) => void,
): ErrorReporter {
  let collected = 0
  return {
    report(config, options = {}) {
      if (config.suppressAutoShow) return false
      collected += 1
      const threshold = getThreshold()
      const should = shouldShowErrorModal(config, collected, threshold, options.force === true)
      if (should) show(config)
      return should
    },
    reset() {
      collected = 0
    },
    count() {
      return collected
    },
  }
}
