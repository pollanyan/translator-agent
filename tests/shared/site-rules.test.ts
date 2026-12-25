/**
 * 站点规则测试。
 *
 * 对照证据：recovery-v1.34.4-unpack/original-default-config.json → `rules`
 * 参见 docs/delivery/DESIGN.md §5.2（合并语义）、§5.3（匹配算法）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  CONSUMED_RULE_FIELDS,
  matchUrl,
  mergeRule,
  parseMergeDirective,
  selectMatchingRules,
  toArray,
  versionToNumber,
} from '../../src/shared/schema/site-rules.ts'

describe('parseMergeDirective', () => {
  it('裸键 → plain', () => {
    assert.deepEqual(parseMergeDirective('paragraphMinTextCount'), {
      kind: 'plain',
    })
  })

  it('.add → add', () => {
    assert.deepEqual(parseMergeDirective('excludeSelectors.add'), {
      kind: 'add',
      key: 'excludeSelectors',
    })
  })

  it('.remove → remove', () => {
    assert.deepEqual(parseMergeDirective('excludeTags.remove'), {
      kind: 'remove',
      key: 'excludeTags',
    })
  })

  it('.add_v.[版本] → add-versioned', () => {
    assert.deepEqual(parseMergeDirective('excludeSelectors.add_v.[1.24.1]'), {
      kind: 'add-versioned',
      key: 'excludeSelectors',
      minVersion: 12401,
    })
  })

  it('.replace.[版本] → replace（版本号不跳过，对齐原版 Si() 默认分支）', () => {
    assert.deepEqual(parseMergeDirective('selectors.replace.[1.24.5]'), {
      kind: 'replace',
      key: 'selectors',
    })
    assert.deepEqual(parseMergeDirective('paragraphMinTextCount.replace.[1.24.5]'), {
      kind: 'replace',
      key: 'paragraphMinTextCount',
    })
  })
})

describe('versionToNumber', () => {
  it('版本号转可比数字', () => {
    assert.equal(versionToNumber('1.34.3'), 13403)
    assert.equal(versionToNumber('0.0.1'), 1)
    assert.equal(versionToNumber('1.24.1'), 12401)
  })
})

describe('mergeRule', () => {
  const base: Record<string, unknown> = {
    paragraphMinTextCount: 2,
    excludeSelectors: ['.a'],
    excludeTags: ['PRE'],
  }

  it('裸键替换', () => {
    const result = mergeRule(base, { id: 'x', paragraphMinTextCount: 10 })
    assert.equal(result.paragraphMinTextCount, 10)
  })

  it('aiBatchPolicy 裸键浅合并：未写的子字段保留出厂默认', () => {
    const result = mergeRule(
      {
        ...base,
        aiBatchPolicy: {
          sameTextFallback: false,
          sameTextMinCharacters: 4,
          sameTextIgnoredLanguagePairs: ['en2auto', 'zh-CN2zh-TW', 'zh-TW2zh-CN'],
          enableArticleTerminology: false,
        },
      },
      { id: 'x', aiBatchPolicy: { sameTextFallback: true, sameTextMinCharacters: 8 } },
    )
    assert.deepEqual(result.aiBatchPolicy, {
      sameTextFallback: true,
      sameTextMinCharacters: 8,
      sameTextIgnoredLanguagePairs: ['en2auto', 'zh-CN2zh-TW', 'zh-TW2zh-CN'],
      enableArticleTerminology: false,
    })
  })

  it('.add 追加到数组末尾', () => {
    const result = mergeRule(base, { id: 'x', 'excludeSelectors.add': ['.b'] })
    assert.deepEqual(result.excludeSelectors, ['.a', '.b'])
  })

  it('.remove 移除匹配元素', () => {
    const result = mergeRule(base, { id: 'x', 'excludeTags.remove': ['PRE'] })
    assert.deepEqual(result.excludeTags, [])
  })

  it('.remove 移除不存在的元素时无副作用', () => {
    const result = mergeRule(base, { id: 'x', 'excludeTags.remove': ['OTHER'] })
    assert.deepEqual(result.excludeTags, ['PRE'])
  })

  it('.add_v.[版本] 版本达标才追加', () => {
    const rule = { id: 'x', 'excludeSelectors.add_v.[1.24.1]': ['.c'] }
    // 当前版本 0.0.1 < 1.24.1 → 不追加
    const notYet = mergeRule(base, rule, '0.0.1')
    assert.deepEqual(notYet.excludeSelectors, ['.a'])
    // 版本达标 → 追加
    const reached = mergeRule(base, rule, '1.24.1')
    assert.deepEqual(reached.excludeSelectors, ['.a', '.c'])
  })

  // 第二十轮：全量字段对账发现 7 个「代码已消费但白名单缺」的字段，
  // 站点规则对它们的覆盖此前被 mergeRule 静默丢弃（docs/delivery/DESIGN.md §17.17）。
  it('atomicBlockSelectors / additionalInlineSelectors 的 .add 覆盖生效', () => {
    const result = mergeRule(
      { ...base, atomicBlockSelectors: ['x-p'], additionalInlineSelectors: [] },
      {
        id: 'x',
        'atomicBlockSelectors.add': ['relin-hc'],
        'additionalInlineSelectors.add': ['.inline-hint'],
      },
    )
    assert.deepEqual(result.atomicBlockSelectors, ['x-p', 'relin-hc'])
    assert.deepEqual(result.additionalInlineSelectors, ['.inline-hint'])
  })

  it('additionalStayOriginalSelectors / initialSelectorGlobalAttributes 覆盖生效', () => {
    const result = mergeRule(
      { ...base, additionalStayOriginalSelectors: [], initialSelectorGlobalAttributes: {} },
      {
        id: 'x',
        'additionalStayOriginalSelectors.add': ['kbd'],
        initialSelectorGlobalAttributes: { header: { 'default-translate': 'no' } },
      },
    )
    assert.deepEqual(result.additionalStayOriginalSelectors, ['kbd'])
    assert.deepEqual(result.initialSelectorGlobalAttributes, {
      header: { 'default-translate': 'no' },
    })
  })

  // 批 4（2026-11-16）：原版 801 条规则里有 9 条用 `mutationConfig.add`
  // 追加字段 —— 其中 2 条加 `paragraphStableWindow: false`（原版消费）、
  // 2 条加 `enableUrlChange: true`（原版消费）。此前 `mutationConfig`
  // 不在白名单 ⇒ 这些站点级覆盖被**整个丢掉**。
  it('mutationConfig.add 覆盖生效（对象浅合并，原版 `Rr()` 语义）', () => {
    const result = mergeRule(
      {
        ...base,
        mutationConfig: {
          consumeTimeout: 100,
          buildTimeout: 100,
          checkSelfUpdate: true,
          enableObserver: true,
          paragraphStableWindow: true,
        },
      },
      {
        id: 'x',
        'mutationConfig.add': { paragraphStableWindow: false, enableUrlChange: true },
      },
    )
    assert.equal(result.mutationConfig.paragraphStableWindow, false)
    assert.equal((result.mutationConfig as Record<string, unknown>).enableUrlChange, true)
    // 未被覆盖的字段保持原值
    assert.equal(result.mutationConfig.consumeTimeout, 100)
    assert.equal(result.mutationConfig.enableObserver, true)
  })

  it('targetWrapperTag / translationClasses / mutationChangeDelay 覆盖生效', () => {
    const result = mergeRule(
      { ...base, targetWrapperTag: 'font', translationClasses: [], mutationChangeDelay: 100 },
      {
        id: 'x',
        targetWrapperTag: 'span',
        'translationClasses.add': ['my-theme'],
        mutationChangeDelay: 900,
      },
    )
    assert.equal(result.targetWrapperTag, 'span')
    assert.deepEqual(result.translationClasses, ['my-theme'])
    assert.equal(result.mutationChangeDelay, 900)
  })

  it('.replace.[版本] 无条件替换目标键（原版 v1.36.5 真实规则 7 处）', () => {
    const replaced = mergeRule(
      { ...base, selectors: ['h1'], paragraphMinTextCount: 2, repeatTranslateNum: 5 },
      {
        id: 'x',
        'selectors.replace.[1.24.5]': [],
        'paragraphMinTextCount.replace.[1.24.5]': 1,
        'repeatTranslateNum.replace.[1.24.5]': 0,
      },
    )
    assert.deepEqual(replaced.selectors, [])
    assert.equal(replaced.paragraphMinTextCount, 1)
    assert.equal(replaced.repeatTranslateNum, 0)
  })

  it('v1.36.5 新消费字段：skipTrailTextRegex / forceFormatPre / richMoreWordPercent', () => {
    const result = mergeRule(base, {
      id: 'x',
      skipTrailTextRegex: '…',
      forceFormatPre: true,
      richMoreWordPercent: 0.5,
    })
    assert.equal(result.skipTrailTextRegex, '…')
    assert.equal(result.forceFormatPre, true)
    assert.equal(result.richMoreWordPercent, 0.5)
  })

  it('不消费未列入 CONSUMED_RULE_FIELDS 的字段', () => {
    const result = mergeRule(base, { id: 'x', 'subtitleRule.add': { type: 'webvtt' } })
    assert.equal(result.subtitleRule, undefined, '排除项字段不参与合并')
  })

  it('id 字段本身不合并进配置', () => {
    const result = mergeRule(base, { id: 'my-rule', paragraphMinTextCount: 5 })
    assert.equal(result.id, undefined)
  })

  // F-024：原版 801 条规则里有 3 条裸键覆盖 skipIgnoreSelectors
  // （pro-pdf-immersive / immersive-word / immersive → [".original-body"]），
  // 该字段必须在消费清单里，否则这些站点规则失效。
  it('skipIgnoreSelectors 裸键覆盖会参与合并', () => {
    const withDefault = { ...base, skipIgnoreSelectors: ['select', 'option'] }
    const result = mergeRule(withDefault, {
      id: 'pro-pdf-immersive',
      skipIgnoreSelectors: ['.original-body'],
    })
    assert.deepEqual(result.skipIgnoreSelectors, ['.original-body'])
  })

  it('skipIgnoreSelectors.add 会追加而不是替换', () => {
    const withDefault = { ...base, skipIgnoreSelectors: ['select', 'option'] }
    const result = mergeRule(withDefault, {
      id: 'x',
      'skipIgnoreSelectors.add': ['.keep-me'],
    })
    assert.deepEqual(result.skipIgnoreSelectors, ['select', 'option', '.keep-me'])
  })
})

describe('matchUrl', () => {
  it('精确域名匹配', () => {
    assert.ok(matchUrl('openrouter.ai', 'https://openrouter.ai/api/v1'))
    assert.ok(!matchUrl('openrouter.ai', 'https://example.com'))
  })

  it('*. 通配要求至少一段前缀', () => {
    assert.ok(matchUrl('*.wikipedia.org', 'https://en.wikipedia.org/wiki/X'))
    assert.ok(!matchUrl('*.wikipedia.org', 'https://wikipedia.org/wiki/X'))
  })

  it('多级子域不匹配单段通配', () => {
    assert.ok(!matchUrl('*.wikipedia.org', 'https://a.b.wikipedia.org/wiki/X'))
  })

  it('URL 模式支持通配', () => {
    assert.ok(
      matchUrl('https://*.immersivetranslate.com/*', 'https://api.immersivetranslate.com/x'),
    )
  })

  it('路径精确匹配', () => {
    assert.ok(matchUrl('https://example.com/a/b', 'https://example.com/a/b'))
    assert.ok(!matchUrl('https://example.com/a/b', 'https://example.com/a/c'))
  })
})

describe('selectMatchingRules', () => {
  const rules = [
    { id: 'r1', matches: '*.wikipedia.org' },
    { id: 'r2', matches: 'example.com' },
    // 主机式 excludeMatches：排除整个域（原版 4 条）
    { id: 'r3', matches: 'example.com', excludeMatches: 'other.com' },
    // URL 式 excludeMatches：排除具体路径（原版 81 条，如 twitter.com/settings*）
    { id: 'r4', matches: 'twitter.com', excludeMatches: 'twitter.com/settings*' },
    { id: 'r5', selectorMatches: '.article' },
  ]

  it('按 matches 命中', () => {
    const matched = selectMatchingRules(rules, 'https://en.wikipedia.org/x')
    assert.deepEqual(
      matched.map((r) => r.id),
      ['r1'],
    )
  })

  it('excludeMatches 是规则自带的排除，命中则跳过该规则', () => {
    // r2 无 excludeMatches → 仍匹配
    // r3 的 excludeMatches 是 other.com，与当前 URL 不符 → 仍匹配
    const matched = selectMatchingRules(rules, 'https://example.com/private')
    assert.deepEqual(
      matched.map((r) => r.id),
      ['r2', 'r3'],
    )
  })

  it('URL 式 excludeMatches 命中则跳过该规则', () => {
    const matched = selectMatchingRules(rules, 'https://twitter.com/settings/account')
    assert.deepEqual(
      matched.map((r) => r.id),
      [],
      'r4 被自身 exclude 排除',
    )
  })

  it('同一规则在非排除 URL 上正常命中', () => {
    const matched = selectMatchingRules(rules, 'https://twitter.com/home')
    assert.deepEqual(
      matched.map((r) => r.id),
      ['r4'],
    )
  })

  it('selectorMatches 命中', () => {
    const matched = selectMatchingRules(rules, 'https://unknown.com', ['.article'])
    assert.deepEqual(
      matched.map((r) => r.id),
      ['r5'],
    )
  })

  it('保持数组顺序', () => {
    const matched = selectMatchingRules(
      [
        { id: 'a', matches: 'x.com' },
        { id: 'b', matches: 'x.com' },
      ],
      'https://x.com',
    )
    assert.deepEqual(
      matched.map((r) => r.id),
      ['a', 'b'],
    )
  })
})

describe('toArray', () => {
  it('字符串转单元素数组', () => {
    assert.deepEqual(toArray('a'), ['a'])
  })

  it('数组原样返回', () => {
    assert.deepEqual(toArray(['a', 'b']), ['a', 'b'])
  })

  it('undefined 返回空数组', () => {
    assert.deepEqual(toArray(undefined), [])
  })
})

describe('CONSUMED_RULE_FIELDS 白名单（站点规则字段不能静默丢弃）', () => {
  it('`paragraphMinWordCount` 故意不在白名单（原版对单字词段照译）', () => {
    // 2026-12-06 复核：曾试图把 paragraphMinWordCount 补进白名单，理由看似充分
    // （14 条站点规则写 2，却被静默丢弃）。但**站不住**——原版实采 P4-C1 里
    // 92 个单字词段全部照译（Contents / hide / (Top) / Etymology / Note
    // …，kind 全为 inline）。scanner.ts 的 meetsParagraphThreshold 处也有
    // 同样的告警。⇒ 白名单保持不含该字段，与 scanner 的实际口径一致。
    assert.equal(
      CONSUMED_RULE_FIELDS.has('paragraphMinWordCount'),
      false,
      'paragraphMinWordCount 不应进白名单：原版对单字词 UI 标签照译',
    )
    assert.ok(CONSUMED_RULE_FIELDS.has('paragraphMinTextCount'), '对照组：本就在白名单里')
  })
})
