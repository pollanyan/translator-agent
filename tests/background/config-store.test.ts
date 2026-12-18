/**
 * ConfigStore 单测（2026-11-07 补齐 SPEC §4 配置闭环）。
 *
 * ConfigStore 通过构造参数注入 `chrome.storage.StorageArea`，
 * 因此这里用内存实现即可，不需要打桩 chrome 全局。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ConfigStore } from '../../src/background/config-store.ts'
import { STORAGE_KEYS } from '../../src/shared/constants.ts'
import { AI_SYSTEM_PROMPT } from '../../src/shared/schema/ai-common-settings.ts'

/** 内存版 StorageArea。 */
function makeArea(): { area: chrome.storage.StorageArea; data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  const area = {
    get: async (keys: string | string[] | null) => {
      const list = keys === null ? [...data.keys()] : Array.isArray(keys) ? keys : [keys]
      const out: Record<string, unknown> = {}
      for (const key of list) if (data.has(key)) out[key] = data.get(key)
      return out
    },
    set: async (items: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(items)) data.set(key, value)
    },
    remove: async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) data.delete(key)
    },
  } as unknown as chrome.storage.StorageArea
  return { area, data }
}

const validProvider = {
  providerId: 'acme-gateway',
  displayName: 'Acme',
  apiUrl: 'https://gateway.example/v1',
  apiProtocol: 'openai-chat-completions',
  models: [{ modelId: 'model-a' }],
}

describe('ConfigStore · 自定义提供商持久化（SPEC §4.2）', () => {
  it('空存储时返回空列表、无诊断', async () => {
    const { area } = makeArea()
    const result = await new ConfigStore(area).getCustomProviders()
    assert.deepEqual(result.providers, [])
    assert.deepEqual(result.diagnostics, [])
  })

  it('创建后可再次读回（原先只存内存、刷新即丢）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const written = await store.setCustomProviders([validProvider])
    assert.equal(written.diagnostics.length, 0)
    assert.equal(written.providers.length, 1)

    // 换一个实例读，模拟刷新页面
    const reloaded = await new ConfigStore(area).getCustomProviders()
    assert.equal(reloaded.providers[0].providerId, 'acme-gateway')
    assert.equal(reloaded.providers[0].models[0].modelId, 'model-a')
  })

  it('非法记录返回诊断且不落盘', async () => {
    const { area, data } = makeArea()
    const store = new ConfigStore(area)
    const result = await store.setCustomProviders([{ ...validProvider, apiUrl: 'not-a-url' }])
    assert.ok(result.diagnostics.length > 0)
    assert.equal(result.diagnostics[0].code, 'custom_provider_invalid')
    assert.equal(data.has(STORAGE_KEYS.customProviders), false)
  })

  it('重复 Provider ID 返回诊断且不落盘', async () => {
    const { area, data } = makeArea()
    const result = await new ConfigStore(area).setCustomProviders([validProvider, validProvider])
    assert.ok(result.diagnostics.some((d) => d.message.includes('重复')))
    assert.equal(data.has(STORAGE_KEYS.customProviders), false)
  })

  it('凭据只列出 id，不暴露密钥明文', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setCredential('acme-gateway', 'sk-secret-123')
    const ids = await store.getCredentialIds()
    assert.deepEqual(ids, ['acme-gateway'])
    assert.ok(!JSON.stringify(ids).includes('sk-secret-123'))
  })
})

describe('ConfigStore · AI 通用设置（SPEC §4.5）', () => {
  it('默认值逐字保留原版系统提示词、limit=10 / interval=1300（AI 基类 Dg）', async () => {
    const { area } = makeArea()
    const { settings, diagnostics } = await new ConfigStore(area).getAiSettings()
    assert.equal(settings.systemPrompt, AI_SYSTEM_PROMPT)
    assert.equal(settings.limit, 10)
    assert.equal(settings.interval, 1300)
    assert.equal(settings.enableAiContext, false)
    assert.equal(settings.assistantId, 'common')
    // v0.0.33：对齐原版 SDK 有效默认 recommended（Ic=pn??recommended）
    assert.equal(settings.aiBatch.mode, 'recommended')
    assert.deepEqual(diagnostics, [])
  })

  it('patch 合并写回且跨实例可读', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const result = await store.setAiSettings({
      enableRichTranslate: true,
      maxTextGroupLengthPerRequest: 12,
      assistantId: 'paper',
      aiBatch: { mode: 'recommended' },
    })
    assert.equal(result.diagnostics.length, 0)
    const reloaded = await new ConfigStore(area).getAiSettings()
    assert.equal(reloaded.settings.enableRichTranslate, true)
    assert.equal(reloaded.settings.maxTextGroupLengthPerRequest, 12)
    assert.equal(reloaded.settings.assistantId, 'paper')
    assert.equal(reloaded.settings.aiBatch.mode, 'recommended')
    // 未 patch 的字段保留默认
    assert.equal(reloaded.settings.systemPrompt, AI_SYSTEM_PROMPT)
  })

  it('非法 patch 返回诊断且不覆盖已存值', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setAiSettings({ assistantId: 'tech' })
    const result = await store.setAiSettings({ limit: 0 })
    assert.ok(result.diagnostics.length > 0)
    assert.equal(result.diagnostics[0].code, 'ai_settings_invalid')
    const reloaded = await new ConfigStore(area).getAiSettings()
    assert.equal(reloaded.settings.assistantId, 'tech')
    assert.equal(reloaded.settings.limit, 10)
  })

  it('损坏的已存值回退默认值并返回诊断', async () => {
    const { area, data } = makeArea()
    data.set(STORAGE_KEYS.aiCommonSettings, { limit: 'not-a-number' })
    const { settings, diagnostics } = await new ConfigStore(area).getAiSettings()
    assert.equal(settings.limit, 10)
    assert.ok(diagnostics.length > 0)
  })
})

describe('ConfigStore · userSettings 保留内置提供商覆盖配置', () => {
  it('looseObject 保留 builtinProviderOverrides 未知键', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const overrides = {
      openrouter: { apiUrl: 'https://custom.example/v1', models: [{ modelId: 'x' }] },
    }
    const saved = await store.setSettings({ builtinProviderOverrides: overrides })
    assert.deepEqual(
      (saved as unknown as Record<string, unknown>).builtinProviderOverrides,
      overrides,
    )
    const reloaded = await new ConfigStore(area).getSettings()
    assert.deepEqual(
      (reloaded.settings as unknown as Record<string, unknown>).builtinProviderOverrides,
      overrides,
    )
  })
})

describe('setSettings 的 generalRule 深合并（2026-12-05 防护）', () => {
  it('只传 generalRule 片段 ⇒ 不冲掉其余用户设置', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)

    // 1) 用户先改一个非默认值
    await store.setSettings({ generalRule: { paragraphMinTextCount: 42 } })
    const step1 = await store.getSettings()
    assert.equal(step1.settings.generalRule.paragraphMinTextCount, 42, '应写入 42')

    // 2) 调用方**只传片段**（错误写法）—— 必须被存储层兜住
    await store.setSettings({ generalRule: { toastErrorMinTimes: 5 } })
    const step2 = await store.getSettings()

    assert.equal(step2.settings.generalRule.paragraphMinTextCount, 42, '用户值不得被重置')
    assert.equal(step2.settings.generalRule.toastErrorMinTimes, 5, '新值应写入')
  })

  it('传完整 generalRule ⇒ 正常整体覆盖（不影响既有语义）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setSettings({ generalRule: { paragraphMinTextCount: 42 } })
    const cur = (await store.getSettings()).settings.generalRule

    // 调用方展开全部字段后再传（UI 侧 5 处都是这个写法）
    await store.setSettings({
      generalRule: { ...cur, paragraphMinTextCount: 7 },
    })
    const after = (await store.getSettings()).settings
    assert.equal(after.generalRule.paragraphMinTextCount, 7)
    assert.equal(after.generalRule.toastErrorMinTimes, cur.toastErrorMinTimes, '其余字段保持')
  })
})

/**
 * 本地配置历史的四个方法（`listHistory` / `pushHistory` / `restoreHistory` /
 * `deleteHistory`，F-286）。
 *
 * 此前**零覆盖** —— 它们是「导入/导出 → 历史与高级 → 本地配置历史」抽屉的全部后端，
 * 而那份抽屉在设置页里是**可达的真实功能**（原版 `entry.js:119576-119600`）。
 *
 * 钉四个易错点：
 * 1. 上限 **20 条**（`[entry, ...list].slice(0, 20)`）
 * 2. **最新在前**（`pushHistory` 把新条目放在数组头部）
 * 3. `restoreHistory` **恢复前会先压入当前配置**（`pushHistory('restore')`）
 * 4. `restoreHistory` 找不到 id ⇒ 返回 `null`（不抛错、不改配置）
 */
describe('本地配置历史（F-286）', () => {
  it('无历史 ⇒ listHistory 返回空数组', async () => {
    const { area } = makeArea()
    assert.deepEqual(await new ConfigStore(area).listHistory(), [])
  })

  it('pushHistory 把新条目放在**数组头部**（最新在前）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.pushHistory('reset')
    await store.pushHistory('import')
    const list = await store.listHistory()
    assert.equal(list.length, 2)
    assert.equal(list[0].reason, 'import', '最新压入的应在最前')
    assert.equal(list[1].reason, 'reset')
  })

  it('pushHistory 上限 20 条', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    for (let i = 0; i < 25; i += 1) await store.pushHistory('reset')
    const list = await store.listHistory()
    assert.equal(list.length, 20, `应截断到 20 条，实测 ${list.length}`)
  })

  it('每条都有唯一 id 与 createdAt', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.pushHistory('reset')
    await store.pushHistory('reset')
    const list = await store.listHistory()
    assert.notEqual(list[0].id, list[1].id, 'id 应唯一')
    assert.ok(list[0].createdAt > 0)
    assert.ok(list[0].config && typeof list[0].config === 'object', 'config 应存完整配置')
  })

  it('restoreHistory 找不到 id ⇒ 返回 null，且**不改动**当前配置', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    const before = await store.getSettings()
    assert.equal(await store.restoreHistory('nonexistent'), null)
    const after = await store.getSettings()
    assert.deepEqual(after.settings, before.settings, '找不到 id 时不应改配置')
    assert.deepEqual(await store.listHistory(), [], '也不应新增历史')
  })

  it('restoreHistory 恢复前先压入当前配置（原版 historyConfirm 语义）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    // 先造一条历史，再改配置，然后恢复
    await store.pushHistory('reset')
    const target = (await store.listHistory())[0]
    await store.setSettings({ targetLanguage: 'ja' })
    await store.restoreHistory(target.id)
    const list = await store.listHistory()
    assert.equal(list.length, 2, '恢复前应压入一条')
    assert.equal(list[0].reason, 'restore', '新压入的 reason 应为 restore')
  })

  it('deleteHistory 只删指定 id，其余保留', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.pushHistory('reset')
    await store.pushHistory('import')
    const list = await store.listHistory()
    const victim = list[0].id
    await store.deleteHistory(victim)
    const after = await store.listHistory()
    assert.equal(after.length, 1)
    assert.equal(after[0].id, list[1].id, '应只剩另一条')
  })

  it('deleteHistory 对不存在的 id 是无操作（不抛错）', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.pushHistory('reset')
    await store.deleteHistory('nope')
    assert.equal((await store.listHistory()).length, 1)
  })
})

/**
 * 配置损坏时 `diagnostics` 必须**持续可见**（F-311，v0.0.336）。
 *
 * ## 为什么
 *
 * `parseUserSettings()` 在 zod 校验失败时 `return { settings: 出厂值, diagnostics }`
 * ⇒ 用户的翻译设置/语言偏好/站点规则**全部丢失**。
 *
 * 修复前 `getSettings()` 在**缓存命中**时恒返回 `diagnostics: []`
 * ⇒ 只有**第一次**调用的拿得到诊断；UI 通常在页面初始化第 N 次调用 ⇒ **永远看不到**。
 * 实测：注入 `{translationMode: 12345}` 后重开设置页，状态栏**空白**（用户不知道配置已丢）。
 *
 * 修复后：缓存里保留首次解析的诊断 ⇒ 任何一次 `getSettings()` 都能拿到。
 */
describe('配置损坏的诊断持续可见（F-311）', () => {
  it('缓存命中时仍返回首次的诊断', async () => {
    const { area } = makeArea()
    // 注入非法配置（translationMode 必须是 dual|translation，此处是数字）
    await area.set({ [STORAGE_KEYS.config]: { translationMode: 12345 } })
    const store = new ConfigStore(area)
    const first = await store.getSettings()
    assert.ok(first.diagnostics.length > 0, '首次应拿到诊断')
    // 第二次（走缓存）
    const second = await store.getSettings()
    assert.ok(second.diagnostics.length > 0, '缓存命中时也必须返回诊断，否则 UI 看不到')
    assert.deepEqual(second.diagnostics, first.diagnostics)
  })

  it('配置正常时两次都返回空诊断', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    assert.deepEqual((await store.getSettings()).diagnostics, [])
    assert.deepEqual((await store.getSettings()).diagnostics, [])
  })
})

/**
 * 恢复**损坏的历史快照**不得覆盖当前配置（F-313，v0.0.338）。
 *
 * ## 为什么
 *
 * `restoreHistory()` 与 F-312 的 `setSettings()` 是**同一个缺陷模式**：
 * `parseUserSettings(entry.config)` 失败时返回**出厂默认值**，照常写入会清空
 * 用户当前的全部配置。
 *
 * 实测（真实扩展）：恢复一条含 `{translationMode: 99999}` 的历史快照，
 * 用户原配置（translation / ja）被覆盖成出厂值（dual / zh-CN），
 * 而 `config-history:restore` 返回 `ok`。
 */
describe('恢复损坏的历史快照（F-313）', () => {
  it('抛错且**不覆盖**当前配置', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    // 用户当前配置
    await store.setSettings({ translationMode: 'translation', targetLanguage: 'ja' })

    // 注入一条损坏快照
    await area.set({
      [STORAGE_KEYS.configHistory]: [
        {
          id: 'bad-1',
          createdAt: Date.now(),
          reason: 'import',
          config: { translationMode: 99999 },
        },
      ],
    })

    await assert.rejects(
      () => store.restoreHistory('bad-1'),
      /校验|invalid|expected/i,
      '损坏快照必须抛错，不能静默写出厂值',
    )

    const after = await store.getSettings()
    assert.equal(after.settings.translationMode, 'translation', '当前配置不得被覆盖')
    assert.equal(after.settings.targetLanguage, 'ja')
  })

  it('正常快照仍能恢复', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setSettings({ translationMode: 'translation', targetLanguage: 'ja' })
    await store.pushHistory('reset')
    const [entry] = (await store.listHistory()).filter((e) => e.reason === 'reset')
    await store.setSettings({ translationMode: 'dual' })
    const restored = await store.restoreHistory(entry.id)
    assert.equal(restored?.translationMode, 'translation', '正常快照应能恢复')
  })
})

describe('replaceSettings（导入配置 replace 语义，D-219）', () => {
  it('全量覆盖：旧配置里 looseObject 残留键被移除，并压入 import 历史', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    // 手工写入一份带未知键的旧配置，模拟 looseObject 残留
    await area.set({
      [STORAGE_KEYS.config]: {
        targetLanguage: 'ja',
        translationMode: 'translation',
        staleUnknownKey: 'old',
      },
    })
    const replaced = await store.replaceSettings({ targetLanguage: 'fr' })
    assert.equal(replaced.targetLanguage, 'fr')
    assert.equal(replaced.translationMode, 'dual', '缺省字段回落 schema 默认值')
    assert.equal(
      'staleUnknownKey' in (await store.getSettings()).settings,
      false,
      '旧未知键不应残留',
    )
    const history = await store.listHistory()
    assert.equal(history[0]?.reason, 'import')
    assert.equal(typeof history[0]?.updatedAt, 'number')
    assert.equal(history[0]?.config.targetLanguage, 'ja', '历史快照应保存被替换前的配置')
  })

  it('校验失败时抛错、不写入且不产生历史快照', async () => {
    const { area } = makeArea()
    const store = new ConfigStore(area)
    await store.setSettings({ targetLanguage: 'ja' })
    const historyBefore = await store.listHistory()
    await assert.rejects(() => store.replaceSettings({ translationMode: 99999 }), /校验|invalid/i)
    assert.equal((await store.getSettings()).settings.targetLanguage, 'ja')
    assert.equal((await store.listHistory()).length, historyBefore.length)
  })
})
