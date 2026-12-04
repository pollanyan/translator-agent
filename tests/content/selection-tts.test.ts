/**
 * 划词「自动朗读译文」的朗读函数（`speakTranslation`）。
 *
 * 原版用**远端 TTS 服务**（`entry.js:42203-42208`）；本项目无远端子系统
 * （SPEC §3.2）⇒ 用浏览器内置 `window.speechSynthesis`（有意差异，F-105）。
 *
 * 这里守三条**用户可观察**的行为：
 *  1. 译文非空 ⇒ 真的调用 `speechSynthesis.speak()`（开关不是摆设）；
 *  2. 译文为空/纯空白 ⇒ 不朗读（避免朗读空串）；
 *  3. 浏览器不支持 TTS ⇒ 静默忽略，**不抛错**（不能因为没语音就让翻译崩掉）。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { speakTranslation } from '../../src/content/selection/index.ts'

interface Spoken {
  text: string
  lang: string
}

function installSynthesis(spoken: Spoken[]): () => void {
  const g = globalThis as unknown as {
    window?: Record<string, unknown>
    document?: { documentElement: { lang: string } }
    SpeechSynthesisUtterance?: new (t: string) => { text: string; lang: string }
  }
  const previousWindow = g.window
  const previousDocument = g.document
  // `speakTranslation` 读 `document.documentElement.lang` 作朗读语言。
  g.document = { documentElement: { lang: 'zh-CN' } }
  const previousUtterance = (globalThis as unknown as { SpeechSynthesisUtterance?: unknown })
    .SpeechSynthesisUtterance
  const win = (previousWindow ?? {}) as Record<string, unknown>
  win.speechSynthesis = {
    speak: (u: { text: string; lang: string }) => spoken.push({ text: u.text, lang: u.lang }),
  }
  g.window = win
  ;(globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
    class {
      text: string
      lang = ''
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
})
