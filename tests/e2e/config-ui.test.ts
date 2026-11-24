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
  return page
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

  it('options 页加载出 7 家内置提供商与模型目录', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14：编辑表单默认隐藏 ⇒ 先展开，再切到「第三方模型提供商」Tab
    await page.click('#svc-add')
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.waitForSelector('#pane-catalog.active')
    const providerCount = await page.$$eval('#b-provider option', (els) => els.length)
    assert.equal(providerCount, 7, 'SPEC §4.3 首批内置 7 家')
    const modelRows = await page.$$eval('#b-models tr', (els) => els.length)
    assert.ok(modelRows > 0, '应渲染默认模型清单')
    const envHint = await page.$eval('#b-env-hint', (el) => el.textContent ?? '')
    assert.match(envHint, /环境变量|已在本机保存/, '应给出密钥/环境变量提示')
    const assistantCount = await page.$$eval('#a-assistant option', (els) => els.length)
    assert.ok(assistantCount >= 20, 'AI 专家下拉应含原版预设')
    await page.close()
  })

  it('自定义提供商能创建，且刷新后仍然存在', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14 方案 §1.3：编辑表单默认隐藏 ⇒ 先点「+ 添加模型提供商」进入第二态
    await page.click('#svc-add')
    await page.waitForSelector('#pane-custom.active')

    await page.type('#c-id', 'acme-gateway')
    await page.type('#c-name', 'Acme')
    await page.type('#c-url', 'https://gateway.example/v1')
    await page.click('#c-submit')

    // 等待列表出现（创建成功）
    await page.waitForFunction(() => document.querySelectorAll('#c-rows tr').length === 1, {
      timeout: 10_000,
    })
    const errorText = await page.$eval('#c-error', (el) => el.textContent ?? '')
    assert.equal(errorText.trim(), '', `不应报错：${errorText}`)
    const createdId = await page.$eval('#c-rows tr td', (el) => el.textContent ?? '')
    assert.equal(createdId, 'acme-gateway')

    // **关键**：刷新页面，验证配置确实落盘（旧实现只存内存）
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelectorAll('#c-rows tr').length === 1, {
      timeout: 10_000,
    })
    const reloadedId = await page.$eval('#c-rows tr td', (el) => el.textContent ?? '')
    assert.equal(reloadedId, 'acme-gateway', '刷新后自定义提供商应仍在')
    await page.close()
  })

  it('自定义提供商可编辑与删除', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    await page.click('#svc-add')
    await page.waitForSelector('#pane-custom.active')
    await page.click('.tab[data-panel="pane-custom"]')
    await page.waitForSelector('#pane-custom.active')

    // 编辑
    await page.click('#c-rows tr button:not(.danger)')
    await page.waitForFunction(
      () =>
        (document.getElementById('c-submit') as HTMLButtonElement | null)?.textContent ===
        '保存修改',
      { timeout: 5_000 },
    )
    await page.$eval('#c-name', (el) => ((el as HTMLInputElement).value = 'Acme V2'))
    await page.click('#c-submit')
    await page.waitForFunction(
      () =>
        (document.getElementById('c-status') as HTMLElement | null)?.textContent?.includes(
          '已保存',
        ),
      { timeout: 10_000 },
    )

    // 删除（2026-11-17：入口已移到「翻译服务」服务行，自定义表格不再重复）
    await page.$$eval('#svc-list button.danger', (bs) => {
      const target = bs.find((b) => (b.getAttribute('aria-label') ?? '').includes('删除此提供商'))
      ;(target as HTMLButtonElement | undefined)?.click()
    })
    await page.waitForFunction(() => document.querySelectorAll('#c-rows tr').length === 0, {
      timeout: 10_000,
    })
    await page.close()
  })

  it('AI 通用设置可保存并在刷新后读回（2026-11-14：随模型配置 · 服务级）', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // AI 通用设置随模型配置 ⇒ 在编辑表单里（默认隐藏，先展开）
    await page.click('#svc-add')
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.waitForSelector('#pane-catalog.active')
    await page.$eval('#a-rate', (el) => ((el as HTMLInputElement).value = '3.2'))
    await page.click('#a-rich')
    await page.$eval('#a-batch-size', (el) => ((el as HTMLInputElement).value = '12'))
    await page.click('#a-save')
    await page.waitForFunction(
      () => (document.getElementById('a-status') as HTMLElement | null)?.textContent === '已保存',
      { timeout: 10_000 },
    )
    await page.reload({ waitUntil: 'domcontentloaded' })
    // 刷新后编辑态收起 ⇒ 先展开再回读
    await page.waitForSelector('#svc-add', { timeout: 10_000 })
    await page.click('#svc-add')
    await page.click('.tab[data-panel="pane-catalog"]')
    await page.waitForFunction(
      () =>
        ((document.getElementById('a-system') as HTMLTextAreaElement | null)?.value.length ?? 0) >
        0,
      { timeout: 10_000 },
    )
    const rate = await page.$eval('#a-rate', (el) => (el as HTMLInputElement).value)
    const rich = await page.$eval('#a-rich', (el) => (el as HTMLInputElement).checked)
    const size = await page.$eval('#a-batch-size', (el) => (el as HTMLInputElement).value)
    assert.ok(Math.abs(Number(rate) - 3.2) < 0.2, `每秒请求数应回读 3.2，实际 ${rate}`)
    assert.equal(rich, true)
    assert.equal(size, '12')
    await page.close()
  })

  it('翻译偏好：主题 / 术语库 / 语言对 / 站点规则可保存与查询', async () => {
    const page = await openExtensionPage('options.html', '#p-theme option')
    const themeCount = await page.$$eval('#p-theme option', (els) => els.length)
    assert.ok(themeCount >= 12, '主题下拉应包含 inject.css 定义的全部主题')

    await page.select('#p-theme', 'underline')
    await page.click('#p-terms-enable')
    await page.click('#p-terms-add')
    await page.type('.t-k', 'Transformer')
    await page.type('.t-v', '变换器')
    await page.$eval('#p-pairs', (el) => ((el as HTMLTextAreaElement).value = 'en:zh-CN'))
    await page.click('#p-save')
    await page.waitForFunction(
      () => (document.getElementById('p-status') as HTMLElement | null)?.textContent === '已保存',
      { timeout: 10_000 },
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

    // rule:match 不再是空数组 stub：应返回内置规则总数
    await page.click('#p-rule-query')
    await page.waitForFunction(
      () =>
        (document.getElementById('p-rule-info') as HTMLElement | null)?.textContent?.includes(
          '规则共',
        ) ?? false,
      { timeout: 10_000 },
    )
    const info = await page.$eval('#p-rule-info', (el) => el.textContent ?? '')
    assert.match(info, /规则共 801 条/, `规则总数应为 801，实际：${info}`)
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
    await page.waitForFunction(
      () =>
        (
          document.getElementById('page-status-compact') as HTMLElement | null
        )?.textContent?.includes('段'),
      { timeout: 10_000 },
    )
    const status = await page.$eval('#page-status-compact', (el) => el.textContent ?? '')
    assert.match(status, /已译/, '应显示页面翻译状态')
    await page.close()
  })
})
