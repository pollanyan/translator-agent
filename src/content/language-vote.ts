/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 原版 v1.34.4 `Tt()` 逐段语言判定的两个内核（逐字复刻）。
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
 * ✅ **已接线**（2026-11-24）：`language-final.ts` 的 `decideTtLanguage()` 调用本文件的
 * `voteDetectedLanguage()` 走完 `Tt()` 的最终判定链；
 * `language-detect.ts` 的组合器是主链入口（`content/index.ts` → `source-language.ts`）。
 * 接线前的三道门槛均已满足：① `tests/content/language-detect.test.ts` 的 519 条
 * golden 差分（`tNe` 重算一致率 ≥99%、分布逐码对齐）；② CLD 探针验证 `c[0]`
 * 逐条一致率 518/519 = 99.81%；③ 真浏览器 A/B 由快照矩阵（edge 16 组）复核。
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
