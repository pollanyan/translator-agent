/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 原版 v1.34.4 `Tt()` 的**最终判定链**（逐字复刻 `content_main/mK_2.js:8045-8122`）。
 *
 * 证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:8045`
 * （`Tt` 本体）、`content_main/yd.js:30`（`rG`）。
 *
 * 原版逐字（节选，顺序即执行顺序）：
 * ```js
 * let o = await yb("locale-chinese", i);   // o = 本地中文检测 m0()
 * let a = [o];
 * if (!e.ignorePageLang) { a.push(xr()); }  // a = [o, 页面语言]
 * let s = await yb("google-model", i);      // s = LanguageDetector 通道
 * if (s == "auto") {
 *   if (!Qe() && !ln()) {
 *     let u = await yb("background", i);    // u = chrome.i18n.detectLanguage
 *     a.unshift(u);                         // a = [background, o, 页面语言]
 *     if (e.addJsLangDetect) { let c = await yb("js-lib", i); a.push(c); }
 *   } else { let u = await yb("js-lib", i); a.unshift(u); }
 * } else { a.unshift(s); }
 * if (a[0]?.startsWith("zh") && o?.startsWith("zh")) { a.unshift(o); }   // 中文二次加权
 * let l = tNe(a, e.strictCheck || false, r);  // l = 投票结果
 * if (l === "auto" && e.serverDetect) {
 *   let c = (await D0([r], true))?.[0]?.lang || "auto";
 *   if (c !== "auto") { return c; }
 * }
 * if (l == "auto" && s != "auto") { return s; }
 * if (l.startsWith("zh") && !o.startsWith("zh")) { return "auto"; }
 * if (l == "auto") {
 *   if (e.chineseFirst && o.startsWith("zh")) { return o; }
 *   if (!e.translateService || !rG.includes(e.translateService)) { return "auto"; }
 *   return a[0];
 * }
 * return l;
 * ```
 *
 * 与 `language-vote.ts`（`eNe()` / `tNe()` 内核）、
 * `language-detect.ts`（`m0()` 本地中文检测 + `wr()` 归一化）合起来
 * 就是完整的 `Tt()`。
 *
 * ## 本项目的通道差异（**不是**行为差异，是「原版依赖的外部通道本项目没有」）
 * - `yb("google-model")`（`PX()`，浏览器 `LanguageDetector` API）：
 *   内容脚本隔离世界构造不了（Edge 155 实测 `Illegal constructor`），
 *   原版在本机同样恒为 `'auto'`（`PX()` catch ⇒ `'auto'` 且 `cC` 恒 false）
 *   ⇒ 两侧的 `s` 都是 `'auto'`，候选数组都走 `background` 分支。
 *   参数保留在链里，位置与顺序照抄。
 * - `yb("background")`（`chrome.i18n.detectLanguage`）：**已接线**，
 *   见 `src/content/source-language.ts`（含「送 SW 的文本是 `eNe()` 后的
 *   `r`」这条原版口径）。
 * - `D0()` 服务端兜底：依赖原厂服务器（`mK_2.js:7638` 的 `zX()` POST 到
 *   `YRe()`），本项目无该服务 ⇒ 链中保留分支与注入点，主链不启用
 *   （原版主链 `s2()` 也没传 `serverDetect`，见 `content_main/entry.js:24102`）。
 * - `rG`（`yd.js:30`）= `["caiyun", "cai"]`：本项目无这两个引擎 ⇒
 *   `l == "auto"` 时恒返回 `"auto"`（与原版对其它引擎的行为一致）。
 */

import { voteDetectedLanguage } from './language-vote.ts'

/**
 * 原版 `rG`（`content_main/yd.js:30`）：
 * 只有这两个引擎在 `l == "auto"` 时允许返回候选数组首项，其余引擎返回 `"auto"`。
 */
export const AUTO_FALLBACK_SERVICES: readonly string[] = ['caiyun', 'cai']

/** `Tt()` 最终判定链的入参（字段名对应原版 `e` 的各分支开关）。 */
export interface TtDecisionInput {
  /** `eNe()` 处理后的文本 `r`（`tNe()` 的第三参数，只用到 `.length > 20`）。 */
  cleanText: string
  /** 候选数组 `a`（顺序敏感：平票时先插入者赢）。 */
  candidates: readonly string[]
  /** `yb("locale-chinese")` 的结果 `o`（本地中文检测 `m0()`）。 */
  localeChinese: string
  /** `yb("google-model")` 的结果 `s`；本项目无该通道 ⇒ 恒 `'auto'`。 */
  googleModel?: string
  /** 原版 `e.strictCheck || false`。 */
  strictCheck?: boolean
  /** 原版 `e.chineseFirst`（原版是 `Tt()` 的入参，不是用户配置项）。 */
  chineseFirst?: boolean
  /** 原版 `e.serverDetect`（主链 `s2()` 未传 ⇒ false）。 */
  serverDetect?: boolean
  /** 原版 `e.translateService`（主链传 `settings.translationService`）。 */
  translateService?: string | null
  /** 原版 `D0()` 的服务端兜底结果（主链未启用 ⇒ null）。 */
  serverDetected?: string | null
}

/**
 * 复刻原版的**中文二次加权**：
 * `if (a[0]?.startsWith("zh") && o?.startsWith("zh")) { a.unshift(o); }`
 *
 * 即「首候选已是中文、且本地中文检测也认中文」时，把 `o` 再插到最前面
 * （`o` 因此被计两票）。这会改变平票结果（原版 `tNe()` 是严格 `>`，
 * 先插入者赢），不可省略。
 */
export function buildTtCandidates(
  baseCandidates: readonly string[],
  localeChinese: string,
): string[] {
  const candidates = [...baseCandidates]
  if (candidates[0]?.startsWith('zh') && localeChinese?.startsWith('zh')) {
    candidates.unshift(localeChinese)
  }
  return candidates
}

/**
 * 复刻原版 `Tt()` 的最终判定链（投票之后的全部判定）。
 *
 * @returns 最终源语言码（`languageByLocal`）
 */
export function decideTtLanguage(input: TtDecisionInput): string {
  const {
    cleanText,
    candidates,
    localeChinese,
    googleModel = 'auto',
    strictCheck = false,
    chineseFirst = false,
    serverDetect = false,
    translateService = null,
    serverDetected = null,
  } = input

  // `l = tNe(a, e.strictCheck || false, r)`
  const l = voteDetectedLanguage(candidates, strictCheck, cleanText)

  // §1 服务端兜底（主链未启用；保留分支与注入点）
  if (l === 'auto' && serverDetect && serverDetected && serverDetected !== 'auto') {
    return serverDetected
  }
  // §2 google-model 通道
  if (l === 'auto' && googleModel !== 'auto') return googleModel
  // §3 投票说是中文、但本地中文检测不认 ⇒ 回 auto
  if (l.startsWith('zh') && !localeChinese.startsWith('zh')) return 'auto'
  // §4 投票没结果
  if (l === 'auto') {
    if (chineseFirst && localeChinese.startsWith('zh')) return localeChinese
    if (!translateService || !AUTO_FALLBACK_SERVICES.includes(translateService)) {
      return 'auto'
    }
    return candidates[0] ?? 'auto'
  }
  return l
}
