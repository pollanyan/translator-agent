/**
 * AI 服务的**分语言提示词**选取（原版 `F3()`，逐字复刻）。
 *
 * 证据（原版 `background.js`）：
 * ```js
 * function F3(e, t, r) {          // e = 服务配置, t = langOverrides, r = 语言上下文
 *   let n = { ...e },
 *       a = s => {                 // 合并一条覆盖项
 *         let u = n.aiBatch;
 *         n = { ...n, ...s };
 *         if (isObject(u) && isObject(s.aiBatch)) n.aiBatch = { ...u, ...s.aiBatch };
 *       },
 *       i = new Map();
 *   (t || []).forEach(s => i.set(s.id, s));
 *   for (let s of i.keys()) {
 *     let [u, c] = s.split("2");   // id = `${源语言}2${目标语言}`
 *     if (["auto", r.sourceLanguage].includes(u) && ["auto", r.targetLanguage].includes(c)) {
 *       let l = i.get(s);
 *       if (!l) continue;
 *       if (l.extends) { let g = i.get(l.extends); g && a(g) }   // 先合 extends
 *       a(l);                                                    // 再合自身
 *     }
 *   }
 *   ...
 *   return n;
 * }
 * ```
 *
 * ⇒ 命中规则：覆盖项 id 形如 `auto2zh-CN` / `en2zh-CN`，
 * `auto` 匹配任意语言；命中多条时**按表内顺序**依次合并（后者覆盖前者）。
 *
 * **为什么必须做**：实测（2026-11-22，真实 MiniMax + 原版插件抓包）——
 * 原版发给 MiniMax 的用户提示词是 **「翻译为简体中文：」**（`auto2zh-CN` 那条），
 * 而本项目此前恒用通用提示词「Translate to {{to}}:」⇒ 请求体与原版不一致。
 */

import { AI_LANG_OVERRIDES, type AiLangOverride } from './ai-lang-overrides-data.ts'

/** 语言上下文（原版 `F3()` 的第三个参数 `r`）。 */
export interface AiLangContext {
  /** 源语言（`'auto'` = 自动检测）。 */
  sourceLanguage: string
  /** 目标语言。 */
  targetLanguage: string
}

/** 命中的覆盖项合并结果（只取本项目用到的提示词字段）。 */
export interface AiLangPrompts {
  /** 批量任务的系统提示词。 */
  taskSystemPrompt?: string
  /** 批量任务的用户提示词。 */
  userPrompt?: string
  /** 非批量路径的系统提示词。 */
  systemPrompt?: string
  /** 非批量路径的用户提示词。 */
  prompt?: string
}

/**
 * 找出命中的覆盖项并按原版顺序合并（原版 `F3()` 的合并语义）。
 *
 * @param overrides 覆盖项表（默认原版 `ai` 服务那张）。
 */
export function resolveAiLangPrompts(
  context: AiLangContext,
  overrides: readonly AiLangOverride[] = AI_LANG_OVERRIDES,
): AiLangPrompts | null {
  const byId = new Map(overrides.map((entry) => [entry.id, entry]))
  const merged: AiLangPrompts = {}
  let hit = false
  for (const entry of overrides) {
    const [source, target] = entry.id.split('2')
    if (!source || !target) continue
    if (source !== 'auto' && source !== context.sourceLanguage) continue
    if (target !== 'auto' && target !== context.targetLanguage) continue
    hit = true
    // 原版：先合 `extends` 指向的覆盖项，再合自身。
    const parent = entry.extends ? byId.get(entry.extends) : undefined
    if (parent) Object.assign(merged, pick(parent))
    Object.assign(merged, pick(entry))
  }
  return hit ? merged : null
}

function pick(entry: AiLangOverride): AiLangPrompts {
  return {
    taskSystemPrompt: entry.taskSystemPrompt,
    userPrompt: entry.userPrompt,
    systemPrompt: entry.systemPrompt,
    prompt: entry.prompt,
  }
}

/**
 * 把命中的分语言覆盖项**套进服务配置**（原版 `F3()` 的作用）。
 *
 * 原版语义（`F3(e, t, r)`）：
 * - 命中的覆盖项按**表内顺序**依次合并（后者覆盖前者）；
 * - 每条覆盖项先合它的 `extends`、再合自身；
 * - 合并 `aiBatch` 时是**浅合并**（`{...原, ...覆盖}`）⇒ 覆盖项的
 *   `aiBatch.taskSystemPrompt` / `aiBatch.userPrompt` **覆盖**服务级的。
 *
 * ⚠️ **与原版一致的后果**：命中覆盖项时，**用户自己在 options 里改的
 * 「系统提示词 / 用户提示词」会被覆盖**（原版同样如此 —— 它的 options 也
 * 显示服务级的通用提示词，而实际生效的是覆盖项那条）。
 * 没有覆盖项的目标语言（如 de）才用用户/出厂的提示词。
 */
export function applyLangOverrides<T extends Record<string, unknown>>(
  config: T,
  context: AiLangContext,
  overrides: readonly AiLangOverride[] = AI_LANG_OVERRIDES,
): T {
  const prompts = resolveAiLangPrompts(context, overrides)
  if (!prompts) return config
  const next: Record<string, unknown> = { ...config }
  if (prompts.systemPrompt !== undefined) next.systemPrompt = prompts.systemPrompt
  if (prompts.prompt !== undefined) next.prompt = prompts.prompt
  const aiBatch = config.aiBatch
  if (aiBatch && typeof aiBatch === 'object' && !Array.isArray(aiBatch)) {
    const batch = { ...(aiBatch as Record<string, unknown>) }
    if (prompts.taskSystemPrompt !== undefined) batch.taskSystemPrompt = prompts.taskSystemPrompt
    if (prompts.userPrompt !== undefined) batch.userPrompt = prompts.userPrompt
    next.aiBatch = batch
  }
  return next as T
}
