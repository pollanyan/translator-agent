/**
 * AI 专家解析 + 投影（v1.35.4 原版 `qk` / `rO` / `au` / `B6` / `Vk` / `Jf` / `KM`）。
 *
 * 证据：`recovery-v1.36.5-unpack/original-1365/` ——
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
  aiAssistantsMatchesSchema,
  applyAssistantMatches,
  applyAssistantMatchesPatch,
  applyAssistantMatchTokens,
  createCustomAssistant,
  diffAssistantMatches,
  isOnlyTranslation,
  mergeAssistantAiBatch,
  mergeAssistantLists,
  saveCustomAssistant,
  setOnlyTranslation,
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

describe('diffAssistantMatches（原版 E7e）', () => {
  it('新增 ⇒ `[+]x`；移除 ⇒ `[-]x`；`order` = 去重后的新值', () => {
    assert.deepEqual(diffAssistantMatches(['a', 'b'], ['b', 'c']), {
      matches: ['[-]a', '[+]c'],
      order: ['b', 'c'],
    })
  })

  it('trim + 去重 + 丢空串（原版 `new Set(t.map(trim).filter(Boolean))`）', () => {
    assert.deepEqual(diffAssistantMatches([], ['  a  ', 'a', '', '   ']), {
      matches: ['[+]a'],
      order: ['a'],
    })
  })

  it('无变化 ⇒ 空 `matches` + 保持顺序的 `order`', () => {
    assert.deepEqual(diffAssistantMatches(['a', 'b'], ['a', 'b']), {
      matches: [],
      order: ['a', 'b'],
    })
  })
})

describe('applyAssistantMatchTokens（原版 cA / MZ）', () => {
  it('`[+]x` 追加到末尾', () => {
    assert.deepEqual(applyAssistantMatchTokens(['a'], ['[+]b']), ['a', 'b'])
  })

  it('`[-]x` 移除**全部**同名项（原版用 `filter`）', () => {
    assert.deepEqual(applyAssistantMatchTokens(['a', 'b', 'a'], ['[-]a']), ['b'])
  })

  it('`[+]x` 且 `x` 已在列表 ⇒ 推入**带前缀的原始 token**（原版三元表达式落第三分支）', () => {
    assert.deepEqual(applyAssistantMatchTokens(['a'], ['[+]a']), ['a', '[+]a'])
  })

  it('无前缀 token：不存在则追加，已存在则跳过', () => {
    assert.deepEqual(applyAssistantMatchTokens(['a'], ['a', 'b']), ['a', 'b'])
  })

  it('按 token 顺序依次生效', () => {
    assert.deepEqual(applyAssistantMatchTokens(['a', 'b'], ['[-]a', '[+]c', '[-]b']), ['c'])
  })

  it('不原地改入参', () => {
    const base = ['a']
    applyAssistantMatchTokens(base, ['[+]b'])
    assert.deepEqual(base, ['a'])
  })
})

describe('applyAssistantMatches（原版 A7e = C7e(cA(...), order)）', () => {
  it('`order` 为空 / 缺省 ⇒ 只增删不重排', () => {
    assert.deepEqual(applyAssistantMatches(['b', 'a'], { matches: [], order: [] }), ['b', 'a'])
    assert.deepEqual(applyAssistantMatches(['b', 'a'], undefined), ['b', 'a'])
  })

  it('按 `order` 下标重排', () => {
    assert.deepEqual(
      applyAssistantMatches(['a', 'b', 'c'], { matches: [], order: ['c', 'a', 'b'] }),
      ['c', 'a', 'b'],
    )
  })

  it('`order` 里没有的项保持原相对顺序并排在后面', () => {
    assert.deepEqual(applyAssistantMatches(['a', 'b', 'c', 'd'], { matches: [], order: ['c'] }), [
      'c',
      'a',
      'b',
      'd',
    ])
  })

  it('先增删再重排（新增项也受 `order` 约束）', () => {
    assert.deepEqual(
      applyAssistantMatches(['a', 'b'], { matches: ['[-]a', '[+]c'], order: ['c', 'b'] }),
      ['c', 'b'],
    )
  })
})

describe('applyAssistantMatchesPatch（原版 pWe / Ret：只增删，不重排）', () => {
  it('按 id 套用；`order` 被忽略', () => {
    const patched = applyAssistantMatchesPatch(
      [expert({ id: 'a', matches: ['x', 'y'] }), expert({ id: 'b', matches: ['z'] })],
      {
        a: { matches: ['[+]w', '[-]x'], order: ['w'] },
        b: { matches: ['[+]z'], order: [] },
      },
    )
    assert.deepEqual(patched[0].matches, ['y', 'w'])
    assert.deepEqual(patched[1].matches, ['z', '[+]z'])
  })

  it('补丁表缺省 / 无该 id ⇒ `matches` 原样（缺省 `matches` ⇒ `[]`）', () => {
    const patched = applyAssistantMatchesPatch(
      [expert({ id: 'a' }), expert({ id: 'b', matches: ['*'] })],
      {},
    )
    assert.deepEqual(patched[0].matches, [])
    assert.deepEqual(patched[1].matches, ['*'])
  })

  it('不原地改入参', () => {
    const list = [expert({ id: 'a', matches: ['x'] })]
    applyAssistantMatchesPatch(list, { a: { matches: ['[+]y'], order: [] } })
    assert.deepEqual(list[0].matches, ['x'])
  })
})

describe('saveCustomAssistant（原版 I7e）', () => {
  it('新建：专家对象 `matches` 恒为 `[]`，编辑结果只落补丁', () => {
    const result = saveCustomAssistant({}, expert({ id: 'custom-1', name: 'X', matches: ['a'] }))
    assert.deepEqual(result.customAiAssistants[0].matches, [])
    assert.deepEqual(result.aiAssistantsMatches, {
      'custom-1': { matches: ['[+]a'], order: ['a'] },
    })
  })

  it('更新：专家对象保留**旧** `matches`（补丁叠加在其上）', () => {
    const result = saveCustomAssistant(
      { customAiAssistants: [expert({ id: 'custom-1', matches: ['a'] })] },
      expert({ id: 'custom-1', name: 'X', matches: ['a', 'b'] }),
      true,
    )
    assert.deepEqual(result.customAiAssistants[0].matches, ['a'])
    assert.deepEqual(result.aiAssistantsMatches?.['custom-1'], {
      matches: ['[+]b'],
      order: ['a', 'b'],
    })
  })

  it('补丁与当前解析结果一致 ⇒ **不写** `aiAssistantsMatches`（返回体无该键）', () => {
    const result = saveCustomAssistant(
      {
        customAiAssistants: [expert({ id: 'custom-1', matches: ['a'] })],
        aiAssistantsMatches: { 'custom-1': { matches: [], order: ['a'] } },
      },
      expert({ id: 'custom-1', matches: ['a'] }),
      true,
    )
    assert.equal('aiAssistantsMatches' in result, false)
    assert.equal(result.customAiAssistants.length, 1)
  })

  it('仅重排（无增删）⇒ 仍写补丁（`order` 变化）', () => {
    const result = saveCustomAssistant(
      { customAiAssistants: [expert({ id: 'custom-1', matches: ['a', 'b'] })] },
      expert({ id: 'custom-1', matches: ['b', 'a'] }),
      true,
    )
    assert.deepEqual(result.aiAssistantsMatches?.['custom-1'], { matches: [], order: ['b', 'a'] })
  })

  it('`mustExist` 且 id 不存在 ⇒ 抛错（原版 `Assistant no longer exists`）', () => {
    assert.throws(
      () => saveCustomAssistant({ customAiAssistants: [] }, expert({ id: 'gone' }), true),
      /Assistant no longer exists/,
    )
  })

  it('`mustExist=false` 且 id 不存在 ⇒ 追加到列表末尾', () => {
    const result = saveCustomAssistant(
      { customAiAssistants: [expert({ id: 'custom-1' })] },
      expert({ id: 'custom-2' }),
    )
    assert.deepEqual(
      result.customAiAssistants.map((a) => a.id),
      ['custom-1', 'custom-2'],
    )
  })
})

describe('createCustomAssistant（原版 x7e）', () => {
  it('提示词预填自 OpenAI 服务级；`aiBatch` 模式固定 `recommended`', () => {
    const created = createCustomAssistant(
      {
        systemPrompt: 'SYS',
        prompt: 'USER',
        multiplePrompt: 'MULTI',
        subtitlePrompt: 'SUB',
        maxTextGroupLengthPerRequest: 7,
        aiBatch: { taskSystemPrompt: 'TASK', userPrompt: 'BATCH_USER' },
      },
      { aiBatch: { taskSystemPrompt: 'AI_TASK' } },
      'custom-abcd1234',
      '自定义 AI 专家-1',
    )
    assert.equal(created.id, 'custom-abcd1234')
    assert.equal(created.name, '自定义 AI 专家-1')
    assert.equal(created.custom, true)
    assert.equal(created.systemPrompt, 'SYS')
    assert.equal(created.prompt, 'USER')
    assert.equal(created.multiplePrompt, 'MULTI')
    assert.equal(created.subtitlePrompt, 'SUB')
    assert.equal(created.multipleSystemPrompt, '')
    assert.equal(created.maxTextGroupLengthPerRequest, 7)
    const batch = created.aiBatch as Record<string, unknown>
    assert.equal(batch.mode, 'recommended')
    assert.equal(batch.taskSystemPrompt, 'TASK')
    assert.equal(batch.userPrompt, 'BATCH_USER')
    // 原版写死，与当前扩展版本无关。
    assert.equal(created.extensionVersion, '1.4.10')
    assert.deepEqual(created.matches, [])
  })

  it('`taskSystemPrompt` 次级回退到 `translationServices.ai.aiBatch`；缺省限额 = 1', () => {
    const created = createCustomAssistant(
      {},
      { aiBatch: { taskSystemPrompt: 'AI_TASK' } },
      'custom-1',
      'N',
    )
    assert.equal((created.aiBatch as Record<string, unknown>).taskSystemPrompt, 'AI_TASK')
    assert.equal(created.maxTextGroupLengthPerRequest, 1)
    assert.equal(created.systemPrompt, '')
  })
})

describe('isOnlyTranslation / setOnlyTranslation（原版 y7e / b7e）', () => {
  it('开关存 `disableSameLang` + `strictPrompt`，不存 `onlyTranslation`', () => {
    assert.equal(isOnlyTranslation(expert({ id: 'a' })), true)
    assert.equal(isOnlyTranslation(expert({ id: 'a', disableSameLang: true })), false)
    const off = setOnlyTranslation(expert({ id: 'a' }), false)
    assert.equal(off.disableSameLang, true)
    assert.equal(off.strictPrompt, true)
    const on = setOnlyTranslation(off, true)
    assert.equal(on.disableSameLang, false)
    assert.equal(on.strictPrompt, false)
  })
})

describe('mergeAssistantAiBatch（原版 S7e）', () => {
  it('新值覆盖；`undefined` = 清空该键（继承服务设置）', () => {
    const merged = mergeAssistantAiBatch(
      expert({ id: 'a', aiBatch: { mode: 'custom', itemsPerRequest: 4, userPrompt: 'U' } }),
      { mode: 'recommended', itemsPerRequest: undefined },
    )
    const batch = merged.aiBatch as Record<string, unknown>
    assert.equal(batch.mode, 'recommended')
    assert.equal('itemsPerRequest' in batch, false)
    assert.equal(batch.userPrompt, 'U')
  })
})

describe('aiAssistantsMatchesSchema（原版 userConfig 的 aiAssistantsMatches）', () => {
  it('缺省 `{}`；条目两键各自缺省 `[]`', () => {
    assert.deepEqual(aiAssistantsMatchesSchema.parse({}), {})
    assert.deepEqual(aiAssistantsMatchesSchema.parse({ a: {} }), { a: { matches: [], order: [] } })
  })
})
