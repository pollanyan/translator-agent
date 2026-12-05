/**
 * `generalRule.excludeSelectorsRegexes` / `initialSelectorGlobalAttributes` 单测。
 *
 * 原版契约（本机 v1.34.4 `content_main.js`）：
 *   `DQe` @2361719 → `Cce` @2236072（打标，仅 main 口径）
 *   `M9`  @2233255 → `OGe` @2233433 → `HC` @1373569（正则排除）
 *   `Si`  @2269350（body 口径清空正则表）
 * 见 `src/content/exclude-regexps.ts` 头部注释。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  applyInitialGlobalAttributes,
  buildAsideFilterRule,
  clearInitialGlobalAttributes,
  elementExceedsAsideLimit,
  isExcludedByM9,
  matchesExcludeRegexps,
  parseExcludePattern,
  textWithinAsideLimit,
  type ExcludeRegexpTable,
} from '../../src/content/exclude-regexps.ts'
import { scanParagraphs } from '../../src/content/scanner.ts'
import { generalRuleSchema } from '../../src/shared/schema/user-settings.ts'

const DEFAULT_TABLE: ExcludeRegexpTable = generalRuleSchema.parse({}).excludeSelectorsRegexes

function dom(html: string): JSDOM {
  const instance = new JSDOM(`<!doctype html><body>${html}</body>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = instance.window.document
  globalThis.Node = instance.window.Node
  globalThis.NodeFilter = instance.window.NodeFilter
  globalThis.Element = instance.window.Element
  globalThis.HTMLElement = instance.window.HTMLElement
  return instance
}

describe('parseExcludePattern（原版 HC）', () => {
  it('`/pattern/flags` 形态拆出 pattern 与 flags', () => {
    assert.deepEqual(parseExcludePattern('/^.{0,50}$/'), {
      source: '^.{0,50}$',
      flags: '',
    })
    assert.deepEqual(parseExcludePattern('/^[A-Z0-9\\-_.]+$/g'), {
      source: '^[A-Z0-9\\-_.]+$',
      flags: 'g',
    })
  })

  it('普通字符串按原版用 `gi`（大小写不敏感）', () => {
    assert.deepEqual(parseExcludePattern('^Model$'), {
      source: '^Model$',
      flags: 'gi',
    })
  })
})

describe('matchesExcludeRegexps（原版 OGe）', () => {
  it('默认表与原版配置一致（3 组选择器）', () => {
    assert.deepEqual(Object.keys(DEFAULT_TABLE).sort(), [
      '.breadcrumbs',
      '[default-translate] a',
      'td,th',
    ])
  })

  it('带 default-translate 祖先的短链接 ≤50 字符 → 排除', () => {
    const d = dom('<nav default-translate="no"><a href="/x">Documentation</a></nav>')
    const a = d.window.document.querySelector('a')!
    assert.equal(matchesExcludeRegexps(a, DEFAULT_TABLE), true)
  })

  it('超过 50 字符的链接 → 不排除', () => {
    const long = 'A considerably longer navigation link label that exceeds fifty characters'
    const d = dom(`<nav default-translate="no"><a href="/x">${long}</a></nav>`)
    assert.equal(matchesExcludeRegexps(d.window.document.querySelector('a')!, DEFAULT_TABLE), false)
  })

  it('祖先没有 default-translate → 短链接不排除', () => {
    const d = dom('<nav><a href="/x">Documentation</a></nav>')
    assert.equal(matchesExcludeRegexps(d.window.document.querySelector('a')!, DEFAULT_TABLE), false)
  })

  it('`td,th` 的 `^Model$` 忽略大小写（原版 gi）', () => {
    const d = dom('<table><tr><td>model</td><td>Model</td></tr></table>')
    const cells = d.window.document.querySelectorAll('td')
    assert.equal(matchesExcludeRegexps(cells[0], DEFAULT_TABLE), true)
    assert.equal(matchesExcludeRegexps(cells[1], DEFAULT_TABLE), true)
  })

  it('`.breadcrumbs` 的 ≤50 字符文本 → 排除', () => {
    const d = dom('<div class="breadcrumbs">Home / Docs</div>')
    assert.equal(
      matchesExcludeRegexps(d.window.document.querySelector('div')!, DEFAULT_TABLE),
      true,
    )
  })

  it('空表 / undefined → 一律不排除（整页口径）', () => {
    const d = dom('<nav default-translate="no"><a href="/x">Home</a></nav>')
    const a = d.window.document.querySelector('a')!
    assert.equal(matchesExcludeRegexps(a, undefined), false)
    assert.equal(matchesExcludeRegexps(a, {}), false)
  })

  it('非法 CSS 选择器不抛异常', () => {
    const d = dom('<p>text</p>')
    assert.equal(
      matchesExcludeRegexps(d.window.document.querySelector('p')!, { '[[[': ['^x$'] }),
      false,
    )
  })
})

describe('applyInitialGlobalAttributes（原版 Cce）', () => {
  const rules = generalRuleSchema.parse({}).initialSelectorGlobalAttributes

  it('给 header / footer / nav 打 default-translate', () => {
    const d = dom('<header>hi</header><nav>links</nav><footer>end</footer>')
    const written = applyInitialGlobalAttributes(d.window.document.body, rules)
    assert.ok(written >= 4)
    assert.equal(d.window.document.querySelector('header')!.getAttribute('default-translate'), 'no')
    assert.equal(d.window.document.querySelector('nav')!.getAttribute('side'), '1')
    assert.equal(d.window.document.querySelector('footer')!.getAttribute('default-translate'), 'no')
  })

  it('非 selectAll 只取第一个匹配元素', () => {
    const d = dom('<nav>one</nav><nav>two</nav>')
    applyInitialGlobalAttributes(d.window.document.body, rules)
    const navs = d.window.document.querySelectorAll('nav')
    assert.equal(navs[0].getAttribute('default-translate'), 'no')
    // `nav:last-of-type` 会命中最后一个，所以第二个 nav 也可能被标记；
    // 这里只断言「第一个必被标记」这个稳定不变量。
    assert.equal(navs[0].getAttribute('side'), '1')
  })

  it('属性已相同则不重复写入', () => {
    const d = dom('<header default-translate="no" header="1">hi</header><footer>end</footer>')
    const first = applyInitialGlobalAttributes(d.window.document.body, rules)
    const second = applyInitialGlobalAttributes(d.window.document.body, rules)
    assert.equal(second, 0)
    assert.ok(first > 0)
  })

  it('selectAll 为真时标记全部匹配元素', () => {
    const d = dom('<nav>one</nav><nav>two</nav><nav>three</nav>')
    applyInitialGlobalAttributes(d.window.document.body, {
      nav: { selectAll: '1', 'default-translate': 'no' },
    })
    for (const nav of d.window.document.querySelectorAll('nav')) {
      assert.equal(nav.getAttribute('default-translate'), 'no')
    }
  })

  it('未传表 → 不改动 DOM', () => {
    const d = dom('<header>hi</header>')
    assert.equal(applyInitialGlobalAttributes(d.window.document.body, undefined), 0)
    assert.equal(
      d.window.document.querySelector('header')!.hasAttribute('default-translate'),
      false,
    )
  })
})

describe('textWithinAsideLimit（原版 Ree）', () => {
  // 出厂阈值：asideMaxTextCount=1000 / asideMaxWordCount=200
  const T = 1000
  const W = 200

  it('空串 / 空白 → trim 后长度 0 ≤ maxTextCount → 豁免', () => {
    assert.equal(textWithinAsideLimit('', T, W), true)
    assert.equal(textWithinAsideLimit('   ', T, W), true)
  })

  it('短文本（length ≤ maxTextCount）→ 豁免', () => {
    assert.equal(textWithinAsideLimit('Documentation', T, W), true)
    assert.equal(textWithinAsideLimit('x'.repeat(T), T, W), true)
  })

  it('超长但纯 ASCII 且词数少 → 豁免（看 split(" ").length）', () => {
    // 1 个词、1200 字符（> 1000，进词数分支）
    assert.equal(textWithinAsideLimit('x'.repeat(1200), T, W), true)
    // 200 个词、每词 5 字符 = 1199 > 1000，split(" ") = 200 ≤ 200 → 豁免
    const atLimit = Array.from({ length: 200 }, () => 'wwwww').join(' ')
    assert.equal(textWithinAsideLimit(atLimit, T, W), true)
  })

  it('超长 ASCII 且词数超限 → 不豁免', () => {
    // 201 词、每词 4 字符 = 1004 > 1000，split(" ") = 201 > 200
    const text = Array.from({ length: 201 }, () => 'wwww').join(' ')
    assert.equal(textWithinAsideLimit(text, T, W), false)
  })

  it('超长非 ASCII → 退化为长度 ≤ maxWordCount 判定', () => {
    // 非 ASCII 1200 字符 > 200 → 不豁免
    assert.equal(textWithinAsideLimit('中'.repeat(1200), T, W), false)
    // 150 字符 ≤ 1000 → 走第一个分支直接豁免
    assert.equal(textWithinAsideLimit('中'.repeat(150), T, W), true)
    // 非 ASCII 的 `length ≤ maxWordCount` 分支：需 t < n 才可达
    assert.equal(textWithinAsideLimit('中'.repeat(80), 50, 100), true)
    assert.equal(textWithinAsideLimit('中'.repeat(80), 50, 70), false)
  })

  it('⚠️ 与 F0 方向相反：同一段长 ASCII 文本 F0 为真、Ree 为假', () => {
    // 300 词、每词 3 字符 = 1199 > 1000，词数 300 > 200 ⇒ Ree false
    const text = Array.from({ length: 300 }, () => 'www').join(' ')
    assert.equal(textWithinAsideLimit(text, T, W), false) // Ree：不够短
    assert.equal(
      elementExceedsAsideLimit(
        (() => {
          const d = dom(`<p>${text}</p>`)
          return d.window.document.querySelector('p')!
        })(),
        67,
        12,
      ),
      true, // bce/F0：够长该译
    )
  })
})

describe('isExcludedByM9（原版 M9）', () => {
  const rule = {
    excludeSelectors: ['nav', '.skip'],
    selectors: ['.keep'],
    stayOriginalSelectors: ['kbd'],
    excludeSelectorsRegexes: { 'nav a': ['/^.{0,5}$/'] } as ExcludeRegexpTable,
  }

  it('正则表命中 → 排除（优先级最高，不受白名单豁免）', () => {
    const d = dom('<nav><a>Home</a><a class="keep">Keep</a></nav>')
    const a = d.window.document.querySelector('a')!
    const aKeep = d.window.document.querySelector('a.keep')!
    assert.equal(isExcludedByM9(a, rule), true)
    // 白名单也不能豁免正则表（原版 M9 第一行直接 return true）
    assert.equal(isExcludedByM9(aKeep, rule), true)
  })

  it('excludeSelectors 命中 + selectors 白名单命中 → 不排除', () => {
    const d = dom('<nav class="keep">text</nav>')
    assert.equal(isExcludedByM9(d.window.document.querySelector('nav')!, rule), false)
  })

  it('excludeSelectors 命中 + stayOriginalSelectors 命中 → 不排除（保留原文）', () => {
    const d = dom('<nav><kbd>Ctrl</kbd></nav>')
    // kbd 自身不在 excludeSelectors 里 → 不排除（走最后一行 false）
    assert.equal(isExcludedByM9(d.window.document.querySelector('kbd')!, rule), false)
  })

  it('excludeSelectors 命中、无豁免 → 排除', () => {
    const d = dom('<nav>links</nav><div class="skip">s</div>')
    assert.equal(isExcludedByM9(d.window.document.querySelector('nav')!, rule), true)
    assert.equal(isExcludedByM9(d.window.document.querySelector('div')!, rule), true)
  })

  it('未命中 → 不排除', () => {
    const d = dom('<p>ordinary prose</p>')
    assert.equal(isExcludedByM9(d.window.document.querySelector('p')!, rule), false)
  })
})

describe('elementExceedsAsideLimit（原版 bce）', () => {
  it('无文本节点 → false', () => {
    const d = dom('<div><img src="x.png" alt=""></div>')
    assert.equal(elementExceedsAsideLimit(d.window.document.querySelector('div')!, 67, 12), false)
  })

  it('单个文本节点超 asideMaxTextCountPerParagraph（67）→ true', () => {
    const d = dom(`<p>${'x'.repeat(68)}</p>`)
    assert.equal(elementExceedsAsideLimit(d.window.document.querySelector('p')!, 67, 12), true)
  })

  it('文本未超单段阈值 → false', () => {
    const d = dom('<p>short text</p>')
    assert.equal(elementExceedsAsideLimit(d.window.document.querySelector('p')!, 67, 12), false)
  })

  it('非 ASCII 文本 ≥ asideMaxWordCountPerParagraph（12）长度 → true', () => {
    const d = dom(`<p>${'中'.repeat(13)}</p>`)
    assert.equal(elementExceedsAsideLimit(d.window.document.querySelector('p')!, 67, 12), true)
  })

  it('含 Copyright 的文本节点整条跳过', () => {
    const d = dom(`<p>Copyright ${'x'.repeat(200)}</p>`)
    assert.equal(elementExceedsAsideLimit(d.window.document.querySelector('p')!, 67, 12), false)
  })

  it('M9 命中的子树被 FILTER_REJECT：长文本不计入', () => {
    // ⚠️ TreeWalker 不过滤**根节点本身**（DOM 规范）—— 原版 `bce(p, …)`
    // 的 `p` 是被判定的元素，M9 滤的是 `p` **内部**的排除子树。
    // 所以正确的测法是「根 = aside，内部 nav 子树含长文本」。
    const d = dom(`<aside><nav>${'x'.repeat(200)}</nav>tail</aside><p>ok</p>`)
    const asideEl = d.window.document.querySelector('aside')!
    assert.equal(elementExceedsAsideLimit(asideEl, 67, 12, { excludeSelectors: ['nav'] }), false)
    // 不传过滤规则时照算（对照）—— 200 字符文本节点 ≥ 67
    assert.equal(elementExceedsAsideLimit(asideEl, 67, 12), true)
  })
})

describe('buildAsideFilterRule（原版 Si 的 tags 折入）', () => {
  it('excludeTags 小写化、滤掉 code/img，拼接 excludeSelectors + additional', () => {
    const rule = buildAsideFilterRule({
      excludeTags: ['NAV', 'CODE', 'IMG', 'ASIDE'],
      excludeSelectors: ['.x'],
      additionalExcludeSelectors: ['.y'],
    })
    assert.deepEqual(rule.excludeSelectors, ['nav', 'aside', '.x', '.y'])
  })

  it('stayOriginalTags 小写化后拼 stayOriginalSelectors + additional', () => {
    const rule = buildAsideFilterRule({
      stayOriginalTags: ['KBD', 'SUP'],
      stayOriginalSelectors: ['.keep'],
      additionalStayOriginalSelectors: ['.keep2'],
    })
    assert.deepEqual(rule.stayOriginalSelectors, ['kbd', 'sup', '.keep', '.keep2'])
  })
})

describe('applyInitialGlobalAttributes 的 translate="no" 侧栏豁免（原版 Cce）', () => {
  const aside = {
    asideMaxTextCount: 1000,
    asideMaxWordCount: 200,
    asideMaxTextCountPerParagraph: 67,
    asideMaxWordCountPerParagraph: 12,
    filterRule: {},
  }

  it('短侧栏 → 打 translate="no"（不译）', () => {
    const d = dom('<aside>Short sidebar</aside>')
    const written = applyInitialGlobalAttributes(
      d.window.document.body,
      { aside: { translate: 'no' } },
      aside,
    )
    assert.equal(written, 1)
    assert.equal(d.window.document.querySelector('aside')!.getAttribute('translate'), 'no')
  })

  it('长侧栏（含超单段阈值段落）→ 不打标（照译）', () => {
    const d = dom(`<aside>${'x'.repeat(200)}</aside>`)
    const written = applyInitialGlobalAttributes(
      d.window.document.body,
      { aside: { translate: 'no' } },
      aside,
    )
    assert.equal(written, 0)
    assert.equal(d.window.document.querySelector('aside')!.hasAttribute('translate'), false)
  })

  it('Ree 判否（总量超长、词数超限）→ 不打标，且 bce 不触发（每段 < 67）', () => {
    // 45 个 <span>，每个 5 词 × 4 字符 = 24 字符 < 67 ⇒ bce false
    // span 之间留空格，保证 textContent 的词数不粘连：45×5 = 225 词、1124 字符 ⇒ Ree false
    const spans = Array.from({ length: 45 }, () => '<span>wwww wwww wwww wwww wwww</span>').join(
      ' ',
    )
    const d = dom(`<aside>${spans}</aside>`)
    assert.equal(
      applyInitialGlobalAttributes(d.window.document.body, { aside: { translate: 'no' } }, aside),
      0,
    )
  })

  it('Ree 通过且 bce 不触发（段落都短、总量短）→ 打标', () => {
    // 3 个 <span> × 30 字符（< 67）⇒ bce false；总长 92 < 1000 ⇒ Ree true ⇒ 打标
    const spans = Array.from({ length: 3 }, () => `<span>${'x'.repeat(30)}</span>`).join(' ')
    const d = dom(`<aside>${spans}</aside>`)
    assert.equal(
      applyInitialGlobalAttributes(d.window.document.body, { aside: { translate: 'no' } }, aside),
      1,
    )
  })

  it('空文本元素 → 不打标（原版 !y.trim() 直接 continue）', () => {
    const d = dom('<aside>   </aside>')
    assert.equal(
      applyInitialGlobalAttributes(d.window.document.body, { aside: { translate: 'no' } }, aside),
      0,
    )
  })

  it('出厂表用 default-translate → 不走豁免（与旧测试一致，不回归）', () => {
    const d = dom(`<header>${'x'.repeat(200)}</header>`)
    const rules = generalRuleSchema.parse({}).initialSelectorGlobalAttributes
    applyInitialGlobalAttributes(d.window.document.body, rules, aside)
    // 长 header 也照打 default-translate（豁免只对字面 translate 生效）
    assert.equal(d.window.document.querySelector('header')!.getAttribute('default-translate'), 'no')
  })

  it('M9 过滤规则生效：被排除子树里的长文本不触发 bce', () => {
    const d = dom(`<aside><nav>${'x'.repeat(200)}</nav>short tail</aside>`)
    const written = applyInitialGlobalAttributes(
      d.window.document.body,
      { aside: { translate: 'no' } },
      {
        ...aside,
        filterRule: buildAsideFilterRule({ excludeTags: ['NAV'] }),
      },
    )
    // nav 子树被 FILTER_REJECT ⇒ 只剩 "short tail" ⇒ bce false、Ree true ⇒ 打标
    assert.equal(written, 1)
    assert.equal(d.window.document.querySelector('aside')!.getAttribute('translate'), 'no')
  })
})

describe('scanner 集成：main 口径排除 / body 口径零影响', () => {
  const scanWith = (table: ExcludeRegexpTable | undefined, mark: boolean) => {
    const d = dom(
      '<nav><a href="/a">Documentation</a></nav>' +
        '<p>A long enough paragraph of ordinary prose about translation engines.</p>',
    )
    if (mark) {
      applyInitialGlobalAttributes(d.window.document.body, {
        nav: { 'default-translate': 'no' },
      })
    }
    return scanParagraphs({
      root: d.window.document.body,
      blockMinWordCount: 4,
      blockMinTextCount: 24,
      paragraphMinTextCount: 2,
      paragraphMinWordCount: 1,
      inlineTags: ['A', 'B', 'SPAN'],
      allBlockTags: ['P', 'DIV', 'LI', 'TD', 'NAV'],
      excludeSelectorsRegexes: table,
    }).paragraphs.map((p) => p.text.trim())
  }

  it('打了标记 + 正则表 → nav 短链接不成段', () => {
    const texts = scanWith(DEFAULT_TABLE, true)
    assert.ok(texts.some((t) => t.includes('ordinary prose')))
    assert.equal(
      texts.some((t) => t === 'Documentation'),
      false,
    )
  })

  it('未打标记 → nav 短链接照译', () => {
    const texts = scanWith(DEFAULT_TABLE, false)
    assert.ok(texts.some((t) => t === 'Documentation'))
  })

  it('整页口径（空表）→ 打标也不影响，短链接照译', () => {
    const texts = scanWith({}, true)
    assert.ok(texts.some((t) => t === 'Documentation'))
  })
})

describe('clearInitialGlobalAttributes（整页口径清 main 残留，F-243）', () => {
  const TABLE = generalRuleSchema.parse({}).initialSelectorGlobalAttributes

  it('移除 apply 写过的属性（default-translate / header / side）', () => {
    dom(`<header><h1 id="t">Title</h1></header><nav><a href="/x">x</a></nav>`)
    const before = applyInitialGlobalAttributes(document.body, TABLE)
    assert.ok(before > 0, 'apply 应先写入属性')
    assert.ok(document.querySelector('header')?.hasAttribute('default-translate'))

    const removed = clearInitialGlobalAttributes(document.body, TABLE)
    assert.ok(removed >= 2, `应移除多个属性（实际 ${removed}）`)
    assert.equal(document.querySelector('header')?.hasAttribute('default-translate'), false)
    assert.equal(document.querySelector('nav')?.hasAttribute('default-translate'), false)
    assert.equal(document.querySelector('header')?.hasAttribute('header'), false)
  })

  it('不碰页面原有属性（只删本表列出的名字）', () => {
    dom(`<header class="site-header" data-x="1"><h1>Title</h1></header>`)
    applyInitialGlobalAttributes(document.body, TABLE)
    clearInitialGlobalAttributes(document.body, TABLE)
    const header = document.querySelector('header')
    assert.equal(header?.getAttribute('class'), 'site-header', 'class 必须原样保留')
    assert.equal(header?.getAttribute('data-x'), '1', '自定义属性必须原样保留')
  })

  it('table 为 undefined / 空表 → 不做任何事', () => {
    dom(`<header default-translate="no"></header>`)
    assert.equal(clearInitialGlobalAttributes(document.body, undefined), 0)
    assert.equal(clearInitialGlobalAttributes(document.body, {}), 0)
    assert.equal(
      document.querySelector('header')?.getAttribute('default-translate'),
      'no',
      '没有表时不应删除任何属性',
    )
  })

  it('残留属性被清后，header 内的标题不再被 [default-translate] 排除', () => {
    dom(`<header default-translate="no"><h1>Translation</h1></header>`)
    // 残留命中：textContent 短的 a 才会被正则排除；这里断言属性本身
    assert.ok(document.querySelector('header')?.hasAttribute('default-translate'))
    clearInitialGlobalAttributes(document.body, TABLE)
    assert.equal(
      document.querySelector('header')?.hasAttribute('default-translate'),
      false,
      '清理后 header 不应再带 default-translate',
    )
  })
})
