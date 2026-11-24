/**
 * 「最近使用的语言」持久化。
 *
 * 复刻原版 Immersive Translate v1.34.4 的实现（原版两处 UI 各有一份**逐字相同**的副本）：
 *
 * - popup：`vY()`（`popup/popup.js:55262`）、`Z3()`（`:55272`）、`J3()`（`:55275`）、
 *   `_E()`（`:55198`）。
 * - 设置页：`Y7e()`（`options/entry.js:9890`）、`ml()`（`:9900`）、`Es()`（`:9903`）、
 *   `Y$()`（`:9826`）。
 *
 * 存储键（两处一致，`options/nn.js:19-23`）：
 * - `recentUsedLanguages` —— 无 scope 时的默认键（`_E(undefined)`）；
 * - `recentUsedSourceLanguages` / `recentUsedTargetLanguages` /
 *   `recentUsedInterfaceLanguages` —— 按 scope 分开的三个键。
 *
 * 语义（`vY()` 逐字）：`auto` / `placeholder` 直接返回原列表；否则把新语言置顶、
 * 去掉旧位置的同项、截断到 10 个。
 *
 * 用途：语言下拉的排序（`RE()` / `Xl()` 的 `d` 段 —— 见
 * `src/shared/languages.ts::orderLanguages`）。原版 popup 的源语言下拉**不传**
 * `recentLanguageLimit` ⇒ 不限条数（但存储本身封顶 10）；目标语言下拉传 5
 * （`popup/popup.js:83944`、`:36977`）。
 */

/** 原版存储键（`options/nn.js:19-23`，popup 与设置页共用同一套）。 */
export const RECENT_LANGUAGE_KEYS = {
  default: 'recentUsedLanguages',
  source: 'recentUsedSourceLanguages',
  target: 'recentUsedTargetLanguages',
  interface: 'recentUsedInterfaceLanguages',
} as const

export type RecentLanguageScope = keyof typeof RECENT_LANGUAGE_KEYS

/** 存储里每种 scope 保留的最大条数（原版 `vY(e, t, n = 10)`）。 */
export const RECENT_LANGUAGE_LIMIT = 10

/**
 * 把新语言置顶（复刻原版 `vY()` / `Y7e()`）。
 *
 * `auto` 与 `placeholder` 不是真实语言，原版对它们**不做任何改动**。
 */
export function promoteRecentLanguage(
  list: readonly string[],
  code: string,
  limit: number = RECENT_LANGUAGE_LIMIT,
): string[] {
  if (code === 'auto' || code === 'placeholder') return [...list]
  const rest = list.filter((item) => item !== code)
  return [code, ...rest].slice(0, limit)
}

function storageArea(): chrome.storage.LocalStorageArea | null {
  const api = (globalThis as { chrome?: typeof chrome }).chrome
  return api?.storage?.local ?? null
}

/** 读取最近使用列表（原版 `Z3()` / `ml()`：`local.get(key, [])`）。 */
export async function readRecentLanguages(
  scope: RecentLanguageScope = 'default',
): Promise<string[]> {
  const area = storageArea()
  if (!area) return []
  const key = RECENT_LANGUAGE_KEYS[scope]
  try {
    const result = (await area.get(key)) as Record<string, unknown>
    const value = result[key]
    if (!Array.isArray(value)) return []
    return value.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

/**
 * 记录一次语言选择（原版 `J3()` / `Es()`：读 → `vY()` → 写）。
 *
 * 写失败（无扩展存储权限等）不影响调用方，返回写后的列表内容。
 */
export async function rememberRecentLanguage(
  scope: RecentLanguageScope,
  code: string,
): Promise<string[]> {
  const area = storageArea()
  if (!area) return []
  const list = await readRecentLanguages(scope)
  const next = promoteRecentLanguage(list, code)
  try {
    await area.set({ [RECENT_LANGUAGE_KEYS[scope]]: next })
  } catch {
    return next
  }
  return next
}
