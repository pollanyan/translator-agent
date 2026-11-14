/**
 * `src/content/scanner.ts` · **启发式正文发现**与块级判定的边界补测。
 *
 * 已有 `tests/content/scanner.test.ts` 覆盖了主干扫描；这里补：
 *   - `findTranslationRoot()`：这是**导出但运行链路未接入**的启发式
 *     （ALIGNMENT D-019），此前完全未被任何测试加载；
 *   - `findRuleBodyNode()` 的「非法选择器 → 回退下一个」分支；
 *   - `findCommonAncestor()` 的 BODY / HTML / 无父元素三条分支。
 *
 * ⚠️ 不要用 `?variant=N` 造多个模块实例：Node 原生覆盖率对**不同 URL 的
 * 同名模块**只保留其中一条（不合并），会把其它实例的覆盖数据丢掉。
 * 实测已证：同 URL 跨进程会正确合并；带 query 的变体不会。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import {
  findCommonAncestor,
  findRuleBodyNode,
  findTranslationRoot,
} from '../../src/content/scanner.ts'

const savedGlobals: Record<string, unknown> = {}
for (const key of ['document', 'Node', 'Element', 'HTMLElement']) {
  savedGlobals[key] = (globalThis as Record<string, unknown>)[key]
}

afterEach(() => {
  for (const [key, value] of Object.entries(savedGlobals)) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key]
    else (globalThis as Record<string, unknown>)[key] = value
  }
})

function dom(html: string): Document {
  const instance = new JSDOM(`<!doctype html><html><body>${html}</body></html>`)
  const g = globalThis as Record<string, unknown>
  g.document = instance.window.document
  g.Node = instance.window.Node
  g.Element = instance.window.Element
  g.HTMLElement = instance.window.HTMLElement
  return instance.window.document
}

/** 造一段够长的正文（默认门槛 800 字符 / 4 个子节点）。 */
function longText(paragraphs: number, chars: number): string {
  return Array.from({ length: paragraphs }, () => `<p>${'x'.repeat(chars)}</p>`).join('')
}

describe('findTranslationRoot · 站点规则分支', () => {
  it('bodyRule.enable=false → 直接返回 body', () => {
    const doc = dom('<main id="m">content</main>')
    const root = findTranslationRoot(doc, { enable: false })
    assert.equal(root, doc.body)
  })

  it('bodySelector 命中 → 返回该容器', () => {
    const doc = dom('<div id="content">body</div><div id="other">x</div>')
    const root = findTranslationRoot(doc, { bodySelector: '#content' })
    assert.equal(root.id, 'content')
  })

  it('bodySelector 优先于 articleSelector（注意与 findRuleBodyNode 顺序相反）', () => {
    const doc = dom('<div id="b">b</div><article id="a">a</article>')
    const root = findTranslationRoot(doc, { bodySelector: '#b', articleSelector: '#a' })
    assert.equal(root.id, 'b')
  })

  it('非法选择器 → 忽略并回退到下一个', () => {
    const doc = dom('<div id="b">b</div>')
    const root = findTranslationRoot(doc, { bodySelector: '[[[', bodySelector2: '#b' } as never)
    assert.equal(root, doc.body)
  })

  it('articleSelector 非法 → 回退到合法的 bodySelector', () => {
    const doc = dom('<div id="b">b</div>')
    const root = findTranslationRoot(doc, { articleSelector: '###', bodySelector: '#b' })
    assert.equal(root.id, 'b')
  })

  it('选择器未命中 → 走启发式分支', () => {
    const doc = dom('<div id="b">b</div>')
    const root = findTranslationRoot(doc, { bodySelector: '#nope' })
    // 启发式也找不到「像文章」的容器 → 回退 body
    assert.equal(root, doc.body)
  })
})

describe('findTranslationRoot · 启发式分支', () => {
  it('子节点数不足 → 不作为正文区域', () => {
    const doc = dom(`<article>${longText(2, 500)}</article>`)
    const root = findTranslationRoot(doc, undefined)
    assert.equal(root, doc.body)
  })

  it('正文长度不足 → 不作为正文区域', () => {
    const doc = dom(`<article>${longText(6, 10)}</article>`)
    const root = findTranslationRoot(doc, undefined)
    assert.equal(root, doc.body)
  })

  it('子节点数与长度都达标 → 返回其父容器', () => {
    const doc = dom(`<div class="wrap"><article>${longText(6, 400)}</article></div>`)
    const root = findTranslationRoot(doc, undefined)
    assert.equal(root.className, 'wrap')
  })

  it('多个候选时取分数最高者', () => {
    const doc = dom(
      `<div class="wrap">` +
        `<article>${longText(5, 200)}</article>` +
        `<section>${longText(8, 300)}</section>` +
        `</div>`,
    )
    const root = findTranslationRoot(doc, undefined)
    assert.equal(root.className, 'wrap')
  })

  it('articleChildTags / articleChildTagsNum / minTextLength 可自定义', () => {
    const doc = dom(`<div class="wrap"><section><span>${'y'.repeat(50)}</span></section></div>`)
    const root = findTranslationRoot(doc, {
      articleChildTags: ['SPAN'],
      articleChildTagsNum: 1,
      minTextLength: 10,
    })
    assert.equal(root.className, 'wrap')
  })
})

describe('findRuleBodyNode · 站点规则正文容器', () => {
  it('area=body → 不返回站点规则容器（走整页口径）', () => {
    const doc = dom('<div id="c">x</div>')
    assert.equal(findRuleBodyNode(doc, { bodySelector: '#c' }, 'body'), null)
  })

  it('bodyRule.enable=false → null', () => {
    const doc = dom('<div id="c">x</div>')
    assert.equal(findRuleBodyNode(doc, { enable: false, bodySelector: '#c' }, 'main'), null)
  })

  it('articleSelector 优先于 bodySelector', () => {
    const doc = dom('<div id="b">b</div><article id="a">a</article>')
    const node = findRuleBodyNode(doc, { bodySelector: '#b', articleSelector: '#a' }, 'main')
    assert.equal(node?.id, 'a')
  })

  it('非法选择器 → 回退到下一个合法选择器', () => {
    const doc = dom('<div id="b">b</div>')
    const node = findRuleBodyNode(doc, { articleSelector: '###', bodySelector: '#b' }, 'main')
    assert.equal(node?.id, 'b')
  })

  it('两个选择器都不命中 → null（回退整页）', () => {
    const doc = dom('<div id="b">b</div>')
    assert.equal(findRuleBodyNode(doc, { bodySelector: '#nope' }, 'main'), null)
  })

  it('没有 bodyRule → null', () => {
    const doc = dom('<div>b</div>')
    assert.equal(findRuleBodyNode(doc, undefined, 'main'), null)
  })
})

describe('findCommonAncestor', () => {
  it('普通元素 → 返回其父元素', () => {
    const doc = dom('<p>text</p>')
    const p = doc.querySelector('p') as Element
    const text = p.firstChild as Text
    assert.equal(findCommonAncestor(text), p)
  })

  it('父元素是 BODY → 返回 body', () => {
    const doc = dom('text')
    const text = doc.body.firstChild as Text
    assert.equal(findCommonAncestor(text), doc.body)
  })

  it('无父元素 → 返回 body', () => {
    const doc = dom('<p>x</p>')
    const orphan = doc.createTextNode('free')
    assert.equal(findCommonAncestor(orphan), doc.body)
  })
})
