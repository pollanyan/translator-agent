/**
 * 服务级「启用富文本翻译」覆盖（2026-12-12 · F-363 · F-363 续）。
 *
 * 原版证据（`options_v2.js`）：
 * - `qi={bing:{name:"微软翻译",...,allProps:[r$]},google:{...,allProps:[r$]}}`，
 *   `r$={name:"enableRichTranslate",labelKey:"field.enableRichTranslate",
 *   descriptionKey:"description.enableRichTranslate",type:"boolean",default:!0,optional:!0}`
 *   ⇒ **免费引擎唯一的可配字段**就是它，写 `translationServices.<id>.enableRichTranslate`。
 * - `wc()`（`registry.ts` 复刻）：`o.enableRichTranslate` 决定是否走 HTML 形态。
 *
 * ⚠️ **F-363 续：原版每个翻译模式各存一份**（三态）：
 * - 写入 `NDe()`（@4247526）：**同时写**基础键 + 当前模式专属键
 *   （`wSt()` @4256829 是键名映射）。
 * - 显示 `HDe()`（@4254326）：`mode === "dual"
 *   ? (dual ?? enable) : (translation ?? enable)` ⇒ **模式专属键优先**。
 * - 判定 `Ap()`（@1613423）：三态语义 —— 模式专属键 `true` ⇒ 只看站点规则；
 *   `false` ⇒ 强制关；**缺失** ⇒ 回落基础键 `&&` 站点规则。
 *
 * 本文件锁定：
 *  ① 用户显式关闭 ⇒ 解析出的 config 里 `enableRichTranslate === false`；
 *  ② **缺省 = 不覆盖**（用服务出厂值，bing / google 均 `true`）；
 *  ③ 覆盖**不污染**全局 `FREE_SERVICE_CONFIGS`（否则会串到别的会话）；
 *  ④ 目录提供商 / 自定义提供商同样可被覆盖；
 *  ⑤ **三态**：模式专属键优先于基础键；缺失时回落基础键；
 *     缺失的键**不得**被当成 `false`（否则会覆盖出厂的 `dualEnableRichTranslate: false`）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { FREE_SERVICE_CONFIGS, computeRichConfig } from '../../src/background/services/registry.ts'
import {
  applyRichTranslateOverride,
  listConfiguredServices,
  resolveService,
} from '../../src/background/services/resolver.ts'
import {
  readRichTranslateDisplayValue,
  richTranslateModeKey,
} from '../../src/shared/schema/service-rich-translate.ts'
import type { CustomProvider } from '../../src/shared/schema/custom-provider.ts'

const BASE_CTX = {
  customProviders: [] as CustomProvider[],
  credentials: {} as Record<string, { apiKey: string }>,
  builtinOverrides: {} as Record<string, never>,
}

const ACME: CustomProvider = {
  providerId: 'acme',
  displayName: 'Acme 网关',
  apiUrl: 'https://gw.acme.io/v1',
  apiProtocol: 'openai-chat-completions',
  models: [{ modelId: 'acme-large' }],
}

describe('服务级 enableRichTranslate 覆盖：免费引擎', () => {
  it('显式关闭 ⇒ 解析出的 config 为 false', () => {
    for (const id of ['google', 'bing']) {
      const resolved = resolveService(id, {
        ...BASE_CTX,
        serviceRichTranslate: { [id]: { enableRichTranslate: false } },
      })
      assert.ok(resolved, `${id} 应能解析`)
      assert.equal(resolved.config.enableRichTranslate, false, `${id} 的富文本应被关闭`)
    }
  })

  it('显式开启 ⇒ 解析出的 config 为 true', () => {
    const resolved = resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: true } },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.enableRichTranslate, true)
  })

  it('缺省（未设置）⇒ 不覆盖，沿用出厂值（bing / google 均 true）', () => {
    for (const id of ['google', 'bing']) {
      const resolved = resolveService(id, BASE_CTX)
      assert.ok(resolved)
      assert.equal(
        resolved.config.enableRichTranslate,
        FREE_SERVICE_CONFIGS[id].enableRichTranslate,
        `${id} 缺省应沿用出厂值`,
      )
      assert.equal(resolved.config.enableRichTranslate, true)
    }
  })

  it('覆盖不污染全局出厂配置（否则会串到别的会话）', () => {
    const before = FREE_SERVICE_CONFIGS.bing.enableRichTranslate
    resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.equal(FREE_SERVICE_CONFIGS.bing.enableRichTranslate, before, '出厂配置不得被改')
    assert.equal(before, true)
  })

  it('只影响被点名的那一个服务', () => {
    const resolved = resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.enableRichTranslate, false)

    const other = resolveService('google', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.ok(other)
    assert.equal(other.config.enableRichTranslate, true, 'google 不该被 bing 的设置影响')
  })
})

describe('服务级 enableRichTranslate 覆盖：翻译形态判定', () => {
  it('关闭富文本 ⇒ 双语 / 仅译文都不走 HTML 形态', () => {
    const resolved = resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    for (const mode of ['dual', 'translation'] as const) {
      const rich = computeRichConfig(resolved.config, mode, true)
      assert.equal(rich.enableRichTranslate, false)
      assert.equal(rich.htmlForm, false, `${mode} 模式不该走 HTML 形态`)
    }
  })

  it('开启富文本 ⇒ 双语 / 仅译文都走 HTML 形态（与出厂一致）', () => {
    const resolved = resolveService('bing', BASE_CTX)
    assert.ok(resolved)
    for (const mode of ['dual', 'translation'] as const) {
      const rich = computeRichConfig(resolved.config, mode, true)
      assert.equal(rich.enableRichTranslate, true)
      assert.equal(rich.htmlForm, true, `${mode} 模式应走 HTML 形态`)
    }
  })
})

describe('服务级 enableRichTranslate 覆盖：目录 / 自定义提供商', () => {
  it('自定义提供商可被覆盖', () => {
    const resolved = resolveService('acme', {
      ...BASE_CTX,
      customProviders: [ACME],
      serviceRichTranslate: { acme: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.enableRichTranslate, false)
  })

  it('目录提供商可被覆盖', () => {
    const resolved = resolveService('deepseek', {
      ...BASE_CTX,
      credentials: { deepseek: { apiKey: 'sk-x' } },
      serviceRichTranslate: { deepseek: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.enableRichTranslate, false)
  })

  it('未点名 ⇒ 保持该服务的既有默认值', () => {
    const resolved = resolveService('acme', {
      ...BASE_CTX,
      customProviders: [ACME],
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.enableRichTranslate, true)
  })
})

// ————————————————————————————————————————————————————————————————
// F-363 续：原版每个翻译模式各存一份（三态）
// ————————————————————————————————————————————————————————————————

describe('F-384 续：自定义 AI 提供商（TokenFree）双语富文本不丢超链接', () => {
  it('自定义提供商出厂不带模式专属键 ⇒ 双语/仅译文都按 enableRichTranslate（真）', () => {
    const resolved = resolveService('acme', { ...BASE_CTX, customProviders: [ACME] })
    assert.ok(resolved)
    assert.equal(resolved.config.dualEnableRichTranslate, undefined, '不得写死双语关闭')
    assert.equal(resolved.config.translationEnableRichTranslate, undefined, '不得写死仅译文开启')
    assert.equal(resolved.config.enableRichTranslate, true)
    for (const mode of ['dual', 'translation'] as const) {
      const rich = computeRichConfig(resolved.config, mode, undefined)
      assert.equal(rich.htmlForm, true, `${mode} 必须走 HTML 形态（保留 <a id=N>）`)
    }
  })

  it('自定义提供商用户关闭富文本 ⇒ 双语与仅译文都关闭（三态缺省回落基础键）', () => {
    const resolved = resolveService('acme', {
      ...BASE_CTX,
      customProviders: [ACME],
      serviceRichTranslate: { acme: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(computeRichConfig(resolved.config, 'dual', undefined).htmlForm, false)
    assert.equal(computeRichConfig(resolved.config, 'translation', undefined).htmlForm, false)
  })

  it('目录提供商（deepseek）保持出厂双语关 / 仅译文开', () => {
    const resolved = resolveService('deepseek', {
      ...BASE_CTX,
      credentials: { deepseek: { apiKey: 'sk-x' } },
    })
    assert.ok(resolved)
    assert.equal(computeRichConfig(resolved.config, 'dual', undefined).htmlForm, false)
    assert.equal(computeRichConfig(resolved.config, 'translation', undefined).htmlForm, true)
  })
})

describe('三态覆盖：模式专属键优先于基础键', () => {
  it('双语模式专属键覆盖基础键', () => {
    const resolved = resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: {
        bing: { enableRichTranslate: true, dualEnableRichTranslate: false },
      },
    })
    assert.ok(resolved)
    assert.equal(resolved.config.dualEnableRichTranslate, false)
    assert.equal(resolved.config.enableRichTranslate, true)
  })

  it('缺失的模式专属键 ⇒ 保留出厂值（不得当成 false）', () => {
    // 出厂：bing 没有 dualEnableRichTranslate 字段（undefined）。
    // ⚠️ 若覆盖逻辑把「缺失」写成 false ⇒ 会误关双语模式的富文本。
    const resolved = resolveService('bing', {
      ...BASE_CTX,
      serviceRichTranslate: { bing: { enableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(
      resolved.config.dualEnableRichTranslate,
      undefined,
      '未设置的模式专属键必须保持 undefined（缺省 = 不覆盖）',
    )
    assert.equal(resolved.config.translationEnableRichTranslate, undefined)
  })

  it('目录提供商的出厂 dualEnableRichTranslate=false 不被「缺失」覆盖', () => {
    // resolver 的目录分支出厂写死 dualEnableRichTranslate: false
    // （对齐原版 `translationServices.deepseek.dualEnableRichTranslate = false`）。
    const resolved = resolveService('deepseek', {
      ...BASE_CTX,
      credentials: { deepseek: { apiKey: 'sk-x' } },
      serviceRichTranslate: { deepseek: { translationEnableRichTranslate: false } },
    })
    assert.ok(resolved)
    assert.equal(
      resolved.config.dualEnableRichTranslate,
      false,
      '只设了仅译文专属键时，双语专属键必须仍是出厂的 false',
    )
    assert.equal(resolved.config.translationEnableRichTranslate, false)
  })

  it('applyRichTranslateOverride：空覆盖对象 ⇒ 原样返回（不新建对象）', () => {
    const base = { enableRichTranslate: true }
    const out = applyRichTranslateOverride(base, {})
    assert.equal(out, base, '空覆盖不该产生新对象')
  })

  it('applyRichTranslateOverride：undefined 覆盖 ⇒ 原样返回', () => {
    const base = { enableRichTranslate: true }
    assert.equal(applyRichTranslateOverride(base, undefined), base)
  })
})

describe('三态覆盖：显示值取值（原版 HDe()）', () => {
  it('模式专属键优先', () => {
    const override = { enableRichTranslate: true, dualEnableRichTranslate: false }
    assert.equal(readRichTranslateDisplayValue(override, 'dual', true), false)
    assert.equal(readRichTranslateDisplayValue(override, 'translation', true), true)
  })

  it('缺失的模式专属键 ⇒ 回落基础键', () => {
    const override = { enableRichTranslate: false }
    assert.equal(readRichTranslateDisplayValue(override, 'dual', true), false)
    assert.equal(readRichTranslateDisplayValue(override, 'translation', true), false)
  })

  it('全缺 ⇒ 回落出厂值', () => {
    assert.equal(readRichTranslateDisplayValue(undefined, 'dual', true), true)
    assert.equal(readRichTranslateDisplayValue({}, 'translation', false), false)
  })
})

describe('三态覆盖：键名映射（原版 wSt()）', () => {
  it('双语 ⇒ dualEnableRichTranslate', () => {
    assert.equal(richTranslateModeKey('dual'), 'dualEnableRichTranslate')
  })

  it('仅译文 ⇒ translationEnableRichTranslate', () => {
    assert.equal(richTranslateModeKey('translation'), 'translationEnableRichTranslate')
  })

  it('非 enableRichTranslate 字段 ⇒ 原样返回', () => {
    assert.equal(richTranslateModeKey('dual', 'model'), 'model')
    assert.equal(richTranslateModeKey('translation', 'model'), 'model')
  })
})

describe('服务列表：免费引擎仍只有谷歌 / 微软两条', () => {
  it('listConfiguredServices 不含「免费翻译服务」聚合条目', () => {
    const services = listConfiguredServices(BASE_CTX)
    const free = services.filter((s) => s.group === 'free')
    assert.deepEqual(
      free.map((s) => s.id),
      ['google', 'bing'],
      '免费组只应是 google / bing 两项',
    )
    assert.ok(
      !services.some((s) => s.id === 'free-translation-service'),
      '不得存在「免费翻译服务」聚合条目',
    )
    assert.ok(!services.some((s) => s.name === '免费翻译服务'))
  })
})
