/**
 * 内容脚本的 toast 通道（原版 `showToast` / `Je('showToast', …)`）。
 *
 * 原版证据：
 * - 调用点遍布内容脚本（`content_main/entry.js:20450` 的 `aiTranslated`、
 *   `:23445-23461` 的 `sameLang` / `usageLimit` 等）
 * - background 侧 `Ra({ id: <type>, msg: … })` 统一渲染
 *
 * ⚠️ 本项目此前的 `same-lang-toast.ts` 是**单一用途**实现（固定文案、固定 id），
 * 无法承载第二种提示。本文件把它泛化成通用通道，并保留 `showSameLangToast`
 * 作为薄封装（调用点不变）。
 *
 * 文案策略：SPEC 只要求中文界面，故文案由调用方给出中文串
 * （同语言提示沿用原版 `sameLangNoTranslate` 中文文案）。
 */

import { AGENT_MARK_ATTR } from '../shared/constants.ts'
import { markOwnNode } from './own-nodes.ts'

const TOAST_ID = 'imt-toast'
const TOAST_DURATION_MS = 4000

/** toast 类型（原版 `showToast` 的 `type` 字段）。 */
export type ToastKind =
  /** 同语言不译（原版 `type: 'sameLang'`）。 */
  | 'sameLang'
  /** 其他（保留扩展位；未实现的一律不发）。 */
  | 'generic'

export interface ToastOptions {
  /** 文案。`sameLang` 由 `showSameLangToast` 拼好传入。 */
  message: string
  /** 显示时长（毫秒），默认 4000（原版 toast 同量级）。 */
  durationMs?: number
  /** 目标 document（测试可注入）。 */
  doc?: Document
}

/** 不同 kind 的默认时长（原版未区分，这里统一 4000）。 */
const DURATION_BY_KIND: Record<ToastKind, number> = {
  sameLang: 4000,
  generic: 4000,
}

/**
 * 弹一条 toast（幂等：已存在则先移除旧的）。
 *
 * 纯 DOM 操作，无依赖；`document` 未就绪时静默忽略
 * （toast 是增强提示，不影响翻译主链路）。
 *
 * 定位与配色照原版 `showToast` 的观感：底部居中、深色圆角条、自动淡出。
 */
export function showToast(kind: ToastKind, options: ToastOptions): void {
  const doc = options.doc ?? document
  const duration = options.durationMs ?? DURATION_BY_KIND[kind] ?? TOAST_DURATION_MS
  try {
    const existing = doc.getElementById(TOAST_ID)
    if (existing) existing.remove()
    const el = doc.createElement('div')
    el.id = TOAST_ID
    // 通知条是我们自己插的 UI，必须排除出翻译扫描（否则 toast 会被再翻译一遍）。
    markOwnNode(el)
    el.setAttribute(AGENT_MARK_ATTR, '1')
    el.setAttribute('translate', 'no')
    el.setAttribute('data-imt-toast-kind', kind)
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    el.textContent = options.message
    el.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:32px',
      'transform:translateX(-50%)',
      'z-index:2147483647',
      'max-width:min(560px,calc(100vw - 32px))',
      'padding:12px 20px',
      'border-radius:8px',
      'background:rgba(17,24,39,0.92)',
      'color:#fff',
      'font-size:14px',
      'line-height:1.6',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 8px 24px rgba(0,0,0,0.28)',
      'pointer-events:none',
      'opacity:0',
      'transition:opacity .2s ease',
    ].join(';')
    ;(doc.body ?? doc.documentElement)?.appendChild(el)
    // 下一帧再淡入，保证 transition 生效
    requestAnimationFrame(() => {
      el.style.opacity = '1'
    })
    setTimeout(() => {
      el.style.opacity = '0'
      setTimeout(() => el.remove(), 250)
    }, duration)
  } catch {
    // document 未就绪 / 异常：静默忽略（toast 是增强提示，不影响翻译）
  }
}

/** 复刻原版 `sameLangNoTranslate` 文案（中文界面，SPEC 有意差异）。 */
export function sameLangToastMessage(sourceLanguage: string, targetLanguage: string): string {
  return `检测到的源语言为 ${sourceLanguage}，与当前目标语言 ${targetLanguage} 一致，页面可能没有需要翻译的内容。`
}

/**
 * 弹「同语言不译」toast（`showToast('sameLang')` 的薄封装，调用点无需改动）。
 *
 * 纯 DOM 操作，无依赖；`document` 未就绪时静默忽略。
 */
export function showSameLangToast(
  sourceLanguage: string,
  targetLanguage: string,
  doc: Document = document,
): void {
  showToast('sameLang', {
    message: sameLangToastMessage(sourceLanguage, targetLanguage),
    doc,
  })
}
