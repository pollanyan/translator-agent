/**
 * 划词自动朗读的朗读函数（`speakTranslation`）。
 *
 * 原版用**远端 TTS 服务**（`entry.js:42203-42208`）；本项目无远端子系统
 * （SPEC §3.2）⇒ 用浏览器内置 `window.speechSynthesis`（有意差异 F-105）。
 *
 * 用户反馈英文读音古怪：旧实现把 `auto` 回退到 `document.documentElement.lang`
 * （中文页面 ⇒ 中文语音念英文），且从未挑选系统自然声线。本文件守住：
 *  1. 非空文本 ⇒ 真的调用 `speechSynthesis.speak()`；
 *  2. 空 / 纯空白 ⇒ 不朗读；
 *  3. 浏览器不支持 TTS ⇒ 静默忽略，不抛错；
 *  4. `auto` 时按文字脚本推断语言（英文 ⇒ en-US，不用页面中文）；
 *  5. 同语种语音优先挑自然声线、避开压缩/趣味声线，并设置合理语速。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  inferSpeechLang,
  pickSpeechVoice,
  speakTranslation,
  type SpeechVoiceLike,
} from '../../src/content/selection/index.ts'

interface Spoken {
  text: string
  lang: string
  voice?: SpeechVoiceLike | null
  rate?: number
}

function installSynthesis(spoken: Spoken[], voices: SpeechVoiceLike[] = []): () => void {
  const g = globalThis as unknown as {
    window?: Record<string, unknown>
    document?: { documentElement: { lang: string } }
    SpeechSynthesisUtterance?: new (t: string) => {
      text: string
      lang: string
      voice?: SpeechVoiceLike | null
      rate?: number
    }
  }
  const previousWindow = g.window
  const previousDocument = g.document
  // `speakTranslation` 读 `document.documentElement.lang` 作回退语言。
  g.document = { documentElement: { lang: 'zh-CN' } }
  const previousUtterance = (globalThis as unknown as { SpeechSynthesisUtterance?: unknown })
    .SpeechSynthesisUtterance
  const win = (previousWindow ?? {}) as Record<string, unknown>
  win.speechSynthesis = {
    cancel: () => {},
    getVoices: () => voices,
    speak: (u: Spoken) => spoken.push({ text: u.text, lang: u.lang, voice: u.voice, rate: u.rate }),
  }
  g.window = win
  ;(globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
    class {
      text: string
      lang = ''
      voice?: SpeechVoiceLike | null
      rate?: number
      constructor(t: string) {
        this.text = t
      }
    }
  return () => {
    g.window = previousWindow
    g.document = previousDocument
    ;(globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      previousUtterance
    delete win.speechSynthesis
  }
}

describe('划词自动朗读（browser TTS）', () => {
  it('非空译文 ⇒ 调用 speechSynthesis.speak', () => {
    const spoken: Spoken[] = []
    const restore = installSynthesis(spoken)
    try {
      speakTranslation('你好，世界')
      assert.equal(spoken.length, 1, '应朗读一次')
      assert.equal(spoken[0].text, '你好，世界')
    } finally {
      restore()
    }
  })

  it('空 / 纯空白译文 ⇒ 不朗读', () => {
    const spoken: Spoken[] = []
    const restore = installSynthesis(spoken)
    try {
      speakTranslation('')
      speakTranslation('   \n\t ')
      assert.equal(spoken.length, 0, '空译文不应朗读')
    } finally {
      restore()
    }
  })

  it('浏览器不支持 TTS ⇒ 静默忽略，不抛错', () => {
    const g = globalThis as unknown as { window?: Record<string, unknown> }
    const previous = g.window
    const win = (previous ?? {}) as Record<string, unknown>
    delete win.speechSynthesis
    g.window = win
    try {
      assert.doesNotThrow(() => speakTranslation('hi'))
    } finally {
      g.window = previous
    }
  })

  it('auto 时按文字脚本推断语言：英文单词不被中文页面语音念出', () => {
    assert.equal(inferSpeechLang('hello', 'zh-CN'), 'en-US')
    assert.equal(inferSpeechLang('你好', 'en-US'), 'zh-CN')
    assert.equal(inferSpeechLang('こんにちは', 'zh-CN'), 'ja-JP')
    assert.equal(inferSpeechLang('안녕', 'zh-CN'), 'ko-KR')
    const spoken: Spoken[] = []
    const restore = installSynthesis(spoken, [
      { lang: 'zh-CN', name: 'Microsoft Huihui Desktop', default: true },
      { lang: 'en-US', name: 'Microsoft Zira Desktop', default: true },
    ])
    try {
      speakTranslation('hello', 'auto')
      assert.equal(spoken.length, 1)
      assert.equal(spoken[0].lang, 'en-US')
      assert.equal(spoken[0].voice?.lang, 'en-US')
    } finally {
      restore()
    }
  })

  it('同语种优先挑系统自然声线，避开压缩/趣味声线', () => {
    const voices: SpeechVoiceLike[] = [
      { lang: 'en-US', name: 'Microsoft David Desktop', default: true },
      { lang: 'en-US', name: 'Microsoft Zira Desktop', localService: true },
      { lang: 'en-US', name: 'Google US English', localService: false },
      { lang: 'en-US', name: 'Microsoft Zarvox Desktop', localService: true },
      { lang: 'en-US', name: 'Bad News', localService: true },
      { lang: 'en-US', name: 'Grandma (英语（美国）)', localService: true },
      { lang: 'zh-CN', name: 'Microsoft Huihui Desktop', default: true },
    ]
    assert.equal(pickSpeechVoice(voices, 'en-US')?.name, 'Google US English')
    assert.equal(pickSpeechVoice(voices, 'fr-FR'), null)

    const spoken: Spoken[] = []
    const restore = installSynthesis(spoken, voices)
    try {
      speakTranslation('hello', 'en')
      assert.equal(spoken[0].voice?.name, 'Google US English')
      assert.equal(spoken[0].lang, 'en-US')
      assert.equal(spoken[0].rate, 0.95)
    } finally {
      restore()
    }
  })

  it('中文按原版 lIt["zh-CN"] 选「婷婷」，不落到 Eddy 等英文合成声线', () => {
    const voices: SpeechVoiceLike[] = [
      { lang: 'zh-CN', name: '婷婷', default: true, localService: true },
      { lang: 'zh-CN', name: 'Eddy (中文（中国大陆）)', localService: true },
      { lang: 'zh-CN', name: 'Flo (中文（中国大陆）)', localService: true },
      { lang: 'en-US', name: 'Samantha', localService: true },
    ]
    assert.equal(pickSpeechVoice(voices, 'zh-CN')?.name, '婷婷')
    const spoken: Spoken[] = []
    const restore = installSynthesis(spoken, voices)
    try {
      speakTranslation('你好，世界', 'auto')
      assert.equal(spoken[0].voice?.name, '婷婷')
      assert.equal(spoken[0].lang, 'zh-CN')
    } finally {
      restore()
    }
  })
})
