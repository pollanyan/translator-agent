/**
 * 错误弹窗 —— 原版 `hEe()`（`content_main/entry.js:88911`）的对应实现。
 *
 * ## 原版结构（逐字取证）
 *
 * ```js
 * function hEe(e, t = {}) {
 *   if (CW()) return false                     // 已有 root ⇒ 不重复开
 *   SW = Ybt(t.onClose)
 *   const n = `${brandId}-modal-root`, r = `${brandId}-modal`
 *   i = document.createElement('div')
 *   i.setAttribute('translate', 'no')
 *   i.className = `no-translate ${brandId}-error-modal-shadow-root`
 *   i.style.all = 'initial'
 *   i.style.zIndex = '2147483647'
 *   document.body.appendChild(i)
 *   const l = i.attachShadow({ mode: 'open' })   // ← Shadow DOM 隔离
 *   const u = document.createElement('style')
 *   u.textContent = getEnv()['input.css']        // ← 与页内注入同源
 *   l.appendChild(u)
 *   // 结构：div.{brand}-modal.notranslate > div.{brand}-modal-content.notranslate
 *   //   ├ span.{brand}-close ("×")
 *   //   ├ div.{brand}-modal-title
 *   //   ├ div.{brand}-modal-body
 *   //   └ div.{brand}-modal-footer
 *   p.onclick = () => PS('close_button')
 *   qk = (b) => { if (b.target === d) PS('overlay') }
 *   setTimeout(() => l.addEventListener('click', qk), 100)   // 防误触
 * }
 * ```
 *
 * ## 内容填充（`yEe()`，`entry.js:89069`）
 *
 * - title 默认 `networkError`（「翻译服务或网络出现问题」）
 * - body 默认 `unknownError`，**经 DOMPurify 消毒**后 `innerHTML`
 * - `action === 'retry'` ⇒ 按钮「重试全部错误段落」，点击发 `retryFailedParagraphs`
 *
 * ## 本实现的差异（有意，登记 D-*）
 *
 * - **类名前缀 `imt-`** 而非原版 `immersive-translate-`（CLAUDE.md 禁止搬运品牌名）
 * - 不注入 `getEnv()['input.css']`，改为内联最小样式（只服务这个弹窗）
 * - 只实现 `retry` 一个 action（其余 `login` / `upgrade` / `proServiceTrialLimit`
 *   属 SPEC §3.2 排除的会员/价格子系统）
 */

import { loadContentLocale, type LocaleMessages } from './locale-messages.ts'

const MODAL_ROOT_ID = 'imt-modal-root'

/**
 * 弹窗文案（原版 `locales/zh-CN.json` 的 `networkError` / `retryAllButton` 等）。
 *
 * ⚠️ 2026-12-06（F-263）：此前是**纯硬编码中文常量** ⇒ 界面语言切英文后，
 * 网页里的错误弹窗仍是中文。content script 是独立 bundle，读不到 options 页的
 * `i18n` 模块状态，但它能访问 `chrome.i18n.getUILanguage()` **和**
 * `_locales/<dir>/messages.json`。这里改为「异步载入一次、之后同步覆盖」。
 */
export const ERROR_MODAL_TEXT = {
  networkError: '翻译服务或网络出现问题',
  unknownError:
    '您当前所使用的翻译服务因网络连接或服务提供商的问题暂时无法访问。建议您尝试刷新页面或通过设置更换其他翻译服务。',
  retryAllButton: '重试全部错误段落',
  close: '×',
} as const

/** 键 → 原版 i18n 键（`locales/zh-CN.json`）。 */
const MODAL_I18N_KEYS: Record<keyof typeof ERROR_MODAL_TEXT, string> = {
  networkError: 'networkError',
  unknownError: 'unknownError',
  retryAllButton: 'retryAllButton',
  close: 'settingsV2.common.close',
}

/** 已载入的文案（空 ⇒ 用上面的中文回退）。 */
let messages: LocaleMessages = new Map()

/** 取一条文案（载入优先，回退中文）。 */
export function modalText(key: keyof typeof ERROR_MODAL_TEXT): string {
  return messages.get(MODAL_I18N_KEYS[key]) ?? ERROR_MODAL_TEXT[key]
}

/**
 * 按用户配置的界面语言载入弹窗文案。
 *
 * 失败时保持中文回退，行为与改动前一致。
 */
export async function loadErrorModalLocale(interfaceLanguage: string): Promise<void> {
  const loaded = await loadContentLocale(interfaceLanguage)
  if (loaded.size > 0) messages = loaded
}

export interface ErrorModalOptions {
  /** 标题（缺省 `networkError`）。 */
  title?: string
  /** 正文（纯文本，内部会转义）。 */
  message?: string
  /** 主按钮文案（缺省 `retryAllButton`）。 */
  actionLabel?: string
  /** 主按钮回调（缺省等于「重试全部错误段落」）。 */
  onAction?: () => void
  /** 关闭回调（`'close_button'` / `'overlay'` / `'primary_action'`）。 */
  onClose?: (reason: string) => void
  /** 目标 document（测试注入）。 */
  doc?: Document
}

/** 已有同名 modal root？ */
function hasModalRoot(doc: Document): boolean {
  return !!doc.getElementById(MODAL_ROOT_ID)
}

/** 关闭并移除弹窗（原版 `PS()`）。 */
export function closeErrorModal(doc: Document = document, reason = 'programmatic'): void {
  const root = doc.getElementById(MODAL_ROOT_ID)
  if (!root) return
  const notify = (root as HTMLElement & { __imtOnClose?: (r: string) => void }).__imtOnClose
  root.remove()
  notify?.(reason)
}

/** 转义纯文本 → 可安全塞进 innerHTML 的片段（替代原版的 DOMPurify）。 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 打开错误弹窗。已存在同名 root 时**不重复开**（原版 `CW()` 的判断）。
 *
 * @returns 是否真的打开了。
 */
export function showErrorModal(options: ErrorModalOptions = {}): boolean {
  const doc = options.doc ?? document
  if (hasModalRoot(doc)) return false
  if (!doc.body) return false

  const root = doc.createElement('div')
  root.id = MODAL_ROOT_ID
  root.setAttribute('translate', 'no')
  root.className = 'no-translate imt-error-modal-shadow-root'
  root.style.all = 'initial'
  root.style.zIndex = '2147483647'
  root.style.position = 'fixed'
  root.style.left = '0'
  root.style.top = '0'
  root.style.width = '100%'
  root.style.height = '100%'
  doc.body.appendChild(root)
  ;(root as HTMLElement & { __imtOnClose?: (r: string) => void }).__imtOnClose = options.onClose

  const shadow = root.attachShadow({ mode: 'open' })

  const style = doc.createElement('style')
  style.textContent = `
    :host { all: initial; }
    .imt-modal-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,.45);
      display: flex; align-items: center; justify-content: center;
      font-family: system-ui, -apple-system, sans-serif; z-index: 2147483647;
    }
    .imt-modal {
      position: relative; width: min(520px, calc(100vw - 48px));
      max-height: calc(100vh - 96px); overflow: auto;
      background: #fff; color: #111827; border-radius: 12px;
      box-shadow: 0 16px 48px rgba(0,0,0,.3); padding: 20px 24px 16px;
    }
    .imt-modal-close {
      position: absolute; top: 8px; right: 12px; border: 0; background: none;
      font-size: 20px; line-height: 1; color: #6b7280; cursor: pointer; padding: 4px;
    }
    .imt-modal-title { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
    .imt-modal-body { margin: 0 0 16px; font-size: 14px; line-height: 1.6; word-break: break-all; }
    .imt-modal-footer { display: flex; justify-content: flex-end; gap: 8px; }
    .imt-modal-action {
      min-width: 64px; min-height: 40px; padding: 8px 12px; font-size: 14px;
      line-height: 21px; border-radius: 8px; border: 1px solid #d1d5db;
      background: #2563eb; color: #fff; cursor: pointer;
    }
    .imt-modal-action:hover { background: #1d4ed8; }
  `
  shadow.appendChild(style)

  const overlay = doc.createElement('div')
  overlay.className = 'imt-modal-overlay'
  const modal = doc.createElement('div')
  modal.className = 'imt-modal'
  overlay.appendChild(modal)

  const closeBtn = doc.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'imt-modal-close'
  closeBtn.textContent = ERROR_MODAL_TEXT.close
  // ⚠️ 2026-12-06（F-266）：`aria-label` 也走 i18n（屏幕阅读器会读）。
  closeBtn.setAttribute('aria-label', modalText('close'))
  closeBtn.addEventListener('click', () => closeErrorModal(doc, 'close_button'))
  modal.appendChild(closeBtn)

  const title = doc.createElement('div')
  title.className = 'imt-modal-title'
  title.textContent = options.title ?? ERROR_MODAL_TEXT.networkError
  modal.appendChild(title)

  const body = doc.createElement('div')
  body.className = 'imt-modal-body'
  // 原版用 DOMPurify 后 `innerHTML`（保留 `<a target>`）。这里只接受**纯文本**，
  // 转义后再插入 —— 效果等价（不执行任何脚本/标签），且不引入依赖。
  body.innerHTML = `<div style="word-break: break-all;">${escapeHtml(
    options.message ?? ERROR_MODAL_TEXT.unknownError,
  )}</div>`
  modal.appendChild(body)

  const footer = doc.createElement('div')
  footer.className = 'imt-modal-footer'
  const action = doc.createElement('button')
  action.type = 'button'
  action.className = 'imt-modal-action'
  action.textContent = options.actionLabel ?? ERROR_MODAL_TEXT.retryAllButton
  action.addEventListener('click', () => {
    options.onAction?.()
    closeErrorModal(doc, 'primary_action')
  })
  footer.appendChild(action)
  modal.appendChild(footer)

  // 点遮罩关闭。原版 `setTimeout(..., 100)` 后才挂监听（防误触）。
  const onOverlay = (event: Event): void => {
    if (event.target === overlay) closeErrorModal(doc, 'overlay')
  }
  setTimeout(() => shadow.addEventListener('click', onOverlay), 100)

  shadow.appendChild(overlay)
  return true
}
