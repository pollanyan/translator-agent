/**
 * 组合单测：src/shared/protocol/response.ts、src/shared/schema/translate-response.ts、
 * src/shared/lang.ts、src/shared/safe-regex.ts。
 *
 * 覆盖此前未覆盖的行 / 分支 / 函数：
 *   - response.ts ok / fail（14-15、19-20 行）
 *   - translate-response.ts parseOpenAiResponse / parseAnthropicResponse 及全部导出
 *     （128-134、143-152 行），含畸形 payload、缺字段、空数组、null、非对象
 *   - lang.ts isRtl / resolveLang / isSameLang / normalizeLangCode / isSameTargetLang
 *     等（168-169、282-289、293-296、307-328、342-353 行）
 *   - safe-regex.ts 错误输入与边界分支（62-63、86-87、97-98、118-119 行）
 * 断言以源码实际语义为准。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fail, ok } from '../../src/shared/protocol/response.ts'
import {
  MAX_PATTERN_LENGTH,
  MAX_TEST_TEXT_LENGTH,
  safeCompile,
  safeTest,
  safeTestWithFlags,
  safeWildcard,
} from '../../src/shared/safe-regex.ts'
import {
  anthropicResponseSchema,
  bingResponseSchema,
  googleResponseSchema,
  openAiResponseSchema,
  parseAnthropicResponse,
  parseBingResponse,
  parseGoogleResponse,
  parseOpenAiResponse,
} from '../../src/shared/schema/translate-response.ts'
import {
  AUTO_LANG,
  BING_LANG_MAP,
  GOOGLE_LANG_MAP,
  LANG_ALIASES,
  RTL_LANGUAGES,
  isRtl,
  isSameLang,
  isSameTargetLang,
  normalizeLangCode,
  resolveLang,
  toBingLang,
  toBingSourceLang,
  toGoogleLang,
  toGoogleSourceLang,
} from '../../src/shared/lang.ts'

describe('protocol/response.ts · ok / fail', () => {
  it('ok 构造成功响应（保留任意数据）', () => {
    assert.deepEqual(ok(1), { ok: true, data: 1 })
    const data = { a: [1, 2] }
    assert.deepEqual(ok(data), { ok: true, data })
    assert.equal(ok(data).ok, true)
  })

  it('fail 不带 path 时 error 无 path 字段', () => {
    assert.deepEqual(fail('E_CODE', '出错了'), {
      ok: false,
      error: { code: 'E_CODE', message: '出错了' },
    })
  })

  it('fail 带非空 path 时带上 path', () => {
    assert.deepEqual(fail('E', 'msg', 'field.name'), {
      ok: false,
      error: { code: 'E', message: 'msg', path: 'field.name' },
    })
  })

  it('fail 的 path 为空串（falsy）时不写 path', () => {
    assert.deepEqual(fail('E', 'msg', ''), {
      ok: false,
      error: { code: 'E', message: 'msg' },
    })
    assert.equal('path' in (fail('E', 'msg', '') as { error: object }).error, false)
  })
})

describe('translate-response.ts · 原始 schema 的 safeParse', () => {
  it('googleResponseSchema 合法 / 非法', () => {
    assert.equal(googleResponseSchema.safeParse(['a', 'b']).success, true)
    assert.equal(googleResponseSchema.safeParse({ data: [['a']] }).success, true)
    assert.equal(googleResponseSchema.safeParse({}).success, true) // data 可选
    assert.equal(googleResponseSchema.safeParse(123).success, false)
  })

  it('bingResponseSchema 合法 / 非法', () => {
    assert.equal(bingResponseSchema.safeParse([{ translations: [{ text: 'A' }] }]).success, true)
    assert.equal(bingResponseSchema.safeParse([{}]).success, true) // translations 可选
    assert.equal(bingResponseSchema.safeParse('x').success, false)
  })

  it('openAiResponseSchema 合法 / 非法', () => {
    assert.equal(
      openAiResponseSchema.safeParse({ choices: [{ message: { content: 'x' } }] }).success,
      true,
    )
    assert.equal(openAiResponseSchema.safeParse({}).success, true)
    assert.equal(
      openAiResponseSchema.safeParse({ choices: [{ message: { content: 1 } }] }).success,
      false,
    )
    assert.equal(openAiResponseSchema.safeParse('x').success, false)
  })

  it('anthropicResponseSchema 合法 / 非法', () => {
    assert.equal(
      anthropicResponseSchema.safeParse({ content: [{ type: 'text', text: 'x' }] }).success,
      true,
    )
    assert.equal(anthropicResponseSchema.safeParse({}).success, true)
    assert.equal(anthropicResponseSchema.safeParse({ content: [{ text: 1 }] }).success, false)
    assert.equal(anthropicResponseSchema.safeParse(null).success, false)
  })
})

describe('translate-response.ts · parseOpenAiResponse（128-134 行）', () => {
  it('合法：取首个 choice 的 message.content', () => {
    assert.equal(parseOpenAiResponse({ choices: [{ message: { content: '译文' } }] }), '译文')
  })

  it('空字符串 content 也按字符串返回', () => {
    assert.equal(parseOpenAiResponse({ choices: [{ message: { content: '' } }] }), '')
  })

  it('缺字段 / 空数组 / null / 非对象 → null', () => {
    assert.equal(parseOpenAiResponse({}), null)
    assert.equal(parseOpenAiResponse({ choices: [] }), null)
    assert.equal(parseOpenAiResponse({ choices: null }), null)
    assert.equal(parseOpenAiResponse({ choices: [{ message: { content: null } }] }), null)
    assert.equal(parseOpenAiResponse({ choices: [{}] }), null) // 缺 message
    assert.equal(parseOpenAiResponse(null), null)
    assert.equal(parseOpenAiResponse('x'), null)
    assert.equal(parseOpenAiResponse([]), null)
  })

  it('content 类型错误（schema 拒绝）→ null', () => {
    assert.equal(parseOpenAiResponse({ choices: [{ message: { content: 123 } }] }), null)
  })
})

describe('translate-response.ts · parseAnthropicResponse（143-152 行）', () => {
  it('拼接所有 text 块，过滤非 text 块', () => {
    assert.equal(
      parseAnthropicResponse({
        content: [
          { type: 'text', text: 'A' },
          { type: 'tool_use', text: 'IGNORED' },
          { type: 'text', text: 'B' },
        ],
      }),
      'AB',
    )
  })

  it('content 缺失 / 空数组 / 全非 text → null', () => {
    assert.equal(parseAnthropicResponse({}), null)
    assert.equal(parseAnthropicResponse({ content: undefined }), null)
    assert.equal(parseAnthropicResponse({ content: [] }), null)
    assert.equal(parseAnthropicResponse({ content: [{ type: 'tool_use', text: 'X' }] }), null)
  })

  it('拼接结果为空串 → null（text || null）', () => {
    assert.equal(parseAnthropicResponse({ content: [{ type: 'text', text: '' }] }), null)
  })

  it('畸形 payload：null / 非对象 / 字段类型错误 → null', () => {
    assert.equal(parseAnthropicResponse(null), null)
    assert.equal(parseAnthropicResponse('x'), null)
    assert.equal(parseAnthropicResponse({ content: 'not-array' }), null)
    assert.equal(parseAnthropicResponse({ content: [{ text: 1 }] }), null)
  })
})

describe('translate-response.ts · parseGoogleResponse / parseBingResponse（保持回归）', () => {
  it('Google：扁平 / 富文本双层 / 浏览器 API 形态', () => {
    assert.deepEqual(parseGoogleResponse(['A', 'B']), ['A', 'B'])
    assert.deepEqual(parseGoogleResponse([['A', 'a']]), ['A', 'a'])
    assert.deepEqual(parseGoogleResponse({ data: [['A', 'B', 'C']] }), ['A', 'B', 'C'])
    assert.equal(parseGoogleResponse({}), null)
    assert.equal(parseGoogleResponse('x'), null)
  })

  it('Bing：条数一致 / 不一致 / 空 / 缺字段 / 类型错误', () => {
    assert.deepEqual(parseBingResponse([{ translations: [{ text: 'A' }] }], 1), ['A'])
    assert.equal(parseBingResponse([{ translations: [{ text: 'A' }] }], 2), null)
    assert.equal(parseBingResponse([], 0), null)
    assert.equal(parseBingResponse([{}], 1), null)
    assert.equal(parseBingResponse([{ translations: [{ text: 1 }] }], 1), null)
    assert.equal(parseBingResponse('x', 1), null)
  })
})

describe('lang.ts · 常量', () => {
  it('AUTO_LANG / GOOGLE_LANG_MAP / RTL_LANGUAGES / LANG_ALIASES 存在', () => {
    assert.equal(AUTO_LANG, 'auto')
    assert.equal(GOOGLE_LANG_MAP['zh-HK'], 'zh-TW')
    assert.ok(RTL_LANGUAGES.has('ar'))
    assert.ok(Array.isArray(LANG_ALIASES.en))
    assert.ok(BING_LANG_MAP['zh-CN'] === 'zh-Hans')
  })
})

describe('lang.ts · isRtl（168-169 行）', () => {
  it('RTL 语言 true，其它 false', () => {
    for (const l of ['ar', 'arc', 'az', 'he', 'fa', 'ur']) assert.equal(isRtl(l), true)
    for (const l of ['en', 'zh-CN', 'ja', '']) assert.equal(isRtl(l), false)
  })
})

describe('lang.ts · toBingLang / toGoogleLang', () => {
  it('命中映射返回映射值，未命中原样透传', () => {
    assert.equal(toBingLang('zh-CN'), 'zh-Hans')
    assert.equal(toBingLang('zh-TW'), 'zh-Hant')
    assert.equal(toBingLang('auto'), '') // 映射值为空串，非 nullish
    assert.equal(toBingLang('unknown-xyz'), 'unknown-xyz')
    assert.equal(toGoogleLang('zh-HK'), 'zh-TW')
    assert.equal(toGoogleLang('pt-br'), 'pt')
    assert.equal(toGoogleLang('unknown-xyz'), 'unknown-xyz')
  })
})

describe('lang.ts · GOOGLE_LANG_MAP 与 v1.34.4 的 lre 逐条一致（2026-11-24 对齐）', () => {
  it('共 113 条（原版 content_main/DP.js:19 的 lre 数组）', () => {
    assert.equal(Object.keys(GOOGLE_LANG_MAP).length, 113)
  })

  it('v1.34.4 新增的 5 个码都在表里', () => {
    // 此前用的是 v1.34.3 的 sre（110 条），缺这 5 个 ⇒ 源语言命中时我们发 auto
    assert.equal(GOOGLE_LANG_MAP['fil'], 'tl')
    assert.equal(GOOGLE_LANG_MAP['sa'], 'sa')
    assert.equal(GOOGLE_LANG_MAP['sm'], 'sm')
    assert.equal(GOOGLE_LANG_MAP['sq'], 'sq')
    assert.equal(GOOGLE_LANG_MAP['ug'], 'ug')
  })

  it('v1.34.4 删掉的 2 个码不再出现（原版查不到 ⇒ 源语言发 auto）', () => {
    assert.equal('ti' in GOOGLE_LANG_MAP, false)
    assert.equal('zh-SG' in GOOGLE_LANG_MAP, false)
  })
})

describe('lang.ts · 源语言映射口径（原版 DP.js:505 / I6.js:396）', () => {
  it('toGoogleSourceLang：未登记 ⇒ auto，登记 ⇒ 映射值', () => {
    assert.equal(toGoogleSourceLang('en'), 'en')
    assert.equal(toGoogleSourceLang('zh-HK'), 'zh-TW')
    assert.equal(toGoogleSourceLang('fil'), 'tl')
    assert.equal(toGoogleSourceLang('zh-SG'), 'auto')
    assert.equal(toGoogleSourceLang('unknown-xyz'), 'auto')
  })

  it('toBingSourceLang：未登记 ⇒ 空串，登记 ⇒ 映射值', () => {
    assert.equal(toBingSourceLang('en'), 'en')
    assert.equal(toBingSourceLang('zh-HK'), 'zh-Hant')
    assert.equal(toBingSourceLang('auto'), '')
    assert.equal(toBingSourceLang('unknown-xyz'), '')
  })
})

describe('lang.ts · resolveLang（282-289 行，全分支）', () => {
  it('空 / 纯空白 → auto', () => {
    assert.equal(resolveLang(''), AUTO_LANG)
    assert.equal(resolveLang('   '), AUTO_LANG)
  })

  it('标准语言码（含 trim）→ 原码', () => {
    assert.equal(resolveLang('en'), 'en')
    assert.equal(resolveLang('zh-CN'), 'zh-CN')
    assert.equal(resolveLang('  ja  '), 'ja')
  })

  it('别名 → 标准码（首个匹配优先）', () => {
    assert.equal(resolveLang('英文'), 'en')
    assert.equal(resolveLang('英语'), 'en')
    assert.equal(resolveLang('中文'), 'zh-CN')
    assert.equal(resolveLang('日语'), 'ja')
    assert.equal(resolveLang('藏语'), 'bo')
    assert.equal(resolveLang('zh-Hant'), 'zh-CN') // en 之后第一个命中
  })

  it('未识别 → auto', () => {
    assert.equal(resolveLang('???'), AUTO_LANG)
    assert.equal(resolveLang('klingon'), AUTO_LANG)
  })
})

describe('lang.ts · isSameLang（293-296 行，全分支）', () => {
  it('完全相等直接 true', () => {
    assert.equal(isSameLang('en', 'en'), true)
    assert.equal(isSameLang('zh-HK', 'zh-HK'), true)
  })

  it('zh-HK 归一为 zh-TW 后相等', () => {
    assert.equal(isSameLang('zh-HK', 'zh-TW'), true)
    assert.equal(isSameLang('zh-TW', 'zh-HK'), true)
  })

  it('不同语言 false（覆盖 norm 的两分支）', () => {
    assert.equal(isSameLang('en', 'fr'), false)
    assert.equal(isSameLang('zh-CN', 'zh-TW'), false)
  })
})

describe('lang.ts · normalizeLangCode（307-328 行，全分支）', () => {
  it('非字符串 / und → auto', () => {
    assert.equal(normalizeLangCode(123 as unknown as string), 'auto')
    assert.equal(normalizeLangCode(null as unknown as string), 'auto')
    assert.equal(normalizeLangCode(undefined as unknown as string), 'auto')
    assert.equal(normalizeLangCode('und'), 'auto')
    assert.equal(normalizeLangCode('UND'), 'auto')
  })

  it('zh 系列：zh / zh-hans → zh-CN；zh-hk → zh-HK', () => {
    assert.equal(normalizeLangCode('zh'), 'zh-CN')
    assert.equal(normalizeLangCode('ZH'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-hans'), 'zh-CN')
    assert.equal(normalizeLangCode('ZH-Hans-CN'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-HK'), 'zh-HK')
    assert.equal(normalizeLangCode('zh-hk-x'), 'zh-HK')
  })

  it('zh-hant / zh-tw / yue → zh-TW（覆盖 || 三分支）', () => {
    assert.equal(normalizeLangCode('zh-hant'), 'zh-TW')
    assert.equal(normalizeLangCode('zh-tw'), 'zh-TW')
    assert.equal(normalizeLangCode('ZH-TW'), 'zh-TW')
    assert.equal(normalizeLangCode('yue'), 'zh-TW')
    assert.equal(normalizeLangCode('YUE'), 'zh-TW')
  })

  it('其它 zh-* → zh-CN；iw → he；jv → jw', () => {
    assert.equal(normalizeLangCode('zh-SG'), 'zh-CN')
    assert.equal(normalizeLangCode('zh-foo'), 'zh-CN')
    assert.equal(normalizeLangCode('iw'), 'he')
    assert.equal(normalizeLangCode('IW'), 'he')
    assert.equal(normalizeLangCode('jv'), 'jw')
  })

  it('标准表命中 → 标准码（含大小写归一）', () => {
    assert.equal(normalizeLangCode('ja'), 'ja')
    assert.equal(normalizeLangCode('pt-br'), 'pt-br')
    assert.equal(normalizeLangCode('PT-BR'), 'pt-br')
  })

  it('含 - 且前缀命中 → 前缀标准码；不命中 → auto', () => {
    assert.equal(normalizeLangCode('pt-zzz'), 'pt')
    assert.equal(normalizeLangCode('qq-zzz'), 'auto')
  })

  it('无 - 且查不到 → auto（末尾 return）', () => {
    assert.equal(normalizeLangCode('unknown'), 'auto')
    assert.equal(normalizeLangCode('qwerty'), 'auto')
  })
})

describe('lang.ts · isSameTargetLang（342-353 行，全分支）', () => {
  it('归一后相等 → true（from === to 早返回）', () => {
    assert.equal(isSameTargetLang('zh', 'zh-Hans'), true)
    assert.equal(isSameTargetLang('en', 'EN'), true)
  })

  it('默认（无 options）不同语言 → false', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-TW'), false)
    assert.equal(isSameTargetLang('en', 'fr'), false)
  })

  it('ignoreZhCNandZhTW=true 且都是 zh → true', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-TW', { ignoreZhCNandZhTW: true }), true)
    assert.equal(isSameTargetLang('zh-HK', 'zh-TW', { ignoreZhCNandZhTW: true }), true)
  })

  it('ignoreZhCNandZhTW=true 但有一方非 zh → false（&& 的两分支）', () => {
    assert.equal(isSameTargetLang('en', 'zh-TW', { ignoreZhCNandZhTW: true }), false)
    assert.equal(isSameTargetLang('zh-CN', 'en', { ignoreZhCNandZhTW: true }), false)
    assert.equal(isSameTargetLang('en', 'fr', { ignoreZhCNandZhTW: true }), false)
  })

  it('ignoreZhCNandZhTW=false 不生效', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-TW', { ignoreZhCNandZhTW: false }), false)
  })
})

describe('safe-regex.ts · 常量', () => {
  it('MAX_PATTERN_LENGTH / MAX_TEST_TEXT_LENGTH', () => {
    assert.equal(MAX_PATTERN_LENGTH, 500)
    assert.equal(MAX_TEST_TEXT_LENGTH, 10_000)
  })
})

describe('safe-regex.ts · safeCompile（成功 / 语法错误 / 超长 / 缓存）', () => {
  it('合法模式返回 RegExp', () => {
    const re = safeCompile('^abc$')
    assert.ok(re instanceof RegExp)
    assert.equal(re?.test('abc'), true)
  })

  it('语法错误 / 超长模式返回 null', () => {
    assert.equal(safeCompile('('), null)
    assert.equal(safeCompile('a'.repeat(MAX_PATTERN_LENGTH + 1)), null)
  })

  it('相同模式命中编译缓存（返回同一引用）', () => {
    const a = safeCompile('^cache-hit$')
    const b = safeCompile('^cache-hit$')
    assert.equal(a, b)
  })
})

describe('safe-regex.ts · safeTest（全部行 / 分支，含 62-63 防御 catch）', () => {
  it('合法匹配 / 不匹配', () => {
    assert.equal(safeTest('foo', 'a foo b'), true)
    assert.equal(safeTest('^foo$', 'bar'), false)
  })

  it('无效模式 / 超长模式 → false（!compiled 分支）', () => {
    assert.equal(safeTest('(', 'x'), false)
    assert.equal(safeTest('a'.repeat(MAX_PATTERN_LENGTH + 1), 'x'), false)
  })

  it('被测文本超过上限时截断后再匹配', () => {
    const notTruncated = 'x'.repeat(9997) + 'END' // 恰好 10000
    const truncated = 'x'.repeat(10_000) + 'END' // 10003 → 截断
    assert.equal(safeTest('END$', notTruncated), true)
    assert.equal(safeTest('END$', truncated), false)
  })

  it('compiled.test 抛错时防御性返回 false（62-63 行）', () => {
    // Symbol 无法被 ToString，RegExp.prototype.test 会抛 TypeError，落入 catch
    assert.equal(safeTest('foo', Symbol('x') as unknown as string), false)
    assert.equal(safeTest('foo', 'a foo b'), true) // 同模式的正常输入作对照
  })
})

describe('safe-regex.ts · safeTestWithFlags（全部分支，含 86-87 / 97-98 防御 catch）', () => {
  it('flags 生效：忽略大小写 / 大小写敏感', () => {
    assert.equal(safeTestWithFlags('^MODEL$', 'i', 'model'), true)
    assert.equal(safeTestWithFlags('^MODEL$', '', 'model'), false)
  })

  it('g 标志逐次重置 lastIndex，且命中编译缓存', () => {
    assert.equal(safeTestWithFlags('a', 'g', 'a'), true)
    assert.equal(safeTestWithFlags('a', 'g', 'a'), true)
  })

  it('非法正则 / 非法 flags → false（86-87 行 catch）', () => {
    assert.equal(safeTestWithFlags('(', 'i', 'x'), false)
    assert.equal(safeTestWithFlags('a', 'zzz', 'abc'), false)
    assert.equal(safeTestWithFlags('a'.repeat(MAX_PATTERN_LENGTH + 1), 'i', 'x'), false)
  })

  it('被测文本截断', () => {
    const notTruncated = 'x'.repeat(9997) + 'END'
    const truncated = 'x'.repeat(10_000) + 'END'
    assert.equal(safeTestWithFlags('END$', 'i', notTruncated), true)
    assert.equal(safeTestWithFlags('END$', 'i', truncated), false)
  })

  it('compiled.test 抛错时防御性返回 false（97-98 行）', () => {
    assert.equal(safeTestWithFlags('foo', 'i', Symbol('y') as unknown as string), false)
    assert.equal(safeTestWithFlags('foo', 'i', 'FOO'), true) // 正常输入对照
  })
})

describe('safe-regex.ts · safeWildcard（成功 / 转义 / 超长 / 118-119 防御 catch）', () => {
  it('* 转 .* 并锚定首尾', () => {
    const re = safeWildcard('*.example.com')
    assert.ok(re instanceof RegExp)
    assert.equal(re?.test('en.example.com'), true)
    assert.equal(re?.test('example.com'), false)
  })

  it('特殊字符按字面量转义', () => {
    const re = safeWildcard('a.b')
    assert.equal(re?.test('a.b'), true)
    assert.equal(re?.test('axb'), false)
    assert.equal(safeWildcard('a*b')?.test('aXXb'), true)
  })

  it('超长模式返回 null', () => {
    assert.equal(safeWildcard('a'.repeat(MAX_PATTERN_LENGTH + 1)), null)
  })

  it('构造结果抛错时防御性返回 null（118-119 行）', () => {
    // 注入一个 replace 返回非法正则源的对象，让 `new RegExp('^' + escaped + '$')` 抛 SyntaxError
    const invalid = {
      length: 3,
      replace: () => '(',
    }
    assert.equal(safeWildcard(invalid as unknown as string), null)
  })
})
