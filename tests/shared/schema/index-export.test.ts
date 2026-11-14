/**
 * src/shared/schema/index.ts 单测。
 *
 * 目的：index.ts 只有 re-export，本身无逻辑，但必须被加载以进入覆盖率分母，
 * 并确认 7 个 schema 模块的符号确实从这里导出（防止漏 re-export）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import * as schema from '../../../src/shared/schema/index.ts'

const exports = schema as unknown as Record<string, unknown>

/** 逐模块挑出代表性符号，断言由 index.ts 重新导出。 */
const expectedByModule: Record<string, string[]> = {
  'service-definition.ts': [
    'placeholderDelimitersSchema',
    'googleServiceSchema',
    'bingServiceSchema',
    'deeplServiceSchema',
    'openaiServiceSchema',
    'claudeServiceSchema',
    'geminiServiceSchema',
    'serviceDefinitionSchema',
    'unknownServiceSchema',
    'serviceRegistrySchema',
    'parseServiceRegistry',
  ],
  'user-settings.ts': [
    'translationModeSchema',
    'translationPositionSchema',
    'generalRuleSchema',
    'cacheSettingsSchema',
    'userSettingsSchema',
    'parseUserSettings',
  ],
  'ai-common-settings.ts': [
    'AI_SYSTEM_PROMPT',
    'AI_MULTIPLE_SYSTEM_PROMPT',
    'AI_PROMPT',
    'AI_MULTIPLE_PROMPT',
    'AI_SUBTITLE_PROMPT',
    'aiBatchSettingsSchema',
    'aiCommonSettingsSchema',
    'DEFAULT_IGNORE_RES_REGEXS',
  ],
  'provider-catalog.ts': [
    'apiProtocolSchema',
    'providerRegionSchema',
    'providerCatalogEntrySchema',
    'providerCatalogSchema',
    'parseProviderCatalog',
    'BUILTIN_PROVIDER_CATALOG',
  ],
  'custom-provider.ts': [
    'modelCatalogEntrySchema',
    'customProviderSchema',
    'customProvidersSchema',
    'credentialSchema',
    'credentialsSchema',
    'deriveCredentialName',
    'parseCredentials',
    'parseCustomProviders',
    'validateModelCatalog',
  ],
  'site-rules.ts': [
    'siteRuleSchema',
    'siteRulesSchema',
    'CONSUMED_RULE_FIELDS',
    'parseMergeDirective',
    'BASELINE_VERSION',
    'versionToNumber',
    'mergeRule',
    'matchUrl',
    'hostOf',
    'selectMatchingRules',
    'toArray',
  ],
  'translate-response.ts': [
    'googleResponseSchema',
    'bingResponseSchema',
    'openAiResponseSchema',
    'anthropicResponseSchema',
    'parseGoogleResponse',
    'parseBingResponse',
    'parseOpenAiResponse',
    'parseAnthropicResponse',
  ],
}

describe('schema/index.ts · re-export 汇总出口', () => {
  it('导出了全部 7 个模块的代表性符号', () => {
    for (const [module, names] of Object.entries(expectedByModule)) {
      for (const name of names) {
        assert.notEqual(exports[name], undefined, `${module} 的 ${name} 应从 index.ts 导出`)
      }
    }
  })

  it('函数与 schema 的类型正确（可调用的运行时对象）', () => {
    assert.equal(typeof exports.parseServiceRegistry, 'function')
    assert.equal(typeof exports.parseProviderCatalog, 'function')
    assert.equal(typeof exports.parseUserSettings, 'function')
    assert.equal(typeof exports.parseGoogleResponse, 'function')
    assert.equal(typeof exports.mergeRule, 'function')
    assert.equal(typeof exports.validateModelCatalog, 'function')
    // zod schema 是带 safeParse 方法的对象
    const registrySchema = exports.serviceRegistrySchema as { safeParse: (v: unknown) => unknown }
    assert.equal(typeof registrySchema.safeParse, 'function')
  })

  it('re-export 的值可用（以 BUILTIN_PROVIDER_CATALOG 为例）', () => {
    assert.ok(Array.isArray(exports.BUILTIN_PROVIDER_CATALOG))
    assert.equal((exports.BUILTIN_PROVIDER_CATALOG as unknown[]).length, 7)
    assert.equal(exports.BASELINE_VERSION, '1.34.4')
  })
})
