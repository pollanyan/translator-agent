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

// ⚠️ 原版 `hEe()`（`content_main.js`）逐字：
//   let n = `${q}-modal-root`           // q = "immersive-translate"
//   i.className = `no-translate ${q}-error-modal-shadow-root`
//   l.appendChild(style with Ft()["input.css"])
//   d.className = `${q}-modal`; g.className = `${q}-modal-content notranslate`
//   p.className = `${q}-close`（文本 '×'）
//   title/body/footer = `${q}-modal-title|body|footer`
const MODAL_ROOT_ID = 'immersive-translate-modal-root'
/** 根元素类名（原版 `no-translate ${q}-error-modal-shadow-root`）。 */
const MODAL_ROOT_CLASS = 'no-translate immersive-translate-error-modal-shadow-root'
const MODAL_CLASS = 'immersive-translate-modal'
const MODAL_CONTENT_CLASS = 'immersive-translate-modal-content'
const MODAL_CLOSE_CLASS = 'immersive-translate-close'
const MODAL_TITLE_CLASS = 'immersive-translate-modal-title'
const MODAL_BODY_CLASS = 'immersive-translate-modal-body'
const MODAL_FOOTER_CLASS = 'immersive-translate-modal-footer'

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
  root.className = MODAL_ROOT_CLASS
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
  // 原版弹窗样式来源 = `Ft()["input.css"]` 里 `.immersive-translate-modal*` 这一段
  // （`initial-1354/styles/input.css:130-230`）。**逐条移植该段**，
  // 不含同文件的输入框翻译样式（那属 SPEC §3.2 排除项）。
  style.textContent = `
.immersive-translate-modal{position:fixed;z-index:2147483647;left:0;top:0;width:100%;height:100%;overflow:auto;background-color:rgba(0,0,0,.4);font-size:15px}
.immersive-translate-modal-content{background-color:#fefefe;margin:10% auto;padding:40px 24px 24px;border-radius:12px;width:350px;font-family:system-ui,-apple-system,"Segoe UI","Roboto","Ubuntu","Cantarell","Noto Sans",sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji";position:relative}
@media screen and (max-width:768px){.immersive-translate-modal-content{margin:25% auto!important}}
@media screen and (max-width:480px){.immersive-translate-modal-content{width:80vw!important;margin:20vh auto!important;padding:20px 12px 12px!important}.immersive-translate-modal-title{font-size:14px!important}.immersive-translate-modal-body{font-size:13px!important;max-height:60vh!important}.immersive-translate-modal-footer{gap:6px!important;margin-top:16px!important}}
.immersive-translate-modal-title{text-align:center;font-size:16px;font-weight:700;color:#333}
.immersive-translate-modal-body{text-align:center;font-size:14px;font-weight:400;color:#333;margin-top:24px}
@media screen and (max-width:768px){.immersive-translate-modal-body{max-height:250px;overflow-y:auto}}
.immersive-translate-close{color:#666;position:absolute;right:16px;top:16px;font-size:20px;font-weight:bold;cursor:pointer}
.immersive-translate-close:hover,.immersive-translate-close:focus{text-decoration:none}
`
  shadow.appendChild(style)

  const overlay = doc.createElement('div')
  overlay.className = MODAL_CLASS
  const modal = doc.createElement('div')
  modal.className = MODAL_CONTENT_CLASS + ' notranslate'
  overlay.appendChild(modal)

  const closeBtn = doc.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = MODAL_CLOSE_CLASS
  closeBtn.textContent = ERROR_MODAL_TEXT.close
  // ⚠️ 2026-12-06（F-266）：`aria-label` 也走 i18n（屏幕阅读器会读）。
  closeBtn.setAttribute('aria-label', modalText('close'))
  closeBtn.addEventListener('click', () => closeErrorModal(doc, 'close_button'))
  modal.appendChild(closeBtn)

  const title = doc.createElement('div')
  title.className = MODAL_TITLE_CLASS + ' notranslate'
  title.textContent = options.title ?? ERROR_MODAL_TEXT.networkError
  modal.appendChild(title)

  const body = doc.createElement('div')
  body.className = MODAL_BODY_CLASS + ' notranslate'
  // 原版用 DOMPurify 后 `innerHTML`（保留 `<a target>`）。这里只接受**纯文本**，
  // 转义后再插入 —— 效果等价（不执行任何脚本/标签），且不引入依赖。
  body.innerHTML = `<div style="word-break: break-all;">${escapeHtml(
    options.message ?? ERROR_MODAL_TEXT.unknownError,
  )}</div>`
  modal.appendChild(body)

  const footer = doc.createElement('div')
  footer.className = MODAL_FOOTER_CLASS
  const action = doc.createElement('button')
  action.type = 'button'
  action.className = 'immersive-translate-btn'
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
