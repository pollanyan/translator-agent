/**
 * 划词翻译 E2E（真浏览器）。
 *
 * 此前**零 e2e**：`translate:selection`（`src/background/index.ts:653`）
 * 在单测里完全未覆盖，content 侧只有「单词判定 / 提示词」的碎片单测。
 *
 * 覆盖：
 * ① 开启划词 + 选中文字 ⇒ 浮标出现（`triggerMode: icon`）
 * ② `triggerMode: direct` ⇒ 选中即翻译，页面上出现译文浮层
 * ③ 关闭开关 ⇒ 浮标不出现
 *
 * ⚠️ jsdom 测不了：`captureSelection()` 依赖 `Range.getBoundingClientRect()`
 * （jsdom 未实现）⇒ 只能在真浏览器验证。
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startFixtureServer } from './fixture-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')
const fixtureDir = join(root, 'tests', 'comparison', 'fixtures')

const BROWSER = process.env.BROWSER ?? 'edge'
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((p) => existsSync(p)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

interface Env {
  browser: Browser
  server: Awaited<ReturnType<typeof startFixtureServer>>
  extId: string
}

async function setup(): Promise<Env> {
  const server = await startFixtureServer(fixtureDir)
  const browser = (await puppeteer.launch({
    executablePath: EXECUTABLE,
    headless: process.env.HEADED === '1' ? false : true,
    args: ARGS,
  })) as Browser
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  return { browser, server, extId: new URL(target.url()).host }
}

async function teardown(env: Env): Promise<void> {
  await env.browser.close().catch(() => {})
  await env.server.close().catch(() => {})
}

async function setConfig(env: Env, patch: Record<string, unknown>): Promise<void> {
  const page = await env.browser.newPage()
  await page.goto(`chrome-extension://${env.extId}/popup.html`, { waitUntil: 'domcontentloaded' })
  const ok = await page.evaluate(
    async (p: Record<string, unknown>) =>
      (
        (await chrome.runtime.sendMessage({ type: 'config:set', payload: { patch: p } })) as {
          ok?: boolean
        }
      )?.ok === true,
    patch,
  )
  await page.close()
  assert.equal(ok, true, '配置应写入成功')
}

/**
 * 划词设置是 `generalRule.selectionTranslation`（嵌套）⇒
 * `config:set` 是浅合并，必须读出现有值再合并（否则其余字段被重置）。
 */
async function setSelectionRule(env: Env, rule: Record<string, unknown>): Promise<void> {
  const sw = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await sw.worker()
  assert.ok(worker)
  const cur = (await worker.evaluate(`(async () => {
    const r = await chrome.storage.local.get('immersiveTranslateConfig')
    const cfg = r.immersiveTranslateConfig || r.config || {}
    const g = cfg.generalRule || {}
    return {
      base: g.selectionTranslation || {},
      add: g['selectionTranslation.add'] || {},
    }
  })()`)) as { base: Record<string, unknown>; add: Record<string, unknown> }
  await setConfig(env, {
    generalRule: {
      selectionTranslation: { ...cur.base, ...rule },
      'selectionTranslation.add': { ...cur.add, ...rule },
    },
  })
}

const PATCH_FETCH = `(() => {
  const orig = globalThis.fetch
  globalThis.fetch = async function (...args) {
    const input = args[0]
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    const json = (v) => new Response(JSON.stringify(v), {
      status: 200, headers: { 'content-type': 'application/json' },
    })
    let count = 1
    try {
      const body = JSON.parse((args[1] && args[1].body) || 'null')
      if (Array.isArray(body)) count = body.length
      else if (Array.isArray(body[0]) && Array.isArray(body[0][0])) count = body[0][0].length
    } catch {}
    if (url.includes('translate.googleapis.com') || url.includes('translate-pa.googleapis.com')) {
      const bodyText = String((args[1] && args[1].body) || '')
      const translated = bodyText.includes('study') ? '学习' : '译文内容'
      return json(Array.from({ length: count }, () => [translated]))
    }
    if (url.includes('edge.microsoft.com/translate')) {
      const bodyText = String((args[1] && args[1].body) || '')
      const translated = bodyText.includes('Support') ? '支持' : '译文内容'
      return json(Array.from({ length: count }, () => ({ translations: [{ text: translated }] })))
    }
    if (url.includes('dict.youdao.com')) {
      return json({
        ec: {
          word: [
            {
              usphone: 'səˈpɔːrt',
              trs: [{ tr: [{ l: { i: ['v. 支持；支撑'] } }] }],
            },
          ],
        },
        blng_sents_part: {
          'sentence-pair': [
            { sentence: 'I support you.', 'sentence-translation': '我支持你。' },
          ],
        },
        aiDefinition: {
          words: [{ content: 'support 作动词或名词，常译为“支持、支援、支撑”。' }],
        },
      })
    }
    return orig.apply(this, args)
  }
})()`

async function patchFetch(env: Env): Promise<void> {
  const target = await env.browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
    { timeout: 30_000 },
  )
  const worker = await target.worker()
  assert.ok(worker, '应取得 service worker')
  await worker.evaluate(PATCH_FETCH)
}

async function openFixture(env: Env): Promise<Page> {
  const page = await env.browser.newPage()
  await page.goto(`${env.server.url}/article.html`, { waitUntil: 'domcontentloaded' })
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (await page.evaluate(() => document.documentElement.getAttribute('imt-state') !== null))
      break
    await new Promise((r) => setTimeout(r, 100))
  }
  return page
}

/** 在页面里选中某段文字（真实 DOM Range + Selection）。 */
async function selectText(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel: string) => {
    const el = document.querySelector(sel)
    if (!el) throw new Error(`找不到 ${sel}`)
    const range = document.createRange()
    range.selectNodeContents(el)
    const selection = window.getSelection()
    if (!selection) throw new Error('无 getSelection')
    selection.removeAllRanges()
    selection.addRange(range)
  }, selector)
}

/** 触发 mouseup（划词的入口事件）。 */
async function mouseUp(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 40, clientY: 60 }))
  })
}

describeE2E('划词翻译（真浏览器）', () => {
  it('① triggerMode=icon ⇒ 选中文字后出现浮标', async () => {
    const env = await setup()
    try {
      await setSelectionRule(env, { enable: true, triggerMode: 'icon' })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)

      // 浮标由 showFloatingIcon() 插入，等它出现（防抖 300ms + 渲染）
      const found = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-selection-translation-button')
            return Boolean(
              host && host.shadowRoot?.querySelector('.imt-selection-translation-button'),
            )
          },
          { timeout: 10_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(found, '选中文字后应出现划词浮标')
    } finally {
      await teardown(env)
    }
  })

  it('② 关闭开关 ⇒ 不发任何划词请求（反向对照）', async () => {
    const env = await setup()
    try {
      await setSelectionRule(env, { enable: false })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)
      await new Promise((r) => setTimeout(r, 1500))

      const hasIcon = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-selection-translation-button')
        return Boolean(host && host.shadowRoot?.querySelector('.imt-selection-translation-button'))
      })
      assert.equal(hasIcon, false, '关闭时不应出现浮标')
    } finally {
      await teardown(env)
    }
  })
  it('③ triggerMode=direct ⇒ 选中即弹出 Shadow DOM 弹窗并展示译文', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, { translationService: 'bing' })
      await setSelectionRule(env, {
        enable: true,
        triggerMode: 'direct',
        service: 'inherit',
      })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)

      const found = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-modal-selection-root')
            const modal = host?.shadowRoot?.querySelector('.immersive-translate-modal')
            return Boolean(modal && (modal.textContent || '').includes('译文内容'))
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(found, 'direct 模式应打开弹窗并显示译文')
      const modalText = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-modal-selection-root')
        return host?.shadowRoot?.querySelector('.immersive-translate-modal')?.textContent ?? ''
      })
      const sourceText = await page.evaluate(() => document.querySelector('p')?.textContent ?? '')
      assert.match(modalText, /译文内容/)
      assert.ok(
        sourceText.trim().length > 0 && modalText.includes(sourceText.trim().slice(0, 12)),
        `弹窗应显示原文（${sourceText.slice(0, 30)}）`,
      )
      const hierarchy = await page.evaluate(() => {
        const host = document.getElementById('immersive-translate-modal-selection-root')
        const root = host?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        if (!modal) return null
        const content = modal.querySelector('.selection-translation-content')
        const body = content?.querySelector('.immersive-translate-modal-body')
        const card = body?.querySelector('.selection-translation-result-card')
        return {
          direct: [...modal.children].map((child) => child.className),
          contentIsDirect: content?.parentElement === modal,
          bodyIsContentChild: body?.parentElement === content,
          scrollRegion: Boolean(body?.querySelector('.selection-translation-result-scroll-region')),
          resultContainer: Boolean(body?.querySelector('.translation-result-container')),
          resultCard: Boolean(card),
          hasFooter: Boolean(body?.querySelector('.selection-translation-footer')),
          feedbackIcons: body?.querySelectorAll('.feedback-action-icon').length ?? 0,
        }
      })
      assert.ok(hierarchy, '应能读取弹窗 DOM 结构')
      assert.ok(hierarchy!.contentIsDirect, 'selection-translation-content 应是 modal 直接子节点')
      assert.ok(hierarchy!.bodyIsContentChild, 'modal-body 应在 selection-translation-content 内')
      assert.equal(hierarchy!.scrollRegion, false, '双语模式不应包结果滚动区（原版口径）')
      assert.ok(hierarchy!.resultContainer, '应存在 translation-result-container')
      assert.ok(hierarchy!.resultCard, '应存在 selection-translation-result-card')
      assert.equal(hierarchy!.hasFooter, false, '底部反馈栏应已去除')
      assert.equal(hierarchy!.feedbackIcons, 0, '不应渲染赞/踩/反馈按钮')

      // 服务图标可加载（manifest web_accessible_resources）+ 真实点击下拉切换。
      const serviceBefore = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        const btn = root?.querySelector('.immersive-translate-service-select')
        const img = btn?.querySelector('img.service-icon')
        const mr = modal?.getBoundingClientRect()
        const br = btn?.getBoundingClientRect()
        return {
          modal: mr ? { left: mr.left, top: mr.top, width: mr.width, height: mr.height } : null,
          btn: br
            ? {
                x: br.x + br.width / 2,
                y: br.y + br.height / 2,
                right: br.right,
                bottom: br.bottom,
              }
            : null,
          iconLoaded: Boolean(
            img && (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          ),
          selected: root?.querySelector('.select-service-name')?.textContent ?? '',
        }
      })
      assert.ok(serviceBefore.modal && serviceBefore.btn, '应能读取弹窗与服务下拉几何')
      assert.ok(serviceBefore.iconLoaded, '服务图标应正常加载（不得出现破图）')
      await page.mouse.click(serviceBefore.btn!.x, serviceBefore.btn!.y)
      const menuOpen = await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            const menu = root?.querySelector('.immersive-translate-service-dropdown-menu')
            return Boolean(menu && getComputedStyle(menu).display !== 'none')
          },
          { timeout: 5000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(menuOpen, '点击服务按钮应展开服务下拉菜单')
      const menuGeometry = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        const menu = root?.querySelector('.immersive-translate-service-dropdown-menu')
        const items = [
          ...(root?.querySelectorAll('.immersive-translate-service-dropdown-menu .service-item') ??
            []),
        ]
        const google = items.find((item) => (item as HTMLElement).dataset.serviceId === 'google')
        const mr = modal?.getBoundingClientRect()
        const nr = menu?.getBoundingClientRect()
        const gr = google?.getBoundingClientRect()
        return {
          modal: mr ? { left: mr.left, top: mr.top, width: mr.width, height: mr.height } : null,
          menu: nr ? { left: nr.left, top: nr.top, right: nr.right, bottom: nr.bottom } : null,
          google: gr ? { x: gr.x + gr.width / 2, y: gr.y + gr.height / 2 } : null,
        }
      })
      assert.ok(menuGeometry.menu && menuGeometry.google, '下拉菜单应包含可选项（如谷歌翻译）')
      assert.ok(
        Math.abs(menuGeometry.modal!.left - serviceBefore.modal!.left) < 1 &&
          Math.abs(menuGeometry.modal!.top - serviceBefore.modal!.top) < 1,
        `展开服务下拉不得让弹窗位置跳动：${JSON.stringify({ before: serviceBefore.modal, after: menuGeometry.modal })}`,
      )
      assert.ok(
        menuGeometry.menu!.right <= menuGeometry.modal!.left + menuGeometry.modal!.width + 1 &&
          menuGeometry.menu!.left >= menuGeometry.modal!.left &&
          menuGeometry.menu!.top >= serviceBefore.btn!.bottom,
        `服务下拉菜单应定位在按钮下方且不越出弹窗：${JSON.stringify(menuGeometry)}`,
      )
      await page.mouse.click(menuGeometry.google!.x, menuGeometry.google!.y)
      const switched = await page
        .waitForFunction(
          (prev) => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            const name = root?.querySelector('.select-service-name')?.textContent ?? ''
            return name !== prev && name.length > 0
          },
          { timeout: 10_000 },
          serviceBefore.selected,
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(switched, '点击服务项应切换当前翻译服务')
      const afterSelect = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        return {
          selected: root?.querySelector('.select-service-name')?.textContent ?? '',
          menuDisplay: root?.querySelector('.immersive-translate-service-dropdown-menu')
            ? getComputedStyle(root.querySelector('.immersive-translate-service-dropdown-menu')!)
                .display
            : null,
        }
      })
      assert.match(afterSelect.selected, /谷歌/, '选择谷歌翻译后按钮应回显新服务')
      assert.equal(afterSelect.menuDisplay, 'none', '选择服务后下拉应关闭')
    } finally {
      await teardown(env)
    }
  })

  it('④ 单词划词：「免费划词翻译服务」词典布局 + 自有 Logo + 菜单子项在视口内', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, { translationService: 'bing' })
      await setSelectionRule(env, {
        enable: true,
        triggerMode: 'direct',
        service: 'free-selection',
      })
      const page = await openFixture(env)
      await page.evaluate(() => {
        const p = document.createElement('p')
        p.id = 'word-support'
        p.textContent = 'Support'
        document.body.appendChild(p)
        const range = document.createRange()
        range.selectNodeContents(p)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      })
      await mouseUp(page)

      const found = await page
        .waitForFunction(
          () => {
            const host = document.getElementById('immersive-translate-modal-selection-root')
            const modal = host?.shadowRoot?.querySelector('.immersive-translate-modal')
            return Boolean(
              modal?.querySelector('.word-dictionary') && modal?.querySelector('.word-translation'),
            )
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(found, '单词划词应展示词典区 + 译文卡')

      const details = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        const logo = root?.querySelector('.immersive-translate-modal-title-left img.logo')
        const serviceIcon = root?.querySelector(
          '.immersive-translate-service-select img.service-icon',
        )
        const translation = modal?.querySelector('.word-translation')
        const footer = modal?.querySelector('.selection-translation-footer')
        return {
          selectedService: root?.querySelector('.select-service-name')?.textContent ?? '',
          logoLoaded: Boolean(
            logo &&
            (logo as HTMLImageElement).complete &&
            (logo as HTMLImageElement).naturalWidth > 0,
          ),
          serviceIconLoaded: Boolean(
            serviceIcon &&
            (serviceIcon as HTMLImageElement).complete &&
            (serviceIcon as HTMLImageElement).naturalWidth > 0,
          ),
          hasSourceCard: Boolean(modal?.querySelector('.selection-translation-source-card')),
          phonetic: modal?.querySelector('.word-phonetic')?.textContent ?? '',
          dictionaryText: modal?.querySelector('.word-dictionary')?.textContent ?? '',
          translationText: translation?.textContent ?? '',
          contextualText: modal?.querySelector('.word-contextual-meaning')?.textContent ?? '',
          hasFooter: Boolean(footer),
          feedbackIcons: modal?.querySelectorAll('.feedback-action-icon').length ?? 0,
          menuTrigger: (() => {
            const btn = root?.querySelector('[data-action="menu-toggle"]')
            const r = btn?.getBoundingClientRect()
            return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
          })(),
        }
      })
      assert.match(details.selectedService, /免费划词翻译服务/)
      assert.equal(details.logoLoaded, true, '标题栏应显示项目自有 Logo 且不破图')
      assert.equal(details.serviceIconLoaded, true, '服务图标应正常加载')
      assert.equal(details.hasSourceCard, false, '单词划词不应显示原文卡（原版口径）')
      assert.match(details.phonetic, /səˈpɔːrt/)
      assert.match(details.dictionaryText, /支持；支撑/)
      assert.match(details.dictionaryText, /我支持你/)
      assert.match(details.translationText, /支持/)
      assert.match(details.contextualText, /支持、支援、支撑/)
      assert.equal(details.hasFooter, false, '底部反馈栏应已去除')
      assert.equal(details.feedbackIcons, 0, '不应渲染赞/踩/反馈按钮')
      assert.ok(details.menuTrigger, '应能定位菜单按钮')

      // 真实鼠标点击打开菜单，再真实悬停到「禁用划词翻译」展开子菜单。
      await page.mouse.click(details.menuTrigger!.x, details.menuTrigger!.y)
      await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            const menu = root?.querySelector('.immersive-translate-dropdown-menu')
            return Boolean(menu && getComputedStyle(menu).display !== 'none')
          },
          { timeout: 5000 },
        )
        .catch(() => {})
      const banTrigger = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const item = root?.querySelector('[data-action="ban-toggle"]')
        const r = item?.getBoundingClientRect()
        return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
      })
      assert.ok(banTrigger, '应出现禁用划词翻译菜单项')
      await page.mouse.move(banTrigger!.x, banTrigger!.y)
      const submenuVisible = await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            const submenu = root?.querySelector('.immersive-translate-dropdown-submenu')
            const tip = submenu?.querySelector('[data-action="open-options"]')
            return Boolean(
              submenu &&
              tip &&
              getComputedStyle(submenu).display !== 'none' &&
              submenu.getBoundingClientRect().width > 0,
            )
          },
          { timeout: 3000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.ok(submenuVisible, '悬停禁用项应展开子菜单（原版 hover 行为）')
      const submenuGeometry = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const menu = root?.querySelector('.immersive-translate-dropdown-menu')
        const submenu = root?.querySelector('.immersive-translate-dropdown-submenu')
        const tip = submenu?.querySelector('[data-action="open-options"]')
        const r = submenu?.getBoundingClientRect()
        const mr = menu?.getBoundingClientRect()
        return {
          menu: mr ? { left: mr.left, right: mr.right } : null,
          submenu: r ? { left: r.left, right: r.right, width: r.width } : null,
          tipInsideSubmenu: Boolean(tip),
          viewportWidth: window.innerWidth,
        }
      })
      assert.ok(submenuGeometry.submenu, '应能读取子菜单几何')
      assert.ok(submenuGeometry.tipInsideSubmenu, '「可在设置中重新开启」应在子菜单内')
      assert.ok(
        submenuGeometry.submenu!.left >= -1 &&
          submenuGeometry.submenu!.right <= submenuGeometry.viewportWidth + 1,
        `子菜单不得超出视口：${JSON.stringify(submenuGeometry)}`,
      )
    } finally {
      await teardown(env)
    }
  })

  it('⑤ 谷歌单词划词：无词典数据也保持词典版式，且无赞/踩/反馈按钮', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, {
        translationService: 'bing',
        selectionTranslationService: 'google',
      })
      await setSelectionRule(env, {
        enable: true,
        triggerMode: 'direct',
        service: 'google',
      })
      const page = await openFixture(env)
      await page.evaluate(() => {
        const p = document.createElement('p')
        p.id = 'word-study'
        p.textContent = 'study'
        document.body.appendChild(p)
        const range = document.createRange()
        range.selectNodeContents(p)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      })
      await mouseUp(page)
      await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            return Boolean(root?.querySelector('.word-translation'))
          },
          { timeout: 15_000 },
        )
        .catch(() => false)
      const details = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        const modal = root?.querySelector('.immersive-translate-modal')
        const dictionary = modal?.querySelector('.word-dictionary')
        const translation = modal?.querySelector('.word-translation')
        const footer = modal?.querySelector('.selection-translation-footer')
        const serviceIcon = root?.querySelector(
          '.immersive-translate-service-select img.service-icon',
        )
        return {
          service: root?.querySelector('.select-service-name')?.textContent ?? '',
          serviceIconLoaded: Boolean(
            serviceIcon &&
            (serviceIcon as HTMLImageElement).complete &&
            (serviceIcon as HTMLImageElement).naturalWidth > 0,
          ),
          hasSourceCard: Boolean(modal?.querySelector('.selection-translation-source-card')),
          hasDictionary: Boolean(dictionary),
          originalWord: dictionary?.querySelector('.word-original-text')?.textContent ?? '',
          hasPhonetic: Boolean(dictionary?.querySelector('.word-phonetic')),
          hasSentenceCard: Boolean(modal?.querySelector('.sentences-translation')),
          translationText: translation?.textContent ?? '',
          inlineActions:
            translation?.querySelectorAll(
              '.word-translation-text .translation-action .icon-wrapper',
            ).length ?? 0,
          hasFooter: Boolean(footer),
          feedbackIcons: modal?.querySelectorAll('.feedback-action-icon').length ?? 0,
          hasFeedbackAction: Boolean(modal?.querySelector('[data-action^="feedback-"]')),
          hasReportPanel: Boolean(modal?.querySelector('.selection-translation-report-panel')),
        }
      })
      assert.match(details.service, /谷歌翻译/)
      assert.equal(details.serviceIconLoaded, true)
      assert.equal(details.hasSourceCard, false)
      assert.equal(details.hasDictionary, true, '谷歌服务无词典数据也要有单词抬头区')
      assert.equal(details.originalWord, 'study')
      assert.equal(details.hasPhonetic, false)
      assert.equal(details.hasSentenceCard, false, '单词不应退回句子卡片版式')
      assert.match(details.translationText, /学习/)
      assert.equal(details.inlineActions, 2, '操作图标应与译文同一行（词典卡片版式）')
      assert.equal(details.hasFooter, false, '底部反馈栏应已去除')
      assert.equal(details.feedbackIcons, 0, '不应渲染赞/踩/反馈按钮')
      assert.equal(details.hasFeedbackAction, false, '不应存在任何反馈 action')
      assert.equal(details.hasReportPanel, false, '不应存在反馈面板')
    } finally {
      await teardown(env)
    }
  })

  it('⑥ 两个设置入口联动（出厂免费划词）+ 去设置打开本扩展配置页', async () => {
    const env = await setup()
    try {
      const options = await env.browser.newPage()
      await options.goto(`chrome-extension://${env.extId}/options.html#services`, {
        waitUntil: 'domcontentloaded',
      })
      await options
        .waitForFunction(
          () =>
            Boolean(
              document.querySelector<HTMLSelectElement>(
                '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
              ) && document.querySelector<HTMLSelectElement>('#sel-service'),
            ),
          { timeout: 15_000 },
        )
        .catch(() => {})
      const initial = await options.evaluate(() => ({
        scene: document.querySelector<HTMLSelectElement>(
          '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
        )?.value,
        page: document.querySelector<HTMLSelectElement>('#sel-service')?.value,
        sceneTrigger: document
          .querySelector<HTMLElement>(
            '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] .settings-v2-select-label',
          )
          ?.textContent?.trim(),
      }))
      assert.equal(initial.scene, 'free-selection', '翻译服务页出厂应为免费划词翻译服务')
      assert.equal(initial.page, 'free-selection', '划词翻译页出厂应联动显示同一服务')
      assert.match(initial.sceneTrigger ?? '', /免费划词翻译服务/)

      // 翻译服务页改谷歌 ⇒ 划词翻译页联动 + 配置三处同步写入。
      await options.evaluate(() => {
        const select = document.querySelector<HTMLSelectElement>(
          '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
        )!
        select.value = 'google'
        select.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await options
        .waitForFunction(
          () => document.querySelector<HTMLSelectElement>('#sel-service')?.value === 'google',
          { timeout: 5000 },
        )
        .catch(() => {})
      const afterScene = await options.evaluate(async () => {
        const r = (await chrome.runtime.sendMessage({ type: 'config:get', payload: {} })) as {
          data?: { value?: Record<string, unknown> }
        }
        const value = r.data?.value ?? {}
        const rule = ((value.generalRule as Record<string, unknown>)?.selectionTranslation ??
          {}) as Record<string, unknown>
        const add = ((value.generalRule as Record<string, unknown>)?.['selectionTranslation.add'] ??
          {}) as Record<string, unknown>
        const selServiceEl = document.querySelector<HTMLSelectElement>('#sel-service')
        return {
          page: selServiceEl?.value,
          pageTrigger: selServiceEl?.previousElementSibling
            ?.querySelector('.settings-v2-select-label')
            ?.textContent?.trim(),
          top: value.selectionTranslationService,
          base: rule.service,
          add: add.service,
        }
      })
      assert.equal(afterScene.page, 'google')
      assert.match(afterScene.pageTrigger ?? '', /谷歌翻译/)
      assert.equal(afterScene.top, 'google')
      assert.equal(afterScene.base, 'google')
      assert.equal(afterScene.add, 'google')

      // 划词翻译页改微软 ⇒ 翻译服务页场景卡联动。
      await options.evaluate(() => {
        const select = document.querySelector<HTMLSelectElement>('#sel-service')!
        select.value = 'bing'
        select.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await options
        .waitForFunction(
          () =>
            document.querySelector<HTMLSelectElement>(
              '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
            )?.value === 'bing',
          { timeout: 5000 },
        )
        .catch(() => {})
      const afterPage = await options.evaluate(() => ({
        scene: document.querySelector<HTMLSelectElement>(
          '.settings-v2-scene-service-row[data-settings-target="services.selection-translation"] select',
        )?.value,
      }))
      assert.equal(afterPage.scene, 'bing', '划词翻译页改服务后翻译服务页应联动')
      await options.close()

      // 划词弹窗菜单「去设置」 ⇒ 打开本扩展 options.html#selection-translation。
      await patchFetch(env)
      await setConfig(env, { translationService: 'bing' })
      await setSelectionRule(env, { enable: true, triggerMode: 'direct', service: 'bing' })
      const page = await openFixture(env)
      await selectText(page, 'p')
      await mouseUp(page)
      await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            return Boolean(root?.querySelector('[data-action="menu-toggle"]'))
          },
          { timeout: 15_000 },
        )
        .catch(() => {})
      await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        root
          ?.querySelector('[data-action="menu-toggle"]')
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        root
          ?.querySelector('[data-action="open-options"]')
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      const opened = await env.browser
        .waitForTarget(
          (t) =>
            t.type() === 'page' &&
            t.url().includes(`chrome-extension://${env.extId}/options.html#selection-translation`),
          { timeout: 5000 },
        )
        .catch(() => null)
      assert.ok(opened, '应打开本扩展的 options.html#selection-translation')
      const openedPage = await opened!.page()
      assert.ok(openedPage, '应能取到设置页')
      assert.ok(
        openedPage!.url().startsWith(`chrome-extension://${env.extId}/options.html`),
        '必须打开本扩展配置页，而不是原插件页面',
      )
    } finally {
      await teardown(env)
    }
  })

  it('⑦ 右键选区：选区同步菜单标题，right_menu 绕过关闭的划词开关', async () => {
    const env = await setup()
    try {
      await patchFetch(env)
      await setConfig(env, {
        translationService: 'google',
        selectionTranslationService: 'google',
      })
      // 刻意关闭划词开关：右键划词必须像原版 `right_menu` 一样旁路开关。
      await setSelectionRule(env, {
        enable: false,
        triggerMode: 'direct',
        service: 'google',
      })
      const page = await openFixture(env)

      const sw = await env.browser.waitForTarget(
        (t) => t.type() === 'service_worker' && t.url().includes('background.js'),
        { timeout: 30_000 },
      )
      const worker = await sw.worker()
      assert.ok(worker, '应取得 service worker')

      // 真实浏览器无法用脚本点击系统右键菜单，改为记录 background 对
      // `chrome.contextMenus.update` 的调用，验证原生菜单标题/显隐被正确更新。
      const patched = await worker.evaluate(`(() => {
        const menus = globalThis.chrome && globalThis.chrome.contextMenus
        if (!menus || typeof menus.update !== 'function') return false
        try {
          globalThis.__ctxMenuUpdates = []
          const orig = menus.update
          menus.update = function (id, props, cb) {
            try {
              globalThis.__ctxMenuUpdates.push({
                id: String(id),
                title: props && props.title != null ? String(props.title) : '',
                visible: props ? props.visible : undefined,
              })
            } catch {}
            return orig.call(this, id, props, cb)
          }
          return menus.update !== orig
        } catch {
          return false
        }
      })()`)
      assert.equal(patched, true, '应能劫持 contextMenus.update 观察菜单标题')

      await selectText(page, '#p1')
      const selected = await page.evaluate(() => window.getSelection()?.toString().trim() ?? '')
      assert.ok(selected.length > 0, 'fixture 段落应选中非空文字')

      type MenuUpdate = { id: string; title: string; visible?: boolean }
      let updates: MenuUpdate[] = []
      const selectionDeadline = Date.now() + 5000
      while (Date.now() < selectionDeadline) {
        updates = (await worker.evaluate('globalThis.__ctxMenuUpdates || []')) as MenuUpdate[]
        if (updates.some((u) => u.title.includes(selected))) break
        await new Promise((r) => setTimeout(r, 100))
      }
      const selectionUpdate = updates.find((u) => u.title.includes(selected))
      assert.ok(
        selectionUpdate,
        `选中文字后菜单应显示翻译选区标题，实际记录：${JSON.stringify(updates)}`,
      )
      assert.equal(selectionUpdate!.id, 'imt-agent-toggle-page')
      assert.match(selectionUpdate!.title, /^(翻译文本：|Translate )/)
      assert.equal(selectionUpdate!.visible ?? true, true, '默认应显示右键菜单项')

      const tabId = (await worker.evaluate(`(async () => {
        const tabs = await globalThis.chrome.tabs.query({})
        const t = tabs.find((x) => x.url && x.url.includes('/article.html'))
        return t && t.id !== undefined ? t.id : -1
      })()`)) as number
      assert.ok(tabId >= 0, '应找到 fixture 标签页')

      // 从扩展页走真实 background `interactive:action` 转发链（trigger=right_menu）。
      const popup = await env.browser.newPage()
      await popup.goto(`chrome-extension://${env.extId}/popup.html`, {
        waitUntil: 'domcontentloaded',
      })
      const res = (await popup.evaluate(
        (id: number) =>
          chrome.runtime.sendMessage({
            type: 'interactive:action',
            payload: { action: 'selection-translate', trigger: 'right_menu', tabId: id },
          }),
        tabId,
      )) as { ok?: boolean }
      assert.equal(res?.ok, true, 'right_menu 动作应成功转发给内容脚本')
      await popup.close()

      const modalReady = await page
        .waitForFunction(
          () => {
            const root = document.getElementById(
              'immersive-translate-modal-selection-root',
            )?.shadowRoot
            const modal = root?.querySelector('.immersive-translate-modal')
            return Boolean(modal && (modal.textContent || '').includes('译文内容'))
          },
          { timeout: 15_000 },
        )
        .then(() => true)
        .catch(() => false)
      assert.equal(modalReady, true, '划词开关关闭时，right_menu 仍应弹出划词翻译弹窗')
      const translationText = await page.evaluate(() => {
        const root = document.getElementById('immersive-translate-modal-selection-root')?.shadowRoot
        return root?.querySelector('.immersive-translate-modal')?.textContent ?? ''
      })
      assert.match(translationText, /译文内容/, '应展示模拟翻译服务返回的译文')
    } finally {
      await teardown(env)
    }
  })
})
