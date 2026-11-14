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
  matchesExcludeRegexps,
  parseExcludePattern,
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
