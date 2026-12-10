/**
 * schema 汇总出口。
 *
 * SPEC §5.3：schema 统一放在 `src/shared/schema/`，
 * 是配置的**单一事实来源**，用 `z.infer` 反推 TypeScript 类型。
 */

export * from './service-definition.ts'
export * from './user-settings.ts'
export * from './ai-common-settings.ts'
export * from './ai-assistant.ts'
export * from './provider-catalog.ts'
export * from './custom-provider.ts'
export * from './site-rules.ts'
export * from './translate-response.ts'
