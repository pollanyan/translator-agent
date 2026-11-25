/**
 * 「界面语言」列表与 `_locales` 目录名映射（2026-11-25，F-078）。
 *
 * 原版逐字证据：
 * - 列表 = `options/OM.js` 导出的 `wv`（22 项）：
 *   `["zh-CN","zh-TW","zh-HK","en","ja","ar","de","es","fa","fr","he","hi",
 *      "hu","it","ru","ko","pt-PT","pt-BR","tr","id","th","vi"]`
 *   使用点 `options/entry.js:36446`：
 *   `Xl(wv, 3, config.interfaceLanguage, recentInterfaceLangs,
 *      { priorityLanguages: ["en", config.interfaceLanguage], recentLanguageLimit: 5 })`
 * - 未配置时取浏览器界面语言：`background/KC.js:1692-1698`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  INTERFACE_LANGUAGES,
  interfaceLocaleDir,
  isInterfaceLanguage,
} from '../../src/shared/interface-languages.ts'

describe('界面语言列表（原版 wv）', () => {
  it('22 项，顺序与原版逐字一致', () => {
    assert.equal(INTERFACE_LANGUAGES.length, 22)
    assert.deepEqual(
      [...INTERFACE_LANGUAGES],
      [
        'zh-CN',
        'zh-TW',
        'zh-HK',
        'en',
        'ja',
        'ar',
        'de',
        'es',
        'fa',
        'fr',
        'he',
        'hi',
        'hu',
        'it',
        'ru',
        'ko',
        'pt-PT',
        'pt-BR',
        'tr',
        'id',
        'th',
        'vi',
      ],
    )
  })

  it('isInterfaceLanguage 只认列表内的语言', () => {
    assert.equal(isInterfaceLanguage('ja'), true)
    assert.equal(isInterfaceLanguage('zh-CN'), true)
    assert.equal(isInterfaceLanguage('xx-YY'), false)
    assert.equal(isInterfaceLanguage(''), false)
  })
})

describe('_locales 目录名映射（Chrome 要求下划线）', () => {
  it('语言码 ⇒ 目录名', () => {
    assert.equal(interfaceLocaleDir('zh-CN'), 'zh_CN')
    assert.equal(interfaceLocaleDir('zh-TW'), 'zh_TW')
    assert.equal(interfaceLocaleDir('pt-BR'), 'pt_BR')
    assert.equal(interfaceLocaleDir('en'), 'en')
  })

  it('22 个界面语言都有对应的 _locales 目录', async () => {
    const { readdirSync } = await import('node:fs')
    const dirs = new Set(
      readdirSync(new URL('../../public/_locales/', import.meta.url), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    )
    for (const code of INTERFACE_LANGUAGES) {
      assert.ok(dirs.has(interfaceLocaleDir(code)), `缺少 _locales/${interfaceLocaleDir(code)}`)
    }
  })
})
