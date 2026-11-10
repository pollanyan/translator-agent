/**
 * 原版 @1655295 / @1656326：整页 body 口径下放宽排除规则。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  additionalExcludeSelectorsForArea,
  excludeTagsForArea,
} from '../../src/content/scan-rule.ts'

describe('整页口径排除规则放宽', () => {
  const tags = ['SCRIPT', 'FOOTER', 'NAV', 'STYLE']
  const bodyTags = ['FOOTER', 'ASIDE', 'BUTTON', 'NAV']

  it('main 口径原样保留（零回归）', () => {
    assert.deepEqual(excludeTagsForArea(tags, bodyTags, [], 'main'), tags)
    assert.deepEqual(additionalExcludeSelectorsForArea(['.btn', '.ad'], 'main'), ['.btn', '.ad'])
  })

  it('body 口径放行 bodyTranslateTags 命中的标签', () => {
    assert.deepEqual(excludeTagsForArea(tags, bodyTags, [], 'body'), ['SCRIPT', 'STYLE'])
  })

  it('body 口径同时放行 forceTranslateTags 命中的标签', () => {
    assert.deepEqual(excludeTagsForArea(tags, [], ['NAV', 'SCRIPT'], 'body'), ['FOOTER', 'STYLE'])
  })

  it('body 口径移除 .btn 排除项，其余保留', () => {
    assert.deepEqual(additionalExcludeSelectorsForArea(['.btn', '.ad', '.social-share'], 'body'), [
      '.ad',
      '.social-share',
    ])
  })

  it('不修改入参数组', () => {
    const input = ['SCRIPT', 'FOOTER']
    excludeTagsForArea(input, bodyTags, [], 'body')
    assert.deepEqual(input, ['SCRIPT', 'FOOTER'])
  })
})
