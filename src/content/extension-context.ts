/**
 * 扩展上下文失效（Extension context invalidated）的统一处理。
 *
 * 场景：扩展重新加载 / 更新后，旧页面里的 content script 仍然存活，
 * 但它的 `chrome.runtime` 已被浏览器作废。此时再调用 `sendMessage` 会抛
 * `Error: Extension context invalidated.`。
 *
 * 原版行为（`popup.js:4442 handleContextInvalidatedError`）：
 * 弹窗标题为空、正文「插件上下文失效请刷新页面重试」、主按钮「刷新页面」。
 * 这里在 content 侧复用同一套错误弹窗，并先卸载旧监听，避免继续产生噪音。
 */

import { showErrorModal } from './error-modal.ts'
import { contentText } from './locale-messages.ts'

const INVALIDATED_PATTERN = /Extension context invalidated|context invalidated/i

/** 判断异常是否属于扩展上下文失效。 */
export function isExtensionContextInvalidatedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return INVALIDATED_PATTERN.test(message)
}

/** 当前 content script 的扩展上下文是否仍可用。 */
export function isExtensionContextAlive(): boolean {
  try {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id)
  } catch {
    return false
  }
}

let invalidatedHandled = false
let invalidatedCleanup: (() => void) | null = null

/** 注册上下文失效时的清理动作（卸载 DOM 监听 / 消息监听）。 */
export function setExtensionContextInvalidatedCleanup(cleanup: () => void): void {
  invalidatedCleanup = cleanup
}

/**
 * 处理上下文失效：幂等；卸载旧监听并弹出「刷新页面」提示。
 *
 * @returns 是否本次调用触发了处理（已处理过返回 false）
 */
export function handleExtensionContextInvalidated(doc?: Document): boolean {
  if (invalidatedHandled) return false
  invalidatedHandled = true
  try {
    invalidatedCleanup?.()
  } catch {
    // 清理失败不影响提示
  }
  invalidatedCleanup = null
  // 调用方可能在页面/单测环境已销毁后（例如异步初始化收尾）才进入这里：
  // 不能在默认参数位置直接求值 `document`（会抛 ReferenceError 变成
  // unhandledRejection），没有 document 时只清理、不弹窗。
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (!targetDoc) return true
  try {
    showErrorModal({
      doc: targetDoc,
      title: '',
      message: contentText('ui_dcb98b27', '插件上下文失效请刷新页面重试'),
      actionLabel: contentText('ui_5a5a7a89', '刷新页面'),
      onAction: () => {
        try {
          location.reload()
        } catch {
          // 单测 / 受限页面无法导航：忽略
        }
      },
    })
  } catch {
    // 弹窗失败（例如 document 不可用）时静默
  }
  return true
}

/** 单测用：重置模块级幂等状态。 */
export function resetExtensionContextInvalidatedState(): void {
  invalidatedHandled = false
  invalidatedCleanup = null
}
