import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDualUnlock,
  applyStyleWithBackup,
  CLAMP_UNLOCKED_ATTR,
  CLAMP_UNLOCKED_BACKUP_ATTR,
  detectClipType,
  isUnlockableClip,
  maybeApplyDualUnlock,
  normalizeMixedModeConfig,
  parseDualUnlockStyle,
  parseLineClamp,
  resolveParagraphTranslationMode,
  unlockedElementCount,
  type ClipStyleLike,
  type MixedModeElementLike,
} from '../../src/content/mixed-mode.ts'

function styleOf(values: Record<string, string>): ClipStyleLike {
  return {
    ...values,
    getPropertyValue: (name: string) => {
      if (name === '-webkit-line-clamp' || name === 'line-clamp') {
        return values['-webkit-line-clamp'] ?? values.lineClamp ?? ''
      }
      return values[name] ?? ''
    },
  }
}

const metrics = { scrollWidth: 100, clientWidth: 100, scrollHeight: 100, clientHeight: 100 }

test('normalizeMixedModeConfig：默认值逐字段对齐原版 q6t', () => {
  const config = normalizeMixedModeConfig({})
  assert.ok(config)
  assert.deepEqual(config.translationOnlySelectors, [])
  assert.equal(config.translationOnlyDetect.enabled, false)
  assert.deepEqual([...config.translationOnlyDetect.triggerTypes].sort(), [
    'fixedPosition',
    'heightOverflow',
    'lineClamp',
    'maxHeight',
    'nowrap',
    'webkitBox',
  ])
  assert.equal(config.dualUnlock, true)
  assert.equal(config.autoDualUnlock, true)
  assert.equal(config.dualUnlockMaxDepth, 5)
  assert.equal(
    config.dualUnlockStyle,
    '-webkit-line-clamp: unset; line-clamp: unset; text-overflow: unset; max-height: none; height: auto; overflow: auto;',
  )
  assert.equal(normalizeMixedModeConfig(null), null)
  assert.equal(normalizeMixedModeConfig({ enabled: false }), null)
  const custom = normalizeMixedModeConfig({
    dualUnlock: false,
    autoDualUnlock: false,
    translationOnlyDetect: { enabled: true, triggerTypes: ['lineClamp'] },
    dualUnlockStyle: 'max-height: none !important',
    dualUnlockMaxDepth: 2,
  })
  assert.ok(custom)
  assert.equal(custom.dualUnlock, false)
  assert.equal(custom.autoDualUnlock, false)
  assert.deepEqual([...custom.translationOnlyDetect.triggerTypes], ['lineClamp'])
  assert.equal(custom.dualUnlockMaxDepth, 2)
})

test('parseLineClamp / detectClipType：六类截断判定', () => {
  assert.equal(parseLineClamp(styleOf({ '-webkit-line-clamp': '3' })), 3)
  assert.equal(parseLineClamp(styleOf({ '-webkit-line-clamp': 'none' })), null)
  assert.equal(parseLineClamp(styleOf({ lineClamp: '2' })), 2)

  assert.equal(
    detectClipType(styleOf({ display: '-webkit-box', overflow: 'hidden' }), metrics),
    'webkitBox',
  )
  assert.equal(
    detectClipType(
      styleOf({ display: '-webkit-box', overflow: 'hidden', '-webkit-line-clamp': '2' }),
      metrics,
    ),
    'lineClamp',
  )
  assert.equal(
    detectClipType(styleOf({ position: 'absolute', overflow: 'hidden' }), metrics),
    'fixedPosition',
  )
  assert.equal(
    detectClipType(styleOf({ overflow: 'hidden', maxHeight: '48px', lineHeight: '16px' }), metrics),
    'maxHeight',
  )
  assert.equal(
    detectClipType(styleOf({ whiteSpace: 'nowrap', textOverflow: 'ellipsis' }), metrics),
    'nowrap',
  )
  assert.equal(
    detectClipType(styleOf({ height: '50px' }), {
      ...metrics,
      scrollHeight: 120,
      clientHeight: 50,
    }),
    'heightOverflow',
  )
  assert.equal(detectClipType(styleOf({ height: 'auto' }), metrics), null)
  assert.equal(
    detectClipType(
      styleOf({ overflow: 'hidden', maxHeight: '200px', lineHeight: '16px' }),
      metrics,
    ),
    null,
  )
})

function createFakeElement(
  tagName: string,
  computed: Record<string, string>,
  parent: MixedModeElementLike | null = null,
): MixedModeElementLike & { inline: Map<string, { value: string; priority: string }> } {
  const attrs = new Map<string, string>()
  const inline = new Map<string, { value: string; priority: string }>()
  const element: MixedModeElementLike & {
    inline: Map<string, { value: string; priority: string }>
  } = {
    tagName,
    inline,
    style: {
      getPropertyValue: (name) => inline.get(name)?.value ?? '',
      getPropertyPriority: (name) => inline.get(name)?.priority ?? '',
      setProperty: (name, value, priority = '') => {
        inline.set(name, { value, priority })
      },
      removeProperty: (name) => {
        inline.delete(name)
      },
    },
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => {
      attrs.set(name, value)
    },
    hasAttribute: (name) => attrs.has(name),
    removeAttribute: (name) => {
      attrs.delete(name)
    },
    parentElement: parent,
    // 与真实浏览器一致：计算样式反映已应用的内联样式。
    getComputedStyle: () => {
      const merged: Record<string, string> = { ...computed }
      for (const [name, item] of inline) merged[name] = item.value
      return styleOf(merged)
    },
  }
  return element
}

test('resolveParagraphTranslationMode：选择器命中 / 截断检测 / 可解锁时保持双语', () => {
  const container = createFakeElement('div', {})
  container.closest = ((selector: string) =>
    selector.includes('.only') && container.tagName === 'div'
      ? container
      : null) as MixedModeElementLike['closest']

  const bySelector = normalizeMixedModeConfig({ translationOnlySelectors: ['.only'] })
  assert.equal(resolveParagraphTranslationMode('dual', container, bySelector), 'translation')
  assert.equal(resolveParagraphTranslationMode('translation', container, bySelector), 'translation')

  // 截断检测：dualUnlock 默认 true 且 lineClamp 可解锁 ⇒ 保持双语
  const clamped = createFakeElement('div', { '-webkit-line-clamp': '2', overflow: 'hidden' })
  const detectConfig = normalizeMixedModeConfig({
    translationOnlyDetect: { enabled: true, triggerTypes: ['lineClamp'] },
  })
  assert.equal(resolveParagraphTranslationMode('dual', clamped, detectConfig), 'dual')

  // dualUnlock=false ⇒ 不可解锁 ⇒ 仅译文
  const noUnlock = normalizeMixedModeConfig({
    dualUnlock: false,
    translationOnlyDetect: { enabled: true, triggerTypes: ['lineClamp'] },
  })
  assert.equal(resolveParagraphTranslationMode('dual', clamped, noUnlock), 'translation')

  // 截断检测关闭 ⇒ 即使 dualUnlock=false 也保持双语
  const detectOff = normalizeMixedModeConfig({
    dualUnlock: false,
    translationOnlyDetect: { enabled: false, triggerTypes: ['lineClamp'] },
  })
  assert.equal(resolveParagraphTranslationMode('dual', clamped, detectOff), 'dual')

  // 类型不在 triggerTypes ⇒ 保持双语
  const otherType = normalizeMixedModeConfig({
    dualUnlock: false,
    translationOnlyDetect: { enabled: true, triggerTypes: ['nowrap'] },
  })
  assert.equal(resolveParagraphTranslationMode('dual', clamped, otherType), 'dual')

  // maxHeight 不可解锁（仅 lineClamp/nowrap 可解锁）⇒ 仅译文
  const maxHeight = createFakeElement('div', {
    overflow: 'hidden',
    maxHeight: '48px',
    lineHeight: '16px',
  })
  const maxConfig = normalizeMixedModeConfig({
    translationOnlyDetect: { enabled: true, triggerTypes: ['maxHeight'] },
  })
  assert.equal(resolveParagraphTranslationMode('dual', maxHeight, maxConfig), 'translation')
})

test('isUnlockableClip / parseDualUnlockStyle', () => {
  const declarations = parseDualUnlockStyle(
    '-webkit-line-clamp: unset; line-clamp: unset !important; max-height: none;',
  )
  assert.deepEqual(declarations, [
    { name: '-webkit-line-clamp', value: 'unset', priority: '' },
    { name: 'line-clamp', value: 'unset', priority: 'important' },
    { name: 'max-height', value: 'none', priority: '' },
  ])
  const config = normalizeMixedModeConfig({})
  assert.ok(config)
  assert.equal(isUnlockableClip('lineClamp', config), true)
  assert.equal(isUnlockableClip('nowrap', config), true)
  assert.equal(isUnlockableClip('maxHeight', config), false)
  assert.equal(isUnlockableClip('lineClamp', { ...config, dualUnlock: false }), false)
  assert.equal(isUnlockableClip('lineClamp', { ...config, dualUnlockStyle: '' }), false)
})

test('maybeApplyDualUnlock：仅 dualUnlock=true 且 lineClamp/nowrap 才执行（Q6t 门禁）', () => {
  const clamped = createFakeElement('div', { '-webkit-line-clamp': '2', overflow: 'hidden' })
  // 出厂 mixedMode：dualUnlock=false 但 autoDualUnlock=true ⇒ 不得解锁（否则会给祖先写 overflow:auto）
  const defaultLike = normalizeMixedModeConfig({
    dualUnlock: false,
    autoDualUnlock: true,
  })!
  assert.equal(maybeApplyDualUnlock(clamped, defaultLike), null)
  assert.equal(clamped.hasAttribute(CLAMP_UNLOCKED_ATTR), false)

  // dualUnlock=true 但截断类型是 heightOverflow（不在 lineClamp/nowrap）⇒ 不解锁
  const overflowing = Object.assign(
    createFakeElement('div', { height: '50px', overflow: 'visible' }),
    { scrollWidth: 100, clientWidth: 100, scrollHeight: 120, clientHeight: 50 },
  )
  const unlocked = normalizeMixedModeConfig({})!
  assert.equal(unlocked.dualUnlock, true)
  assert.equal(maybeApplyDualUnlock(overflowing, unlocked), null)
  assert.equal(overflowing.hasAttribute(CLAMP_UNLOCKED_ATTR), false)

  // dualUnlock=true + lineClamp ⇒ 从传入容器开始应用解锁声明
  const cleanup = maybeApplyDualUnlock(clamped, unlocked)
  assert.ok(cleanup)
  assert.equal(clamped.hasAttribute(CLAMP_UNLOCKED_ATTR), true)
  assert.equal(clamped.style.getPropertyValue('overflow'), 'auto')
  cleanup?.()
  assert.equal(clamped.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
})

test('applyStyleWithBackup / applyDualUnlock：备份原样式、引用计数、还原与 stop 边界', () => {
  const grandparent = createFakeElement('ARTICLE', { overflow: 'visible' })
  const middle = createFakeElement('div', { overflow: 'hidden' }, grandparent)
  const container = createFakeElement('div', { overflow: 'visible' }, middle)
  container.style.setProperty('line-height', '20px', 'important')

  applyStyleWithBackup(
    container,
    parseDualUnlockStyle('line-height: normal; -webkit-line-clamp: unset'),
  )
  assert.equal(container.style.getPropertyValue('line-height'), 'normal')
  assert.equal(container.hasAttribute(CLAMP_UNLOCKED_ATTR), true)
  const backup = JSON.parse(container.getAttribute(CLAMP_UNLOCKED_BACKUP_ATTR) ?? '[]') as {
    name: string
    value: string
    priority: string
  }[]
  assert.deepEqual(
    backup.map((item) => [item.name, item.value, item.priority]),
    [
      ['line-height', '20px', 'important'],
      ['-webkit-line-clamp', '', ''],
    ],
  )

  const config = normalizeMixedModeConfig({})!
  const cleanupA = applyDualUnlock(container, config)
  assert.ok(cleanupA)
  // 默认解锁样式含 overflow:auto；应用后容器计算样式命中 overflow:auto ⇒ 原版 r5t 停止上探
  assert.equal(container.style.getPropertyValue('overflow'), 'auto')
  assert.equal(middle.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
  assert.equal(grandparent.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
  assert.equal(unlockedElementCount(), 1)

  // 第二段共享同一容器：引用计数 +1，第一次清理不应恢复
  const cleanupB = applyDualUnlock(container, config)
  assert.ok(cleanupB)
  assert.equal(unlockedElementCount(), 1)
  cleanupA()
  assert.equal(container.hasAttribute(CLAMP_UNLOCKED_ATTR), true)
  assert.equal(container.style.getPropertyValue('overflow'), 'auto')
  cleanupB()
  // 全部清理后才还原：line-height 恢复 20px !important，解锁样式移除
  assert.equal(container.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
  assert.equal(container.hasAttribute(CLAMP_UNLOCKED_BACKUP_ATTR), false)
  assert.equal(container.style.getPropertyValue('line-height'), '20px')
  assert.equal(container.style.getPropertyPriority('line-height'), 'important')
  assert.equal(container.style.getPropertyValue('overflow'), '')
  assert.equal(middle.style.getPropertyValue('overflow'), '')
  assert.equal(unlockedElementCount(), 0)

  // 解锁样式不含 overflow 时继续上探：middle（overflow:hidden）被解锁并停止，不触碰 ARTICLE
  const noOverflow = normalizeMixedModeConfig({
    dualUnlockStyle: 'max-height: none; height: auto;',
  })!
  const cleanupUp = applyDualUnlock(container, noOverflow)
  assert.ok(cleanupUp)
  assert.equal(container.style.getPropertyValue('height'), 'auto')
  assert.equal(middle.style.getPropertyValue('height'), 'auto')
  assert.equal(grandparent.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
  cleanupUp()
  assert.equal(middle.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
})

test('applyDualUnlock：maxDepth 限制、absolute 触发 overflow:auto 后停止、无样式返回 null', () => {
  const root = createFakeElement('div', { position: 'absolute' })
  const child = createFakeElement('div', {}, root)
  // 不含 overflow 的解锁样式 ⇒ 可由子元素上探到 absolute 祖先，触发 overflow:auto 后停止
  const config = normalizeMixedModeConfig({
    dualUnlockMaxDepth: 5,
    dualUnlockStyle: 'max-height: none;',
  })!
  const cleanup = applyDualUnlock(child, config)
  assert.ok(cleanup)
  assert.equal(child.style.getPropertyValue('max-height'), 'none')
  assert.equal(child.style.getPropertyValue('overflow'), '')
  assert.equal(root.style.getPropertyValue('overflow'), 'auto')
  assert.equal(root.style.getPropertyPriority('overflow'), 'important')
  cleanup?.()
  assert.equal(root.style.getPropertyValue('overflow'), '')
  assert.equal(child.style.getPropertyValue('max-height'), '')

  const depthConfig = normalizeMixedModeConfig({ dualUnlockMaxDepth: 0 })!
  const farRoot = createFakeElement('div', { overflow: 'visible' })
  const near = createFakeElement('div', {}, farRoot)
  const cleanupDepth = applyDualUnlock(near, depthConfig)
  assert.ok(cleanupDepth)
  assert.equal(near.hasAttribute(CLAMP_UNLOCKED_ATTR), true)
  assert.equal(farRoot.hasAttribute(CLAMP_UNLOCKED_ATTR), false)
  cleanupDepth?.()

  assert.equal(applyDualUnlock(child, { ...config, dualUnlockStyle: '' }), null)
})
