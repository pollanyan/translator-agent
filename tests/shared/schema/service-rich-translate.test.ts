/**
 * 服务级富文本覆盖（`serviceRichTranslate`）的**旧值迁移**。
 *
 * 背景：v0.0.441 及更早，`serviceRichTranslate` 的值是 `boolean`
 * （`{ bing: false }`）；v0.0.442 起改为三态对象。若 schema 不兼容旧值，
 * `parseUserSettings()` 会因 zod 校验失败**整份回退出厂值**
 * （F-311 / F-312 / F-313 的「配置异常 ⇒ 数据丢失」路径）。
 *
 * 本文件锁定：
 *  ① 旧布尔值被折叠成 `{enableRichTranslate: value}`；
 *  ② 整份用户设置**不产生诊断**、其余字段保持原样；
 *  ③ 真正非法的值（字符串）仍然报错 —— 迁移不能顺手吞掉坏数据。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { serviceRichTranslateOverrideSchema } from '../../../src/shared/schema/service-rich-translate.ts'
import { parseUserSettings } from '../../../src/shared/schema/user-settings.ts'

describe('serviceRichTranslate 旧布尔值迁移', () => {
  it('false ⇒ { enableRichTranslate: false }', () => {
    assert.deepEqual(serviceRichTranslateOverrideSchema.parse(false), {
      enableRichTranslate: false,
    })
  })

  it('true ⇒ { enableRichTranslate: true }', () => {
    assert.deepEqual(serviceRichTranslateOverrideSchema.parse(true), {
      enableRichTranslate: true,
    })
  })

  it('三态对象原样保留', () => {
    assert.deepEqual(
      serviceRichTranslateOverrideSchema.parse({
        enableRichTranslate: true,
        dualEnableRichTranslate: false,
        translationEnableRichTranslate: true,
      }),
      {
        enableRichTranslate: true,
        dualEnableRichTranslate: false,
        translationEnableRichTranslate: true,
      },
    )
  })

  it('整份设置里的旧布尔值不再触发「配置异常」', () => {
    const { settings, diagnostics } = parseUserSettings({
      translationMode: 'translation',
      targetLanguage: 'ja',
      serviceRichTranslate: { bing: false, google: true },
    })
    assert.deepEqual(diagnostics, [])
    assert.equal(settings.translationMode, 'translation')
    assert.equal(settings.targetLanguage, 'ja')
    assert.deepEqual(settings.serviceRichTranslate, {
      bing: { enableRichTranslate: false },
      google: { enableRichTranslate: true },
    })
  })

  it('非法的字符串值仍然报错（迁移不吞坏数据）', () => {
    const { diagnostics } = parseUserSettings({ serviceRichTranslate: { bing: 'nope' } })
    assert.equal(diagnostics.length > 0, true)
    assert.match(diagnostics[0]?.path ?? '', /serviceRichTranslate\.bing/)
  })
})
