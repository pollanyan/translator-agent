/**
 * content script 侧的 i18n 文案载入（F-263）。
 *
 * ## 为什么需要
 *
 * content script 是**独立 bundle**（esbuild 打成单文件），既读不到 options 页
 * `src/ui/i18n.ts` 的模块状态，也没有 DOM 可供 `applyI18n()` 扫描。
 * 但它在扩展上下文里，能访问 `chrome.runtime.getURL()` ⇒ 可以自行载入
 * `_locales/<dir>/messages.json`。
 *
 * 原版 content 侧同样有独立的 `ue(key)` 取词函数（读打包进 bundle 的
 * `locales`），行为等价。
 *
 * ## 用法
 *
 * ```ts
 * const messages = await loadContentLocale(settings.interfaceLanguage)
 * const text = messages['networkError'] ?? '翻译服务或网络出现问题'
 * ```
 *
 * 载入失败（语言包缺失 / 无扩展 API / 单测环境）返回空表 ⇒ 调用方按加入的
 * 中文回退值渲染，行为与改动前完全一致。
 */

/** `_locales/<dir>/messages.json` 的扁平淡化结果（键 → 文案）。 */
export type LocaleMessages = ReadonlyMap<string, string>

const EMPTY: LocaleMessages = new Map()

/** 进程内缓存（同一语言只请求一次）。 */
const cache = new Map<string, Promise<LocaleMessages>>()

/** 语言码 → `_locales/` 目录名（`zh-TW` → `zh_TW`）。 */
function localeDir(code: string): string {
  return code.replace(/-/g, '_')
}

/**
 * 载入指定界面语言的语言包。
 *
 * @param interfaceLanguage 配置里的 `interfaceLanguage`（如 `en` / `zh-TW`）。
 * @returns 键 → 文案；任何失败都返回空表（不抛错）。
 */
export function loadContentLocale(interfaceLanguage: string): Promise<LocaleMessages> {
  if (!interfaceLanguage) return Promise.resolve(EMPTY)
  const cached = cache.get(interfaceLanguage)
  if (cached) return cached
  const promise = (async (): Promise<LocaleMessages> => {
    const getUrl = typeof chrome !== 'undefined' ? chrome?.runtime?.getURL : undefined
    if (!getUrl) return EMPTY
    try {
      const url = getUrl(`_locales/${localeDir(interfaceLanguage)}/messages.json`)
      const pack = (await (await fetch(url)).json()) as Record<string, { message?: unknown }>
      const map = new Map<string, string>()
      for (const [key, entry] of Object.entries(pack)) {
        const text = entry?.message
        if (typeof text === 'string' && text) map.set(key, text)
      }
      return map
    } catch {
      return EMPTY
    }
  })()
  cache.set(interfaceLanguage, promise)
  return promise
}

/** 当前 content 侧文案表（划词弹窗、文章术语卡片、内容脚本提示共用）。 */
let activeMessages: LocaleMessages = EMPTY
let activeLocaleCode = ''

/** 仅测试用：清空缓存。 */
export function resetContentLocaleCache(): void {
  cache.clear()
  activeMessages = EMPTY
  activeLocaleCode = ''
}

/** 把配置/浏览器语言码规范到 `_locales/` 下存在的目录名。 */
export function resolveContentLocaleCode(interfaceLanguage?: string): string {
  let code = interfaceLanguage?.trim() ?? ''
  if (!code) {
    try {
      code =
        (
          globalThis as { chrome?: { i18n?: { getUILanguage?: () => string } } }
        ).chrome?.i18n?.getUILanguage?.() ?? ''
    } catch {
      code = ''
    }
  }
  if (!code) return ''
  if (code === 'zh-CN' || code === 'zh_CN') return 'zh_CN'
  if (code === 'zh-TW' || code === 'zh_TW') return 'zh_TW'
  if (code === 'zh-HK' || code === 'zh_HK') return 'zh_HK'
  if (code.startsWith('zh')) return code.includes('TW') || code.includes('HK') ? 'zh_TW' : 'zh_CN'
  if (code === 'pt-PT' || code === 'pt_PT') return 'pt_PT'
  if (code.startsWith('pt')) return 'pt_BR'
  return code.split('-')[0]
}

/** 按界面语言载入 content 文案表（同一语言只加载一次）。 */
export async function loadActiveContentLocale(interfaceLanguage?: string): Promise<void> {
  const code = resolveContentLocaleCode(interfaceLanguage)
  if (!code || code === activeLocaleCode) return
  const messages = await loadContentLocale(code)
  activeLocaleCode = code
  activeMessages = messages
}

/** 读取 content 文案（缺键/未载入时回退中文）。 */
export function contentText(key: string, fallback: string): string {
  return activeMessages.get(key) || fallback
}

/** 读取带 `{1}` 占位符的 content 文案并替换（兼容 `$1` 形态）。 */
export function contentTextWithArg(key: string, fallback: string, arg: string): string {
  return contentText(key, fallback).replace(/\{1\}|\$1/g, () => arg)
}
