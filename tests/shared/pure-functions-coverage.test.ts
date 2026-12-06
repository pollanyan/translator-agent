/**
 * 纯函数模块的**函数 / 分支覆盖**补测。
 *
 * 目标模块（全量 `coverage:src` 报告里仍是短板的）：
 *   - `src/shared/text.ts`：函数 81.82%，未覆盖 54-55 / 112-113；
 *   - `src/shared/schema/custom-provider.ts`：函数 80.00%，未覆盖 80-81 / 113-114；
 *   - `src/background/services/registry.ts`：函数 80.95%（行已 100%，
 *     说明有函数整体没被调用 —— 主要是 `SERVICE_FACTORIES` 里未被实例化过的构造器）。
 *
 * 只做**真实行为断言**，不改源码、不 mock 全局。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  applyAiCommonSettings,
  buildTermsPrompt,
  createService,
  getServiceBatchLimits,
  getServiceConfig,
  getServiceRichConfig,
} from '../../src/background/services/registry.ts'
import {
  FREE_SERVICE_CONFIGS,
  OTHER_SERVICE_CONFIGS,
} from '../../src/background/services/registry.ts'
import { DEFAULT_BATCH_LIMITS } from '../../src/shared/batching.ts'
import {
  deriveCredentialName,
  parseCredentials,
  parseCustomProviders,
} from '../../src/shared/schema/custom-provider.ts'
import { aiCommonSettingsSchema } from '../../src/shared/schema/ai-common-settings.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import {
  collapseWhitespace,
  countLines,
  countWords,
  isTooShort,
  joinBySeparator,
  splitBySeparator,
} from '../../src/shared/text.ts'

describe('src/shared/text.ts · 剩余导出函数', () => {
  it('collapseWhitespace 折叠任意连续空白并去首尾', () => {
    assert.equal(collapseWhitespace('  a\t\n  b   c  '), 'a b c')
    assert.equal(collapseWhitespace(''), '')
    assert.equal(collapseWhitespace('   '), '')
    // 不折叠普通空格以外的语义：只按 \s+ 折叠
    assert.equal(collapseWhitespace('a\u00a0b'), 'a b')
  })

  it('isTooShort 按 trim 长度与自定义阈值判定', () => {
    assert.equal(isTooShort(' a '), true, 'trim 后长度为 1 < 默认 2')
    assert.equal(isTooShort('ab'), false)
    assert.equal(isTooShort('abcdef', 10), true)
    assert.equal(isTooShort('abcdefghij', 10), false)
  })

  it('joinBySeparator 默认 %% 与自定义分隔符', () => {
    assert.equal(joinBySeparator(['A', 'B', 'C']), 'A%%B%%C')
    assert.equal(joinBySeparator(['A', 'B'], '||'), 'A||B')
    assert.equal(joinBySeparator([]), '')
    // 与 splitBySeparator 往返一致
    assert.deepEqual(splitBySeparator(joinBySeparator(['x', 'y', 'z'])), ['x', 'y', 'z'])
  })

  it('countWords / countLines 的最小与边界输入', () => {
    assert.equal(countWords(''), 1, 'split(" ") 对空串返回 [""]')
    assert.equal(countWords('a b c'), 3)
    assert.equal(countLines(''), 1)
    assert.equal(countLines('a\nb\n'), 3)
  })
})

describe('src/shared/schema/custom-provider.ts · 凭据与提供商解析', () => {
  it('deriveCredentialName 恒等返回 Provider ID', () => {
    assert.equal(deriveCredentialName('acme-gateway'), 'acme-gateway')
    assert.equal(deriveCredentialName(''), '')
  })

  it('parseCredentials 合法集合 → 无诊断', () => {
    const input = {
      acme: { name: 'acme', apiKey: 'sk-1' },
      builtin: { name: 'builtin', apiKey: '', updatedAt: 0 },
    }
    const result = parseCredentials(input)
    assert.deepEqual(result.diagnostics, [])
    assert.equal(result.credentials.acme.apiKey, 'sk-1')
    // looseObject 保留未声明字段
    assert.equal((result.credentials.acme as Record<string, unknown>).name, 'acme')
  })

  it('parseCredentials 非对象 / 字段类型错误 → 返回空集合与诊断', () => {
    for (const bad of [null, 42, 'x', [], { acme: { name: '', apiKey: 'k' } }]) {
      const result = parseCredentials(bad)
      assert.deepEqual(result.credentials, {})
      assert.ok(result.diagnostics.length > 0)
      assert.ok(result.diagnostics.every((d) => typeof d.message === 'string'))
    }
  })

  it('parseCustomProviders 非数组 → 单条诊断', () => {
    for (const bad of [null, 42, 'x', { providerId: 'a' }]) {
      const result = parseCustomProviders(bad)
      assert.deepEqual(result.providers, [])
      assert.equal(result.diagnostics.length, 1)
      assert.equal(result.diagnostics[0].path, '')
      assert.match(result.diagnostics[0].message, /不是数组/)
    }
  })

  it('parseCustomProviders 合法数组 → 逐条保留并填默认值', () => {
    const result = parseCustomProviders([
      {
        providerId: 'acme',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
      },
      {
        providerId: 'beta',
        displayName: 'Beta',
        apiUrl: 'https://beta.example.com/v1',
        apiProtocol: 'anthropic-messages',
        models: [{ modelId: 'claude-x' }],
        region: 'cn',
      },
    ])
    assert.deepEqual(result.diagnostics, [])
    assert.equal(result.providers.length, 2)
    assert.deepEqual(result.providers[0].models, [], 'models 缺省 → []')
    assert.equal(result.providers[1].region, 'cn')
    assert.equal(result.providers[1].models[0].modelId, 'claude-x')
  })

  it('parseCustomProviders 逐条诊断：非法条目与重复 ID 不中断', () => {
    const valid = {
      providerId: 'acme',
      apiUrl: 'https://api.example.com/v1',
      apiProtocol: 'openai-chat-completions',
    }
    const result = parseCustomProviders([
      valid,
      { providerId: 'ACME', apiUrl: 'not-a-url', apiProtocol: 'bad-protocol' },
      { ...valid },
      {},
      valid,
    ])
    assert.equal(result.providers.length, 1, '只有第一条合法记录被保留')
    assert.equal(result.providers[0].providerId, 'acme')
    assert.ok(result.diagnostics.length >= 3)
    assert.ok(result.diagnostics.some((d) => d.path === 'customProviders[2].providerId'))
    assert.ok(result.diagnostics.some((d) => /Provider ID 重复/.test(d.message)))
    assert.ok(result.diagnostics.some((d) => d.path === 'customProviders[3]'))
  })
})

describe('src/background/services/registry.ts · 纯函数与全部工厂', () => {
  it('getServiceConfig 覆盖 6 类服务，未知返回 undefined', () => {
    for (const id of ['google', 'bing', 'deepl', 'openai', 'claude', 'gemini']) {
      assert.ok(getServiceConfig(id), id)
    }
    assert.equal(getServiceConfig('not-exist'), undefined)
    assert.equal(getServiceConfig('google'), FREE_SERVICE_CONFIGS.google)
    assert.equal(getServiceConfig('deepl'), OTHER_SERVICE_CONFIGS.deepl)
  })

  it('createService 把 6 个工厂全部实例化（每个构造器都是独立函数）', () => {
    const names = new Set<string>()
    for (const id of ['google', 'bing', 'deepl', 'openai', 'claude', 'gemini']) {
      const service = createService(id, getServiceConfig(id)!)
      assert.ok(service, id)
      names.add(service!.constructor.name)
    }
    assert.equal(names.size, 6)
    assert.equal(createService('not-exist', getServiceConfig('google')!), null)
  })

  it('getServiceBatchLimits 未知服务回退 DEFAULT_BATCH_LIMITS', () => {
    assert.deepEqual(getServiceBatchLimits('not-exist'), DEFAULT_BATCH_LIMITS)
    const google = getServiceBatchLimits('google')
    assert.equal(typeof google.maxTextLength, 'number')
    assert.equal(typeof google.maxTextGroupLength, 'number')
    assert.ok(google.maxTextLength > 0)
  })

  it('getServiceRichConfig 未知服务返回 null', () => {
    assert.equal(getServiceRichConfig('not-exist'), null)
  })

  it('getServiceRichConfig dual 模式：dualEnableRichTranslate 的三态分支', () => {
    // google 配置没有 dualEnableRichTranslate（undefined）→ 走 `dual == null` 回退
    const fallback = getServiceRichConfig('google', 'dual')
    assert.equal(fallback?.htmlForm, true, 'enableRichTranslate=true 且 rule 缺省 true')
    assert.equal(fallback?.enableRichTranslate, true)
    assert.deepEqual(fallback?.placeholderDelimiters, ['{', '}'])

    // ruleEnableRichTranslate=false → Boolean(o && a) 为 false
    assert.equal(getServiceRichConfig('google', 'dual', false)?.htmlForm, false)
    assert.equal(getServiceRichConfig('google', 'dual', true)?.htmlForm, true)
  })

  it('getServiceRichConfig translation 模式与显式 false 分支', () => {
    const cfg = getServiceConfig('google')!
    const explicitFalse = {
      ...cfg,
      dualEnableRichTranslate: false,
      translationEnableRichTranslate: false,
    }
    // 通过临时覆盖注册表里的对象来命中「显式 false」分支
    const originalDual = cfg.dualEnableRichTranslate
    const originalTranslation = cfg.translationEnableRichTranslate
    cfg.dualEnableRichTranslate = false
    cfg.translationEnableRichTranslate = false
    try {
      assert.equal(getServiceRichConfig('google', 'dual')?.htmlForm, false)
      assert.equal(getServiceRichConfig('google', 'translation')?.htmlForm, false)
    } finally {
      if (originalDual === undefined) delete cfg.dualEnableRichTranslate
      else cfg.dualEnableRichTranslate = originalDual
      if (originalTranslation === undefined) delete cfg.translationEnableRichTranslate
      else cfg.translationEnableRichTranslate = originalTranslation
    }
    void explicitFalse
  })

  it('getServiceRichConfig dual/translation 的 truthy 分支走 Boolean(a)', () => {
    const cfg = getServiceConfig('bing')!
    const originalDual = cfg.dualEnableRichTranslate
    const originalTranslation = cfg.translationEnableRichTranslate
    cfg.dualEnableRichTranslate = true
    cfg.translationEnableRichTranslate = true
    try {
      assert.equal(getServiceRichConfig('bing', 'dual', true)?.htmlForm, true)
      assert.equal(getServiceRichConfig('bing', 'dual', false)?.htmlForm, false)
      assert.equal(getServiceRichConfig('bing', 'translation', true)?.htmlForm, true)
      assert.equal(getServiceRichConfig('bing', 'translation', false)?.htmlForm, false)
      assert.equal(getServiceRichConfig('bing')?.richTag, 'c')
    } finally {
      if (originalDual === undefined) delete cfg.dualEnableRichTranslate
      else cfg.dualEnableRichTranslate = originalDual
      if (originalTranslation === undefined) delete cfg.translationEnableRichTranslate
      else cfg.translationEnableRichTranslate = originalTranslation
    }
  })

  it('buildTermsPrompt 关闭时返回空串；开启时优先顶层术语表', () => {
    const off = parseUserSettings({}).settings
    assert.equal(buildTermsPrompt(off), '')

    // ⚠️ `parseUserSettings` 遇到**类型非法**的条目会整体回退默认配置
    // （enableMachineTranslateTerms=false），因此这里只用**类型合法但语义无效**
    // 的条目（空键 / 空值 / null-ish 由 filter 过滤），非法类型另在下方直构造。
    const on = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [
        { k: 'Apple', v: '苹果' },
        { k: '  ', v: '空键' },
        { k: 'NoValue', v: '  ' },
      ],
      generalRule: { glossaries: [{ k: 'Fallback', v: '回退' }] },
    }).settings
    const prompt = buildTermsPrompt(on)
    assert.match(prompt, /## Terminology/)
    assert.match(prompt, /- Apple → 苹果/)
    assert.equal(prompt.includes('Fallback'), false, '顶层非空时不回退')
    assert.equal(prompt.includes('空键'), false)
    assert.equal(prompt.includes('NoValue'), false)
  })

  it('buildTermsPrompt 的 filter 过滤非对象 / 非字符串字段', () => {
    const direct = {
      enableMachineTranslateTerms: true,
      glossaries: [{ k: 'GPU', v: '图形处理器' }, null, 42, { k: 1, v: 2 }, { k: 'x' }],
      generalRule: { glossaries: [] },
    } as unknown as ReturnType<typeof parseUserSettings>['settings']
    const prompt = buildTermsPrompt(direct)
    assert.equal(prompt.includes('GPU'), true)
    assert.equal(prompt.includes('undefined'), false)
    assert.equal((prompt.match(/- /g) ?? []).length, 1, '只保留一条合法术语')
  })

  it('buildTermsPrompt 顶层为空时回退 generalRule.glossaries；全空返回空串', () => {
    const fallback = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [],
      generalRule: { glossaries: [{ k: 'GPU', v: '图形处理器' }] },
    }).settings
    assert.match(buildTermsPrompt(fallback), /- GPU → 图形处理器/)

    // glossaries 非数组 / generalRule.glossaries 非数组 → 两条 `Array.isArray` false 分支
    const empty = {
      enableMachineTranslateTerms: true,
      glossaries: 'not-an-array',
      generalRule: { glossaries: 'not-an-array' },
    } as unknown as ReturnType<typeof parseUserSettings>['settings']
    assert.equal(buildTermsPrompt(empty), '')
  })

  it('applyAiCommonSettings 非 ai 服务原样返回（同一引用），ai 服务逐字段合并', () => {
    const ai = aiCommonSettingsSchema.parse({})
    const free = getServiceConfig('google')!
    assert.equal(applyAiCommonSettings(free, ai), free, '免费引擎配置不应被改写')

    const aiCfg = { ...getServiceConfig('openai')!, extends: 'ai' as const }
    const merged = applyAiCommonSettings(aiCfg, ai)
    assert.notEqual(merged, aiCfg)
    assert.equal(merged.limit, ai.limit)
    assert.equal(merged.interval, ai.interval)
    assert.equal(merged.systemPrompt, ai.systemPrompt)
    assert.equal(merged.multipleSystemPrompt, ai.multipleSystemPrompt)
    assert.equal(merged.prompt, ai.userPrompt)
    assert.equal(merged.multiplePrompt, ai.multipleUserPrompt)
    assert.equal(merged.subtitlePrompt, ai.subtitlePrompt)
    assert.equal(merged.enableRichTranslate, ai.enableRichTranslate)
    assert.equal(merged.aiBatch?.itemsPerRequest, ai.maxTextGroupLengthPerRequest)

    // v0.0.33：schema 默认 13 条拒答正则（对齐原版）⇒ 默认用这 13 条
    const withIgnored = { ...aiCfg, ignoreResRegexs: ['^keep$'] }
    assert.ok((applyAiCommonSettings(withIgnored, ai).ignoreResRegexs ?? []).length >= 13)
    // 非空时以用户设置为准
    const customAi = aiCommonSettingsSchema.parse({ ignoreResRegexs: ['^sorry'] })
    assert.deepEqual(applyAiCommonSettings(withIgnored, customAi).ignoreResRegexs, ['^sorry'])
  })
})

/**
 * 导入时**必须先校验**自定义提供商，坏的不能写入（F-314，v0.0.339）。
 *
 * ## 为什么
 *
 * `importConfig()`（`options/index.ts`）此前**直接 `storage.local.set(extras)`，零校验**：
 * 导入一份含畸形 `customProviders` 的文件 ⇒ 全部 AI 服务配置被覆盖成脏数据
 * ⇒ 下次 `getCustomProviders()` 逐条 `safeParse` 全部失败并静默丢弃
 * ⇒ 用户的 provider 列表**全部消失**，UI 上却显示「导入成功」。
 *
 * 实测（真实扩展）：`beforeProviders: ["good"]` → 导入脏数据后 `afterProviders: []`。
 *
 * ⇒ 现在导入前先 `parseCustomProviders`，**任何一条不合法就整体拒绝**。
 * 本用例锁定「校验器确实会拒绝」这一前提。
 */
describe('导入场景：自定义提供商校验（F-314）', () => {
  it('畸形 provider 必须被拒绝（不能静默丢弃后再写入）', () => {
    const bad = [
      { providerId: 'BAD ID WITH UPPERCASE', apiUrl: 'not-a-url', apiProtocol: 'nonsense' },
    ]
    const result = parseCustomProviders(bad)
    assert.equal(result.providers.length, 0, '不合法的 provider 不得进入 providers')
    assert.ok(result.diagnostics.length > 0, '必须给出诊断，导入方据此整体拒绝')
  })

  it('合法 provider 正常通过', () => {
    const good = [
      {
        providerId: 'good',
        apiUrl: 'https://api.example.com/v1',
        apiProtocol: 'openai-chat-completions',
        models: [{ modelId: 'm1' }],
      },
    ]
    const result = parseCustomProviders(good)
    assert.equal(result.providers.length, 1)
    assert.equal(result.diagnostics.length, 0)
  })

  it('混合列表：只要有一条不合法，整体就有诊断（导入方拒绝全部）', () => {
    const mixed = [
      { providerId: 'ok', apiUrl: 'https://a.example/v1', apiProtocol: 'openai-chat-completions' },
      { providerId: 'BAD', apiUrl: 'x', apiProtocol: 'nonsense' },
    ]
    const result = parseCustomProviders(mixed)
    assert.ok(result.diagnostics.length > 0, '混合列表存在诊断 ⇒ 导入应整体拒绝')
  })
})
