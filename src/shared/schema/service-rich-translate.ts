/**
 * **服务级「启用富文本翻译」覆盖**（原版 `translationServices.<id>.enableRichTranslate`）。
 *
 * ⚠️ **三态**（2026-12-12 · F-363 续）：原版**每个翻译模式各存一份**。
 *
 * 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 *
 * - 写入 `NDe()`（@4247526）：
 *   ```js
 *   let i = wSt(e.translationMode, n)   // wSt @4256829：模式 → 键名
 *   let o = {translationServices:{[t]:{[n]: r, [i]: r}}}   // ← 同时写两个键
 *   ```
 *   ⇒ 写一个值时**同时**写「基础键」与「当前模式专属键」。
 *
 * - 显示 `HDe()`（@4254326）：
 *   ```js
 *   t.translationMode == "dual" ? (n.dualEnableRichTranslate ?? n.enableRichTranslate)
 *                              : (n.translationEnableRichTranslate ?? n.enableRichTranslate)
 *   ```
 *   ⇒ **模式专属键优先，缺失才回落基础键**。
 *
 * - 判定 `Ap()`（@1613423，`content_main.js` 的 `jd()` @1862811 同构）：
 *   三态语义 —— 模式专属键为 `true` ⇒ 只看站点规则；为 `false` ⇒ 强制关；
 *   **缺失** ⇒ 回落基础键 `&&` 站点规则。
 *
 * ⇒ **不能压成一个布尔**：单键会丢掉另一模式已显式设过的值
 * （例：仅译文关 → 双语开 → 切回仅译文，原版仍为关）。
 *
 * ⚠️ **各键缺省 = 不覆盖**（用服务出厂值）—— 这是三态语义的关键：
 * 若把「缺失」写成 `false`，会覆盖掉出厂的 `dualEnableRichTranslate: false`
 * ⇒ 双语模式被误开。
 */

import { z } from 'zod'

/**
 * 兼容 v0.0.441 及更早的**布尔**存储形态。
 *
 * 旧版 `serviceRichTranslate` 的值是 `boolean`（例：`{ bing: false }`）；
 * v0.0.442 起改为三态对象。若不兼容，`parseUserSettings()` 会因 zod 校验失败
 * **整份回退出厂值**（F-311 的「配置读取异常」路径）⇒ 用户升级后全部设置
 * 看起来被重置。⇒ 读入时把 boolean 折叠成 `{enableRichTranslate: value}`。
 */
function upgradeLegacyBoolean(value: unknown): unknown {
  return typeof value === 'boolean' ? { enableRichTranslate: value } : value
}

/**
 * 单个服务的富文本翻译覆盖（三态）。
 *
 * 放 shared 的原因：UI（options 页读写）与 background（解析服务）都要用，
 * 而 UI **不能** import background 层（依赖单向，见 CLAUDE.md「架构」）。
 *
 * ⚠️ `z.preprocess` 只负责**旧布尔值**的迁移；新写入一律三态对象。
 */
export const serviceRichTranslateOverrideSchema = z.preprocess(
  upgradeLegacyBoolean,
  z.object({
    /** 基础值；缺省 = 用服务出厂值。 */
    enableRichTranslate: z.boolean().optional(),
    /** 双语模式专属值；缺省 = 回落基础值。 */
    dualEnableRichTranslate: z.boolean().optional(),
    /** 仅译文模式专属值；缺省 = 回落基础值。 */
    translationEnableRichTranslate: z.boolean().optional(),
  }),
)

/** 单个服务的富文本翻译覆盖（三态）。 */
export type ServiceRichTranslateOverride = z.infer<typeof serviceRichTranslateOverrideSchema>

/**
 * 模式专属键名（原版 `wSt()` @4256829）。
 *
 * ```js
 * function wSt(e,t){return e=="dual"&&t=="enableRichTranslate"?"dualEnableRichTranslate"
 *   :e=="translation"&&t=="enableRichTranslate"?"translationEnableRichTranslate":t}
 * ```
 */
export function richTranslateModeKey(
  mode: 'dual' | 'translation',
  name = 'enableRichTranslate',
): 'dualEnableRichTranslate' | 'translationEnableRichTranslate' | typeof name {
  if (name !== 'enableRichTranslate') return name
  return mode === 'dual' ? 'dualEnableRichTranslate' : 'translationEnableRichTranslate'
}

/**
 * 取「显示值」（对齐原版 `HDe()` @4254326）。
 *
 * 模式专属键优先 → 基础键 → 服务出厂值。
 */
export function readRichTranslateDisplayValue(
  override: ServiceRichTranslateOverride | undefined,
  mode: 'dual' | 'translation',
  fallback: boolean,
): boolean {
  if (!override) return fallback
  if (mode === 'dual') {
    return override.dualEnableRichTranslate ?? override.enableRichTranslate ?? fallback
  }
  return override.translationEnableRichTranslate ?? override.enableRichTranslate ?? fallback
}
