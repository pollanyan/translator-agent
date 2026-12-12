/**
 * `src/ui/options/ai-assistant-prompt.ts` 的单测。
 *
 * 复刻对象：原版 `options_v2.js` 的 `E7()` @4234430（AI 专家抽屉的「提示词」区）。
 *
 * 覆盖：模式选择（recommended / custom）/ 两种模式各自的字段集 /
 * 数值归一（min / max / 空串回填）/ textarea 的「失焦才回调」语义 /
 * 步进按钮 / 只读态（继承服务级配置）/ 禁用态。
 *
 * ⚠️ **取景口径**：
 * - 原版 `E7()` 的 `defaultMode="custom"`、`inheritFromService = o.editable`。
 * - `editable=true` ⇒ 专家自己的值优先（`v7e()`）；`editable=false` ⇒
 *   服务级打底 + 专家覆盖（`T7e()`）。
 * - 字段行文本域行数：用户/多段提示词 = 3 行、任务系统提示词 = 14 行、
 *   其余 = 5 行（原版 `RDe()` @4234430）。
 */

import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { JSDOM } from 'jsdom'

import { installFakeTimers, flushMicrotasks, type TimerQueue } from './async-helpers.ts'
import {
  createAssistantPromptSection,
  type AssistantPromptLabels,
  type AssistantPromptOptions,
} from '../../src/ui/options/ai-assistant-prompt.ts'
import { mergeAssistantAiBatch, type AiAssistant } from '../../src/shared/schema/ai-assistant.ts'

let dom: JSDOM
let timers: TimerQueue

beforeEach(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  const g = globalThis as unknown as Record<string, unknown>
  g.document = dom.window.document
  g.window = dom.window
  g.Element = dom.window.Element
  g.HTMLElement = dom.window.HTMLElement
  g.HTMLInputElement = dom.window.HTMLInputElement
  g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
  g.HTMLButtonElement = dom.window.HTMLButtonElement
  g.Node = dom.window.Node
  g.Event = dom.window.Event
  g.KeyboardEvent = dom.window.KeyboardEvent
  g.MouseEvent = dom.window.MouseEvent
  timers = installFakeTimers()
})

afterEach(() => {
  timers.restore()
  dom.window.close()
})

async function settle(): Promise<void> {
  await timers.flush()
  await flushMicrotasks()
  await timers.flush()
}

const LABELS: AssistantPromptLabels = {
  title: '提示词',
  mode: '批量模式',
  modeRecommended: '推荐',
  modeCustom: '自定义',
  modeHintRecommended: '用推荐配置',
  modeHintCustom: '自定义配置',
  taskSystemPrompt: '任务系统提示词',
  taskSystemPromptDescription: '说明要做什么',
  userPrompt: '用户提示词',
  userPromptDescription: '说明怎么译',
  itemsPerRequest: '每批段数',
  itemsPerRequestDescription: '一次请求几段',
  systemPrompt: '系统提示词',
  systemPromptDescription: '给模型的角色设定',
  systemPromptPlaceholder: '你是一个翻译引擎',
  prompt: '用户提示词',
  promptDescription: '给模型的指令',
  multiplePrompt: '多段提示词',
  multiplePromptDescription: '多段时怎么译',
  maxTextGroupLengthPerRequest: '每批最大段数',
  maxTextGroupLengthPerRequestDescription: '传统模式的批量上限',
}

interface Harness {
  section: ReturnType<typeof createAssistantPromptSection>
  batchChanges: Array<Record<string, unknown>>
  legacyChanges: Array<[string, string | number | undefined]>
  /** 当前专家对象（`onAiBatchChange` 会真的改它）。 */
  assistant: AiAssistant
}

/** 造一个提示词区。 */
function mount(
  options: {
    assistant?: Partial<AiAssistant>
    service?: Record<string, unknown>
    editable?: boolean
    disabled?: boolean
  } = {},
): Harness {
  const batchChanges: Array<Record<string, unknown>> = []
  const legacyChanges: Array<[string, string | number | undefined]> = []
  let assistant = { id: 'a1', ...options.assistant } as AiAssistant
  const opts: AssistantPromptOptions = {
    labels: LABELS,
    getAssistant: () => assistant,
    service: options.service,
    editable: options.editable ?? true,
    disabled: options.disabled ?? false,
    // ⚠️ 与真实调用方一致（`src/ui/options/index.ts:2885`）：补丁合进
    //    `assistant.aiBatch`，**不是**顶层字段。
    onAiBatchChange: (patch) => {
      batchChanges.push(patch)
      assistant = mergeAssistantAiBatch(assistant, patch)
    },
    onLegacyChange: (key, value) => {
      legacyChanges.push([key, value])
    },
  }
  const section = createAssistantPromptSection(opts)
  document.body.append(section.element)
  return { section, batchChanges, legacyChanges, assistant }
}

const textareas = (root: HTMLElement): HTMLTextAreaElement[] =>
  Array.from(root.querySelectorAll<HTMLTextAreaElement>('textarea'))

const numberInputs = (root: HTMLElement): HTMLInputElement[] =>
  Array.from(root.querySelectorAll<HTMLInputElement>('input[type="number"]'))

const stepButtons = (root: HTMLElement): HTMLButtonElement[] =>
  Array.from(root.querySelectorAll<HTMLButtonElement>('.service-number-stepper button'))

/**
 * 让 jsdom 的 `stepUp(n)` 与**真实浏览器**一致。
 *
 * ⚠️ **jsdom 的 `stepUp(-1)` 是空操作**（jsdom 自己的 bug：
 * `HTMLInputElement-impl.js` 的 `_stepUpdate()` 里，`isUp` 为真时
 * 「值变小 ⇒ 直接 return」⇒ 传负数永远不生效）。
 * 实测 Chrome：`stepUp(1)` ⇒ 9、`stepUp(-1)` ⇒ 8（正常递减）。
 *
 * 本项目的实现与原版**逐字一致**（原版 `M(P)`（@4227063 附近）=
 * `focus() + stepUp(P) + dispatch("input")`）⇒ **不改源码**，
 * 只在测试里补上浏览器的语义。
 */
function emulateBrowserStepUp(): void {
  const proto = dom.window.HTMLInputElement.prototype as unknown as {
    stepUp(n?: number): void
  }
  proto.stepUp = function stepUp(this: HTMLInputElement, n = 1): void {
    const current = Number(this.value)
    const base = Number.isFinite(current) ? current : 0
    this.value = String(base + n)
  }
}

/** 提示词区的模式选择器（`mountLanguagePicker` 的 `options` 变体）。 */
const modePicker = (root: HTMLElement): HTMLElement => {
  const found = root.querySelector<HTMLElement>('.options-lang-select-container')
  assert.ok(found, '找不到模式选择器')
  return found
}

/** 选中模式（模拟用户在下拉里点一项）。 */
function pickMode(root: HTMLElement, value: string): void {
  const picker = modePicker(root)
  picker.querySelector<HTMLElement>('.options-lang-select-trigger')?.click()
  const items = Array.from(picker.querySelectorAll<HTMLElement>('li'))
  const target = items.find((li) => li.textContent?.trim() === value)
  assert.ok(target, `找不到选项「${value}」`)
  target.click()
}

describe('createAssistantPromptSection · 结构', () => {
  it('渲染标题与三层容器（scope / card / content）', () => {
    const { section } = mount()
    assert.equal(section.element.querySelector('h3')?.textContent, LABELS.title)
    const scope = section.element.querySelector('.settings-v2-ai-assistant-prompt-scope')
    assert.ok(scope)
    assert.ok(scope.querySelector('.settings-v2-ai-batch-card'))
    assert.ok(scope.querySelector('.general-advanced-settings-content'))
    assert.ok(scope.querySelector('.ai-batch-settings'))
  })

  it('模式说明按当前模式显示', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    const hint = section.element.querySelector('.ai-batch-settings-description')
    assert.equal(hint?.textContent, LABELS.modeHintRecommended)
  })

  it('自定义模式 ⇒ 显示自定义说明', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'custom' } },
    })
    const hint = section.element.querySelector('.ai-batch-settings-description')
    assert.equal(hint?.textContent, LABELS.modeHintCustom)
  })
})

describe('createAssistantPromptSection · custom 模式（传统提示词）', () => {
  it('渲染 3 个文本域 + 1 个数字框', () => {
    const { section } = mount()
    assert.equal(textareas(section.element).length, 3)
    assert.equal(numberInputs(section.element).length, 1)
  })

  it('文本域行数按原版 RDe()：systemPrompt = 14，prompt/multiplePrompt = 3', () => {
    const { section } = mount()
    const areas = textareas(section.element)
    // 原版 `RDe(e)` @4237441：
    //   ["multiplePrompt","prompt","aiBatch.userPrompt"] ⇒ 3
    //   ["systemPrompt","aiBatch.taskSystemPrompt"]     ⇒ 14
    //   其余 ⇒ 5
    // custom 模式下依次是 systemPrompt / prompt / multiplePrompt
    assert.equal(areas[0].rows, 14)
    assert.equal(areas[1].rows, 3)
    assert.equal(areas[2].rows, 3)
  })

  it('文本域初值取专家自己的值', () => {
    const { section } = mount({
      assistant: { systemPrompt: '我的系统提示词', prompt: '我的提示词' },
    })
    const areas = textareas(section.element)
    assert.equal(areas[0].value, '我的系统提示词')
    assert.equal(areas[1].value, '我的提示词')
  })

  it('只读态（editable=false）⇒ 服务级的值打底', () => {
    const { section } = mount({
      editable: false,
      // ⚠️ 服务级 `aiBatch.mode` 决定渲染哪一组字段（原版 `w = ba(V?.mode) ?? "custom"`，
      //   只读态的 V = `T7e(s, G.aiBatch)` ⇒ mode 取服务级合并后的结果）。
      service: {
        aiBatch: { mode: 'custom' },
        systemPrompt: '服务级系统提示词',
        prompt: '服务级提示词',
      },
    })
    // 原版 `Y(K) = o.editable ? s[K]||"" : s[K]||G[K]||""`（@4330965 附近）
    // ⇒ 只读态下服务级值打底。
    const areas = textareas(section.element)
    assert.equal(areas.length, 3, 'custom 模式 ⇒ 3 个文本域')
    assert.equal(areas[0].value, '服务级系统提示词')
    assert.equal(areas[1].value, '服务级提示词')
  })

  it('只读态 ⇒ 专家自己的值覆盖服务级', () => {
    const { section } = mount({
      editable: false,
      assistant: { systemPrompt: '专家的系统提示词' },
      service: {
        aiBatch: { mode: 'custom' },
        systemPrompt: '服务级系统提示词',
      },
    })
    assert.equal(textareas(section.element)[0].value, '专家的系统提示词')
  })

  it('每批最大段数初值 = 专家的值 ?? 4（**无**服务回退）', () => {
    const { section } = mount({ assistant: { maxTextGroupLengthPerRequest: 7 } })
    assert.equal(numberInputs(section.element)[0].value, '7')

    const fallback = mount({ service: { maxTextGroupLengthPerRequest: 99 } })
    assert.equal(numberInputs(fallback.section.element)[0].value, '4')
  })

  it('文本域「输入中只更新本地态，失焦才回调」', async () => {
    const { section, legacyChanges } = mount()
    const area = textareas(section.element)[0]
    area.value = '改过的提示词'
    area.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.deepEqual(legacyChanges, [], '输入过程中不应回调')
    area.dispatchEvent(new dom.window.Event('blur'))
    assert.deepEqual(legacyChanges, [['systemPrompt', '改过的提示词']])
  })

  it('没改动就失焦 ⇒ 不回调', () => {
    const { section, legacyChanges } = mount()
    const area = textareas(section.element)[0]
    area.dispatchEvent(new dom.window.Event('blur'))
    assert.deepEqual(legacyChanges, [])
  })

  it('改过又改回原值 ⇒ 失焦仍回调（dirty 标记）', () => {
    const { section, legacyChanges } = mount({
      assistant: { systemPrompt: '原值' },
    })
    const area = textareas(section.element)[0]
    area.value = '改过'
    area.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    area.value = '原值'
    area.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    area.dispatchEvent(new dom.window.Event('blur'))
    assert.deepEqual(legacyChanges, [['systemPrompt', '原值']])
  })
})

describe('createAssistantPromptSection · recommended 模式（批量提示词）', () => {
  it('渲染 2 个文本域 + 1 个数字框', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    assert.equal(textareas(section.element).length, 2)
    assert.equal(numberInputs(section.element).length, 1)
  })

  it('文本域行数：taskSystemPrompt = 14、userPrompt = 3', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    const areas = textareas(section.element)
    assert.equal(areas[0].rows, 14)
    assert.equal(areas[1].rows, 3)
  })

  it('改模式会重建字段区并回调 onAiBatchChange({mode})', async () => {
    const { section, batchChanges } = mount({
      assistant: { aiBatch: { mode: 'custom' } },
    })
    pickMode(section.element, LABELS.modeRecommended)
    await settle()
    assert.deepEqual(batchChanges[0], { mode: 'recommended' })
    // 字段区已切到 recommended 的字段
    assert.equal(textareas(section.element).length, 2)
  })

  it('用户提示词初值：专家的 aiBatch.userPrompt 优先', () => {
    const { section } = mount({
      assistant: {
        aiBatch: { mode: 'recommended', userPrompt: '批量用户提示词' },
        prompt: '传统提示词',
      },
    })
    const areas = textareas(section.element)
    assert.equal(areas[1].value, '批量用户提示词')
  })

  it('用户提示词初值：没有 aiBatch.userPrompt 时退回传统 prompt', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' }, prompt: '传统提示词' },
    })
    assert.equal(textareas(section.element)[1].value, '传统提示词')
  })

  it('用户提示词初值：都没有时用出厂默认 AI_BATCH_USER_PROMPT', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    assert.equal(textareas(section.element)[1].value, 'Translate to {{to}}:\n\n{{text}}')
  })

  it('每批段数初值 = 专家的 aiBatch.itemsPerRequest ?? 16', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended', itemsPerRequest: 5 } },
    })
    assert.equal(numberInputs(section.element)[0].value, '5')

    const fallback = mount({ assistant: { aiBatch: { mode: 'recommended' } } })
    assert.equal(numberInputs(fallback.section.element)[0].value, '16')
  })

  it('每批段数上限来自 itemsPerRequestLimit（专家自带时）', () => {
    const { section } = mount({
      assistant: {
        aiBatch: { mode: 'recommended', itemsPerRequestLimit: 4 },
      },
    })
    const input = numberInputs(section.element)[0]
    assert.equal(input.max, '4')
    // 标签上带范围提示（原版 `dSt()`：`${min}\u2013${max}`）
    const row = input.closest('.service-input-row')
    assert.ok(row)
    assert.ok(row.querySelector('label')?.textContent?.includes('1–4'))
  })

  it('数字框超上限 ⇒ 失焦时夹到 max', () => {
    const { section, batchChanges } = mount({
      assistant: { aiBatch: { mode: 'recommended', itemsPerRequestLimit: 4 } },
    })
    const input = numberInputs(section.element)[0]
    input.value = '99'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(new dom.window.Event('blur'))
    assert.equal(input.value, '4')
    assert.deepEqual(batchChanges[0], { itemsPerRequest: 4 })
  })

  it('数字框低于下限 ⇒ 失焦时夹到 min（输入时只夹 max）', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    const input = numberInputs(section.element)[0]
    input.value = '0'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(input.value, '0', '输入时只夹 max')
    input.dispatchEvent(new dom.window.Event('blur'))
    assert.equal(input.value, '1', '失焦时夹到 min')
  })

  it('数字框空串 ⇒ 只读态回填 16', () => {
    const { section } = mount({
      editable: false,
      assistant: { aiBatch: { mode: 'recommended' } },
    })
    const input = numberInputs(section.element)[0]
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(new dom.window.Event('blur'))
    assert.equal(input.value, '16')
  })

  it('步进按钮 +1 / −1 改值（失焦才回调）', () => {
    emulateBrowserStepUp()
    const { section, batchChanges } = mount({
      assistant: { aiBatch: { mode: 'recommended', itemsPerRequest: 8 } },
    })
    const input = numberInputs(section.element)[0]
    const [minus, plus] = stepButtons(section.element)
    assert.ok(plus && minus)
    plus.click()
    assert.equal(input.value, '9')
    // 原版 `M(P)`（@4227063 附近）= focus + stepUp + dispatch("input")
    // ⇒ 只改值，**不**立刻 onChange（`deferChangeUntilFinish`）。
    assert.deepEqual(batchChanges, [])
    input.dispatchEvent(new dom.window.Event('blur'))
    assert.deepEqual(batchChanges[0], { itemsPerRequest: 9 })
    minus.click()
    assert.equal(input.value, '8')
  })
})

describe('createAssistantPromptSection · 禁用态', () => {
  it('disabled ⇒ 文本域与数字框都禁用', () => {
    const { section } = mount({ disabled: true })
    for (const area of textareas(section.element)) assert.equal(area.disabled, true)
    for (const input of numberInputs(section.element)) assert.equal(input.disabled, true)
  })

  it('setDisabled(true) ⇒ 控件与模式选择器一起禁用', () => {
    const { section } = mount()
    section.setDisabled(true)
    for (const area of textareas(section.element)) assert.equal(area.disabled, true)
    const trigger = modePicker(section.element).querySelector<HTMLButtonElement>(
      '.options-lang-select-trigger',
    )
    assert.ok(trigger)
    assert.equal(trigger.disabled, true)
  })

  it('disabled 时模式选择器打不开 ⇒ 切不了模式', async () => {
    const { section, batchChanges } = mount({
      disabled: true,
      assistant: { aiBatch: { mode: 'custom' } },
    })
    const picker = modePicker(section.element)
    picker.querySelector<HTMLElement>('.options-lang-select-trigger')?.click()
    await settle()
    assert.equal(picker.querySelectorAll('li').length, 0, '禁用时下拉不该展开')
    assert.deepEqual(batchChanges, [])
  })
})

describe('createAssistantPromptSection · 数值边界', () => {
  it('disabled ⇒ 数字框禁用（清空那条路径不可达）', () => {
    // ⚠️ 原版 `E7()` 的 `disabled` 是**调用方**给的
    //   （原版调用点：`disabled: !o.editable || n`）⇒
    //   `editable=false` 本身**不**禁用控件，`disabled` 才是。
    const { section } = mount({
      disabled: true,
      assistant: { aiBatch: { mode: 'custom' } },
      service: { aiBatch: { mode: 'custom' } },
    })
    const input = numberInputs(section.element)[0]
    assert.equal(input.disabled, true)
  })

  it('maxTextGroupLengthPerRequest 空串 ⇒ 可编辑态删除该键（undefined）', () => {
    const { section, legacyChanges } = mount()
    const input = numberInputs(section.element)[0]
    input.value = ''
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(new dom.window.Event('blur'))
    assert.deepEqual(legacyChanges, [['maxTextGroupLengthPerRequest', undefined]])
  })

  it('数字框不接受非数字（浏览器自己清空）⇒ 归一后仍是空串', () => {
    const { section } = mount()
    const input = numberInputs(section.element)[0]
    // ⚠️ `<input type="number">` 在**浏览器里**就会拒绝 'abc'（value 变空串），
    //    实测 Chrome 同此 ⇒ 这不是本项目的归一行为。
    input.value = 'abc'
    assert.equal(input.value, '')
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(input.value, '')
  })

  it('数字框输入超上限 ⇒ 输入时就夹到 max', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'recommended', itemsPerRequestLimit: 4 } },
    })
    const input = numberInputs(section.element)[0]
    input.value = '99'
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    assert.equal(input.value, '4', '输入时即夹 max（原版 `kDe()`）')
  })
})

describe('createAssistantPromptSection · 生命周期', () => {
  it('dispose() 移除节点', () => {
    const { section } = mount()
    assert.ok(section.element.parentElement)
    section.dispose()
    assert.equal(section.element.parentElement, null)
  })

  it('setDisabled(false) ⇒ 恢复可用', () => {
    const { section } = mount({ disabled: true })
    section.setDisabled(false)
    for (const area of textareas(section.element)) assert.equal(area.disabled, false)
  })

  it('aiBatch.mode 为 disabled ⇒ 归一为 recommended（原版 `ba()`）', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'disabled' } },
    })
    const hint = section.element.querySelector('.ai-batch-settings-description')
    assert.equal(hint?.textContent, LABELS.modeHintRecommended)
  })

  it('aiBatch.mode 非法值 ⇒ 落到 custom（默认模式）', () => {
    const { section } = mount({
      assistant: { aiBatch: { mode: 'nonsense' } },
    })
    const hint = section.element.querySelector('.ai-batch-settings-description')
    assert.equal(hint?.textContent, LABELS.modeHintCustom)
  })
})
