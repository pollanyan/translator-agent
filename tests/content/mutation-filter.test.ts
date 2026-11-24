/**
 * 动态重扫「按规则忽略」的单测（原版 `content_main.js` @2374143）。
 *
 * 原版除忽略自有译文元素外，还用 `mutationExcludeSelectors` 与
 * `excludeSelectors`（去掉 `.notranslate` / `[translate=no]`）忽略命中节点。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  buildMutationIgnoreSelectors,
  isMutationIgnoredByRule,
  isMutationRootExcludedByContains,
  isSelfUpdateMutation,
} from '../../src/content/mutation-filter.ts'
import { generalRuleSchema } from '../../src/shared/schema/user-settings.ts'

function element(html: string): { dom: JSDOM; target: Element } {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true })
  globalThis.document = dom.window.document
  globalThis.Node = dom.window.Node
  globalThis.Element = dom.window.Element
  return { dom, target: dom.window.document.body.firstElementChild as Element }
}

describe('buildMutationIgnoreSelectors', () => {
  it('过滤掉两条内容级选择器，并把 mutation 排除并入', () => {
    const result = buildMutationIgnoreSelectors(
      ['.dynamic-ignore'],
      ['.notranslate', '[translate=no]', '.site-exclude'],
    )
    assert.deepEqual(result, ['.dynamic-ignore', '.site-exclude'])
  })

  it('去重', () => {
    assert.deepEqual(buildMutationIgnoreSelectors(['.a', '.a'], ['.a']), ['.a'])
  })

  it('两个入参都为空 → 空数组', () => {
    assert.deepEqual(buildMutationIgnoreSelectors(undefined, undefined), [])
  })
})

describe('isMutationIgnoredByRule', () => {
  it('文本节点不命中', () => {
    const { dom, target } = element('<div>x</div>')
    const text = target.firstChild!
    assert.equal(isMutationIgnoredByRule(text, ['div']), false)
    void dom
  })

  it('自身匹配命中', () => {
    const { target } = element('<div class="skip-me">x</div>')
    assert.equal(isMutationIgnoredByRule(target, ['.skip-me']), true)
  })

  it('祖先匹配命中（closest）', () => {
    const { dom } = element('<div class="skip-me"><span><b id="leaf">x</b></span></div>')
    const leaf = dom.window.document.getElementById('leaf')!
    assert.equal(isMutationIgnoredByRule(leaf, ['.skip-me']), true)
  })

  it('未命中 → false', () => {
    const { target } = element('<div class="ok">x</div>')
    assert.equal(isMutationIgnoredByRule(target, ['.skip-me']), false)
  })

  it('空选择器列表 → false', () => {
    const { target } = element('<div>x</div>')
    assert.equal(isMutationIgnoredByRule(target, []), false)
  })

  it('非法选择器不抛异常，继续判后面的规则', () => {
    const { target } = element('<div class="ok">x</div>')
    assert.equal(isMutationIgnoredByRule(target, ['[[[', '.ok']), true)
    assert.equal(isMutationIgnoredByRule(target, ['[[[']), false)
  })

  it('真实口径：被 excludeSelectors 排除的容器里的新增节点被忽略', () => {
    const { dom } = element('<div class="ad-slot"><p class="new">dynamic ad text</p></div>')
    const selectors = buildMutationIgnoreSelectors([], ['.ad-slot', '.notranslate'])
    const added = dom.window.document.querySelector('.new')!
    assert.equal(isMutationIgnoredByRule(added, selectors), true)
    // `.notranslate` 被特意排除，不应单独成为忽略理由
    const n = element('<div class="notranslate"><p>x</p></div>')
    assert.equal(isMutationIgnoredByRule(n.target, ['.notranslate']), true)
    assert.deepEqual(buildMutationIgnoreSelectors([], ['.notranslate']), [])
  })
})

/**
 * 1.34.4 出厂默认值（`/Users/yanbl/translator-agent-original-plugin/
 * default_config.content.json` → `generalRule`），逐项抄录，防止再次被写成
 * 空数组而使整条链路「接线了但不出厂生效」。
 */
describe('1.34.4 出厂默认值（原先三个字段被误写为空数组）', () => {
  const defaults = generalRuleSchema.parse({})

  it('likePreSelectors = ["pre"]', () => {
    assert.deepEqual(defaults.likePreSelectors, ['pre'])
  })

  it('mutationExcludeSelectors = 11 项，含译文 wrapper 与 pre', () => {
    assert.deepEqual(defaults.mutationExcludeSelectors, [
      'span.highlighter--highlighted',
      'span.highlighter-ext',
      'mark',
      'msreadoutspan',
      'rw-highlight',
      'web-highlight',
      'font.immersive-translate-target-wrapper *',
      'pre',
      'pre code',
      '.uacc-clickable',
      '#immersiveTranslateImgLoading *',
    ])
  })

  it('mutationExcludeContainsSelectors = 14 项（含 body）', () => {
    assert.deepEqual(defaults.mutationExcludeContainsSelectors, [
      'markerow8',
      'span.highlighter--highlighted',
      'span.highlighter-ext',
      'msreadoutspan',
      'rw-highlight',
      'web-highlight',
      'msreadoutspan',
      "[class*='rgh-seen-']",
      '[isInvalidTag]',
      'mh',
      'body',
      'relin-hc',
      'x-p',
      'app-keyword-content',
    ])
  })

  it('出厂排除链在真实 DOM 上生效：译文 wrapper / pre / mark 内变化被忽略', () => {
    const selectors = buildMutationIgnoreSelectors(
      defaults.mutationExcludeSelectors,
      defaults.excludeSelectors,
    )
    const { dom } = element(
      '<p>plain <mark>highlight</mark></p>' +
        '<pre>code</pre>' +
        '<font class="immersive-translate-target-wrapper"><span class="t">译</span></font>',
    )
    const doc = dom.window.document
    assert.equal(isMutationIgnoredByRule(doc.querySelector('mark')!, selectors), true)
    assert.equal(isMutationIgnoredByRule(doc.querySelector('pre')!, selectors), true)
    assert.equal(isMutationIgnoredByRule(doc.querySelector('span.t')!, selectors), true)
  })

  it('不误伤普通正文段落', () => {
    const selectors = buildMutationIgnoreSelectors(
      defaults.mutationExcludeSelectors,
      defaults.excludeSelectors,
    )
    const { target } = element('<p class="content">fresh article text</p>')
    assert.equal(isMutationIgnoredByRule(target, selectors), false)
  })
})

describe('isMutationRootExcludedByContains（原版 ece @2223499）', () => {
  it('自身命中', () => {
    const { target } = element('<mark>x</mark>')
    assert.equal(isMutationRootExcludedByContains(target, ['mark']), true)
  })

  it('后代命中（querySelector，closest 判不到的方向）', () => {
    const { target } = element('<article><p><mark>x</mark></p></article>')
    assert.equal(isMutationRootExcludedByContains(target, ['mark']), true)
    // 同一节点在「祖先链」判定里必须为 false —— 这就是两条链不能合并的证据
    assert.equal(isMutationIgnoredByRule(target, ['mark']), false)
  })

  it('祖先命中不算（ece 只查自身与后代）', () => {
    const { dom } = element('<mark><p id="leaf">x</p></mark>')
    const leaf = dom.window.document.getElementById('leaf')!
    assert.equal(isMutationRootExcludedByContains(leaf, ['mark']), false)
  })

  it('文本节点 / 空列表 / 非法选择器', () => {
    const { target } = element('<div>x</div>')
    assert.equal(isMutationRootExcludedByContains(target.firstChild!, ['div']), false)
    assert.equal(isMutationRootExcludedByContains(target, []), false)
    assert.equal(isMutationRootExcludedByContains(target, ['[[[', 'div']), true)
    assert.equal(isMutationRootExcludedByContains(target, ['[[[']), false)
  })

  it('反例：含 body 的出厂列表若误并进 closest 链会废掉动态重扫', () => {
    const contains = generalRuleSchema.parse({}).mutationExcludeContainsSelectors
    const { target } = element('<p class="content">fresh article text</p>')
    // 旧实现把 contains 并入 ignoreSelectors ⇒ 任何 body 后代都命中 `body`
    assert.equal(isMutationIgnoredByRule(target, contains), true, '前提：合并确实会误伤')
    // 新实现按 ece 判定同一节点 ⇒ 不误伤（body 是祖先，不在后代里）
    assert.equal(isMutationRootExcludedByContains(target, contains), false)
  })

  it('真实口径：新增子树内含 <rw-highlight> ⇒ 整个 root 丢弃', () => {
    // 原版 `rw-highlight` 是**自定义元素标签名**，不是 class 选择器。
    const contains = generalRuleSchema.parse({}).mutationExcludeContainsSelectors
    const { target } = element(
      '<div class="new-comment"><p><rw-highlight>x</rw-highlight></p></div>',
    )
    assert.equal(isMutationRootExcludedByContains(target, contains), true)
  })
})

describe('isSelfUpdateMutation（原版 eYe，F-072）', () => {
  const own = (node: Node): boolean =>
    node.nodeType === 1 && (node as Element).classList.contains('own-translation')

  it('增删节点全部是自有节点 ⇒ 整条忽略', () => {
    const { dom } = element('<div id="host"></div>')
    const a = dom.window.document.createElement('span')
    a.classList.add('own-translation')
    const b = dom.window.document.createElement('span')
    b.classList.add('own-translation')
    assert.equal(isSelfUpdateMutation({ addedNodes: [a], removedNodes: [b] }, own), true)
  })

  it('混入一个非自有节点 ⇒ 不忽略', () => {
    const { dom } = element('<div id="host"></div>')
    const a = dom.window.document.createElement('span')
    a.classList.add('own-translation')
    const b = dom.window.document.createElement('span')
    assert.equal(isSelfUpdateMutation({ addedNodes: [a], removedNodes: [b] }, own), false)
    void dom
  })

  it('没有增删节点 ⇒ 不忽略（原版 eYe 首个分支）', () => {
    assert.equal(isSelfUpdateMutation({ addedNodes: [], removedNodes: [] }, own), false)
  })
})

describe('generalRule.mutationConfig（2026-11-08 代码审查补接线）', () => {
  const FACTORY = {
    consumeTimeout: 100,
    buildTimeout: 100,
    checkSelfUpdate: true,
    enableObserver: true,
    paragraphStableWindow: true,
  } as const

  it('出厂默认值与 1.34.4 default_config.content.json 逐项一致', () => {
    assert.deepEqual(generalRuleSchema.parse({}).mutationConfig, FACTORY)
  })

  it('用户可关闭 enableObserver（此前整个对象零出现，配置完全不生效）', () => {
    const off = generalRuleSchema.parse({ mutationConfig: { enableObserver: false } })
    assert.equal(off.mutationConfig.enableObserver, false)
    // 其余字段仍拿到出厂默认值，不因局部覆盖而丢失
    assert.equal(off.mutationConfig.checkSelfUpdate, true)
    assert.equal(off.mutationConfig.buildTimeout, 100)
  })

  it('显式传入的合法值被保留，非法值被 zod 拒绝', () => {
    assert.equal(
      generalRuleSchema.parse({ mutationConfig: { consumeTimeout: 250 } }).mutationConfig
        .consumeTimeout,
      250,
    )
    assert.throws(() => generalRuleSchema.parse({ mutationConfig: { buildTimeout: -1 } }))
  })
})
