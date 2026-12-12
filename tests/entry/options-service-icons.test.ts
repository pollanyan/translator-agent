/**
 * 设置页的**服务图标**（2026-12-12）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - **服务列表行**：`De=q.icon||Ei(q.config?.type||q.id)`（@4223572）
 *   ⇒ `c("img",{src:De,width:"32",height:"32",alt:""})`；
 *   CSS `options-v2.css:441` = 32×32 圆形，窄屏 24×24（`:1031`）。
 * - **抽屉头**：`options-v2.css:514`
 *   （`.service-setting-header > … > img` = 48×48）；
 *   免费组卡片是 `.free-model-service-card-icon`（`options-v2.css:586` = 48×48）。
 *
 * ⚠️ **原版图标是内联 base64 data URI，不是远程 CDN**（2026-12-12 重新取证）：
 *   内置表 `TNe`（@304921）38 个条目的值**全部**是 `data:image/…;base64,…`
 *   （37 PNG + 1 SVG），表内 `http` 出现次数 = 0。
 *
 * ⚠️ **2026-12-12 规格修正（用户裁决）**：**第三方服务品牌图标不是禁区** ——
 *   判据是**素材归属**：第三方商标权人的公开图形 ⇒ 可用；
 *   **原插件运营方**的品牌资产（`TNe.free` 的「LA」粉色 logo）⇒ 不搬。
 *   ⇒ 有官方图标的服务用**真图标**（`public/icons/services/`），
 *   无官方图标的（目录提供商 / 自定义）用**自绘**首字母圆底。
 *
 * 本文件锁五件事：
 * 1. 服务列表行**有 32×32 图标**（原版此前缺失 ⇒ 真缺陷，已修）；
 * 2. 抽屉头**有 48×48 图标**（HTML 槽位此前从未被填 ⇒ 真缺陷，已修）；
 * 3. 有官方图标的服务用**扩展内 URL 的真图标**（不外网）；
 * 4. 图标**不引用外网**；
 * 5. 不同服务的图标**不同**（不是同一个占位图）。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const SERVICES = [
  { id: 'google', name: '谷歌翻译', group: 'free' },
  { id: 'bing', name: '微软翻译', group: 'free' },
  { id: 'openai', name: 'OpenAI', group: 'pro' },
]

function respond(message: unknown): unknown {
  const msg = message as { type: string }
  switch (msg.type) {
    case 'config:get':
      return { ok: true, data: { value: parseUserSettings({}).settings } }
    case 'provider:list':
      return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
    case 'services:list':
      return { ok: true, data: { services: SERVICES } }
    case 'service-ai-settings:get':
    case 'ai-settings:get':
      return { ok: true, data: { value: {}, defaults: {} } }
    case 'rule:match':
      return { ok: true, data: { ruleIds: [], total: 0, matched: [] } }
    default:
      return { ok: true, data: {} }
  }
}

before(async () => {
  installed = installChromeMock({ sendMessage: respond })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

const byId = (id: string) => document.getElementById(id) as HTMLElement | null

describe('设置页服务图标（对齐原版 Ei()/KJ() 的取值链）', () => {
  it('服务列表行有 32×32 图标', () => {
    const rows = document.querySelectorAll<HTMLElement>('.settings-v2-service')
    assert.ok(rows.length >= 3, `应至少列出 3 个服务，实际 ${rows.length}`)

    const identity = rows[0].querySelector('.settings-v2-service-identity')
    assert.ok(identity, '应有 .settings-v2-service-identity')

    const img = identity!.querySelector('img')
    assert.ok(img, '列表行应渲染服务图标（此前缺失 ⇒ 与原版不符）')
    // ⚠️ 原版 `options-v2.css:441` = 32×32；`width`/`height` 属性也在源码里写死。
    assert.equal(img!.getAttribute('width'), '32', '图标宽应为 32')
    assert.equal(img!.getAttribute('height'), '32', '图标高应为 32')
    // 装饰性图片 ⇒ 空 alt（原版 `alt:""`）。
    assert.equal(img!.getAttribute('alt'), '', '图标是装饰性的，alt 应为空')
  })

  it('列表行图标是扩展内的真图标 / 自绘兜底（都不引用外网）', () => {
    const img = document.querySelector<HTMLImageElement>('.settings-v2-service-identity img')
    assert.ok(img, '应存在图标')
    const src = img!.getAttribute('src') ?? ''
    // ⚠️ 有官方品牌图标 ⇒ 扩展内 URL（`chrome-extension://…/icons/services/…`）；
    //   无官方图标（目录提供商 / 自定义）⇒ 内联自绘 SVG 的 data URI。
    //   两者**都不外网**。
    assert.ok(
      src.startsWith('chrome-extension://') || src.startsWith('data:image/svg+xml'),
      `图标应是扩展内 URL 或内联 data URI，实际：${src.slice(0, 60)}`,
    )
    assert.ok(!/^https?:/i.test(src), '图标不应引用外网')
  })

  it('有官方品牌图标的服务 ⇒ 用真图标（不是自绘兜底）', () => {
    // 谷歌 / 微软 / OpenAI 都有官方图标 ⇒ 必须是扩展内 PNG。
    const srcs = [
      ...document.querySelectorAll<HTMLImageElement>('.settings-v2-service-identity img'),
    ].map((img) => img.getAttribute('src') ?? '')
    assert.ok(srcs.length >= 3, '至少三个服务')
    for (const src of srcs) {
      assert.match(src, /chrome-extension:\/\/[^/]+\/icons\/services\//, `应是真图标：${src}`)
    }
  })

  it('不同服务的图标不同（不是同一个占位图）', () => {
    const srcs = [
      ...document.querySelectorAll<HTMLImageElement>('.settings-v2-service-identity img'),
    ].map((img) => img.getAttribute('src') ?? '')
    assert.ok(srcs.length >= 2, '至少两个服务')
    assert.notEqual(srcs[0], srcs[1], '不同服务的图标应不同')
  })

  it('抽屉头图标槽位是 48×48', () => {
    const icon = byId('svc-editor-icon') as HTMLImageElement | null
    assert.ok(icon, 'HTML 里应有 #svc-editor-icon 槽位')
    assert.equal(icon!.getAttribute('width'), '48', '抽屉头图标宽应为 48')
    assert.equal(icon!.getAttribute('height'), '48', '抽屉头图标高应为 48')
  })

  it('打开抽屉 ⇒ 图标被填上（真图标）且不再 hidden', () => {
    const icon = byId('svc-editor-icon') as HTMLImageElement | null
    assert.ok(icon, '应有 #svc-editor-icon')

    // 点第一个服务的「配置」按钮 ⇒ 打开抽屉。
    const row = document.querySelector<HTMLElement>('.settings-v2-service')
    assert.ok(row, '应有服务行')
    const buttons = [...row.querySelectorAll('button')]
    const configure = buttons.find((b) => b.textContent?.trim() === '配置')
    assert.ok(configure, '应有「配置」按钮')
    configure!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))

    // 抽屉头图标：不再 hidden + 有真图标 src。
    assert.equal(icon!.hidden, false, '抽屉打开后图标不应再是 hidden')
    const src = icon!.getAttribute('src') ?? ''
    assert.match(
      src,
      /chrome-extension:\/\/[^/]+\/icons\/services\//,
      `抽屉头图标应是真图标，实际：${src.slice(0, 60)}`,
    )
    assert.ok(!/^https?:/i.test(src), '抽屉头图标不应引用外网')
  })
})
