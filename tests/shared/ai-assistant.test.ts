/**
 * AI 专家解析 + 投影（v1.35.4 原版 `qk` / `rO` / `au` / `B6` / `Vk` / `Jf` / `KM`）。
 *
 * 证据：`recovery-v1.35.4-unpack/original-1354/` ——
 * - `background.js` `qk()` @993412：id 精确命中 → 站点 `matches` / `excludeMatches`
 *   → 语言对 `languageMatches`（`<源>2<目标>`，`auto` 匹配任意），取第一个。
 * - `content_main.js` `rO()` @1403943（同算法）、`au()` @1403131、`mWe()` @1465486。
 * - `background.js` `Vk()` @994631：投影白名单 16 键 + `aiBatch`（`gb`/`Jf` 合并）。
 * - `options_v2.js` `KM()` @989170 / `P7e()` @4325921：`aiAssistantIds` 维护 + `priority` 升序。
 *
 * 测试覆盖的是**消费者可见行为**：专家是否命中、命中后服务配置的提示词 /
 * 限额是否被覆盖、卸载后是否真的从列表与 id 清单里消失。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  resolveAssistantByRule,
  resolveAssistantForService,
} from '../../src/shared/assistant-resolve.ts'
import {
  applyAssistantToServiceConfig,
  mergeAssistantBatch,
  projectAssistantToServiceConfig,
} from '../../src/shared/assistant-projection.ts'
import {
  aiAssistantSchema,
  mergeAssistantLists,
  sortAssistantsByPriority,
  syncAssistantIds,
  type AiAssistant,
} from '../../src/shared/schema/ai-assistant.ts'

const ctx = {
  url: 'https://en.wikipedia.org/wiki/Translation',
  sourceLanguage: 'en',
  targetLanguage: 'zh-CN',
  translationService: 'openai',
}

function expert(overrides: Partial<AiAssistant> & { id: string }): AiAssistant {
  return aiAssistantSchema.parse(overrides)
}

describe('resolveAssistantByRule（原版 qk / rO）', () => {
  it('`common` ⇒ 不启用（null）', () => {
    assert.equal(resolveAssistantByRule(ctx, [expert({ id: 'a' })], 'common'), null)
  })

  it('空 `assistantId` ⇒ 不启用（null）', () => {
    assert.equal(resolveAssistantByRule(ctx, [expert({ id: 'a' })], undefined), null)
  })

  it('id 精确命中优先于站点规则', () => {
    const byId = expert({ id: 'exact', name: '精确' })
    const bySite = expert({ id: 'other', matches: ['*.wikipedia.org'] })
    assert.equal(resolveAssistantByRule(ctx, [bySite, byId], 'exact')?.id, 'exact')
  })

  it('站点 `matches` 命中 + `excludeMatches` 排除', () => {
    const list = [
      expert({ id: 'excluded', matches: ['*'], excludeMatches: ['*.wikipedia.org'] }),
      expert({ id: 'matched', matches: ['*.wikipedia.org'] }),
    ]
    assert.equal(resolveAssistantByRule(ctx, list, 'auto')?.id, 'matched')
  })

  it('`matches` 为空 ⇒ 不命中（原版 `ct(url, [])` 为 false）', () => {
    assert.equal(resolveAssistantByRule(ctx, [expert({ id: 'nope' })], 'auto'), null)
  })

  it('语言对 `en2zh-CN` 命中；`ja2zh-CN` 不命中', () => {
    const ja = expert({ id: 'ja', matches: ['*'], languageMatches: ['ja2zh-CN'] })
    const en = expert({ id: 'en', matches: ['*'], languageMatches: ['en2zh-CN'] })
    assert.equal(resolveAssistantByRule(ctx, [ja, en], 'auto')?.id, 'en')
  })

  it('`auto2zh-CN` 的 `auto` 匹配任意源语言', () => {
    const auto = expert({ id: 'auto', matches: ['*'], languageMatches: ['auto2zh-CN'] })
    assert.equal(resolveAssistantByRule(ctx, [auto], 'auto')?.id, 'auto')
  })

  it('`languageMatches` 缺省 ⇒ 不按语言过滤', () => {
    const anyLang = expert({ id: 'any', matches: ['*'] })
    assert.equal(resolveAssistantByRule(ctx, [anyLang], 'auto')?.id, 'any')
  })

  it('多条同时命中 ⇒ 取**第一个**（原版 `?.[0]`）', () => {
    const list = [expert({ id: 'first', matches: ['*'] }), expert({ id: 'second', matches: ['*'] })]
    assert.equal(resolveAssistantByRule(ctx, list, 'auto')?.id, 'first')
  })

  it('上游已解析且 `applyTranslationService` 一致 ⇒ 直接复用（不二次匹配）', () => {
    const pre = expert({ id: 'pre', applyTranslationService: 'openai' })
    // 列表里没有 `pre`，也没有能匹配的站点规则 ⇒ 没有短路就会返回 null。
    assert.equal(resolveAssistantByRule(ctx, [], 'auto', pre)?.id, 'pre')
  })
})

describe('resolveAssistantForService（原版 B6 开头）', () => {
  it('`fallbackAssistantId` 在 `assistantId=auto` 且规则未命中时生效', () => {
    const fb = expert({ id: 'fallback' })
    assert.equal(resolveAssistantForService(ctx, [fb], 'auto', 'fallback')?.id, 'fallback')
  })

  it('`assistantId` 非 `auto` ⇒ `fallbackAssistantId` 不生效', () => {
    const fb = expert({ id: 'fallback' })
    assert.equal(resolveAssistantForService(ctx, [fb], 'some-other', 'fallback'), null)
  })

  it('`fallbackAssistantId=common` ⇒ 不生效', () => {
    const fb = expert({ id: 'fallback' })
    assert.equal(resolveAssistantForService(ctx, [fb], 'auto', 'common'), null)
  })

  it('规则命中时优先于 `fallbackAssistantId`', () => {
    const rule = expert({ id: 'rule', matches: ['*'] })
    const fb = expert({ id: 'fallback' })
    assert.equal(resolveAssistantForService(ctx, [rule, fb], 'auto', 'fallback')?.id, 'rule')
  })
})

describe('projectAssistantToServiceConfig（原版 Vk 的 16 键白名单）', () => {
  it('只投影白名单键；`name` / `avatar` / `matches` 不进服务配置', () => {
    const projected = projectAssistantToServiceConfig(
      expert({
        id: 'a',
        name: '专家',
        avatar: 'https://example.com/a.png',
        matches: ['*'],
        systemPrompt: 'SYS',
        prompt: 'USER',
        temperature: 0.3,
        maxTextLengthPerRequest: 900,
      }),
      undefined,
    )
    assert.equal(projected.systemPrompt, 'SYS')
    assert.equal(projected.prompt, 'USER')
    assert.equal(projected.temperature, 0.3)
    assert.equal(projected.maxTextLengthPerRequest, 900)
    assert.equal('name' in projected, false)
    assert.equal('avatar' in projected, false)
    assert.equal('matches' in projected, false)
    assert.equal('id' in projected, false)
  })

  it('`null` / `undefined` 的键被删除（原版 `n[a] == null && delete n[a]`）', () => {
    const projected = projectAssistantToServiceConfig(
      expert({ id: 'a', systemPrompt: null, prompt: undefined, temperature: 0 }),
      undefined,
    )
    assert.equal('systemPrompt' in projected, false)
    assert.equal('prompt' in projected, false)
    assert.equal(projected.temperature, 0)
  })
})

describe('mergeAssistantBatch（原版 Jf / gb）', () => {
  it('专家级 `aiBatch` 覆盖服务级，模式取专家显式值', () => {
    const merged = mergeAssistantBatch(
      { aiBatch: { mode: 'custom', itemsPerRequest: 4 } },
      { mode: 'recommended', itemsPerRequest: 8, textLengthPerItem: 200 },
    )
    assert.equal(merged?.mode, 'custom')
    assert.equal(merged?.itemsPerRequest, 4)
    // 服务级未被专家覆盖的键保留。
    assert.equal(merged?.textLengthPerItem, 200)
  })

  it('专家无显式 mode + 带 `multiplePrompt` ⇒ `custom`（原版 `EJ`）', () => {
    assert.equal(
      mergeAssistantBatch({ multiplePrompt: 'X' }, { mode: 'recommended' })?.mode,
      'custom',
    )
    assert.equal(
      mergeAssistantBatch({ multipleSystemPrompt: 'X' }, { mode: 'recommended' })?.mode,
      'custom',
    )
  })

  it('专家无显式 mode + 无批量提示词 ⇒ 沿用服务级 mode', () => {
    assert.equal(mergeAssistantBatch({}, { mode: 'custom' })?.mode, 'custom')
  })

  it('服务级 `disabled` ⇒ `recommended`', () => {
    assert.equal(mergeAssistantBatch({}, { mode: 'disabled' })?.mode, 'recommended')
  })

  it('都没有 ⇒ `recommended`（原版兜底）', () => {
    assert.equal(mergeAssistantBatch({}, undefined)?.mode, 'recommended')
  })

  it('`recommended` 模式删除 `maxEstimatedTokensPerRequest`（原版 `delete s.maxEstimatedTokensPerRequest`）', () => {
    const merged = mergeAssistantBatch(
      {},
      { mode: 'recommended', maxEstimatedTokensPerRequest: 100 },
    )
    assert.equal('maxEstimatedTokensPerRequest' in (merged ?? {}), false)
  })

  it('`custom` 模式保留 `maxEstimatedTokensPerRequest`', () => {
    const merged = mergeAssistantBatch(
      { aiBatch: { mode: 'custom' } },
      { maxEstimatedTokensPerRequest: 100 },
    )
    assert.equal(merged?.maxEstimatedTokensPerRequest, 100)
  })
})

describe('applyAssistantToServiceConfig（原版 B6 中段）', () => {
  it('`env` 合并（服务级打底、专家级覆盖），其余键覆盖', () => {
    const next = applyAssistantToServiceConfig(
      { env: { a: '1', b: '2' }, systemPrompt: 'OLD', maxTokens: 1 },
      expert({ id: 'a', env: { b: 'B', c: '3' }, systemPrompt: 'NEW' }),
    )
    assert.deepEqual(next.env, { a: '1', b: 'B', c: '3' })
    assert.equal(next.systemPrompt, 'NEW')
    // 非投影键原样保留。
    assert.equal(next.maxTokens, 1)
  })

  it('不原地改入参', () => {
    const service = { systemPrompt: 'OLD' }
    applyAssistantToServiceConfig(service, expert({ id: 'a', systemPrompt: 'NEW' }))
    assert.equal(service.systemPrompt, 'OLD')
  })

  it('专家未声明的投影键 ⇒ 服务配置保持原值', () => {
    const service: Record<string, unknown> = { systemPrompt: 'KEEP', temperature: 0.7 }
    const next = applyAssistantToServiceConfig(service, expert({ id: 'a', prompt: 'P' }))
    assert.equal(next.systemPrompt, 'KEEP')
    assert.equal(next.temperature, 0.7)
    assert.equal(next.prompt, 'P')
  })
})

describe('mergeAssistantLists（原版 mWe）', () => {
  it('自定义项按 id 覆盖已安装项', () => {
    const merged = mergeAssistantLists(
      [expert({ id: 'a', name: '已安装' }), expert({ id: 'b' })],
      [expert({ id: 'a', name: '自定义' })],
    )
    assert.equal(merged.length, 2)
    assert.equal(merged.find((a) => a.id === 'a')?.name, '自定义')
  })

  it('自定义项 id 不在已安装列表 ⇒ 追加', () => {
    const merged = mergeAssistantLists([expert({ id: 'a' })], [expert({ id: 'c' })])
    assert.deepEqual(
      merged.map((a) => a.id),
      ['a', 'c'],
    )
  })
})

describe('syncAssistantIds（原版 KM）', () => {
  it('安装：现有 id ∪ 已安装列表的 id', () => {
    const ids = syncAssistantIds(['old'], [expert({ id: 'a' }), expert({ id: 'b' })])
    assert.deepEqual(ids.sort(), ['a', 'b', 'old'])
  })

  it('卸载：移除指定 id', () => {
    const ids = syncAssistantIds(['a', 'b'], [expert({ id: 'a' })], 'a')
    assert.deepEqual(ids.sort(), ['b'])
  })

  it('`undefined` 现有清单 ⇒ 视为空（原版 `e || []`）', () => {
    assert.deepEqual(syncAssistantIds(undefined, [expert({ id: 'a' })]), ['a'])
  })

  it('去重（Set 语义）', () => {
    const ids = syncAssistantIds(['a'], [expert({ id: 'a' })])
    assert.deepEqual(ids, ['a'])
  })
})

describe('sortAssistantsByPriority（原版 P7e 的 o.sort）', () => {
  it('`priority` 升序；缺省按 0', () => {
    const sorted = sortAssistantsByPriority([
      expert({ id: 'p5', priority: 5 }),
      expert({ id: 'none' }),
      expert({ id: 'p1', priority: 1 }),
    ])
    assert.deepEqual(
      sorted.map((a) => a.id),
      ['none', 'p1', 'p5'],
    )
  })

  it('不原地改入参', () => {
    const list = [expert({ id: 'p5', priority: 5 }), expert({ id: 'p1', priority: 1 })]
    sortAssistantsByPriority(list)
    assert.deepEqual(
      list.map((a) => a.id),
      ['p5', 'p1'],
    )
  })
})

describe('aiAssistantSchema（安装源 api/plugins/<id>.json 的形状）', () => {
  it('`id` 必需；未知字段保留（looseObject）', () => {
    const parsed = aiAssistantSchema.safeParse({ name: '无 id' })
    assert.equal(parsed.success, false)
    const ok = aiAssistantSchema.parse({ id: 'a', unknownField: 1 })
    assert.equal((ok as Record<string, unknown>).unknownField, 1)
  })

  it('投影键与匹配键都可解析', () => {
    const a = aiAssistantSchema.parse({
      id: 'a',
      env: { k: 'v' },
      systemPrompt: 'S',
      langOverrides: [{ id: 'auto2zh-CN' }],
      aiBatch: { mode: 'custom' },
      matches: ['*'],
      excludeMatches: [],
      languageMatches: ['en2zh-CN'],
      enableRenderHtmlTag: true,
      onlyTranslation: false,
    })
    assert.equal(a.systemPrompt, 'S')
    assert.deepEqual(a.matches, ['*'])
    assert.equal(a.enableRenderHtmlTag, true)
  })
})
