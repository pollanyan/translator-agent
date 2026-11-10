/**
 * 极简内联 toast（复刻原版 `showToast` 的「同语言不译」提示）。
 *
 * 原版 `content_main.js` 的 `onSameLanguage` 回调：
 * ```js
 * onSameLanguage: () => { Ze("showToast", { type:"sameLang", sourceLanguage:r, targetLanguage:i, interfaceLanguage:o }) }
 * ```
 * background 侧 `Ra({ id:"sameLang", msg: te("sameLangNoTranslate", {sourceLanguage, targetLanguage}) })`。
 *
 * 本项目无完整 toast 通道（原版 toast 还覆盖 usageLimit / 术语同步 / 错误
 * 弹窗等，大多属 §3.2 排除的会员/术语子系统）。这里只复刻「同语言不译」
 * 这一条的可观察行为：一个绝对定位、自动消失的提示条。
 *
 * 文案（复刻原版 `locales.json` 的 `sameLangNoTranslate`）：
 *   zh-CN: "检测到的源语言为 {source}，与当前目标语言 {target} 一致，页面可能没有需要翻译的内容。"
 *   en:    "The detected source language, {source}, matches the current target language, {target}. This page may have no content that needs translating."
 */

const TOAST_ID = 'imt-same-lang-toast'
const TOAST_DURATION_MS = 4000

/** 复刻原版 `sameLangNoTranslate` 文案（中文界面，SPEC 有意差异）。 */
export function sameLangToastMessage(sourceLanguage: string, targetLanguage: string): string {
  return `检测到的源语言为 ${sourceLanguage}，与当前目标语言 ${targetLanguage} 一致，页面可能没有需要翻译的内容。`
}

/**
 * 弹「同语言不译」toast（幂等：已存在则先移除旧的）。
 *
 * 纯 DOM 操作，无依赖；`document` 未就绪时静默忽略。
 */
export function showSameLangToast(
  sourceLanguage: string,
  targetLanguage: string,
  doc: Document = document,
): void {
  try {
    const existing = doc.getElementById(TOAST_ID)
    if (existing) existing.remove()
    const el = doc.createElement('div')
    el.id = TOAST_ID
    el.textContent = sameLangToastMessage(sourceLanguage, targetLanguage)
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
    }, TOAST_DURATION_MS)
  } catch {
    // document 未就绪 / 异常：静默忽略（toast 是增强提示，不影响翻译）
  }
}
