import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  formatShortcut,
  normalizeShortcut,
  shortcutCompareKey,
  shortcutError,
  shortcutFromKeyboardEvent,
} from '../../src/shared/shortcut.ts'

describe('快捷键工具：规范化与展示格式化（对照原版 v1.36.5 Os/pm/qo）', () => {
  it('normalizeShortcut 统一别名与修饰键顺序', () => {
    assert.equal(normalizeShortcut('shift+alt+t'), 'Alt+Shift+T')
    assert.equal(normalizeShortcut('Option+W'), 'Alt+W')
    assert.equal(normalizeShortcut('cmd+shift+o'), 'Command+Shift+O')
    assert.equal(normalizeShortcut('⌥+⇧+m'), 'Alt+Shift+M')
    assert.equal(normalizeShortcut('  ctrl +  alt +  m  '), 'Ctrl+Alt+M')
    assert.equal(normalizeShortcut('MacCtrl+Shift+A'), 'Ctrl+Shift+A')
    assert.equal(normalizeShortcut(''), '')
  })

  it('normalizeShortcut 的按键别名（Up/Esc/Delete 等短名）', () => {
    assert.equal(normalizeShortcut('ArrowUp'), 'Up')
    assert.equal(normalizeShortcut('arrowdown'), 'Down')
    assert.equal(normalizeShortcut('Escape'), 'Esc')
    assert.equal(normalizeShortcut('return'), 'Enter')
    assert.equal(normalizeShortcut('del'), 'Delete')
    assert.equal(normalizeShortcut('ins'), 'Insert')
    assert.equal(normalizeShortcut('Alt+ArrowLeft'), 'Alt+Left')
  })

  it('normalizeShortcut 保留重复修饰键（由校验判 invalid，与 Os 一致）', () => {
    assert.equal(normalizeShortcut('Shift+Shift+A'), 'Shift+Shift+A')
  })

  it('formatShortcut 在 macOS 上替换为符号，其它平台按 pm 归一', () => {
    assert.equal(formatShortcut('Alt+Shift+T', true), '⌥+⇧+T')
    assert.equal(formatShortcut('Ctrl+Alt+Delete', true), '⌃+⌥+Delete')
    assert.equal(formatShortcut('Command+Shift+K', true), '⌘+⇧+K')
    assert.equal(formatShortcut('Alt+Shift+T', false), 'Alt+Shift+T')
    assert.equal(formatShortcut('Command+Shift+K', false), 'Ctrl+Shift+K')
    assert.equal(formatShortcut('', true), '')
  })

  it('shortcutCompareKey 在非 macOS 把 Command 归一成 Ctrl 并去重（原版 pm）', () => {
    assert.equal(shortcutCompareKey('Command+Shift+O', true), 'Command+Shift+O')
    assert.equal(shortcutCompareKey('Command+Shift+O', false), 'Ctrl+Shift+O')
    assert.equal(shortcutCompareKey('Ctrl+Shift+O', false), 'Ctrl+Shift+O')
    assert.equal(shortcutCompareKey('Command+Ctrl+Shift+O', false), 'Ctrl+Shift+O')
  })
})

describe('快捷键校验（对照原版 v1.36.5 q3）', () => {
  it('只有修饰键 ⇒ modifier-only', () => {
    assert.equal(shortcutError('Alt'), 'modifier-only')
    assert.equal(shortcutError('Ctrl+Shift'), 'modifier-only')
  })

  it('空串合法（清空），无修饰键 / 重复修饰键 / 非法键 ⇒ invalid', () => {
    assert.equal(shortcutError(''), null)
    assert.equal(shortcutError('A'), 'invalid')
    assert.equal(shortcutError('Shift+Shift+A'), 'invalid')
    assert.equal(shortcutError('Alt+Shift+A+B'), 'invalid')
    assert.equal(shortcutError('Alt+F13'), 'invalid')
    assert.equal(shortcutError('Alt+Dead'), 'invalid')
  })

  it('至少一个修饰键（含仅 Shift）+ 白名单普通按键 ⇒ 通过', () => {
    assert.equal(shortcutError('Shift+A'), null)
    assert.equal(shortcutError('Alt+A'), null)
    assert.equal(shortcutError('Alt+Shift+T'), null)
    assert.equal(shortcutError('Command+K'), null)
    assert.equal(shortcutError('Ctrl+Alt+Delete'), null)
    assert.equal(shortcutError('Alt+F12'), null)
    assert.equal(shortcutError('Alt+Up'), null)
    assert.equal(shortcutError('Alt+,'), null)
    assert.equal(shortcutError('Alt+\\'), null)
    assert.equal(shortcutError('Alt+Space'), null)
  })
})

describe('键盘事件解析（对照原版 v1.36.5 lAe/dAe）', () => {
  const event = (overrides: Partial<Record<string, unknown>>) => ({
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    key: '',
    code: '',
    ...overrides,
  })

  it('普通组合键 → complete 规范化串', () => {
    const result = shortcutFromKeyboardEvent(
      event({ altKey: true, shiftKey: true, key: 'M', code: 'KeyM' }),
      true,
    )
    assert.deepEqual(result, { kind: 'complete', value: 'Alt+Shift+M' })
  })

  it('macOS 上 metaKey 映射成 Command；非 macOS 直接不处理（unsupported）', () => {
    const mac = shortcutFromKeyboardEvent(event({ metaKey: true, key: 'k', code: 'KeyK' }), true)
    assert.deepEqual(mac, { kind: 'complete', value: 'Command+K' })
    const win = shortcutFromKeyboardEvent(
      event({ metaKey: true, ctrlKey: true, key: 'k', code: 'KeyK' }),
      false,
    )
    assert.deepEqual(win, { kind: 'ignored', value: '' })
  })

  it('方向键 / Esc 使用原版短名 token', () => {
    assert.deepEqual(
      shortcutFromKeyboardEvent(event({ altKey: true, key: 'ArrowUp', code: 'ArrowUp' }), true),
      { kind: 'complete', value: 'Alt+Up' },
    )
    assert.deepEqual(
      shortcutFromKeyboardEvent(event({ altKey: true, key: 'Escape', code: 'Escape' }), true),
      { kind: 'complete', value: 'Alt+Esc' },
    )
  })

  it('仅按修饰键 ⇒ modifier-only（用于录制器回显符号）', () => {
    const result = shortcutFromKeyboardEvent(
      event({ altKey: true, key: 'Alt', code: 'AltLeft' }),
      true,
    )
    assert.deepEqual(result, { kind: 'modifier-only', value: 'Alt' })
  })

  it('repeat / isComposing / AltGraph ⇒ ignored', () => {
    assert.deepEqual(
      shortcutFromKeyboardEvent(
        event({ altKey: true, key: 'A', code: 'KeyA', repeat: true }),
        true,
      ),
      { kind: 'ignored', value: '' },
    )
    assert.deepEqual(
      shortcutFromKeyboardEvent(
        event({ altKey: true, key: 'A', code: 'KeyA', isComposing: true }),
        true,
      ),
      { kind: 'ignored', value: '' },
    )
    assert.deepEqual(
      shortcutFromKeyboardEvent(event({ key: 'AltGraph', code: 'AltRight' }), true),
      { kind: 'ignored', value: '' },
    )
  })

  it('未识别按键仍返回 complete（交给校验判 invalid，与原版一致）', () => {
    assert.deepEqual(shortcutFromKeyboardEvent(event({ key: 'Dead', code: '' }), true), {
      kind: 'complete',
      value: 'Dead',
    })
  })

  it('F13+ 超出白名单 ⇒ ignored（不会录出非法快捷键）', () => {
    assert.deepEqual(
      shortcutFromKeyboardEvent(event({ altKey: true, key: 'F13', code: 'F13' }), true),
      { kind: 'ignored', value: '' },
    )
    assert.deepEqual(
      shortcutFromKeyboardEvent(event({ altKey: true, key: 'F12', code: 'F12' }), true),
      { kind: 'complete', value: 'Alt+F12' },
    )
  })
})
