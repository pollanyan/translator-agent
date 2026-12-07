/**
 * 页内内联错误元素 —— 原版 `Uye()` 的对应实现
 * （`content_main/entry.js`，`immersive-translate-error`）。
 *
 * ## 原版结构（逐字取证）
 *
 * ```js
 * function Uye(e, t, n) {
 *   let r = Jnt(e, n)                         // 上报错误，拿到 message
 *   let a = ue('retryAllButton')              // tooltip
 *   let s = `${ue('errorTooltipTitle')}: ${o}`
 *   let l = ue('error.retry')                 // 「重试」
 *   let u = ue('error.reason')                // 「错误原因」
 *   Jn(m('a', { href: 'javascript:void(0)' }, [
 *     m('font', { class: 'immersive-translate-error imt-notranslate notranslate' }, [
 *       m('font', { class: 'immersive-translate-error-wrapper' }, [
 *         m('font', {                                  // 重试按钮
 *           class: 'immersive-translate-clickable-button notranslate',
 *           style: 'display:flex;flex-direction:row;align-items:center;',
 *           title: a,
 *           onClick: () => sendMessage(
 *             { type:'content', topFrame:true, forwardToSubFrames:true },
 *             'retryFailedParagraphs'),
 *           children: [ m('svg', {…重试图标…}), …l ],
 *         }),
 *         m('font', { class: '…help-button notranslate' }, […u]),   // 错误原因
 *       ]),
 *     ]),
 *   ]), placement)
 * }
 * ```
 *
 * 文案真值（`locales/zh-CN.json`）：
 * - `errorTooltipTitle` = 点击查看错误原因
 * - `error.retry`       = 重试
 * - `error.reason`      = 错误原因
 *
 * ## 本实现的差异（登记 D-*）
 *
 * - 类名前缀 `imt-` 而非原版 `immersive-translate-`（品牌名红线）
 * - 用 `<span>` 承载（原版用 `<font>` —— 语义等同、样式更可控）
 * - 「错误原因」点击后展示纯文本说明（原版另开浮层）
 */

import { loadContentLocale, type LocaleMessages } from './locale-messages.ts'

export const INLINE_ERROR_TEXT = {
  tooltipTitle: '点击查看错误原因',
  retry: '重试',
  reason: '错误原因',
} as const

/** 键 → 原版 i18n 键。 */
const INLINE_I18N_KEYS: Record<keyof typeof INLINE_ERROR_TEXT, string> = {
  tooltipTitle: 'errorTooltipTitle',
  retry: 'error.retry',
  reason: 'error.reason',
}

/** 已载入的文案（空 ⇒ 用上面的中文回退）。 */
let messages: LocaleMessages = new Map()

/** 取一条文案（载入优先，回退中文）。 */
export function inlineText(key: keyof typeof INLINE_ERROR_TEXT): string {
  return messages.get(INLINE_I18N_KEYS[key]) ?? INLINE_ERROR_TEXT[key]
}

/** 按用户配置的界面语言载入内联错误文案（失败保持中文回退）。 */
export async function loadInlineErrorLocale(interfaceLanguage: string): Promise<void> {
  const loaded = await loadContentLocale(interfaceLanguage)
  if (loaded.size > 0) messages = loaded
}

export interface InlineErrorOptions {
  /** 错误原因（tooltip 与展开内容都用它）。 */
  message: string
  /** 点「重试」的回调（原版发 `retryFailedParagraphs`）。 */
  onRetry?: () => void
  /** 目标 document（测试注入）。 */
  doc?: Document
}

/**
 * 内联错误元素的类名 —— **必须与原版一致**，否则 `inject.css` 里的规则不命中。
 *
 * 原版 `Uye()` 的三层类（`content_main.js`）：
 *   `immersive-translate-error` > `immersive-translate-error-wrapper` > 按钮类
 * ⇒ `styles/inject.css` 的 `.immersive-translate-error-wrapper { … }` 依赖它。
 *
 * ⚠️ 此前本项目用自造前缀 `imt-error` 并写在 `style.cssText` 里，
 * 理由是「品牌名红线」—— **该理由不成立**：`immersive-translate-` 是本项目
 * **全局使用**的类名前缀（`TARGET_WRAPPER` / `TARGET_INNER` /
 * `LOADING_SPINNER_CLASS` …），SPEC 禁的是搬运品牌名 / 图标 / 会员文案，
 * 不含这个通用的 CSS 命名空间。后果是 `inject.css:456-471` 那三条
 * `.immersive-translate-error-wrapper` 规则**永不命中**。
 */
export const INLINE_ERROR_CLASS = 'immersive-translate-error'
/** 原版中间层容器类（`inject.css` 的定位/间距/字号规则挂在它上面）。 */
export const INLINE_ERROR_WRAPPER_CLASS = 'immersive-translate-error-wrapper'

/**
 * 创建一个内联错误元素（不插入 DOM，由调用方决定放哪）。
 *
 * 原版放在译文容器位置 —— 翻译失败时那里本该是译文。
 */
export function createInlineError(options: InlineErrorOptions): HTMLElement {
  const doc = options.doc ?? document
  const root = doc.createElement('span')
  root.className = `${INLINE_ERROR_CLASS} notranslate`
  root.setAttribute('data-imt-inline-error', '1')
  // 原版三层：`immersive-translate-error` > `immersive-translate-error-wrapper` > 按钮。
  // 中间层承载 `inject.css` 的定位 / 间距 / 字号规则（`margin: 0 12px`、
  // `[lang=zh-CN] .immersive-translate-error-wrapper { font-size: 0.75em }` 等）。
  const wrapper = doc.createElement('span')
  wrapper.className = INLINE_ERROR_WRAPPER_CLASS
  root.style.cssText = [
    'display:inline-flex',
    'align-items:center',
    'gap:8px',
    'padding:2px 8px',
    'border-radius:6px',
    'background:rgba(220,38,38,0.08)',
    'color:#dc2626',
    'font-size:13px',
    'line-height:1.6',
    'cursor:pointer',
    'user-select:none',
  ].join(';')

  const retry = doc.createElement('span')
  retry.className = 'immersive-translate-clickable-button notranslate'
  retry.style.cssText = 'display:inline-flex;align-items:center;gap:4px;'
  retry.title = options.message
  retry.setAttribute('role', 'button')
  retry.setAttribute('tabindex', '0')
  retry.textContent = inlineText('retry')
  const activateRetry = (): void => {
    options.onRetry?.()
  }
  retry.addEventListener('click', activateRetry)
  retry.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activateRetry()
    }
  })
  wrapper.appendChild(retry)

  const reason = doc.createElement('span')
  reason.className = 'immersive-translate-help-button notranslate'
  reason.style.cssText = 'opacity:.75;'
  reason.setAttribute('role', 'button')
  reason.setAttribute('tabindex', '0')
  reason.textContent = inlineText('reason')

  // 展开/收起错误原因（原版另开浮层；这里内联展开，语义相同、实现更轻）。
  const detail = doc.createElement('span')
  detail.className = 'immersive-translate-error-detail'
  detail.hidden = true
  detail.style.cssText = 'display:none;width:100%;margin-top:4px;opacity:.9;font-size:12px;'
  detail.textContent = options.message
  const toggle = (): void => {
    detail.hidden = !detail.hidden
    detail.style.display = detail.hidden ? 'none' : 'block'
    reason.setAttribute('aria-expanded', detail.hidden ? 'false' : 'true')
  }
  reason.addEventListener('click', toggle)
  reason.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle()
    }
  })
  wrapper.appendChild(reason)
  wrapper.appendChild(detail)
  root.appendChild(wrapper)

  root.title = `${inlineText('tooltipTitle')}: ${options.message}`
  return root
}
