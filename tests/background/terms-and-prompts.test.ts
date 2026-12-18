/**
 * 术语库与提示词占位符（SPEC §3.1 / §4.5）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { interpolatePrompt } from '../../src/background/services/ai.ts'
import {
  appendArticleTermsPrompt,
  buildTermsPrompt,
} from '../../src/background/services/registry.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { AI_SYSTEM_PROMPT } from '../../src/shared/schema/ai-common-settings.ts'

describe('interpolatePrompt', () => {
  it('替换 to / from / text / target_language', () => {
    const out = interpolatePrompt('Translate {{from}} to {{to}} / {{target_language}}: {{text}}', {
      from: 'en',
      to: 'zh-CN',
      target_language: 'zh-CN',
      text: 'Hello',
    })
    assert.equal(out, 'Translate en to zh-CN / zh-CN: Hello')
  })

  it('术语提示词注入 {{terms_prompt}}', () => {
    const out = interpolatePrompt('Rules {{terms_prompt}} end', {
      terms_prompt: '- A → B',
    })
    assert.equal(out, 'Rules - A → B end')
  })

  it('未提供的占位符全部清空（旧实现会原样发给引擎）', () => {
    const out = interpolatePrompt(AI_SYSTEM_PROMPT, { to: 'zh-CN', from: 'auto' })
    assert.equal(/\{\{[a-zA-Z_]+\}\}/.test(out), false)
    assert.match(out, /professional zh-CN native translator/)
  })

  it('占位符大小写/下划线形式均被清理', () => {
    assert.equal(interpolatePrompt('a{{title_prompt}}b{{summary_context}}c', {}), 'abc')
  })
})

describe('buildTermsPrompt', () => {
  it('开关关闭时返回空串（原版出厂默认，零回归）', () => {
    const settings = parseUserSettings({}).settings
    assert.equal(settings.enableMachineTranslateTerms, false)
    assert.equal(buildTermsPrompt(settings), '')
  })

  it('启用后用顶层 glossaries 生成清单', () => {
    const settings = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [
        { k: 'Transformer', v: '变换器' },
        { k: 'Token', v: '词元' },
      ],
    }).settings
    const out = buildTermsPrompt(settings)
    assert.match(out, /Terminology/)
    assert.match(out, /Transformer → 变换器/)
    assert.match(out, /Token → 词元/)
  })

  it('顶层为空时回退 generalRule.glossaries', () => {
    const settings = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [],
      generalRule: { glossaries: [{ k: 'LLM', v: '大语言模型' }] },
    }).settings
    const out = buildTermsPrompt(settings)
    assert.match(out, /LLM → 大语言模型/)
  })

  it('内置默认术语表译文为空时不注入（原版默认即如此）', () => {
    const settings = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [],
    }).settings
    // generalRule.glossaries 出厂为 [{k:'LLM',v:''},{k:'LLMs',v:''}]
    assert.equal(buildTermsPrompt(settings), '')
  })

  it('过滤空白项，全部为空则返回空串', () => {
    const settings = parseUserSettings({
      enableMachineTranslateTerms: true,
      glossaries: [
        { k: '', v: 'x' },
        { k: 'y', v: '' },
      ],
      generalRule: { glossaries: [] },
    }).settings
    assert.equal(buildTermsPrompt(settings), '')
  })

  it('多术语库：只消费 active 库，并按 tl 过滤目标语言', () => {
    const settings = parseUserSettings({
      targetLanguage: 'zh-CN',
      termLibraries: [
        {
          id: 'default',
          author: 'self',
          active: false,
          glossaries: [{ k: 'Disabled', v: '不应出现' }],
        },
        {
          id: 'twitter',
          author: 'immersive',
          active: true,
          glossaries: [
            { k: 'Elon Musk', v: '埃隆·马斯克', tl: 'zh-CN' },
            { k: 'Elon Musk', v: '伊隆·馬斯克', tl: 'zh-TW' },
            { k: 'GPU', v: '图形处理器' },
          ],
        },
      ],
    }).settings
    const out = buildTermsPrompt(settings)
    assert.match(out, /Elon Musk → 埃隆·马斯克/)
    assert.doesNotMatch(out, /伊隆·馬斯克/, '非目标语言的译法应被过滤')
    assert.match(out, /GPU → 图形处理器/, '无 tl 视为通用')
    assert.doesNotMatch(out, /不应出现/, '未启用的库不参与提示词')
  })

  it('多术语库都存在但均未启用 ⇒ 返回空串（逐库 active 为唯一真源）', () => {
    const settings = parseUserSettings({
      enableMachineTranslateTerms: true,
      termLibraries: [
        { id: 'default', author: 'self', active: false, glossaries: [{ k: 'A', v: 'B' }] },
      ],
    }).settings
    assert.equal(buildTermsPrompt(settings), '')
  })
})

describe('buildTermsPrompt · 页面 URL 过滤（术语库 matches）', () => {
  const build = (url: string) =>
    buildTermsPrompt(
      parseUserSettings({
        termLibraries: [
          {
            id: 'example',
            author: 'self',
            active: true,
            matches: ['*.example.com'],
            glossaries: [{ k: 'Alpha', v: '阿尔法' }],
          },
          {
            id: 'all',
            author: 'self',
            active: true,
            matches: ['*'],
            glossaries: [{ k: 'Beta', v: '贝塔' }],
          },
        ],
      }).settings,
      url,
    )

  it('只注入匹配当前页面的术语库', () => {
    const out = build('https://a.example.com/p')
    assert.match(out, /Alpha → 阿尔法/)
    assert.match(out, /Beta → 贝塔/)
  })

  it('不匹配的库被跳过', () => {
    const out = build('https://other.org/p')
    assert.doesNotMatch(out, /Alpha → 阿尔法/)
    assert.match(out, /Beta → 贝塔/)
  })
})

describe('appendArticleTermsPrompt（智能提取术语）', () => {
  it('无提取结果时原样返回', () => {
    assert.equal(appendArticleTermsPrompt('base', []), 'base')
    assert.equal(appendArticleTermsPrompt('base', undefined), 'base')
  })

  it('把提取结果追加为独立段落，并去重去空', () => {
    const out = appendArticleTermsPrompt('base', [
      { k: 'Transformer', v: '变换器' },
      { k: 'Transformer', v: '转换器' },
      { k: '', v: 'x' },
    ])
    assert.match(out, /^base\n\n## Article Terminology/)
    assert.match(out, /Transformer → 转换器/)
    assert.equal(out.match(/Transformer → /g)?.length, 1)
  })
})
