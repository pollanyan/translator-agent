/**
 * 划词默认翻译服务的统一读取口径。
 *
 * 三处入口共用同一份配置：
 * - 设置页「翻译服务 › 划词翻译」场景卡；
 * - 设置页「划词翻译 › 当前翻译服务」；
 * - 划词弹窗服务下拉。
 *
 * 顶层 `selectionTranslationService` 为主字段，同时镜像到
 * `generalRule["selectionTranslation.add"].service` 兼容既有逻辑；
 * 旧配置里只有 `.service` 时回退读取它。出厂默认是「免费划词翻译服务」。
 */
import { FREE_SELECTION_SERVICE_ID } from './constants.ts'

export function resolveSelectionServiceSetting(settings: unknown): string {
  const source =
    settings && typeof settings === 'object' ? (settings as Record<string, unknown>) : {}
  const hasTop = typeof source.selectionTranslationService === 'string'
  const top = hasTop ? (source.selectionTranslationService as string).trim() : ''
  const general =
    source.generalRule && typeof source.generalRule === 'object'
      ? (source.generalRule as Record<string, unknown>)
      : {}
  const readService = (value: unknown): string => {
    if (!value || typeof value !== 'object') return ''
    const service = (value as Record<string, unknown>).service
    return typeof service === 'string' ? service.trim() : ''
  }
  // 原版 `IPe`：规则里的 service（含显式 `inherit`）优先于顶层字段；
  // 设置页与弹窗现在会同步写两处，这里兼容旧数据不一致的情况。
  const ruleService = readService(general.selectionTranslation)
  const addService = readService(general['selectionTranslation.add'])
  const mergedRule = ruleService || addService
  if (mergedRule) return mergedRule
  if (hasTop) return top
  return FREE_SELECTION_SERVICE_ID
}

/**
 * 合并 `generalRule.selectionTranslation` 与 `selectionTranslation.add`
 * （原版 `.add` 浅覆盖语义），供设置页/popup 读取划词规则时统一使用。
 */
export function getEffectiveSelectionRuleSetting(settings: unknown): Record<string, unknown> {
  const source =
    settings && typeof settings === 'object' ? (settings as Record<string, unknown>) : {}
  const general =
    source.generalRule && typeof source.generalRule === 'object'
      ? (source.generalRule as Record<string, unknown>)
      : {}
  const base =
    general.selectionTranslation && typeof general.selectionTranslation === 'object'
      ? (general.selectionTranslation as Record<string, unknown>)
      : {}
  const add =
    general['selectionTranslation.add'] && typeof general['selectionTranslation.add'] === 'object'
      ? (general['selectionTranslation.add'] as Record<string, unknown>)
      : {}
  if (Object.keys(add).length === 0) return { ...base }
  return {
    ...base,
    ...add,
    urlPattern: {
      ...((base.urlPattern as Record<string, unknown> | undefined) ?? {}),
      ...((add.urlPattern as Record<string, unknown> | undefined) ?? {}),
    },
    prompts: add.prompts ?? base.prompts,
  }
}
