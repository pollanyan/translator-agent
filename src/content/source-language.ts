/**
 * 源语言判定。
 *
 * 证据：recovery/wakaru-unpack/content_main/entry.js:2951-2980（`Rs`）
 *       recovery/wakaru-unpack/content_main/qn.js:391-405（`Tt` 本地检测、
 *       `detectLanguageRemotely` 直接返回 "auto"）
 * 口径：docs/DESIGN.md §3.2（候选选择）、§3.3（决策顺序）、§3.4（同语言判断）。
 *
 * 为什么要做：引擎的**源语言**会影响它的输出 —— 源语言传 `auto` 时
 * Google 的响应形状会变（多出检测到的语言那一项），批次里的译文会与段落
 * 错位；原版始终发**检测出来的具体语言**。
 */

/** 页面声明的语言（`<html lang>`）。原版 `xr()`。 */
export function pageLanguage(doc: Document): string {
  const lang = doc.documentElement?.getAttribute('lang') ?? ''
  const value = lang.trim().toLowerCase()
  return value && value !== 'auto' ? value : 'auto'
}

/** Chrome 内置的语言检测模型（原版的 `google-model` 候选）。 */
interface LanguageDetectorLike {
  detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]>
}

let detectorPromise: Promise<LanguageDetectorLike | null> | null = null

async function getDetector(): Promise<LanguageDetectorLike | null> {
  const ctor = (globalThis as { LanguageDetector?: new () => LanguageDetectorLike })
    .LanguageDetector
  if (!ctor) return null
  if (!detectorPromise) {
    detectorPromise = (async () => {
      try {
        return new ctor()
      } catch {
        return null
      }
    })()
  }
  return detectorPromise
}

/**
 * 本地检测。
 *
 * 原版 `Tt({ text, minLength: 2 })`；本项目用浏览器内置的
 * `LanguageDetector`（原版的 `google-model` 候选）。
 */
export async function detectLanguageLocally(text: string): Promise<string> {
  const sample = text.trim()
  if (sample.length < 2) return 'auto'
  const detector = await getDetector()
  if (!detector) return 'auto'
  try {
    const results = await detector.detect(sample.slice(0, 2000))
    const best = results?.[0]
    return best?.detectedLanguage ? best.detectedLanguage.toLowerCase() : 'auto'
  } catch {
    return 'auto'
  }
}

/**
 * 发送给引擎的源语言（DESIGN §3.3 的 `Rs`）。
 *
 * 1. 用户显式指定（非 `auto`）→ 直接采用
 * 2. 页面声明语言（非 `auto`）→ 采用
 * 3. 客户端本地检测 → 非 `auto` 则采用
 * 4. 兜底：`en`
 *
 * 原版第 4 步的**服务端检测**（`M0`）在本项目不实现：原版的基类
 * `detectLanguageRemotely` 本身就返回 `"auto"`（qn.js:397-399）。
 */
export async function resolveSourceLanguage(
  texts: string[],
  settings: { sourceLanguage?: string | null },
  doc: Document = document,
): Promise<string> {
  if (settings.sourceLanguage && settings.sourceLanguage !== 'auto') {
    return settings.sourceLanguage
  }
  const declared = pageLanguage(doc)
  if (declared !== 'auto') return declared
  const detected = await detectLanguageLocally(texts[0] ?? '')
  if (detected && detected !== 'auto') return detected
  return 'en'
}
