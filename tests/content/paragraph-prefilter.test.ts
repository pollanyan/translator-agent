/**
 * 原版 `$d()` / `s2()` 段落预过滤判定内核的差分测试。
 *
 * 手法：把 v1.34.4 `content_main.js` @1367206 的 `$d` 与 @2352569 的 `s2`
 * **逐字抄成参考实现**，再对本项目的纯函数做多组输入差分比对。
 * 这样「逐字复刻」是可以被证伪的，而不是挑几个自认为对的用例自证。
 *
 * 本模块目前**只复刻内核、未接线**（接线会改请求体形态，需先复验基线）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildPlaceholderRegexp,
  decideParagraphPrefilter,
  isDigitsPunctOnly,
  isEmailOnly,
  isEmojiOnly,
  isHashtagOnly,
  isMentionOnly,
  isUrlOnly,
  shouldTranslateByDollarD,
  type DollarDInput,
} from '../../src/content/paragraph-prefilter.ts'

// ---------------------------------------------------------------------------
// 原版参考实现（逐字抄自 content_main.js）
// ---------------------------------------------------------------------------

function refPee(e: string): boolean {
  return !!(e && e.startsWith('@') && e.indexOf(' ') === -1)
}
function refKee(e: string): boolean {
  if (e && e.includes('://') && !e.includes(' ') && e.length < 512) {
    try {
      new URL(e)
      return true
    } catch {
      return false
    }
  }
  return false
}
function refLee(e: string): boolean {
  if (e && e.startsWith('#')) {
    if (e.split('#').length > 2) return false
    if (e.indexOf(' ') === -1) return true
  }
  return false
}
function refIee(e: string): boolean {
  return e ? /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/.test(e) : false
}
function refDee(e: string): boolean {
  return e ? /^[_\d:\-+.。，,% ]+$/.test(e) : false
}
function refNe(e: string): boolean {
  return /^[\u{1f300}-\u{1f5ff}\u{1f900}-\u{1f9ff}\u{1f600}-\u{1f64f}\u{1f680}-\u{1f6ff}\u{2600}-\u{26ff}\u{2700}-\u{27bf}\u{1f1e6}-\u{1f1ff}\u{1f191}-\u{1f251}\u{1f004}\u{1f0cf}\u{1f170}-\u{1f171}\u{1f17e}-\u{1f17f}\u{1f18e}\u{3030}\u{2b50}\u{2b55}\u{2934}-\u{2935}\u{2b05}-\u{2b07}\u{2b1b}-\u{2b1c}\u{3297}\u{3299}\u{303d}\u{00a9}\u{00ae}\u{2122}\u{23f3}\u{24c2}\u{23e9}-\u{23ef}\u{25b6}\u{23f8}-\u{23fa}]+$/u.test(
    e,
  )
}
function refNee(e: string): boolean {
  for (let t = 0; t < e.length; t += 1) if (e.charCodeAt(t) > 127) return false
  return true
}
function refF0(e: string | undefined, t: number, n: number): boolean {
  if (!e) return false
  const r = e.trim()
  return (!refNee(r) && r.length >= n) || r.length >= t
}

interface RefInput {
  noTranslateRegexp: string[]
  minTextCount: number
  minWordCount: number
  delimiters: string[]
  text: string
  html: string
}

function refDollarD(e: RefInput): boolean {
  const {
    noTranslateRegexp: t,
    minTextCount: n,
    minWordCount: r,
    delimiters: i,
    text: o,
    html: a,
  } = e
  const s = a || o
  let l = new RegExp(`${i[0]}(\\d+)${i[1]}`, 'gi')
  if (i.length > 2) {
    const c = i[2]
    l = new RegExp(`<${c}(\\d+)>(.*?)</${c}\\d+>`, 'gi')
  }
  let u = s.trim()
  u = u.replace(l, '')
  u = u.trim()
  return u === '' ||
    /^[\u200B\u200C\u200D\u2060\uFEFF]+$/.test(u) ||
    /^[0-9.,/#!$%^&*;:{}=\-_`~()\s]+$/.test(s) ||
    u.includes('</style>') ||
    u.includes('< styles>') ||
    refPee(u) ||
    refKee(u) ||
    refLee(u) ||
    refIee(u) ||
    refDee(u) ||
    refNe(u) ||
    l.test(u) ||
    (t && t.length > 0 && new RegExp(t.join('|'), 'gi').test(u))
    ? false
    : refF0(o?.trim(), n, r)
}

function refS2(e: RefInput): 'reject' | 'html' | 'text' {
  const s = e.text
  const l = e.html
  let g: string = l || s
  if (l && !refDollarD({ ...e, html: l })) {
    if (l === s) return 'reject'
    g = s
  }
  if (g !== l && !refDollarD({ ...e, html: '' })) return 'reject'
  return g === l && l ? 'html' : 'text'
}

// ---------------------------------------------------------------------------
// 差分输入矩阵
// ---------------------------------------------------------------------------

const DELIMITERS: string[][] = [
  ['{', '}'], // google / openai / cai / custom
  ['<code>', '</code>', 'b'], // bing / yandex
  ['#', '#'], // transmart / baidu
  ['{{', '}}', 'b'], // deepl / aliyun
  ['@', '#'], // azure / deeplx / qianfan
  ['🚠', '🚠'], // youdao
]

const TEXTS = [
  'Hello world, this is a normal English paragraph.',
  'https://example.com/anchor-gamma',
  'www.example.com',
  'custom://x',
  '@someone',
  '@someone mentioned this',
  '#topic',
  '#topic #another',
  'user.name@example.com',
  '12,345.67',
  '2026-11-08',
  'PHP',
  '这是一段中文正文内容',
  '😀🎉',
  '\u200B',
  '',
  '</style>',
  '< styles>',
  '{0}PHP',
  'The quick brown fox jumps over the lazy dog',
]

const HTMLS = [
  '',
  '<c0><c1><c2>https://example.com/anchor-gamma</c2></c1></c0><c3>&nbsp;</c3><c6></c6>',
  '<b0></b0>Hello world',
  '{0}PHP',
  'https://example.com/anchor-gamma',
]

const REGEXPS: string[][] = [[], ['foo', 'bar'], ['^\\d+\\s+MIN\\s+READ$']]

function toInput(
  text: string,
  html: string,
  delimiters: string[],
  regexps: string[],
): DollarDInput & RefInput {
  return {
    text,
    html,
    delimiters,
    noTranslateRegexps: regexps,
    noTranslateRegexp: regexps,
    minTextCount: 4,
    minWordCount: 1,
  }
}

describe('$d() 判定内核（对原版 JS 逐字差分）', () => {
  it('多引擎 delimiters × 多形态文本 × html × 正则表，全部逐项一致', () => {
    let cases = 0
    for (const delimiters of DELIMITERS) {
      for (const text of TEXTS) {
        for (const html of HTMLS) {
          for (const regexps of REGEXPS) {
            const input = toInput(text, html, delimiters, regexps)
            assert.equal(
              shouldTranslateByDollarD(input),
              refDollarD(input),
              `differ: ${JSON.stringify({ delimiters, text, html, regexps })}`,
            )
            cases += 1
          }
        }
      }
    }
    assert.equal(cases, 6 * 20 * 5 * 3)
  })

  it('不同阈值组合下也逐项一致（F0 用原始 text）', () => {
    for (const minTextCount of [0, 2, 4, 24]) {
      for (const minWordCount of [0, 1, 2, 5]) {
        for (const text of TEXTS) {
          const input = {
            ...toInput(text, '', ['{', '}'], []),
            minTextCount,
            minWordCount,
          }
          assert.equal(
            shouldTranslateByDollarD(input),
            refDollarD(input),
            `differ: ${JSON.stringify({ minTextCount, minWordCount, text })}`,
          )
        }
      }
    }
  })
})

describe('s2() 两步判定（含富文本降级）', () => {
  it('全部差分输入下 reject / html / text 三分支一致', () => {
    for (const delimiters of DELIMITERS) {
      for (const text of TEXTS) {
        for (const html of HTMLS) {
          const input = toInput(text, html, delimiters, [])
          assert.equal(
            decideParagraphPrefilter(input),
            refS2(input),
            `differ: ${JSON.stringify({ delimiters, text, html })}`,
          )
        }
      }
    }
  })

  it('html 判定不过时先降级为 text 再判第二次，不是直接丢段落', () => {
    // html 是纯数字 ⇒ NUMERIC_PUNCT_ONLY.test(s) 命中被排除；
    // 降级到带 token 的中文 text 后，s 含 `{` 不命中、u 也不命中任何判定 ⇒ 通过。
    // ⚠️ 不能用「带 token 的纯 URL」构造：去 token 后 u 仍是 URL，
    //    会被 kee() 排除，第二次判定本就该拒绝（这是原版语义，不是降级）。
    const input = toInput('{0}这是一段中文正文', '123', ['{', '}'], [])
    assert.equal(refDollarD({ ...input, html: input.html }), false)
    assert.equal(refDollarD({ ...input, html: '' }), true)
    assert.equal(decideParagraphPrefilter(input), 'text')
  })

  it('html === text 且判定不过 ⇒ 直接 reject（不降级）', () => {
    const input = toInput(
      'https://example.com/anchor-gamma',
      'https://example.com/anchor-gamma',
      ['{', '}'],
      [],
    )
    assert.equal(decideParagraphPrefilter(input), 'reject')
  })

  it('P2 形态：富文本 URL（含 <cN> token）被放行，纯文本 URL 被排除', () => {
    const p2Html =
      '<c0><c1><c2>https://example.com/anchor-gamma</c2></c1></c0><c3>&nbsp;</c3><c6></c6>'
    // text 必须非空：原版末尾是 `F0(o?.trim(), n, r)`，`o` 为空直接 false。
    const p2Text = '{0}https://example.com/anchor-gamma{1}&nbsp;'
    assert.equal(shouldTranslateByDollarD(toInput(p2Text, p2Html, ['{', '}'], [])), true)
    assert.equal(
      shouldTranslateByDollarD(toInput('https://example.com/anchor-gamma', '', ['{', '}'], [])),
      false,
    )
  })
})

describe('六个硬编码判定（我方此前零复刻）', () => {
  it('kee：URL 需含 ://、无空格、可 new URL()', () => {
    assert.equal(isUrlOnly('https://example.com/x'), true)
    assert.equal(isUrlOnly('custom://x'), true, '自定义 scheme 原版也排除')
    assert.equal(isUrlOnly('www.example.com'), false, '纯域名原版不排除')
    assert.equal(isUrlOnly('https://example.com/x and more'), false)
    assert.equal(isUrlOnly('https://example.com/x'.repeat(40)), false, '长度 >= 512')
    assert.equal(isUrlOnly('://not-a-url'), false)
  })

  it('Pee / Lee / Iee / Dee / $Ne 边界', () => {
    assert.equal(isMentionOnly('@someone'), true)
    assert.equal(isMentionOnly('@someone mentioned'), false)
    assert.equal(isHashtagOnly('#topic'), true)
    assert.equal(isHashtagOnly('#topic #another'), false, '两个 # 不排除')
    assert.equal(isEmailOnly('user.name@example.com'), true)
    assert.equal(isEmailOnly('user@example'), false)
    assert.equal(isDigitsPunctOnly('12,345.67'), true)
    assert.equal(isDigitsPunctOnly('12,345 元'), false)
    assert.equal(isEmojiOnly('😀🎉'), true)
    assert.equal(isEmojiOnly('😀 hi'), false)
  })

  it('纯数字标点正则测 s（未去 token）而非 u：反例锁定', () => {
    // ⚠️ 不能用 google 的 `{0}` token 构造：原版字符类
    // `[0-9.,/#!$%^&*;:{}=\-_`~()\s]` **本身就含 `{` `}`**，
    // `'{0}12$'` 会整体命中，两条路径结果一样，测不出差别。
    // 改用 bing 的成对 tag：s = '<b0></b0>12$' 含 `<`/`>` ⇒ 不命中；
    // 去 token 后 u = '12$' 是纯数字标点 ⇒ 会命中。
    // `$` 在 NUMERIC_PUNCT 里、但不在 Dee 里 ⇒ 其余判定都不拦截。
    // 若误把正则测到 u 上，本用例会从 true 变 false。
    const input = toInput('<b0></b0>12$', '', ['<code>', '</code>', 'b'], [])
    assert.equal(shouldTranslateByDollarD(input), true)
    assert.equal(refDollarD(input), true)
  })
})

describe('占位符正则（delimiters 两分支）', () => {
  it('两元素：google {0} / transmart #0# / azure @0#', () => {
    assert.equal(buildPlaceholderRegexp(['{', '}']).test('{0}'), true)
    assert.equal('{0}Hello'.replace(buildPlaceholderRegexp(['{', '}']), ''), 'Hello')
    assert.equal(buildPlaceholderRegexp(['#', '#']).test('#12#'), true)
    assert.equal(buildPlaceholderRegexp(['@', '#']).test('@3#'), true)
  })

  it('三元素：bing <b0></b0>，成对标签连内容一起吃掉', () => {
    const re = buildPlaceholderRegexp(['<code>', '</code>', 'b'])
    assert.equal(re.test('<b0></b0>'), true)
    assert.equal(
      '<b0>keep</b0>'.replace(buildPlaceholderRegexp(['<code>', '</code>', 'b']), ''),
      '',
    )
  })

  it('空 delimiters 不应把正文数字误当占位符（我方离线场景保护）', () => {
    // 原版 `_o(serviceConfig)` 恒返回有效分隔符；若照抄空串插值会得到
    // `/(\d+)/gi`，把「2026」这类数字整段删掉。
    const re = buildPlaceholderRegexp([])
    assert.equal(re.test('2026'), false)
    assert.equal(
      'Version 2026 is here'.replace(buildPlaceholderRegexp([]), ''),
      'Version 2026 is here',
    )
  })

  it('F0 门槛用原始含 token 的 text：PHP + {0} 可过 4 字门槛', () => {
    assert.equal(shouldTranslateByDollarD(toInput('{0}PHP', '', ['{', '}'], [])), true)
    assert.equal(shouldTranslateByDollarD(toInput('PHP', '', ['{', '}'], [])), false)
  })
})

/**
 * 与 e2e 夹具 `tests/comparison/fixtures/threshold.html` **同源**的判定期望。
 *
 * 真浏览器 e2e 在部分环境无法加载未打包扩展（`--load-extension` 被品牌版忽略），
 * 届时这组单测就是「门槛生效」的唯一可执行证据。两边样本**逐字一致**
 * —— e2e 里每个 `<p id>` 的文本，这里都有同名用例。
 *
 * 出厂阈值：`minTextCount = 5`、`minWordCount = 3`。
 */
describe('threshold.html 夹具的判定期望（与 e2e 同源）', () => {
  const MIN_TEXT = 5
  const MIN_WORD = 3
  /** 与 `shouldTranslateByDollarD` 的最小入参。 */
  const judge = (text: string): boolean =>
    shouldTranslateByDollarD({
      text,
      html: '',
      minTextCount: MIN_TEXT,
      minWordCount: MIN_WORD,
      delimiters: [],
    })

  it('长英文段落 → 翻', () => {
    assert.equal(
      judge(
        'This is a sufficiently long English paragraph that should definitely be translated because it exceeds the default minimum text count threshold by a comfortable margin.',
      ),
      true,
    )
  })

  it('中文 26 字 → 翻（非 ASCII 走 minWordCount=3）', () => {
    assert.equal(judge('这是一段中文内容，长度超过中文段落的最小门槛，应该被翻译处理。'), true)
  })

  it('短句 "Hi." → 不翻（ASCII 且 < minTextCount=5）', () => {
    assert.equal(judge('Hi.'), false)
  })

  it('"Hi there."（9 字符）→ **会翻**（英文按字符数，不是词数）', () => {
    // 原版  对 ASCII 只比 （字符数），不按词数。
    assert.equal(judge('Hi there.'), true)
  })

  it('纯数字 "12345 67890 24680" → 不翻', () => {
    assert.equal(judge('12345 67890 24680'), false)
  })

  it('纯 URL → 不翻', () => {
    assert.equal(judge('https://example.com/some/very/long/path/that/is/only/a/url'), false)
  })

  it('单个 hashtag（无空格）→ 不翻', () => {
    // `Lee()` 逐字：以 # 开头 + 只出现一个 # + 无空格 ⇒ 才算纯 hashtag。
    assert.equal(judge('#translation'), false)
  })

  it('多个 hashtag（有空格）→ **会翻**（原版 `Lee()` 明确要求无空格）', () => {
    // ⚠️ 这条不是缺陷：原版 `Lee()` 的实现就是
    //   `startsWith('#') && split('#').length <= 2 && indexOf(' ') === -1`
    // ⇒ 三个 hashtag 带空格**不满足**条件，会进翻译队列。
    assert.equal(judge('#translation #browser #extension'), true)
  })

  it('纯邮箱 → 不翻', () => {
    assert.equal(judge('someone@example.com'), false)
  })

  it('单个中文字 "短" → 不翻（非 ASCII 但 < minWordCount=3）', () => {
    assert.equal(judge('短'), false)
  })

  it('中文 3 字 → 刚好过 minWordCount', () => {
    assert.equal(judge('你好吗'), true)
  })
})
