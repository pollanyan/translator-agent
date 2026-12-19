import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyAccurateToAiCommon,
  disableAccuratePresetPatch,
  findAccuratePreset,
  resolveAccuratePreset,
  setAccuratePresetPatch,
} from '../../src/shared/accurate-config.ts'

const factorySettings = {
  accurateConfigs: {
    AO3: {
      enable: false,
      enableAIContext: true,
      glossaryId: 'ao3',
      matches: [
        'https://archiveofourown.org/*',
        'https://isnull.info/*',
        'https://i.aois.top/*',
        'https://xn--iao3-lw4b.ws/*',
        'https://browser.immersivetranslate.*/ebook-reader/*',
      ],
      translationService: 'deepseek-pro',
      serviceConfig: { assistantId: 'ao3', enableAIContext: true },
    },
  },
}

test('findAccuratePreset：命中站点返回站点键，即使预设默认未启用', () => {
  const match = findAccuratePreset(factorySettings, 'https://archiveofourown.org/works/1')
  assert.ok(match)
  assert.equal(match.key, 'AO3')
  assert.equal(match.enabled, false)
  assert.equal(findAccuratePreset(factorySettings, 'https://example.com/'), null)
})

test('resolveAccuratePreset：未启用返回 null；覆盖 enable=true 后解析出服务与配置', () => {
  const url = 'https://archiveofourown.org/works/1'
  assert.equal(resolveAccuratePreset(factorySettings, url), null)
  const settings = {
    ...factorySettings,
    'accurateConfigs.add': { AO3: { enable: true } },
  }
  const preset = resolveAccuratePreset(settings, url)
  assert.ok(preset)
  assert.equal(preset.key, 'AO3')
  assert.equal(preset.translationService, 'deepseek-pro')
  assert.equal(preset.enableAIContext, true)
  assert.equal(preset.assistantId, 'ao3')
  assert.equal(preset.glossaryId, 'ao3')
  assert.equal(preset.aiBatchMode, null)
})

test('resolveAccuratePreset：用户覆盖 enableAIContext / aiBatch.mode 且合并 serviceConfig', () => {
  const url = 'https://isnull.info/works/1'
  const settings = {
    ...factorySettings,
    'accurateConfigs.add': {
      AO3: {
        enable: true,
        serviceConfig: { enableAIContext: false, aiBatch: { mode: 'fast' } },
      },
    },
  }
  const preset = resolveAccuratePreset(settings, url)
  assert.ok(preset)
  assert.equal(preset.enableAIContext, false)
  assert.equal(preset.aiBatchMode, 'fast')
  assert.equal(preset.assistantId, 'ao3')
  assert.equal(preset.serviceConfig.enableAIContext, false)
})

test('applyAccurateToAiCommon：覆盖 AI 上下文开关与专家，不改其它字段', () => {
  const base = {
    enableAiContext: false,
    assistantId: 'common',
    aiBatch: { mode: 'recommended', maxTextGroupLengthPerRequest: 4 },
    maxTextGroupLengthPerRequest: 8,
  }
  const applied = applyAccurateToAiCommon(base, {
    key: 'AO3',
    translationService: 'deepseek-pro',
    enableAIContext: true,
    assistantId: 'ao3',
    glossaryId: 'ao3',
    aiBatchMode: 'fast',
    serviceConfig: {},
  })
  assert.equal(applied.enableAiContext, true)
  assert.equal(applied.assistantId, 'ao3')
  assert.deepEqual(applied.aiBatch, { mode: 'fast', maxTextGroupLengthPerRequest: 4 })
  assert.equal(applied.maxTextGroupLengthPerRequest, 8)
  // 不改入参
  assert.equal(base.enableAiContext, false)
  assert.equal(applyAccurateToAiCommon(base, null), base)
})

test('setAccuratePresetPatch / disableAccuratePresetPatch 保留其它站点覆盖', () => {
  const url = 'https://archiveofourown.org/works/1'
  const settings = {
    ...factorySettings,
    'accurateConfigs.add': { OTHER: { enable: true } },
  }
  const enabled = setAccuratePresetPatch(settings, url, true)
  assert.deepEqual(enabled, {
    'accurateConfigs.add': { OTHER: { enable: true }, AO3: { enable: true } },
  })
  const disabled = disableAccuratePresetPatch(
    {
      ...settings,
      'accurateConfigs.add': {
        OTHER: { enable: true },
        AO3: { enable: false, serviceConfig: { enableAIContext: false } },
      },
    },
    url,
  )
  assert.deepEqual(disabled, {
    'accurateConfigs.add': {
      OTHER: { enable: true },
      AO3: { serviceConfig: { enableAIContext: false }, enable: false },
    },
  })
  assert.equal(setAccuratePresetPatch(settings, 'https://example.com/', true), null)
  assert.equal(disableAccuratePresetPatch(settings, 'https://example.com/'), null)
})
