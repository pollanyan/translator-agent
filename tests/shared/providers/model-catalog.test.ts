/**
 * src/shared/providers/model-catalog.ts 与 catalog-data.ts 单测。
 *
 * model-catalog.ts：validateModelCatalog 的全部行 / 分支（此前 0% 函数）。
 * catalog-data.ts：导出常量数据的完整性与结构（无函数，做数据断言）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  AI_ASSISTANT_IDS,
  BUILTIN_PROVIDER_CATALOG,
} from '../../../src/shared/providers/catalog-data.ts'
import { validateModelCatalog } from '../../../src/shared/providers/model-catalog.ts'

describe('validateModelCatalog · 空 / 合法 / 非法全部行与分支', () => {
  it('空目录：ok=true，errors=[]', () => {
    assert.deepEqual(validateModelCatalog([]), { ok: true, errors: [] })
  })

  it('全部合法：ok=true，无错误', () => {
    assert.deepEqual(validateModelCatalog([{ modelId: 'gpt' }, { modelId: 'claude' }]), {
      ok: true,
      errors: [],
    })
  })

  it('空字符串触发 !modelId（短路分支）', () => {
    assert.deepEqual(validateModelCatalog([{ modelId: '' }]), {
      ok: false,
      errors: ['模型 1: 模型 ID 不能为空。'],
    })
  })

  it('纯空白触发 !modelId.trim()（第二分支）', () => {
    assert.deepEqual(validateModelCatalog([{ modelId: '   ' }]), {
      ok: false,
      errors: ['模型 1: 模型 ID 不能为空。'],
    })
  })

  it('混合目录：错误按 1-based 条目定位，合法项不报错', () => {
    assert.deepEqual(
      validateModelCatalog([
        { modelId: 'a' },
        { modelId: '' },
        { modelId: '   ' },
        { modelId: 'b' },
      ]),
      {
        ok: false,
        errors: ['模型 2: 模型 ID 不能为空。', '模型 3: 模型 ID 不能为空。'],
      },
    )
  })

  it('运行时非字符串 modelId（falsy）同样被拒', () => {
    assert.deepEqual(validateModelCatalog([{ modelId: undefined as unknown as string }]), {
      ok: false,
      errors: ['模型 1: 模型 ID 不能为空。'],
    })
    assert.equal(validateModelCatalog([{ modelId: null as unknown as string }]).ok, false)
  })

  it('首尾空白但含非空白字符视为合法（trim 后非空）', () => {
    assert.equal(validateModelCatalog([{ modelId: '  gpt  ' }]).ok, true)
  })
})

describe('catalog-data.ts · AI_ASSISTANT_IDS', () => {
  it('是冻结的只读数组', () => {
    assert.ok(Array.isArray(AI_ASSISTANT_IDS))
    assert.equal(Object.isFrozen(AI_ASSISTANT_IDS), true)
  })

  it('包含原版 id 清单与 common 等预设', () => {
    assert.equal(AI_ASSISTANT_IDS.length, 22)
    assert.equal(AI_ASSISTANT_IDS[0], 'common')
    for (const id of ['paraphrase', 'paper', 'fiction', 'bilingual-mix', 'web3']) {
      assert.ok(AI_ASSISTANT_IDS.includes(id), `${id} 应在目录里`)
    }
  })

  it('元素均为非空字符串', () => {
    for (const id of AI_ASSISTANT_IDS) {
      assert.equal(typeof id, 'string')
      assert.ok(id.length > 0)
    }
  })
})

describe('catalog-data.ts · BUILTIN_PROVIDER_CATALOG', () => {
  it('首批 7 家，id 列表固定', () => {
    assert.equal(BUILTIN_PROVIDER_CATALOG.length, 7)
    assert.deepEqual(
      BUILTIN_PROVIDER_CATALOG.map((p) => p.id),
      ['openrouter', 'opencode-zen', 'deepseek', 'minimax', 'glm', 'kimi', 'mimo'],
    )
  })

  it('每家都具备必需字段且类型正确', () => {
    for (const entry of BUILTIN_PROVIDER_CATALOG) {
      assert.match(entry.id, /^[a-z][a-z0-9-]*$/, `${entry.id} 应为小写开头 id`)
      assert.equal(typeof entry.name, 'string')
      assert.equal(typeof entry.baseUrl, 'string')
      assert.ok(entry.baseUrl.startsWith('https://'))
      // 2026-11-29（用户裁决）：第三方提供商逐家声明协议存在错配，
      // 统一为三种（OpenAI Chat Completions / OpenAI Responses / Anthropic Messages）。
      assert.deepEqual(
        [...entry.supportedProtocols].sort(),
        ['anthropic-messages', 'openai-chat-completions', 'openai-responses'],
        `${entry.id} 应统一支持三种协议`,
      )
      assert.ok(
        entry.supportedProtocols.includes(entry.defaultProtocol),
        `${entry.id} 默认协议须被支持`,
      )
      assert.equal(typeof entry.apiKeyEnvVar, 'string')
      assert.ok(Array.isArray(entry.defaultModels))
      assert.equal(typeof entry.supportsModelListing, 'boolean')
    }
  })

  it('端点路径 / 站点区域 / 模型清单特例', () => {
    const zen = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'opencode-zen')
    assert.equal(zen?.endpointPath, '/openai/v1/chat/completions')

    assert.equal(BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'minimax')?.region, 'global')
    assert.equal(BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'glm')?.region, 'cn')
    assert.equal(BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'kimi')?.region, 'cn')
    assert.equal(BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'openrouter')?.region, undefined)

    const mimo = BUILTIN_PROVIDER_CATALOG.find((p) => p.id === 'mimo')
    assert.equal(mimo?.supportsModelListing, false)
    for (const entry of BUILTIN_PROVIDER_CATALOG) {
      assert.ok(entry.defaultModels.length > 0, `${entry.id} 应有默认模型`)
    }
  })

  it('宽松索引签名允许附加字段', () => {
    for (const entry of BUILTIN_PROVIDER_CATALOG) {
      assert.equal(typeof entry.docsUrl, 'string')
    }
  })
})
