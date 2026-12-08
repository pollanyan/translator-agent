/**
 * 配置界面 E2E（2026-11-07）。
 *
 * 在真实 Edge/Chrome 里加载 `dist/`，打开 options.html / popup.html，
 * 验证 SPEC §4 的配置闭环。重点覆盖两个旧缺陷：
 *   ① 自定义提供商**永远创建不了**（空 modelId 校验必然失败）；
 *   ② 创建结果只存内存、**刷新即丢**。
 *
 * 用法：
 *   MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 tests/e2e/config-ui.test.ts
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')

const BROWSER = process.env.BROWSER ?? 'edge'
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((path) => existsSync(path)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-gpu'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let browser: Browser | undefined
let extensionId = ''

/** 等扩展的 service worker 出现并取出 id。 */
async function resolveExtensionId(): Promise<string> {
  assert.ok(browser)
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    const target = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (target) {
      const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
      if (match) return match[1]
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('未找到扩展 service worker')
}

/** 打开扩展页并等首屏渲染完成。 */
async function openExtensionPage(file: string, readySelector: string): Promise<Page> {
  assert.ok(browser)
  const page = await browser.newPage()
  await page.goto(`chrome-extension://${extensionId}/${file}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForSelector(readySelector, { timeout: 15_000 })
  // modern 布局：分区默认隐藏，先激活 readySelector 所在分区（原版行为：点导航切换）
  if (file === 'options.html') {
    await page.evaluate((selector) => {
      const el = document.querySelector(selector)
      const sectionId =
        el?.closest<HTMLElement>('.settings-v2-panel[data-section]')?.dataset.section ??
        el?.closest('section.card.section')?.getAttribute('data-section')
      if (!sectionId) return
      const nav = document.querySelector<HTMLElement>(
        `.settings-v2-nav-item[data-section-target="${sectionId}"]`,
      )
      nav?.click()
    }, readySelector)
    // 等「翻译服务」页真的被激活（否则后续 click 打到隐藏面板，
    // Puppeteer 会静默失败或报 not clickable）
    await page
      .waitForFunction(
        () => {
          const panel = document.querySelector('.settings-v2-panel[data-section="services"]')
          return !!panel && !panel.hasAttribute('hidden')
        },
        { timeout: 20_000 },
      )
      .catch(() => {})
  }
  return page
}

/** 在 modern 布局里激活目标元素所在分区（跨分区操作时用）。 */
async function activateSection(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel) => {
    // ⚠️ 2026-12-03：`data-section` 已上移到 `div.settings-v2-panel`
    //（F-133/F-135 的两层化），legacy 的 `section.card.section` 包装
    // 在「基本设置」里已被 `column.replaceWith` 顶替 ⇒ 不能再靠它找分区。
    const el = document.querySelector(sel)
    const sectionId =
      el?.closest<HTMLElement>('.settings-v2-panel[data-section]')?.dataset.section ??
      el?.closest<HTMLElement>('section.card.section')?.getAttribute('data-section')
    if (!sectionId) return
    document
      .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${sectionId}"]`)
      ?.click()
  }, selector)
}

describeE2E('配置界面 E2E（options / popup）', () => {
  before(async () => {
    if (!existsSync(distDir)) throw new Error('dist/ 不存在，请先 npm run build')
    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless: process.env.HEADED !== '1',
      args: ARGS,
      protocolTimeout: 60_000,
    })
    // 先打开一个普通页，确保 popup 的 chrome.tabs.query 有目标
    const warmup = await browser.newPage()
    await warmup.goto('about:blank')
    extensionId = await resolveExtensionId()
  })

  after(async () => {
    await browser?.close()
  })

  /**
   * 基本设置页的**交互行为**回归（2026-12-08，F-333~F-336）。
   *
   * ⚠️ 为什么必须有这组：此前的对比只查「渲染出的静态 DOM」，
   *   而这 4 个缺陷全是**点击之后**的行为，静态 diff 一个都抓不到。
   */
  it('基本设置：清除缓存/重置设置弹原版两键确认框（F-333）', async () => {
    // ⚠️ **不能**再调 `activateSection()`：`openExtensionPage()` 内部已按
    //   `readySelector` 点过导航；再点一次会触发 modern 外壳二次重排，
    //   而 `#cache-clear`（legacy 的隐藏转发载体）在重排中会被丢弃
    //   ⇒ 实测 `exists:false`、维护条只剩 2 个按钮（应为 3）。
    // `#general` 是默认分区 ⇒ `openExtensionPage` 不会触发额外的导航重排。
    const page = await openExtensionPage('options.html', '#general')
    await page.waitForFunction(() => document.getElementById('cache-clear') !== null, {
      timeout: 20_000,
    })
    // ⚠️ 真实结构（`buildGeneralSections` 末尾）：
    //   `bar.prepend(cacheClear)` —— `#cache-clear` 被**搬进**维护条，
    //   但节点上仍带 `hidden`（它只是视觉隐藏的转发载体）。
    //   modern 维护条里那个可见按钮点下去就是 `#cache-clear.click()` 转发
    //   ⇒ 这里直接触发 `#cache-clear` 的点击，与真实点击等价。
    const trigger = async (id: string): Promise<void> => {
      await page.evaluate((elementId) => {
        document.getElementById(elementId)?.click()
      }, id)
    }

    const readDialog = async (): Promise<{ title: string; buttons: string[] } | null> =>
      page.evaluate(() => {
        const dialog = document.querySelector('dialog.settings-v2-confirm-dialog')
        if (!dialog) return null
        return {
          title: (dialog.querySelector('h2')?.textContent ?? '').trim(),
          buttons: [...dialog.querySelectorAll('.settings-v2-confirm-dialog-actions button')].map(
            (b) => (b.textContent ?? '').trim(),
          ),
        }
      })

    // ① 清除缓存
    const diag = await page.evaluate(() => {
      const cc = document.getElementById('cache-clear')
      return {
        exists: !!cc,
        hidden: cc?.hidden ?? null,
        inBar: !!cc?.closest('.settings-v2-general-maintenance'),
        barButtons:
          document.querySelector('.settings-v2-general-maintenance')?.querySelectorAll('button')
            .length ?? 0,
        generalVisible: !document
          .querySelector<HTMLElement>('.settings-v2-panel[data-section="general"]')
          ?.hasAttribute('hidden'),
      }
    })
    console.log('[F-333 diag]', JSON.stringify(diag))
    await trigger('cache-clear')
    await page.waitForSelector('dialog.settings-v2-confirm-dialog', { timeout: 15_000 })
    const clear = await readDialog()
    assert.ok(clear, '点「清除缓存」应弹出确认对话框')
    assert.match(clear.title, /清除本地翻译缓存/, `清除缓存文案应对齐原版：${clear.title}`)
    assert.deepEqual(clear.buttons, ['取消', '确定'], '应是两键「取消 / 确定」')
    // 点「取消」⇒ 关闭，且不清
    await page.evaluate(() => {
      document
        .querySelectorAll<HTMLElement>('.settings-v2-confirm-dialog-actions button')[0]
        ?.click()
    })
    await page.waitForFunction(() => !document.querySelector('dialog.settings-v2-confirm-dialog'), {
      timeout: 5000,
    })

    // ② 重置设置（不同文案、同一组件）
    await trigger('ie-reset')
    await page.waitForSelector('dialog.settings-v2-confirm-dialog', { timeout: 15_000 })
    const reset = await readDialog()
    assert.ok(reset, '点「重置设置」应弹出确认对话框')
    assert.match(reset.title, /重置所有设置并清理本地缓存/, `重置文案应对齐原版：${reset.title}`)
    await page.evaluate(() => {
      document
        .querySelectorAll<HTMLElement>('.settings-v2-confirm-dialog-actions button')[0]
        ?.click()
    })
    await page.close()
  })

  it('基本设置：长段落自动换行打开后出现「每句最大字符数」行（F-334）', async () => {
    const page = await openExtensionPage('options.html', '#ad-line-break')
    await activateSection(page, '#ad-line-break')

    // 初始关闭 ⇒ 数字行隐藏
    await page.waitForFunction(
      () => {
        const row = document.getElementById('ad-line-break-count-row')
        const sw = document.getElementById('ad-line-break') as HTMLInputElement | null
        return !!row && !!sw && !sw.checked
      },
      { timeout: 10_000 },
    )

    await page.click('#ad-line-break')
    // ⚠️ 关键断言：开关注入的 change 必须作用到**当前文档里的**行。
    //   历史缺陷（F-334）：`options.js` 顶层 `el()` 抓的是转换前的旧节点，
    //   于是 checked 变 true 但行仍 hidden。
    await page.waitForFunction(
      () =>
        (document.getElementById('ad-line-break-count-row') as HTMLElement | null)?.hidden ===
        false,
      { timeout: 5000 },
    )
    const value = await page.$eval('#ad-line-break-count', (el) => (el as HTMLInputElement).value)
    assert.equal(value, '280', '数字框默认值应为 280（原版 WBe() 的 onChange 写 280）')

    // 关回去 ⇒ 行再次隐藏
    await page.click('#ad-line-break')
    await page.waitForFunction(
      () =>
        (document.getElementById('ad-line-break-count-row') as HTMLElement | null)?.hidden === true,
      { timeout: 5000 },
    )
    await page.close()
  })

  it('基本设置：「仅译文」禁用学习模式与阅读子项（F-335）', async () => {
    const page = await openExtensionPage('options.html', '#s-mode')
    await activateSection(page, '#s-mode')

    const readDisabled = async (): Promise<{ lm: boolean; details: boolean }> =>
      page.evaluate(() => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        const details = document.querySelector<HTMLFieldSetElement>(
          '.settings-v2-webpage-reading-details',
        )
        return { lm: lm?.disabled === true, details: details?.disabled === true }
      })

    // 切「仅译文」⇒ 两者禁用（原版 `A = … || translationMode !== "dual"`）
    await page.select('#s-mode', 'translation')
    await page.waitForFunction(
      () => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        return lm?.disabled === true
      },
      { timeout: 5000 },
    )
    const off = await readDisabled()
    assert.equal(off.lm, true, '仅译文模式下学习模式应禁用')
    assert.equal(off.details, true, '仅译文模式下阅读子项应禁用')

    // 切回「双语对照」⇒ 恢复可交互
    await page.select('#s-mode', 'dual')
    await page.waitForFunction(
      () => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        return lm?.disabled === false
      },
      { timeout: 5000 },
    )
    const on = await readDisabled()
    assert.equal(on.lm, false, '双语对照模式下学习模式应可交互')
    assert.equal(on.details, false, '双语对照模式下阅读子项应可交互')
    await page.close()
  })

  it('基本设置：学习模式强制译文显示样式为「模糊效果」并禁用近似语言项（F-338）', async () => {
    const page = await openExtensionPage('options.html', '#general')
    await page.waitForFunction(() => document.getElementById('p-theme') !== null, {
      timeout: 20_000,
    })
    const read = async (): Promise<{
      theme: string
      previewFilter: string
      sameLangDisabled: boolean
    }> =>
      page.evaluate(() => {
        const theme = (document.getElementById('p-theme') as HTMLSelectElement).value
        const inner = document.getElementById('p-theme-preview-inner')
        const sameLang = document.getElementById(
          'same-language-family-translation-theme',
        ) as HTMLInputElement | null
        return {
          theme,
          previewFilter: inner ? getComputedStyle(inner).filter : '',
          sameLangDisabled: sameLang?.disabled ?? false,
        }
      })

    // 关 → 开
    await page.evaluate(() => {
      const sw = document.querySelector<HTMLInputElement>(
        '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
      )
      if (sw && !sw.checked) sw.click()
    })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement).value === 'mask',
      { timeout: 5000 },
    )
    const on = await read()
    // 原版真机：下拉显示「模糊效果（学习模式）」、预览变糊、近似语言项禁用。
    assert.equal(on.theme, 'mask', '学习模式开 ⇒ translationTheme 应为 mask')
    assert.match(on.previewFilter, /blur/, `预览应变糊：${on.previewFilter}`)
    assert.equal(on.sameLangDisabled, true, '近似语言译文区分应被禁用')

    // 关 → 回落默认样式
    await page.evaluate(() => {
      const sw = document.querySelector<HTMLInputElement>(
        '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
      )
      if (sw && sw.checked) sw.click()
    })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement).value === 'none',
      { timeout: 5000 },
    )
    const off = await read()
    assert.equal(off.theme, 'none', '关闭学习模式 ⇒ 回落默认样式')
    assert.equal(off.sameLangDisabled, false, '关闭后近似语言项恢复可交互')
    await page.close()
  })

  it('基本设置：段落最少字符数 0 存成 1，并联动 paragraphMinWordCount（F-339）', async () => {
    const page = await openExtensionPage('options.html', '#general')
    await page.waitForFunction(() => document.getElementById('ad-min-count') !== null, {
      timeout: 20_000,
    })
    const setMin = async (value: string): Promise<void> => {
      await page.evaluate((v) => {
        const el = document.getElementById('ad-min-count') as HTMLInputElement
        el.value = v
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }, value)
      await page.waitForFunction(() => true, { timeout: 1000 })
      await new Promise((r) => setTimeout(r, 600))
    }
    const readSaved = async (): Promise<{ min: number; word: number }> =>
      page.evaluate(async () => {
        const response = (await chrome.runtime.sendMessage({
          type: 'config:get',
          payload: {},
        })) as { data?: { value?: { generalRule?: Record<string, number> } } }
        const rule = response?.data?.value?.generalRule ?? {}
        return {
          min: Number(rule.paragraphMinTextCount),
          word: Number(rule.paragraphMinWordCount),
        }
      })

    // 原版 `M === 0 ? 1 : M` ⇒ 输入 0 **存 1**（永远不存 0）
    await setMin('0')
    const zero = await readSaved()
    assert.equal(zero.min, 1, '输入 0 应存成 1（原版 M===0?1:M）')
    assert.equal(zero.word, 1, '0 时 paragraphMinWordCount 也应为 1')

    // 输入 10 ⇒ min=10、word=max(2, floor(10/2))=5
    await setMin('10')
    const ten = await readSaved()
    assert.equal(ten.min, 10, '输入 10 应存 10')
    assert.equal(ten.word, 5, 'paragraphMinWordCount 应联动为 max(2, floor(10/2))')
    await page.close()
  })

  it('基本设置：「管理规则」跳到翻译规则分区（F-336）', async () => {
    const page = await openExtensionPage('options.html', '#general')
    await activateSection(page, '#general')

    const href = await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
        (a) => (a.textContent ?? '').trim() === '管理规则',
      )
      return link?.getAttribute('href') ?? null
    })
    // 原版 href = `#translation-rules?target=translation-rules.webpage`
    assert.ok(href?.startsWith('#translation-rules'), `管理规则 href 应对齐原版：${href}`)

    await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLElement>('a')].find(
        (a) => (a.textContent ?? '').trim() === '管理规则',
      )
      link?.click()
    })
    // 分区真的切过去（面板可见 + 侧栏高亮）
    await page.waitForFunction(
      () => {
        const panel = document.querySelector<HTMLElement>(
          '.settings-v2-panel[data-section="rules"]',
        )
        return !!panel && !panel.hasAttribute('hidden')
      },
      { timeout: 10_000 },
    )
    const active = await page.evaluate(() =>
      (
        document.querySelector<HTMLElement>(
          '.settings-v2-nav-item.is-active, .settings-v2-nav-item.active, .nav-item.active',
        )?.textContent ?? ''
      ).trim(),
    )
    assert.match(active, /翻译规则/, `侧栏应高亮「翻译规则」：${active}`)
    await page.close()
  })

  it('options 页加载出 7 家内置提供商与模型目录', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14：编辑表单默认隐藏 ⇒ 先展开，再切到「第三方模型提供商」Tab
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await page.click('#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.waitForSelector('#pane-catalog.active')
    const providerCount = await page.$$eval('#b-provider option', (els) => els.length)
    assert.equal(providerCount, 7, 'SPEC §4.3 首批内置 7 家')
    const modelRows = await page.$$eval('#b-models tr', (els) => els.length)
    assert.ok(modelRows > 0, '应渲染默认模型清单')
    const envHint = await page.$eval('#b-env-hint', (el) => el.textContent ?? '')
    assert.match(envHint, /环境变量|已在本机保存/, '应给出密钥/环境变量提示')
    // ⚠️ 2026-12-01（F-117）：`#a-assistant` 已删除 —— 原版在 AI 专家不可用时
    // （`options_v2/entry.js` 的 `U7e()`）只渲染一行说明，不摆下拉；
    // 我们那个下拉的 `assistantId` 没有任何提示词切换消费者。
    const assistantSelect = await page.$('#a-assistant')
    assert.equal(assistantSelect, null, 'AI 专家不应再有空转下拉')
    const unavailable = await page.$$eval(
      '.hint',
      (els) => els.filter((el) => (el.textContent ?? '').includes('未启用 AI 专家')).length,
    )
    assert.equal(unavailable, 2, '两个 AI 设置块各一行「未启用 AI 专家」说明')
    await page.close()
  })

  it('自定义提供商能创建，且刷新后仍然存在', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14 方案 §1.3：编辑表单默认隐藏 ⇒ 先点「+ 添加模型提供商」进入第二态
    await page.click('#svc-add')
    // ⚠️ 2026-12-05：默认 30s 在**并发跑全量 e2e** 时不够（多个测试文件各起
    // 浏览器，机器负载高 ⇒ 实测偶发超时）。放宽到 60s，并改为等「面板可见」。
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })

    // 2026-11-29（用户要求 8）：删除「已创建的提供商」列表 ⇒ 创建结果显示在
    // 「翻译服务」服务行里（单一入口）。Provider ID 由显示名称派生。
    await page.type('#c-name', 'Acme Gateway')
    await page.type('#c-url', 'https://gateway.example/v1')
    await page.click('#c-submit')

    // 等待服务行出现（创建成功）
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme Gateway',
        ),
      { timeout: 15_000 },
    )
    const errorText = await page.$eval('#c-error', (el) => el.textContent ?? '')
    assert.equal(errorText.trim(), '', `不应报错：${errorText}`)

    // **关键**：刷新页面，验证配置确实落盘（旧实现只存内存）
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme Gateway',
        ),
      { timeout: 15_000 },
    )
    await page.close()
  })

  it('自定义提供商可编辑与删除', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    await page.click('#svc-add')
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })
    await page.click('.tab[data-panel="pane-custom"]')
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })

    // ⚠️ 2026-12-05：**本用例自己创建被编辑的提供商**，不再依赖上一条用例。
    // 之前依赖「上一条先建好 Acme Gateway」⇒ 上一条失败/慢会连带本用例挂，
    // 表现为「等 #pane-custom.active 超时」（实测全量并发跑偶发）。
    const existing = await page.evaluate(() =>
      [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
        (s) => s.textContent === 'Acme Gateway',
      ),
    )
    if (!existing) {
      await page.type('#c-name', 'Acme Gateway')
      await page.type('#c-url', 'https://gateway.example/v1')
      await page.click('#c-submit')
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
            (s) => s.textContent === 'Acme Gateway',
          ),
        { timeout: 30_000 },
      )
    }

    // 编辑：2026-11-29 起在服务行点「配置」进入编辑（服务列表仍可见）。
    // ⚠️ 必须按**服务名**定位 —— 服务行里还有免费引擎（谷歌翻译），
    // 点它进的是「第三方模型提供商」Tab。
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme Gateway')
      ;[...(row?.querySelectorAll('button') ?? [])]
        .find((b) => (b.textContent ?? '').trim() === '配置')
        ?.click()
    })
    await page.waitForSelector('#pane-custom.active')
    await page.$eval('#c-name', (el) => ((el as HTMLInputElement).value = 'Acme V2'))
    // 2026-11-29：保存后自动测速 ⇒ 不再等「已保存」，等弹窗关闭 + 服务行改名。
    await page.click('#c-submit')
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme V2',
        ),
      { timeout: 15_000 },
    )

    // 删除：服务行「配置」后面的「删除」（2026-11-29 新增）。
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme V2')
      ;[...(row?.querySelectorAll('button') ?? [])]
        .find((b) => (b.textContent ?? '').trim() === '删除')
        ?.click()
    })
    await page.waitForFunction(
      () =>
        ![...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme V2',
        ),
      { timeout: 15_000 },
    )
    await page.close()
  })

  it('AI 通用设置可保存并在刷新后读回（2026-11-14：随模型配置 · 服务级）', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // AI 通用设置随模型配置 ⇒ 在编辑表单里（默认隐藏，先展开）
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await page.click('#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.waitForSelector('#pane-catalog.active')
    // 2026-11-29（用户要求 1）：翻译通用设置默认收起 ⇒ 先展开。
    await page.$eval('#b-ai-settings', (el) => ((el as HTMLDetailsElement).open = true))
    // 2026-11-30（要求 5）：富文本出厂默认 = 开启（原版 ai 基类 default: true）
    // ⇒ 不要再点击（那会关掉它），只断言默认态并显式置为开启。
    const richDefault = await page.$eval('#a-rich', (el) => (el as HTMLInputElement).checked)
    assert.equal(richDefault, true, '富文本翻译应默认开启（原版 ai 基类默认）')
    await page.$eval('#a-rate', (el) => ((el as HTMLInputElement).value = '3.2'))
    await page.$eval('#a-concurrency', (el) => ((el as HTMLInputElement).value = '9'))
    await page.$eval('#a-batch-size', (el) => ((el as HTMLInputElement).value = '12'))
    // 2026-11-29（用户要求 2）：底部统一「保存」⇒ b-save（同时保存提供商配置）。
    await page.click('#b-save')
    // ⚠️ 偶发超时（实测同一条先失败后通过）：保存要串行写配置 + 自动测速，
    //   冷启动时可能超过 15s。先等「保存完成」的状态，再等 dialog 关闭，
    //   两段各自给足时间，避免一条长等待同时承担两件事。
    await page.waitForFunction(
      () => {
        const st = document.getElementById('b-status') as HTMLElement | null
        return !!st && (st.textContent || '').trim().length > 0
      },
      { timeout: 30_000 },
    )
    await page.waitForFunction(
      () => (document.getElementById('svc-editor') as HTMLDialogElement | null)?.open === false,
      { timeout: 30_000 },
    )
    await page.reload({ waitUntil: 'domcontentloaded' })
    // 刷新后编辑态收起 ⇒ 先展开再回读
    await page.waitForSelector('#svc-add', { timeout: 10_000 })
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await page.click('#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.$eval('#b-ai-settings', (el) => ((el as HTMLDetailsElement).open = true))
    await page.waitForFunction(
      () =>
        ((document.getElementById('a-system') as HTMLTextAreaElement | null)?.value.length ?? 0) >
        0,
      { timeout: 10_000 },
    )
    const rate = await page.$eval('#a-rate', (el) => (el as HTMLInputElement).value)
    const rich = await page.$eval('#a-rich', (el) => (el as HTMLInputElement).checked)
    const size = await page.$eval('#a-batch-size', (el) => (el as HTMLInputElement).value)
    const concurrency = await page.$eval('#a-concurrency', (el) => (el as HTMLInputElement).value)
    assert.ok(Math.abs(Number(rate) - 3.2) < 0.2, `每秒请求数应回读 3.2，实际 ${rate}`)
    assert.equal(rich, true)
    assert.equal(size, '12')
    assert.equal(concurrency, '9', '并发数应回读 9')
    await page.close()
  })

  it('翻译偏好：主题 / 术语库 / 语言对 / 站点规则可保存与查询', async () => {
    const page = await openExtensionPage('options.html', '#p-theme option')
    const themeCount = await page.$$eval('#p-theme option', (els) => els.length)
    assert.ok(themeCount >= 12, '主题下拉应包含 inject.css 定义的全部主题')

    await activateSection(page, '#p-theme')
    await page.select('#p-theme', 'underline')
    // ⚠️ v0.0.149：`#p-theme` 属于「基本设置」分区，而术语库控件在
    // 「AI 术语库」分区 ⇒ 必须先切过去，否则 `#p-terms-add` 是 0×0、
    // 点击落在空处（实测 glossaries 一直为空）。
    await page.evaluate(() => {
      document
        .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="terms"]')
        ?.click()
    })
    await page.waitForFunction(() => document.querySelectorAll('#p-terms').length > 0)
    // v0.0.149：术语库总开关按原版结构不再占页面行（原版该开关在
    // `terms.result-behavior` 段里，且本页无保存按钮）⇒ 用 DOM 事件驱动，
    // 不依赖可见性/可点击。
    await page.$eval('#p-terms-enable', (el) => {
      const input = el as HTMLInputElement
      input.checked = true
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    // 同上：加行按钮在折叠组里，用事件驱动保证不受可见性影响。
    await page.$eval('#p-terms-add', (el) => (el as HTMLElement).click())
    await page.waitForFunction(() => !!document.querySelector('.t-k'), { timeout: 5000 })
    await page.type('.t-k', 'Transformer')
    await page.type('.t-v', '变换器')
    // 输入完成后显式触发一次保存（原版每次编辑也写配置）。
    await page.$eval('.t-v', (el) => el.dispatchEvent(new Event('change', { bubbles: true })))
    await page.$eval('#p-pairs', (el) => {
      const area = el as HTMLTextAreaElement
      area.value = 'en:zh-CN'
      area.dispatchEvent(new Event('change', { bubbles: true }))
    })
    // v0.0.149：原版「AI 术语库」页**没有**保存按钮 —— 每个控件 onChange 即写配置
    // （`options_v2/entry.js:132638-132900`）。等配置真的落库，而不是等按钮回显。
    // 配置存在整包 settings 里（不是独立的 `glossaries` 键）⇒ 用站内轮询读回。
    // ⚠️ 不能用 `waitForFunction(async () => …)`：Puppeteer 对 async 谓词的
    // 返回值处理不稳定（实测一直超时，但同一动作在探针里确实写入了）。
    await page.waitForFunction(() => document.querySelectorAll('#p-terms tr').length > 0, {
      timeout: 10_000,
    })
    const saved = await page.evaluate(
      () =>
        new Promise<{ k: string; v: string }[]>((resolve) => {
          chrome.runtime.sendMessage({ type: 'config:get', payload: {} }, (response) => {
            resolve((response?.data?.value?.glossaries ?? []) as { k: string; v: string }[])
          })
        }),
    )
    assert.ok(
      saved.some((t) => t.k === 'Transformer' && t.v === '变换器'),
      `术语应已保存：${JSON.stringify(saved)}`,
    )

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement | null)?.value === 'underline',
      { timeout: 10_000 },
    )
    const termValue = await page.$eval('.t-v', (el) => (el as HTMLInputElement).value)
    assert.equal(termValue, '变换器')
    const pairs = await page.$eval('#p-pairs', (el) => (el as HTMLTextAreaElement).value)
    assert.equal(pairs, 'en:zh-CN')

    // rule:match 不再是空数组 stub：应返回内置规则总数。
    // ⚠️ v0.0.158：原版 v2「高级选项」段**没有**「查询当前页面命中的规则」行
    //（那是本项目自加的诊断工具）⇒ UI 已按「复刻原版」移除。
    // 消息本身保留（翻译规则页在用）⇒ 直接断言 `rule:match` 的返回。
    const ruleMatch = await page.evaluate(
      () =>
        new Promise<{ total: number }>((resolve) => {
          chrome.runtime.sendMessage({ type: 'rule:match', payload: { url: '' } }, (response) => {
            resolve((response?.data ?? { total: 0 }) as { total: number })
          })
        }),
    )
    assert.equal(ruleMatch.total, 808, `规则总数应为 808，实际：${ruleMatch.total}`)
    await page.close()
  })

  it('popup 按原版结构：主按钮 / [A] / 2 个功能按钮 / More 动作 / footer', async () => {
    const page = await openExtensionPage('popup.html', '#translate')
    // 2026-11-14 按用户验收截图重做：主按钮 + 独立 [A] 模式按钮 +
    // 功能按钮只剩「鼠标悬停 / 划词翻译」（文档/文本翻译属 SPEC §3.2 排除）。
    // 2026-11-17 Popup 精修：删除「翻译正文/取消翻译/更多翻译服务」，
    // 「本站翻译」控件已删除（对齐原版）；新增纯展示品牌行（.brand-mark）。
    for (const id of [
      '#translate',
      '#toggle-mode',
      '#hover-translate',
      '#selection-translate',
      '#to-page-end',
      '#ai-terms-setting',
      '#open-options',
      '#open-more',
      '#ai-context',
      '#ai-context-info',
      '#popup-version',
      '.brand-mark',
    ]) {
      assert.equal((await page.$(id)) !== null, true, `应存在控件 ${id}`)
    }
    // 明确排除项不得出现在 UI 里（用户 2026-11-14 逐条点名 + 11-17 删除的冗余）
    for (const selector of [
      '#doc-translate',
      '#text-translate',
      '.popup-head',
      '.footer-privacy',
      '#restore',
      '#main-only',
      '#cancel',
      '#open-services',
      '#mode', // 译文偏好已移到设置页
    ]) {
      assert.equal((await page.$(selector)) === null, true, `不应出现 ${selector}`)
    }
    assert.equal(await page.$$eval('.widget-item', (els) => els.length), 2)
    // 2026-11-24 修正陈旧断言：More 抽屉里有**两个**动作按钮 ——
    // 「立即翻译到页面底部」（原版 popup.js:94051-94054）与
    // 「AI 术语库设置」（原版 popup.js:94055-94059 → `oe()` popup.js:93753-93760）。
    // 「AI 术语库设置」是 v0.0.50~v0.0.52（commit d7a744e）按原版补上的，
    // 但这条断言还停在只有一个动作按钮的旧版本 ⇒ 一直失败（e2e 不在 `npm test` 里）。
    assert.equal(await page.$$eval('.drawer-action', (els) => els.length), 2)
    // 版本号由 manifest 注入（patch 只递增最后一位，断言「vX.Y.Z」格式且非空，
    // 不硬编码具体值 —— 否则每次升版本都要改测试）。
    const version = await page.$eval('#popup-version', (el) => el.textContent ?? '')
    assert.match(version, /^V\s?\d+\.\d+\.\d+$/, `popup 版本号应形如 V X.Y.Z：${version}`)
    // 2026-11-25（D-028）：源语言改为可搜索自定义下拉（不再是原生 <select>）⇒
    // 改读组件的列表钩子 `data-lang-items`（组件根节点自己就是 #source-lang-cell）。
    const sourceOptions = await page.$eval(
      '#source-lang-cell[data-lang-items]',
      (el) => (JSON.parse(el.getAttribute('data-lang-items') ?? '[]') as unknown[]).length,
    )
    assert.ok(sourceOptions >= 10, '源语言下拉应完整')
    // 2026-11-17：独立状态条精简为 footer 中栏的「已译 N 段」
    //
    // ⚠️ 2026-12-07（F-322 附带）：**不能**要求 footer 状态栏有文案。
    //
    //   本用例把 `popup.html` 当普通页面打开，`chrome.tabs.query({active:true,
    //   currentWindow:true})` 返回的就是这个 `chrome-extension://` 页，
    //   而 `resolveTab()`（popup/index.ts:1096-1100）按设计**过滤掉扩展页**
    //   ⇒ `currentTabId === null` ⇒ `loadPageStatus()` 直接 return
    //   ⇒ `#page-status-compact` 保持空。这是**正确行为**（扩展页不是翻译目标），
    //   不是缺陷。
    //
    //   ⇒ 改断言：`#page-status-compact` 节点存在（结构对齐原版 footer），
    //     且「不可翻译」的说明走的是主状态 `#status`（本场景下它确实有文案）。
    const compactExists = (await page.$('#page-status-compact')) !== null
    assert.equal(compactExists, true, 'footer 应有 #page-status-compact 节点')
    const mainStatus = await page.$eval('#status', (el) => (el.textContent ?? '').trim())
    assert.ok(
      mainStatus.length > 0,
      '主状态 #status 应有文案（扩展页场景下为「暂无权限翻译当前页面」）',
    )
    await page.close()
  })
})
