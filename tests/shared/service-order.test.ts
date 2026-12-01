/**
 * 服务下拉排序（原版 `defaultTranslationServicesOrder`，O$() popup.js:51445-51457）。
 * 本项目 id → 原版 id 映射后按出厂列表顺序排；未登记的按分档排在列表后。
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { serviceOrderKey, sortServicesByOrder } from '../../src/shared/service-order.ts'
import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'

const order = parseUserSettings({}).settings.defaultTranslationServicesOrder

test('出厂顺序：free-model → browser-translator → google-free → bing-free', () => {
  assert.equal(order[0], 'free-model')
  assert.equal(order[1], 'browser-translator')
  assert.equal(order[2], 'google-free')
  assert.equal(order[3], 'bing-free')
  assert.equal(order.length, 23)
})

test('本项目 id 映射到原版 id 后取到正确排序键', () => {
  assert.equal(serviceOrderKey('google', order), 2)
  assert.equal(serviceOrderKey('bing', order), 3)
  assert.equal(serviceOrderKey('deepseek', order), order.indexOf('deepseek-pro'))
  assert.equal(serviceOrderKey('glm', order), order.indexOf('zhipu-pro'))
})

test('未登记服务按分档排在列表末尾（-free < -pro < -max）', () => {
  const free = serviceOrderKey('some-free', order)
  const pro = serviceOrderKey('some-pro', order)
  const max = serviceOrderKey('some-max', order)
  assert.equal(free, order.length + 100)
  assert.equal(pro, order.length + 200)
  assert.equal(max, order.length + 300)
  assert.ok(free < pro && pro < max)
})

test('sortServicesByOrder：按原版顺序排序且稳定', () => {
  const input = [
    { id: 'gemini' },
    { id: 'bing' },
    { id: 'google' },
    { id: 'custom-x' },
    { id: 'deepseek' },
  ]
  const out = sortServicesByOrder(input, order).map((s) => s.id)
  assert.deepEqual(out, ['google', 'bing', 'deepseek', 'gemini', 'custom-x'])
})
