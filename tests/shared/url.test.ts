/**
 * src/shared/url.ts 单测。
 *
 * 口径：全部导出（isInjectableUrl / hostnameOf / isSameOrigin / pathnameOf）。
 * 断言以源码实际语义为准：isInjectableUrl 用 startsWith 判定黑名单前缀，
 * 返回「不在黑名单」= 可注入。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hostnameOf, isInjectableUrl, isSameOrigin, pathnameOf } from '../../src/shared/url.ts'

describe('isInjectableUrl · 浏览器内部页黑名单（逐个前缀断言 false）', () => {
  const blocked = [
    'chrome://settings',
    'chrome-extension://abcdefghijk/popup.html',
    'edge://settings',
    'about:blank',
    'about:config',
    'devtools://devtools/bundled/inspector.html',
    'view-source:https://example.com',
    'https://chromewebstore.google.com/detail/xyz',
    'https://microsoftedge.microsoft.com/addons/detail/xyz',
  ]

  for (const url of blocked) {
    it(`${url} 不可注入`, () => {
      assert.equal(isInjectableUrl(url), false)
    })
  }

  it('同一组前缀精确匹配（前缀本身也 false）', () => {
    for (const prefix of [
      'chrome://',
      'chrome-extension://',
      'edge://',
      'about:',
      'devtools://',
      'view-source:',
      'https://chromewebstore.google.com',
      'https://microsoftedge.microsoft.com/addons',
    ]) {
      assert.equal(isInjectableUrl(prefix), false, `${prefix} 应被拦截`)
    }
  })
})

describe('isInjectableUrl · 普通 / 非法值（源码语义）', () => {
  it('http / https 与普通字符串可注入', () => {
    assert.equal(isInjectableUrl('https://example.com'), true)
    assert.equal(isInjectableUrl('http://example.com/path?q=1'), true)
    assert.equal(isInjectableUrl('ftp://example.com'), true)
    assert.equal(isInjectableUrl('example.com'), true)
  })

  it('空串为 false（!url 短路）', () => {
    assert.equal(isInjectableUrl(''), false)
    assert.equal(isInjectableUrl(undefined as unknown as string), false)
    assert.equal(isInjectableUrl(null as unknown as string), false)
  })

  it('前缀必须位于开头，且 startsWith 大小写敏感', () => {
    // 黑名单只匹配开头，出现在路径中段不拦截
    assert.equal(isInjectableUrl('https://example.com/chrome://settings'), true)
    // startsWith 大小写敏感：大写前缀不在黑名单中
    assert.equal(isInjectableUrl('Chrome://Settings'), true)
  })
})

describe('hostnameOf · 成功与 fallback 分支', () => {
  it('合法 URL 取 hostname（忽略端口 / 路径 / query / hash）', () => {
    assert.equal(hostnameOf('https://example.com:8080/a/b?q=1#h'), 'example.com')
    assert.equal(hostnameOf('https://en.wikipedia.org/wiki/Lang'), 'en.wikipedia.org')
    assert.equal(hostnameOf('http://localhost:3000'), 'localhost')
  })

  it('非法 URL 走正则兜底取首个主机段', () => {
    assert.equal(hostnameOf('example.com/path'), 'example.com')
    assert.equal(hostnameOf('justahost'), 'justahost')
    assert.equal(hostnameOf('sub.example.org'), 'sub.example.org')
    assert.equal(hostnameOf('example.com?q=1'), 'example.com')
  })

  it('正则也无匹配时返回空串', () => {
    assert.equal(hostnameOf(''), '')
    assert.equal(hostnameOf('//'), '')
  })
})

describe('isSameOrigin · 同源判定与 catch', () => {
  it('协议 + 主机 + 端口一致即同源', () => {
    assert.equal(isSameOrigin('https://example.com/a', 'https://example.com/b'), true)
    // :443 会被 URL.origin 归一化掉，与不写端口等价
    assert.equal(isSameOrigin('https://example.com:443/a', 'https://example.com/b'), true)
  })

  it('主机 / 协议 / 端口不同均不同源', () => {
    assert.equal(isSameOrigin('https://a.example.com', 'https://b.example.com'), false)
    assert.equal(isSameOrigin('http://example.com', 'https://example.com'), false)
    assert.equal(isSameOrigin('https://example.com:8443', 'https://example.com'), false)
  })

  it('任一 URL 非法时 catch 返回 false', () => {
    assert.equal(isSameOrigin('not a url', 'https://example.com'), false)
    assert.equal(isSameOrigin('https://example.com', ''), false)
    assert.equal(isSameOrigin('', ''), false)
  })
})

describe('pathnameOf · 成功与 catch 分支', () => {
  it('合法 URL 取 pathname（不含 query / hash）', () => {
    assert.equal(pathnameOf('https://example.com/a/b?q=1#x'), '/a/b')
    assert.equal(pathnameOf('https://example.com'), '/')
  })

  it('非法 URL（含相对路径）catch 时原样返回输入', () => {
    assert.equal(pathnameOf('not a url'), 'not a url')
    assert.equal(pathnameOf('/foo/bar'), '/foo/bar')
    assert.equal(pathnameOf(''), '')
  })
})
