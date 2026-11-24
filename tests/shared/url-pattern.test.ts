/**
 * URL / 选择器模式匹配（复刻原版 `dy()` @all-functions.js:673、`dh()` @6290）。
 *
 * 覆盖原版出厂 `translationParagraphLanguagePattern.matches` 里的三种写法：
 * 精确主机名（`www.reddit.com`）、通配子域（`*.twitter.com`）、
 * 尾部通配主机名（`onboarding.immersivetranslate.*`）、带 scheme 的整站（`https://bsky.app`）。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  findMatchingUrlPattern,
  matchUrlAndSelectorPattern,
  matchUrlPattern,
} from '../../src/shared/url-pattern.ts'

describe('URL 模式匹配（原版 dy）', () => {
  it('精确主机名', () => {
    assert.equal(matchUrlPattern('https://www.reddit.com/r/test', ['www.reddit.com']), true)
    assert.equal(matchUrlPattern('https://old.reddit.com/r/test', ['www.reddit.com']), false)
  })

  it('通配子域（`*.` 前缀）', () => {
    assert.equal(matchUrlPattern('https://www.twitter.com/a', ['*.twitter.com']), true)
    assert.equal(matchUrlPattern('https://a.twitter.com/x', ['*.twitter.com']), true)
    // ⚠️ 原版 `a8e()` 把 `*.` 拆成 `[^/]*?` + 字面量 `.` ⇒ **裸域名不命中**
    // （`*.twitter.com` 不匹配 `twitter.com`）——
    // 原版出厂列表里 `x.com` 与 `*.x.com` **并列**也印证了这一点。
    assert.equal(matchUrlPattern('https://twitter.com/a', ['*.twitter.com']), false)
    assert.equal(matchUrlPattern('https://x.com/a', ['*.x.com']), false)
    assert.equal(matchUrlPattern('https://x.com/a', ['x.com']), true)
  })

  it('尾部通配主机名（`onboarding.immersivetranslate.*`）', () => {
    assert.equal(
      matchUrlPattern('https://onboarding.immersivetranslate.com/', [
        'onboarding.immersivetranslate.*',
      ]),
      true,
    )
    assert.equal(
      matchUrlPattern('https://other.immersivetranslate.com/', ['onboarding.immersivetranslate.*']),
      false,
    )
  })

  it('带 scheme 的整站模式（`https://bsky.app`）', () => {
    assert.equal(matchUrlPattern('https://bsky.app/profile/a', ['https://bsky.app']), true)
    assert.equal(matchUrlPattern('https://bsky.app.evil.com/', ['https://bsky.app']), false)
  })

  it('全匹配模式三项', () => {
    for (const pattern of ['*://*/*', '*', '*://*']) {
      assert.equal(matchUrlPattern('https://example.com/a', [pattern]), true, pattern)
    }
  })

  it('列表里任一命中即命中（返回命中的模式）', () => {
    const hit = findMatchingUrlPattern('https://github.com/a/b', ['www.reddit.com', 'github.com'])
    assert.equal(hit, 'github.com')
    assert.equal(findMatchingUrlPattern('https://example.com/a', ['www.reddit.com']), null)
  })

  it('空列表 / 空模式 ⇒ 不命中', () => {
    assert.equal(matchUrlPattern('https://example.com/a', []), false)
    assert.equal(matchUrlPattern('https://example.com/a', undefined), false)
    assert.equal(findMatchingUrlPattern('https://example.com/a', ['']), null)
  })

  it('非法 URL 不抛错（返回不命中）', () => {
    assert.equal(matchUrlPattern('not a url', ['example.com']), false)
  })
})

describe('URL + 选择器模式组合（原版 dh）', () => {
  const pattern = {
    matches: ['www.reddit.com', '*.twitter.com'],
    excludeMatches: ['old.reddit.com'],
    selectorMatches: ["meta[property='al:ios:url'][content^='medium://']"],
    selectorExcludeMatches: [],
  }

  it('matches 命中 URL ⇒ true', () => {
    assert.equal(matchUrlAndSelectorPattern('https://www.reddit.com/r/test', pattern), true)
    assert.equal(matchUrlAndSelectorPattern('https://a.twitter.com/x', pattern), true)
  })

  it('excludeMatches 优先 ⇒ false', () => {
    assert.equal(matchUrlAndSelectorPattern('https://old.reddit.com/r/test', pattern), false)
  })

  it('URL 与选择器都不命中 ⇒ false', () => {
    assert.equal(matchUrlAndSelectorPattern('https://example.com/', pattern), false)
  })

  it('无 pattern ⇒ false', () => {
    assert.equal(matchUrlAndSelectorPattern('https://example.com/', undefined), false)
  })
})
