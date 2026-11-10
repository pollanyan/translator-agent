import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { sameLangToastMessage } from '../../src/content/same-lang-toast.ts'

describe('same-lang-toast：同语言不译提示文案', () => {
  it('文案复刻原版 sameLangNoTranslate（源/目标语言占位）', () => {
    const msg = sameLangToastMessage('zh-CN', 'zh-CN')
    assert.ok(msg.includes('zh-CN'), '应含源语言码')
    assert.ok(msg.includes('一致'), '应含「一致」')
    assert.ok(msg.includes('可能没有需要翻译'), '应含「可能没有需要翻译」')
  })

  it('不同语言码也能正确填充', () => {
    const msg = sameLangToastMessage('en', 'zh-CN')
    assert.ok(msg.includes('en'))
    assert.ok(msg.includes('zh-CN'))
  })
})
