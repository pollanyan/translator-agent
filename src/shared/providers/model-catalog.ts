/**
 * 模型目录校验（纯函数，无 zod 依赖）。
 *
 * 拆分原因：options 页只需校验逻辑，不需要 zod 运行时。
 *
 * 证据：SPEC §4.1 —— **模型 ID 不能为空，错误定位到具体条目，
 *       格式 `模型 N: 模型 ID 不能为空。`**
 */

/** 模型目录项的最小形状。 */
export interface ModelCatalogItem {
  modelId: string
}

/**
 * 校验模型目录，返回带条目定位的错误。
 */
export function validateModelCatalog(
  models: readonly ModelCatalogItem[],
): { ok: boolean; errors: string[] } {
  const errors: string[] = []
  models.forEach((model, index) => {
    if (!model.modelId || !model.modelId.trim()) {
      errors.push(`模型 ${index + 1}: 模型 ID 不能为空。`)
    }
  })
  return { ok: errors.length === 0, errors }
}
