/**
 * 同语系背景主题（原版 `k9()` + `PN`，content_main/entry.js:17714-17857）。
 *
 * 验证语系分类与选主题语义逐字复刻：
 * - 主题非 none / 同语系主题为 none ⇒ 直接用当前主题；
 * - client 语言非 auto 时以 client 为准；
 * - 源语言与目标语言同语系 ⇒ 用同语系主题（出厂 background）；
 * - 不同语系 / 检测不出（auto）⇒ 用当前主题。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { languageFamily, resolveParagraphTheme } from '../../src/shared/lang-family.ts'

test('languageFamily 复刻原版 PN 表的代表项', () => {
  for (const code of ['en', 'de', 'fr', 'es', 'pt-br', 'vi']) {
    assert.equal(languageFamily(code), 'latin', `${code} 应为 latin`)
  }
  for (const code of ['zh-CN', 'ja', 'ko', 'yue', 'zh-TW']) {
    assert.equal(languageFamily(code), 'cjk', `${code} 应为 cjk`)
  }
  for (const code of ['ru', 'uk', 'be']) {
    assert.equal(languageFamily(code), 'cyrillic', `${code} 应为 cyrillic`)
  }
  for (const code of ['ar', 'he', 'fa', 'ur']) {
    assert.equal(languageFamily(code), 'rtl', `${code} 应为 rtl`)
  }
  for (const code of ['hi', 'th', 'el', 'bo']) {
    assert.equal(languageFamily(code), 'other', `${code} 应为 other`)
  }
  assert.equal(languageFamily('unknown-code'), undefined)
  assert.equal(languageFamily('auto'), undefined)
  assert.equal(languageFamily(undefined), undefined)
})

test('主题已设（非 none）⇒ 始终用当前主题，同语系主题不生效', () => {
  assert.equal(resolveParagraphTheme('underline', 'background', 'zh-CN', 'auto', 'ja'), 'underline')
})

test('同语系主题为 none（开关关闭）⇒ 用当前主题', () => {
  assert.equal(resolveParagraphTheme('none', 'none', 'zh-CN', 'auto', 'ja'), 'none')
})

test('检测不出（paragraph=auto，client=auto）⇒ 用当前主题', () => {
  assert.equal(resolveParagraphTheme('none', 'background', 'auto', 'auto', 'ja'), 'none')
  assert.equal(resolveParagraphTheme('none', 'background', undefined, 'auto', 'ja'), 'none')
})

test('中日韩互译（同 cjk 语系）⇒ 用同语系背景主题', () => {
  assert.equal(resolveParagraphTheme('none', 'background', 'zh-CN', 'auto', 'ja'), 'background')
  assert.equal(resolveParagraphTheme('none', 'background', 'ja', 'auto', 'ko'), 'background')
})

test('英法德互译（同 latin 语系）⇒ 用同语系背景主题', () => {
  assert.equal(resolveParagraphTheme('none', 'background', 'en', 'auto', 'de'), 'background')
})

test('不同语系（cjk → latin）⇒ 用当前主题', () => {
  assert.equal(resolveParagraphTheme('none', 'background', 'zh-CN', 'auto', 'en'), 'none')
})

test('client 语言非 auto 时以 client 为准（原版 :17847-17849）', () => {
  // client=de（latin）与目标 ja（cjk）不同语系 ⇒ 即便段落 zh-CN（cjk）也不触发
  assert.equal(resolveParagraphTheme('none', 'background', 'zh-CN', 'de', 'ja'), 'none')
  // client=ko（cjk）与目标 ja（cjk）同语系 ⇒ 触发
  assert.equal(resolveParagraphTheme('none', 'background', 'en', 'ko', 'ja'), 'background')
})

test('两侧都未登记语系（undefined == undefined）⇒ 与原版一致判为相同，触发', () => {
  assert.equal(
    resolveParagraphTheme('none', 'background', 'unknown-a', 'auto', 'unknown-b'),
    'background',
  )
})
