/**
 * AI 批量翻译的 `[[pN]]` 标记协议（2026-11-21）。
 *
 * 背景（用户主诉的直接成因）：
 *   「配置同一个 MiniMax 后，原插件一切正常，新插件基本不能用」
 *   「原版每个段落都有转圈圈、全部翻译；新版只有一部分段落翻译」。
 *
 * 根因（按原版 v1.34.4 源码取证）：
 *   - 原版多段 AI 请求用**逐项编号**的 `[[pN]]` 标记协议
 *     （`Bz()` / `Sh()` / `Uz()` / `jz()`），响应**按 id** 回填；
 *   - 本项目此前用 `%%` 拼接多段并**按下标**回填 ⇒ 国产模型（MiniMax）
 *     丢分隔符 / 改换行 / 合并 ⇒ 译文条数 < 请求条数 ⇒
 *     批次尾部段落拿不到译文 ⇒ 「只有一部分段落被翻译」。
 *
 * 证据：`~/translator-agent-original-plugin/background.js`
 *   `Bz()` @840414、`Sh()` @840650、`g7()` @840337、`Uz()` @841900、`jz()` @841988。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  AI_BATCH_TERMINOLOGY_PROMPT,
  AI_END_MARKER,
  AI_ITEM_MARKER_RE,
  AI_PROTOCOL_MARKER_LINE_RE,
  AI_SOURCE_END_MARKER,
  AI_TERMS_MARKER,
  buildMarkerBatchText,
  filterAiBatchTerms,
  hasMarkerCollision,
  parseMarkerBatchResponse,
  parseMarkerBatchTerms,
  protocolMarkerOf,
} from '../../../src/background/services/ai-batch-protocol.ts'
import {
  AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT,
  AI_BATCH_PROTOCOL_SYSTEM_PROMPT,
  AI_BATCH_TASK_SYSTEM_PROMPT,
  AI_BATCH_USER_PROMPT,
  aiBatchSettingsSchema,
} from '../../../src/shared/schema/ai-common-settings.ts'

describe('标记协议常量（与原版逐字一致）', () => {
  it('原版 `vh` 正则只认 `[[pN]]`', () => {
    assert.ok(AI_ITEM_MARKER_RE.test('[[p0]]'))
    assert.ok(AI_ITEM_MARKER_RE.test('[[p12]]'))
    assert.equal(AI_ITEM_MARKER_RE.test('[[p]]'), false)
    assert.equal(AI_ITEM_MARKER_RE.test('[[source_end]]'), false)
    assert.equal(AI_ITEM_MARKER_RE.test('[[end]]'), false)
  })

  it('原版 `xh` / `t7` / `Nz` 常量', () => {
    assert.equal(AI_SOURCE_END_MARKER, '[[source_end]]')
    assert.equal(AI_END_MARKER, '[[end]]')
    assert.equal(AI_TERMS_MARKER, '[[terms]]')
  })

  it('原版 `d7`：任一协议标记行（允许行尾空白）', () => {
    for (const line of ['[[p0]]', '[[source_end]]', '[[terms]]', '[[term]]', '[[end]]']) {
      assert.ok(AI_PROTOCOL_MARKER_LINE_RE.test(line), line)
    }
    assert.ok(AI_PROTOCOL_MARKER_LINE_RE.test('[[p0]]  '))
    assert.equal(AI_PROTOCOL_MARKER_LINE_RE.test('前缀 [[p0]]'), false)
  })

  it('原版 `Os()`：标记行取标记本身，其它行原样返回', () => {
    assert.equal(protocolMarkerOf('[[p0]]'), '[[p0]]')
    assert.equal(protocolMarkerOf('[[end]]  '), '[[end]]')
    assert.equal(protocolMarkerOf('普通文本'), '普通文本')
  })
})

describe('buildMarkerBatchText（原版 `Bz()`）', () => {
  it('构造 `[[pN]]` + 源列表 + `[[source_end]]`', () => {
    const text = buildMarkerBatchText([
      { id: 'p0', text: '第一段' },
      { id: 'p1', text: '第二段' },
    ])
    assert.equal(text, `[[p0]]\n第一段\n[[p1]]\n第二段\n${AI_SOURCE_END_MARKER}`)
  })

  it('空数组返回空串', () => {
    assert.equal(buildMarkerBatchText([]), '')
  })
})

describe('hasMarkerCollision（原版 `g7()`）', () => {
  it('源文本含协议标记行 ⇒ 冲突', () => {
    assert.equal(hasMarkerCollision('正文\n[[p0]]\n更多'), true)
    assert.equal(hasMarkerCollision('[[source_end]]'), true)
    assert.equal(hasMarkerCollision('[[end]]'), true)
  })

  it('普通文本不冲突（`[[p0]]` 不在行首不算）', () => {
    assert.equal(hasMarkerCollision('普通段落'), false)
    assert.equal(hasMarkerCollision('前缀[[p0]]后缀'), false)
  })

  it('CRLF 归一化后仍能检出', () => {
    assert.equal(hasMarkerCollision('正文\r\n[[p1]]\r\n'), true)
  })
})

describe('parseMarkerBatchResponse（原版 `Uz()` / `jz()`）', () => {
  it('按 `[[pN]]` 切块并保序', () => {
    const items = parseMarkerBatchResponse(['[[p0]]', '译A', '[[p1]]', '译B', '[[end]]'].join('\n'))
    assert.deepEqual(items, [
      { id: 'p0', text: '译A' },
      { id: 'p1', text: '译B' },
    ])
  })

  it('一个条目的译文可以跨多行', () => {
    const items = parseMarkerBatchResponse(['[[p0]]', '第一行', '第二行', '[[end]]'].join('\n'))
    assert.deepEqual(items, [{ id: 'p0', text: '第一行\n第二行' }])
  })

  it('缺 `[[end]]` 也能解析（原版判 `missing_end`，本项目宽松）', () => {
    const items = parseMarkerBatchResponse(['[[p0]]', '译A', '[[p1]]', '译B'].join('\n'))
    assert.deepEqual(items, [
      { id: 'p0', text: '译A' },
      { id: 'p1', text: '译B' },
    ])
  })

  it('`[[end]]` 之后的内容被丢弃', () => {
    const items = parseMarkerBatchResponse(
      ['[[p0]]', '译A', '[[end]]', '模型的多余解释'].join('\n'),
    )
    assert.deepEqual(items, [{ id: 'p0', text: '译A' }])
  })

  it('`[[terms]]` 术语区被截断（不混进最后一段译文）', () => {
    const items = parseMarkerBatchResponse(
      ['[[p0]]', '译A', '[[terms]]', '[[term]]', 'foo', 'bar', '[[end]]'].join('\n'),
    )
    assert.deepEqual(items, [{ id: 'p0', text: '译A' }])
  })

  it('最后一项尾部的 `[[source_end]]` 被剥离', () => {
    const items = parseMarkerBatchResponse(
      ['[[p0]]', '译A', '[[p1]]', '译B', '[[source_end]]', '[[end]]'].join('\n'),
    )
    assert.deepEqual(items, [
      { id: 'p0', text: '译A' },
      { id: 'p1', text: '译B' },
    ])
  })

  it('模型无视协议（无任何标记）⇒ 返回空数组（调用方走 `%%` 兼容路径）', () => {
    assert.deepEqual(parseMarkerBatchResponse('译A\n译B'), [])
  })

  it('缺某个 id ⇒ 该 id 不出现在结果里（调用方据此判定「未解决」）', () => {
    const items = parseMarkerBatchResponse(['[[p0]]', '译A', '[[p2]]', '译C', '[[end]]'].join('\n'))
    assert.deepEqual(items, [
      { id: 'p0', text: '译A' },
      { id: 'p2', text: '译C' },
    ])
  })

  it('CRLF 响应同样能解析', () => {
    const items = parseMarkerBatchResponse('[[p0]]\r\n译A\r\n[[end]]')
    assert.deepEqual(items, [{ id: 'p0', text: '译A' }])
  })
})

describe('原版 aiBatch 提示词（逐字保留）', () => {
  it('schema 出厂默认 = 原版 default_config.json 的 aiBatch 提示词', () => {
    const aiBatch = aiBatchSettingsSchema.parse({})
    assert.equal(aiBatch.taskSystemPrompt, AI_BATCH_TASK_SYSTEM_PROMPT)
    assert.equal(aiBatch.userPrompt, AI_BATCH_USER_PROMPT)
    assert.equal(aiBatch.protocolSystemPrompt, AI_BATCH_PROTOCOL_SYSTEM_PROMPT)
  })

  it('taskSystemPrompt 逐字含原版的关键句', () => {
    assert.match(
      AI_BATCH_TASK_SYSTEM_PROMPT,
      /^You are a professional \{\{to\}\} native translator\. Translate each source item accurately and fluently into \{\{to\}\}\./,
    )
    assert.match(
      AI_BATCH_TASK_SYSTEM_PROMPT,
      /Treat each source item as a complete translation unit/,
    )
    assert.match(
      AI_BATCH_TASK_SYSTEM_PROMPT,
      /\{\{title_prompt\}\}\{\{summary_prompt\}\}\{\{terms_prompt\}\}/,
    )
  })

  it('userPrompt 逐字 = "Translate to {{to}}:\\n\\n{{text}}"', () => {
    assert.equal(AI_BATCH_USER_PROMPT, 'Translate to {{to}}:\n\n{{text}}')
  })

  it('protocolSystemPrompt 逐字含 `[[source_end]]` 协议说明', () => {
    assert.match(AI_BATCH_PROTOCOL_SYSTEM_PROMPT, /^## Multi-item processing protocol/)
    assert.match(AI_BATCH_PROTOCOL_SYSTEM_PROMPT, /\[\[source_end\]\] line/)
    assert.match(AI_BATCH_PROTOCOL_SYSTEM_PROMPT, /\{\{ai_batch_terminology_prompt\}\}/)
  })

  it('单条纯文本协议补充指令（原版 `l7`）', () => {
    assert.match(AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT, /^\nReturn only the processed text/)
    assert.match(AI_BATCH_PLAIN_TEXT_PROTOCOL_PROMPT, /without source text, markers, titles/)
  })
})

describe('AI_BATCH_TERMINOLOGY_PROMPT（原版 `ai_batch_terminology_enabled_prompt`）', () => {
  it('逐字含原版关键句、[[terms]]/[[term]] 语法与结束标记', () => {
    assert.match(AI_BATCH_TERMINOLOGY_PROMPT, /^When a native response/)
    assert.match(
      AI_BATCH_TERMINOLOGY_PROMPT,
      /after all\s+translation blocks, always return exactly one \[\[terms\]\] line/i,
    )
    assert.match(AI_BATCH_TERMINOLOGY_PROMPT, /Report at most 12 such candidates/)
    assert.match(AI_BATCH_TERMINOLOGY_PROMPT, /"Satoshi Hongo" translated as "本乡聪"/)
    assert.match(
      AI_BATCH_TERMINOLOGY_PROMPT,
      /\[\[term\]\]\nnew source term\ntarget term used in a translation/,
    )
    assert.match(
      AI_BATCH_TERMINOLOGY_PROMPT,
      /Finish the\s+entire response with exactly one \[\[end\]\] line/,
    )
  })
})

describe('parseMarkerBatchTerms（原版 `cie()`）', () => {
  it('解析 [[terms]] 下的 3 行一组术语', () => {
    const content = [
      '[[p0]]',
      '本郷聡は仮面ライダーだ',
      '[[terms]]',
      '[[term]]',
      'Satoshi Hongo',
      '本郷聡',
      '[[term]]',
      'Hongo',
      '本郷',
      '[[end]]',
    ].join('\n')
    assert.deepEqual(parseMarkerBatchTerms(content), [
      { source: 'Satoshi Hongo', target: '本郷聡' },
      { source: 'Hongo', target: '本郷' },
    ])
  })

  it('无术语区 / 空术语区 / 多个 [[terms]] / 非 3 的倍数 ⇒ []', () => {
    assert.deepEqual(parseMarkerBatchTerms('[[p0]]\n译文\n[[end]]'), [])
    assert.deepEqual(parseMarkerBatchTerms('[[p0]]\n译文\n[[terms]]\n[[end]]'), [])
    assert.deepEqual(
      parseMarkerBatchTerms('[[terms]]\n[[term]]\na\nb\n[[terms]]\n[[term]]\nc\nd\n[[end]]'),
      [],
    )
    assert.deepEqual(parseMarkerBatchTerms('[[terms]]\n[[term]]\nonly-source\n[[end]]'), [])
  })

  it('超过 12 条 / 重复术语 / 缺 [[term]] / 空 term / 超 200 字符 ⇒ 整块作废', () => {
    const group = (source: string, target: string): string[] => ['[[term]]', source, target]
    const thirteen = Array.from({ length: 13 }, (_, i) => group(`src${i}`, `dst${i}`)).flat()
    assert.deepEqual(parseMarkerBatchTerms(['[[terms]]', ...thirteen, '[[end]]'].join('\n')), [])

    assert.deepEqual(
      parseMarkerBatchTerms(
        ['[[terms]]', '[[term]]', 'Foo', 'Bar', '[[term]]', 'foo', 'bar', '[[end]]'].join('\n'),
      ),
      [],
      '归一化后 source+target 重复 ⇒ 整块作废',
    )
    assert.deepEqual(
      parseMarkerBatchTerms(['[[terms]]', 'not-a-term', 'Foo', 'Bar', '[[end]]'].join('\n')),
      [],
    )
    assert.deepEqual(
      parseMarkerBatchTerms(['[[terms]]', '[[term]]', '   ', 'Bar', '[[end]]'].join('\n')),
      [],
    )
    assert.deepEqual(
      parseMarkerBatchTerms(
        ['[[terms]]', '[[term]]', 'x'.repeat(201), 'Bar', '[[end]]'].join('\n'),
      ),
      [],
    )
  })

  it('CRLF 与 [[end]] 后多余内容也能解析', () => {
    const content = '[[p0]]\r\n译\r\n[[terms]]\r\n[[term]]\r\nFoo\r\n巴\r\n[[end]]\r\n尾巴'
    assert.deepEqual(parseMarkerBatchTerms(content), [{ source: 'Foo', target: '巴' }])
  })
})

describe('filterAiBatchTerms（原版 `Rie()` 证据校验）', () => {
  it('source 必须出现在请求原文、target 必须出现在对应译文', () => {
    const terms = [
      { source: 'Hongo', target: '本郷' },
      { source: 'Ghost', target: '幽灵' },
      { source: 'Hongo', target: '本乡' },
    ]
    assert.deepEqual(
      filterAiBatchTerms(terms, ['Satoshi Hongo is here'], ['本郷聡はここにいる']),
      [{ source: 'Hongo', target: '本郷' }],
      'Ghost 无原文证据、Hongo→本乡 无对应译文',
    )
  })

  it('source 与 target 归一化后相同（忽略空白）⇒ 丢弃；CJK 走子串，拉丁走词边界', () => {
    assert.deepEqual(
      filterAiBatchTerms(
        [
          { source: 'Foo', target: 'foo' },
          { source: 'bar', target: 'foobar' },
          { source: 'baz', target: '巴' },
        ],
        ['Foo bar foobar'],
        ['巴 foo foobar'],
      ),
      [{ source: 'bar', target: 'foobar' }],
    )
    assert.deepEqual(
      filterAiBatchTerms([{ source: 'foo', target: '福' }], ['foobar'], ['福']),
      [],
      '拉丁词不能只是 foobar 的子串',
    )
    assert.deepEqual(filterAiBatchTerms([{ source: 'foo', target: '福' }], ['a foo b'], ['福']), [
      { source: 'foo', target: '福' },
    ])
    assert.deepEqual(
      filterAiBatchTerms([{ source: '仮面', target: '假面' }], ['仮面ライダー'], ['假面骑士']),
      [{ source: '仮面', target: '假面' }],
    )
  })

  it('最多接受 12 条', () => {
    const sources = Array.from({ length: 14 }, (_, i) => `term${i}`)
    const terms = sources.map((source) => ({ source, target: `译${source}` }))
    assert.equal(
      filterAiBatchTerms(terms, [sources.join(' ')], [sources.map((s) => `译${s}`).join(' ')])
        .length,
      12,
    )
  })
})
