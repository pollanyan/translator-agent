/**
 * 扩展级界面文案读取（第三十七轮 B 项 i18n）。
 * 用 node:test，与项目其余测试一致。
 */
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { getMessage } from '../../src/shared/i18n.ts'

type ChromeStub = { i18n?: { getMessage?: (key: string) => string } }
const g = globalThis as { chrome?: ChromeStub }
const originalChrome = g.chrome

describe('getMessage（扩展级界面文案）', () => {
  afterEach(() => {
    if (originalChrome === undefined) delete g.chrome
    else g.chrome = originalChrome
  })

  it('非扩展环境（无 chrome）回退中文，不抛异常', () => {
    delete g.chrome
    assert.equal(getMessage('menuTranslatePage', '翻译此页'), '翻译此页')
  })

  it('locale 缺键（Chrome 返回空串）回退中文', () => {
    g.chrome = { i18n: { getMessage: () => '' } }
    assert.equal(getMessage('menuTranslatePage', '翻译此页'), '翻译此页')
  })

  it('有译文时使用当前界面语言译文，并把 key 原样传给 chrome.i18n', () => {
    const seen: string[] = []
    g.chrome = {
      i18n: {
        getMessage: (key: string) => {
          seen.push(key)
          return 'Translate Webpage/Show Original Text'
        },
      },
    }
    assert.equal(
      getMessage('menuTranslatePage', '翻译此页'),
      'Translate Webpage/Show Original Text',
    )
    assert.deepEqual(seen, ['menuTranslatePage'])
  })

  it('chrome.i18n 抛异常时仍然回退', () => {
    g.chrome = {
      i18n: {
        getMessage: () => {
          throw new Error('i18n unavailable')
        },
      },
    }
    assert.equal(getMessage('menuTranslatePage', '翻译此页'), '翻译此页')
  })
})
