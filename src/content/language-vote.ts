/**
 * 原版 v1.34.4 `Tt()` 逐段语言判定的两个内核（**逐字复刻，尚未接线**）。
 *
 * 源码：`content_main.js`
 *   - `eNe()` @1322028：检测前把 markdown 链接 / 尖括号 URL / 裸 URL /
 *     mailto 去掉，压缩空白后 trim；返回值即 `tNe()` 的第三参数 `n`，
 *     也是 `yb("background")` 送给 SW 的语言检测文本。
 *   - `tNe()` @1323847：候选数组投票。
 *     ```js
 *     function tNe(e,t,n){
 *       let r={}; e.forEach(a=>{a&&a!="auto"&&(r[a]=(r[a]||0)+1)});
 *       let i=e[0],o=0;
 *       return Object.entries(r).forEach(([a,s])=>{s>o&&(i=a,o=s)}),
 *         Object.keys(r).length==1&&n.length>20||t||o>1?i:"auto"
 *     }
 *     ```
 *
 * 候选数组由 `Tt()` @1322324 构造（第三十七轮源码定案）：
 *   `c = [yb("background"), m0(eNe(text)), xr()]`
 *   = `[chrome.i18n.detectLanguage 结果, 本地中文检测, 页面语言]`。
 * 其中 `yb("background")` = SW `chrome.i18n.detectLanguage(text)`，
 * **`xG()` trigram 只属 `js-lib` 备用分支**，离线采集未触发
 * （`recovery-v1.34.4-functions/trigram/REPORT.md` §5.3 已证伪旧假设）。
 *
 * ⚠️ 只复刻内核，未接线：第三十五轮的逐段 `from` A/B 因
 * `guessLanguage()` 把短段兜底成 `en` 而回归并回退。重新接线前必须
 * ① 本文件的 golden 差分通过；② CLD 探针验证 `c[0]` 逐条一致率；
 * ③ 独立产物真浏览器 A/B 无回归。三者缺一不接。
 */

/** `eNe()`：检测文本预处理，逐字复刻 6 个 replace + trim。 */
export function stripDetectionLinks(text: string): string {
  return text
    .replace(/\[([^\]\n]+)\]\((?:[^()\\]|\\.|\([^()]*\))*\)/g, '$1')
    .replace(/<(?:https?:\/\/|www\.|mailto:)[^>\s]+>/gi, ' ')
    .replace(/\bmailto:[^\s<>"'`]+/gi, ' ')
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()
}

/**
 * `tNe()`：候选语言投票。
 *
 * @param candidates `Tt()` 的候选数组（顺序敏感：平票时先插入者赢）
 * @param strictCheck 原版 `e.strictCheck || false`
 * @param cleanText `eNe()` 处理后的文本；本函数只用到 `.length > 20`
 */
export function voteDetectedLanguage(
  candidates: readonly string[],
  strictCheck: boolean,
  cleanText: string,
): string {
  const votes: Record<string, number> = {}
  for (const candidate of candidates) {
    if (candidate && candidate !== 'auto') {
      votes[candidate] = (votes[candidate] ?? 0) + 1
    }
  }
  let pick = candidates[0] ?? 'auto'
  let max = 0
  for (const [lang, count] of Object.entries(votes)) {
    // 严格 `>`：平票时保留先插入 Object 的那个语言（与 JS 一致）。
    if (count > max) {
      pick = lang
      max = count
    }
  }
  const singleCandidate = Object.keys(votes).length === 1 && cleanText.length > 20
  return singleCandidate || strictCheck || max > 1 ? pick : 'auto'
}
