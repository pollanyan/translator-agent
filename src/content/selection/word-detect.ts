/**
 * 划词翻译的**单词 / 短语判定**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 核心判定 `u9()`（:3467-3481）：
 *   ```js
 *   function u9(e, t) {
 *     let { Segmenter } = Intl;
 *     if (!Segmenter) return false;
 *     let r = t.trim();
 *     if (!r) return false;
 *     let i = new Segmenter(e, { granularity: "word" });
 *     return Array.from(i.segment(r)).filter((a)=>a.isWordLike).length === 1;
 *   }
 *   ```
 *   ⇒ **不用字符数阈值**，而是用 `Intl.Segmenter` 分词，
 *   `isWordLike` 段数 **=== 1** 即判定为「单词」。
 * - 包装 `K2e()`（:42881-42883）：`u9(e, originalText.trim())`，
 *   `e` = **检测出的源语言**（不是固定英文）。
 * - 分支点（:43062-43095）：
 *   ```js
 *   if (translator.translationOptions.translationService === "bing-free" || !K2e(H, record.params.originalText)) {
 *     // ⇒ 普通翻译分支（只取译文）
 *   }
 *   // ⇒ 否则走 AI 词典分支（systemPrompt + JSON 输出）
 *   ```
 *   ⇒ **`bing-free` 服务永远走普通翻译**（无 AI 能力）。
 *
 * ⚠️ 原版另有一处判定 `IV()`（:44157-44159）把语言**硬编码为 `"en"`**：
 * ```js
 * function IV(originalText, source) { return source !== "screenshot_area" && !u9("en", originalText); }
 * ```
 * 它只决定 UI 用「双栏卡片」还是「单词卡片」，**不影响请求分支**。
 * 本项目统一用检测出的源语言（登记为有意差异，见 ALIGNMENT F-090）。
 */

/**
 * 判断文本是否是「单个单词」。
 *
 * 对齐原版 `u9()`（`entry.js:3467-3481`）。
 *
 * @param language 分词语言（检测出的源语言）。
 * @param text 待判定的文本。
 */
export function isSingleWord(language: string, text: string): boolean {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (!Segmenter) return false
  const trimmed = text.trim()
  if (!trimmed) return false
  try {
    const segmenter = new Segmenter(language, { granularity: 'word' })
    let wordLike = 0
    for (const segment of segmenter.segment(trimmed)) {
      if (segment.isWordLike) {
        wordLike += 1
        // 提前退出：只需要知道是否恰好一个词。
        if (wordLike > 1) return false
      }
    }
    return wordLike === 1
  } catch {
    // Intl.Segmenter 对未知语言会抛 RangeError ⇒ 退回「按空格分词」的粗判。
    const words = trimmed.split(/\s+/).filter(Boolean)
    return words.length === 1
  }
}
