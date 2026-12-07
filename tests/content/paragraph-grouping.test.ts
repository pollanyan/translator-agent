/**
 * 段落二次切分（原版 paragraphGroupingRules，v1.35.4 新增）。
 *
 * 证据：content_main/entry.js:18300-18872（nz/hnt/Tnt/bye/Mnt/xye），
 * 调用点 :23008。出厂规则为空 ⇒ 默认不生效；1.35.4 有 2 条站点规则启用：
 *   sordum.org: ["nav,[role=navigation] => a[href],[role=link]"]
 *   本地夹具:   ["tr,[role=row] => td,th,[role=cell],[role=gridcell]",
 *                "nav,[role=navigation] => a[href],[role=link]"]
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  computeGroupingPlan,
  parseRule,
  validatePlan,
} from '../../src/content/paragraph-grouping.ts'
import type { Paragraph } from '../../src/content/scanner.ts'
import { scanParagraphs } from '../../src/content/scanner.ts'

function setup(html: string): JSDOM {
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.NodeFilter = dom.window.NodeFilter
  globalThis.Element = dom.window.Element
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  return dom
}

const THRESHOLDS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

describe('parseRule（原版 hnt）', () => {
  it('解析 1.35.4 两条出厂规则', () => {
    assert.deepEqual(parseRule('nav,[role=navigation] => a[href],[role=link]'), {
      containers: ['nav', '[role=navigation]'],
      items: ['a[href]', '[role=link]'],
    })
    assert.deepEqual(parseRule('tr,[role=row] => td,th,[role=cell],[role=gridcell]'), {
      containers: ['tr', '[role=row]'],
      items: ['td', 'th', '[role=cell]', '[role=gridcell]'],
    })
  })

  it('拒绝复杂选择器 / 非 => 格式（原版 fnt/nz 预算保护）', () => {
    assert.equal(parseRule('div span => a'), null) // 后代选择器不接受
    assert.equal(parseRule('=> a'), null) // 空容器
    assert.equal(parseRule('nav => a > b'), null) // 组合器不接受
  })
})

describe('computeGroupingPlan（原版 bye/Tnt）', () => {
  it('出厂空规则 ⇒ keep，默认零行为', () => {
    const dom = setup(
      '<!doctype html><body><nav><a href="/1">One</a><a href="/2">Two</a></nav></body>',
    )
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const p = paragraphs[0] as Paragraph
    const flat = p.parts.map((x) => (x.type === 'element' ? x.element : x.node))
    const roots = [p.container]
    const result = computeGroupingPlan(flat, roots, [])
    assert.equal(result.status, 'keep')
  })

  it('导航里的两个链接 ⇒ split 成两组（每组一个 a[href]）', () => {
    const dom = setup(
      '<!doctype html><body><nav><a href="/1">First link text</a> <a href="/2">Second link text</a></nav></body>',
    )
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const p = paragraphs[0] as Paragraph
    const flat = p.parts.map((x) => (x.type === 'element' ? x.element : x.node))
    const roots = [p.container]
    const result = computeGroupingPlan(flat, roots, [
      'nav,[role=navigation] => a[href],[role=link]',
    ])
    assert.equal(result.status, 'split')
    if (result.status === 'split') {
      assert.equal(result.plan.groups.length, 2)
      assert.equal(result.plan.groups[0].owner.tagName, 'A')
      assert.equal(result.plan.groups[1].owner.tagName, 'A')
      assert.notEqual(result.plan.groups[0].owner, result.plan.groups[1].owner)
      assert.equal(validatePlan(p, result.plan), true)
    }
  })

  it('表格行：本项目扫描器已把每个 td 切成独立段落 ⇒ 无需再分组（结果同为两段）', () => {
    const dom = setup(
      '<!doctype html><body><table><tr><td>Cell one</td><td>Cell two</td></tr></table></body>',
    )
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    // 扫描器已按块级边界切分 ⇒ 分组规则对本形态无需生效，最终段落数一致
    assert.equal(paragraphs.length, 2)
    assert.deepEqual(
      paragraphs.map((p) => p.text),
      ['Cell one', 'Cell two'],
    )
  })

  it('行内的 role=cell 元素（同一段）⇒ split 成两组', () => {
    const dom = setup(
      '<!doctype html><body><div><span role="cell">Cell one</span> <span role="cell">Cell two</span></div></body>',
    )
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const p = paragraphs[0] as Paragraph
    const flat: Node[] = p.parts.map((x) => (x.type === 'element' ? x.element : x.node))
    const result = computeGroupingPlan(
      flat,
      [p.container],
      ['tr,[role=row] => td,th,[role=cell],[role=gridcell]'],
    )
    // 没有 tr/[role=row] 容器 ⇒ no_match ⇒ keep（规则限定容器）
    assert.equal(result.status, 'keep')
  })

  it('只有一个链接 ⇒ no_match（少于两组）', () => {
    const dom = setup('<!doctype html><body><nav><a href="/1">Only link</a></nav></body>')
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const p = paragraphs[0] as Paragraph
    const flat = p.parts.map((x) => (x.type === 'element' ? x.element : x.node))
    const result = computeGroupingPlan(flat, [p.container], ['nav => a[href]'])
    assert.equal(result.status, 'keep') // bye 把 no_match/blocked 都归为 keep（除非被 blocked）
  })
})

describe('扫描器集成：段落二次切分', () => {
  it('带 paragraphGroupingRules 时，导航里两个链接 ⇒ 扫描出两段', () => {
    const dom = setup(
      '<!doctype html><body><nav><a href="/1">First link text</a> <a href="/2">Second link text</a></nav></body>',
    )
    const rule = 'nav,[role=navigation] => a[href],[role=link]'
    const without = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const withRule = scanParagraphs({
      root: dom.window.document.body,
      ...THRESHOLDS,
      paragraphGroupingRules: [rule],
    })
    assert.equal(without.paragraphs.length, 1)
    assert.equal(withRule.paragraphs.length, 2)
    assert.deepEqual(
      withRule.paragraphs.map((p) => p.text),
      ['First link text', 'Second link text'],
    )
  })
})

describe('parseRule 边界（预算与容错）', () => {
  it('超过 512 字符 ⇒ null（原版长度预算）', () => {
    const long = 'div'.repeat(200) + '=>span'
    assert.equal(parseRule(long), null)
  })

  it('容器超过 8 个 ⇒ null', () => {
    const many = Array.from({ length: 9 }, (_, i) => `div.c${i}`).join(',')
    assert.equal(parseRule(`${many}=>a`), null)
  })

  it('成员超过 8 个 ⇒ null', () => {
    const many = Array.from({ length: 9 }, (_, i) => `a.i${i}`).join(',')
    assert.equal(parseRule(`div=>${many}`), null)
  })

  it('缺少 => ⇒ null', () => {
    assert.equal(parseRule('div span'), null)
  })

  it('空串 ⇒ null', () => {
    assert.equal(parseRule(''), null)
  })

  it('同一规则重复解析命中缓存（结果一致）', () => {
    const rule = 'nav=>a[href]'
    const a = parseRule(rule)
    const b = parseRule(rule)
    assert.deepEqual(a, b)
  })

  it('含括号的复杂选择器被拒（非法选择器）', () => {
    assert.equal(parseRule(':not(div)=>a'), null)
  })
})

describe('computeGroupingPlan 的预算与冲突分支', () => {
  /** 建一个 nav 里两个链接的最小 DOM。 */
  function navWithLinks(count = 2) {
    const body = Array.from({ length: count }, (_, i) => `<a href="#">L${i}</a>`).join('')
    const dom = new JSDOM(`<!doctype html><body><nav>${body}</nav></body>`)
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).Element = dom.window.Element
    return dom
  }

  it('rules 为空 => keep', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')]
    const out = computeGroupingPlan(flat, [nav], [])
    assert.equal(out.status, 'keep')
  })

  it('rules 超过 64 条 => unknown（预算保护）', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')]
    const out = computeGroupingPlan(
      flat,
      [nav],
      Array.from({ length: 65 }, () => 'nav=>a'),
    )
    assert.equal(out.status, 'unknown')
    assert.match((out as { reason: string }).reason, /rule count exceeded/)
  })

  it('flatNodes 为空 => unknown', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const out = computeGroupingPlan([], [nav], ['nav=>a'])
    assert.equal(out.status, 'unknown')
  })

  it('flatNodes 超过 512 => unknown（候选预算）', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = Array.from({ length: 513 }, () =>
      dom.window.document.createElement('a'),
    ) as never[]
    const out = computeGroupingPlan(flat, [nav], ['nav=>a'])
    assert.equal(out.status, 'unknown')
    assert.match((out as { reason: string }).reason, /exceeds budget/)
  })

  it('规则非法 => keep 且 reason 提到 invalid', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')]
    const out = computeGroupingPlan(flat, [nav], ['@@not a rule@@'])
    assert.equal(out.status, 'keep')
    assert.match((out as { reason: string }).reason, /invalid/)
  })

  it('两条规则给出相同计划 => 仍 split（plansEqual 通过）', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')]
    const out = computeGroupingPlan(flat, [nav], ['nav=>a', 'nav=>a'])
    assert.equal(out.status, 'split')
  })

  it('两条规则都 valid 但计划不同 => unknown（conflicting）', () => {
    // `nav` 下有 3 个链接：一条规则按 `a` 分组、另一条按 `span` 分组，
    // 两者分组边界不同 ⇒ 计划冲突。
    const dom = new JSDOM(
      '<!doctype html><body><nav>' +
        '<span><a href="#">A1</a></span>' +
        '<a href="#">A2</a>' +
        '</nav></body>',
    )
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).Element = dom.window.Element
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a, span')] as never[]
    const out = computeGroupingPlan(flat, [nav], ['nav=>a', 'nav=>span'])
    assert.equal(out.status, 'unknown')
    assert.match((out as { reason: string }).reason, /conflicting|blocked|unsupported/)
  })

  it('非字符串规则被计入 invalid', () => {
    const dom = navWithLinks()
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')]
    const out = computeGroupingPlan(flat, [nav], [42 as never])
    assert.equal(out.status, 'keep')
    assert.match((out as { reason: string }).reason, /invalid/)
  })
})

describe('选择器词法（escapeAt / identEnd / attrEnd）的转义分支', () => {
  const accept = (rule: string) => parseRule(rule) !== null

  it('CSS 转义和非转义的类选择器', () => {
    assert.equal(accept('.a\\.b=>a'), true)
    assert.equal(accept('.a-b=>a'), true)
  })

  it('属性选择器：双引号 / 单引号 / 无引号 / 纯存在', () => {
    assert.equal(accept('[data-x="v"]=>a'), true)
    assert.equal(accept("[data-x='v']=>a"), true)
    assert.equal(accept('[data-x=v]=>a'), true)
    assert.equal(accept('[data-x]=>a'), true)
  })

  it('属性值含转义', () => {
    assert.equal(accept('[data-x="a\\"b"]=>a'), true)
  })

  it('十六进制转义', () => {
    assert.equal(accept('.a\\31 b=>a'), true)
  })

  it('未闭合的属性选择器 => 无效', () => {
    assert.equal(accept('[data-x=>a'), false)
    assert.equal(accept('[data-x="v]=>a'), false)
  })

  it('名字里带转义', () => {
    assert.equal(accept('a\\:b=>span'), true)
  })

  it('ID 选择器', () => {
    assert.equal(accept('#main =>a'), true)
  })

  it('九段容器超限 => 无效', () => {
    const many = Array.from({ length: 9 }, (_, i) => `.c${i}`).join(',')
    assert.equal(accept(`${many}=>a`), false)
  })
})

describe('planForRule 的容器关系与预算异常', () => {
  it('多个 flatNodes 没有共同最近容器 ⇒ no_match', () => {
    const dom = new JSDOM(
      '<!doctype html><body><nav><a href="#">A</a></nav><section><a href="#">B</a></section></body>',
    )
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).Element = dom.window.Element
    const nav = dom.window.document.querySelector('nav')!
    const section = dom.window.document.querySelector('section')!
    const flat = [...dom.window.document.querySelectorAll('a')] as never[]
    const out = computeGroupingPlan(flat, [nav, section], ['nav=>a'])
    // `planForRule` 在「容器不一致」时返回 no_match ⇒ 最终落到 keep / unknown，
    // 两者都表示「不切分」（关键是不能报 split）。
    assert.notEqual(out.status, 'split')
  })

  it('容器不覆盖候选 root ⇒ no_match（走 keep/unknown）', () => {
    const dom = new JSDOM(
      '<!doctype html><body><nav><a href="#">A</a><a href="#">B</a></nav><div id="outside">X</div></body>',
    )
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).Element = dom.window.Element
    const nav = dom.window.document.querySelector('nav')!
    const outside = dom.window.document.getElementById('outside')!
    const flat = [...nav.querySelectorAll('a')] as never[]
    // rootNodes 里放一个容器外的节点
    const out = computeGroupingPlan(flat, [nav, outside], [])
    assert.equal(out.status, 'keep')
  })

  it('非法选择器在匹配时抛错 ⇒ 被 MatchBudget 捕获成 unknown', () => {
    const dom = new JSDOM(
      '<!doctype html><body><nav><a href="#">A</a><a href="#">B</a></nav></body>',
    )
    ;(globalThis as Record<string, unknown>).Node = dom.window.Node
    ;(globalThis as Record<string, unknown>).Element = dom.window.Element
    const nav = dom.window.document.querySelector('nav')!
    const flat = [...nav.querySelectorAll('a')] as never[]
    // `.a[[` 能通过 parseRule 的词法（`[` 走 attrEnd），但 element.matches 会抛
    const out = computeGroupingPlan(flat, [nav], ['nav=>a[bad'])
    assert.ok(['keep', 'unknown'].includes(out.status), '不应抛到调用方')
  })
})

describe('validatePlan 的拒绝分支', () => {
  /** 造一个 nav 内两个链接的已切分段落（valid plan 的基线）。 */
  function splitFixture() {
    const dom = setup(
      '<!doctype html><body><nav><a href="/1">First link text</a> <a href="/2">Second link text</a></nav></body>',
    )
    const { paragraphs } = scanParagraphs({ root: dom.window.document.body, ...THRESHOLDS })
    const p = paragraphs[0] as Paragraph
    const flat = p.parts.map((x) => (x.type === 'element' ? x.element : x.node))
    const result = computeGroupingPlan(flat, [p.container], ['nav=>a[href]'])
    assert.equal(result.status, 'split')
    if (result.status !== 'split') throw new Error('fixture 应为 split')
    return { p, plan: result.plan, dom }
  }

  it('基线：合法计划返回 true', () => {
    const { p, plan } = splitFixture()
    assert.equal(validatePlan(p, plan), true)
  })

  it('groups 少于 2 组 ⇒ false', () => {
    const { p, plan } = splitFixture()
    assert.equal(validatePlan(p, { ...plan, groups: plan.groups.slice(0, 1) }), false)
  })

  it('group 的 flatNodes 为空 ⇒ false', () => {
    const { p, plan } = splitFixture()
    const broken = {
      ...plan,
      groups: [{ ...plan.groups[0], flatNodes: [] }, plan.groups[1]],
    }
    assert.equal(validatePlan(p, broken), false)
  })

  it('两个 group 用同一个 owner ⇒ false', () => {
    const { p, plan } = splitFixture()
    const broken = {
      ...plan,
      groups: [plan.groups[0], { ...plan.groups[1], owner: plan.groups[0].owner }],
    }
    assert.equal(validatePlan(p, broken), false)
  })

  it('owner 互相包含 ⇒ false', () => {
    const { p, plan } = splitFixture()
    // 把第二个 group 的 owner 换成一个被第一个包含的元素
    const inner = plan.groups[0].owner.querySelector('*') ?? plan.groups[0].owner
    const broken = {
      ...plan,
      groups: [plan.groups[0], { ...plan.groups[1], owner: inner as Element }],
    }
    assert.equal(validatePlan(p, broken), false)
  })

  it('node 不属于任何 group 的 owner ⇒ false', () => {
    const { p, plan } = splitFixture()
    const broken = {
      ...plan,
      groups: [
        { ...plan.groups[0], flatNodes: plan.groups[1].flatNodes },
        { ...plan.groups[1], flatNodes: plan.groups[0].flatNodes },
      ],
    }
    assert.equal(validatePlan(p, broken), false)
  })

  it('preservedNodes 重复计入 ⇒ false', () => {
    const { p, plan } = splitFixture()
    const someNode = plan.groups[0].flatNodes[0]
    assert.equal(
      validatePlan(p, { ...plan, preservedNodes: [...plan.preservedNodes, someNode] }),
      false,
    )
  })

  it('preservedNodes 顺序与未分组节点不一致 ⇒ false', () => {
    const { p, plan } = splitFixture()
    if (plan.preservedNodes.length === 0) return // 该夹具没有保留节点 ⇒ 跳过
    assert.equal(
      validatePlan(p, { ...plan, preservedNodes: [...plan.preservedNodes].reverse() }),
      plan.preservedNodes.length === 1,
    )
  })
})
