/**
 * 「配置模型」弹窗的表单操作 helper（2026-12-12 · F-360）。
 *
 * ## 为什么需要
 *
 * F-360 之后，「保存」的语义改成 **校验参数 → 测速 → 测通了才落盘并退出**
 * （用户 2026-12-12 要求）。校验口径取自原版必填字段
 * （`background/ei.js` 的 `apiKey` / `model` 均 `required: true`）：
 *
 * - 模型目录必须非空 ⇒ 表单里至少要有**一行**模型；
 * - API 密钥必填（编辑态留空 = 沿用已保存的密钥）。
 *
 * ⇒ 任何「点保存 ⇒ 期望落盘 / 期望错误文案」的用例，
 * 都必须先把这些前置条件摆好，否则一律卡在校验那一步。
 *
 * ## 用法
 *
 * ```ts
 * await fillCustomForm(dom, { id: 'acme', url: 'https://api.example.com/v1', key: 'sk-x' })
 * ```
 *
 * 模型行**走真实 UI 路径**（点「添加模型」按钮）⇒ 不依赖 DOM 结构的内部细节。
 */

import { flush } from './mock-env.ts'

/** `installDom()` 返回的 DOM 环境（只取用到的 `window`）。 */
export type Dom = {
  window: Window & typeof globalThis
  restore: () => void
}

/** 表单里的一行模型（模型 ID + 可选显示名）。 */
export interface ModelRowInput {
  modelId: string
  displayName?: string
}

/**
 * 在模型表里加一行并填好模型 ID。
 *
 * 走真实 UI 路径：点「添加模型」按钮 ⇒ 行由 `addModelRow()` 生成 ⇒
 * 再往 `input.m-id` 填值。**不**手工拼 DOM（避免与实现细节耦合）。
 */
export async function addModelRow(
  dom: Dom,
  tbodyId: 'c-models' | 'b-models',
  addButtonId: 'c-add' | 'b-add',
  model: ModelRowInput,
): Promise<void> {
  const tbody = document.getElementById(tbodyId) as HTMLElement
  const addButton = document.getElementById(addButtonId) as HTMLButtonElement
  addButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(2)
  const inputs = [...tbody.querySelectorAll<HTMLInputElement>('.m-id')]
  const input = inputs[inputs.length - 1]
  if (!input) throw new Error(`${tbodyId} 里没有新增模型行`)
  input.value = model.modelId
  if (model.displayName !== undefined) {
    const nameInputs = [...tbody.querySelectorAll<HTMLInputElement>('.m-name')]
    const nameInput = nameInputs[nameInputs.length - 1]
    if (nameInput) nameInput.value = model.displayName
  }
}

/** 让模型目录**非空**（F-360 的模型必填校验需要）。 */
export async function ensureModelRow(
  dom: Dom,
  tbodyId: 'c-models' | 'b-models',
  addButtonId: 'c-add' | 'b-add',
  model: ModelRowInput = { modelId: 'test-model' },
): Promise<void> {
  const tbody = document.getElementById(tbodyId) as HTMLElement
  const existing = [...tbody.querySelectorAll<HTMLInputElement>('.m-id')].filter(
    (i) => i.value.trim() !== '',
  )
  if (existing.length > 0) return
  await addModelRow(dom, tbodyId, addButtonId, model)
}

/** 自定义模型 API 表单（`pane-custom`）的最小可保存内容。 */
export interface CustomFormInput {
  id?: string
  name?: string
  url?: string
  key?: string
  model?: ModelRowInput
}

/** 填好「自定义模型 API」表单 ⇒ 通过 F-360 的全部校验。 */
export async function fillCustomForm(dom: Dom, input: CustomFormInput = {}): Promise<void> {
  const set = (id: string, value: string): void => {
    const el = document.getElementById(id) as HTMLInputElement | null
    if (!el) throw new Error(`缺少输入框 #${id}`)
    el.value = value
  }
  if (input.id !== undefined) set('c-id', input.id)
  if (input.name !== undefined) set('c-name', input.name)
  set('c-url', input.url ?? 'https://api.example.com/v1')
  set('c-key', input.key ?? 'sk-test')
  await ensureModelRow(dom, 'c-models', 'c-add', input.model ?? { modelId: 'test-model' })
}

/** 第三方模型提供商表单（`pane-catalog`）的最小可保存内容。 */
export interface BuiltinFormInput {
  name?: string
  url?: string
  key?: string
  model?: ModelRowInput
}

/** 填好「第三方模型提供商」表单 ⇒ 通过 F-360 的全部校验。 */
export async function fillBuiltinForm(dom: Dom, input: BuiltinFormInput = {}): Promise<void> {
  const set = (id: string, value: string): void => {
    const el = document.getElementById(id) as HTMLInputElement | null
    if (!el) throw new Error(`缺少输入框 #${id}`)
    el.value = value
  }
  if (input.name !== undefined) set('b-name', input.name)
  // ⚠️ **总是**写 URL（默认空 = 用目录默认地址）⇒ 用例之间不互相污染
  //   （否则上一个用例留下的非法 URL 会让下一个用例莫名失败）。
  set('b-url', input.url ?? '')
  set('b-key', input.key ?? 'sk-test')
  await ensureModelRow(dom, 'b-models', 'b-add', input.model ?? { modelId: 'test-model' })
}
