/**
 * SPA URL 变化重匹配站点规则（原版 `KQe/Tge/rYe/zC`）。
 *
 * 这些判定此前在 `verify-config-parity.mjs` 里被登记为「未实现」：
 * `urlChangeUpdateRule` 与 `enableSiteAutoTranslate` 两个出厂生效字段在
 * schema 中零出现。本测试锁定原版分支顺序，防止接线时抄错语义。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  decideUrlChangeAction,
  isUrlChanged,
  sameRuleIds,
  stripUrlHash,
  urlChangeDebounceMs,
  type UrlChangeRuleConfig,
} from '../../src/content/url-rule-watch.ts'

const DEFAULTS: UrlChangeRuleConfig = {
  urlChangeUpdateRule: true,
  enableSiteAutoTranslate: true,
}

const base = {
  urlChanged: true,
  previousRuleIds: ['wiki'],
  currentRuleIds: ['wiki'],
  config: DEFAULTS,
  hasTranslation: true,
}

describe('isUrlChanged（原版 KQe：split("#")[0]）', () => {
  it('仅 hash 变化不算换页', () => {
    assert.equal(
      isUrlChanged('https://example.com/a#section-1', 'https://example.com/a#section-2'),
      false,
    )
    assert.equal(isUrlChanged('https://example.com/a', 'https://example.com/a#top'), false)
  })

  it('path / query / hostname 变化算换页', () => {
    assert.equal(isUrlChanged('https://example.com/a', 'https://example.com/b'), true)
    assert.equal(isUrlChanged('https://example.com/a?x=1', 'https://example.com/a?x=2'), true)
    assert.equal(isUrlChanged('https://a.example.com/x', 'https://b.example.com/x'), true)
  })

  it('完全相同 / 从空会话 URL 起步', () => {
    assert.equal(isUrlChanged('https://example.com/a', 'https://example.com/a'), false)
    assert.equal(isUrlChanged('', 'https://example.com/a'), true)
  })

  it('stripUrlHash 保留 query', () => {
    assert.equal(stripUrlHash('https://example.com/a?x=1#frag'), 'https://example.com/a?x=1')
  })
})

describe('sameRuleIds', () => {
  it('序列相同 / 长度不同 / 顺序不同', () => {
    assert.equal(sameRuleIds(['a', 'b'], ['a', 'b']), true)
    assert.equal(sameRuleIds(['a'], ['a', 'b']), false)
    assert.equal(sameRuleIds(['a', 'b'], ['b', 'a']), false, '多规则以有序序列为指纹')
    assert.equal(sameRuleIds([], []), true)
  })
})

describe('decideUrlChangeAction（原版 Tge + rYe）', () => {
  it('没有换页 ⇒ 一律 none（普通动态重扫）', () => {
    assert.equal(
      decideUrlChangeAction({ ...base, urlChanged: false, currentRuleIds: ['other'] }),
      'none',
    )
  })

  it('规则 id 变化 ⇒ restart（重建翻译会话）', () => {
    assert.equal(decideUrlChangeAction({ ...base, currentRuleIds: ['other'] }), 'restart')
  })

  it('换页但规则未变 ⇒ none（原版 rYe 返回 false）', () => {
    assert.equal(decideUrlChangeAction(base), 'none')
  })

  it('urlChangeUpdateRule=false ⇒ 即使规则变了也 none', () => {
    assert.equal(
      decideUrlChangeAction({
        ...base,
        currentRuleIds: ['other'],
        config: { ...DEFAULTS, urlChangeUpdateRule: false },
      }),
      'none',
    )
  })

  it('enableSiteAutoTranslate=false 且有译文 ⇒ reset，优先于规则重匹配', () => {
    assert.equal(
      decideUrlChangeAction({
        ...base,
        currentRuleIds: ['other'],
        config: { ...DEFAULTS, enableSiteAutoTranslate: false, urlChangeUpdateRule: false },
      }),
      'reset',
    )
  })

  it('enableSiteAutoTranslate=false 但没有译文 ⇒ 继续走规则判定', () => {
    assert.equal(
      decideUrlChangeAction({
        ...base,
        currentRuleIds: ['other'],
        hasTranslation: false,
        config: { ...DEFAULTS, enableSiteAutoTranslate: false },
      }),
      'restart',
    )
  })

  it('从「无规则」切到「有规则」也要 restart', () => {
    assert.equal(decideUrlChangeAction({ ...base, previousRuleIds: [] }), 'restart')
  })
})

describe('urlChangeDebounceMs（原版 zC 的 || 50）', () => {
  it('出厂 mutationChangeDelay=10 ⇒ 用 10，不是 50', () => {
    assert.equal(urlChangeDebounceMs(10), 10)
  })
  it('0 / undefined ⇒ 50', () => {
    assert.equal(urlChangeDebounceMs(0), 50)
    assert.equal(urlChangeDebounceMs(undefined), 50)
  })
})
