#!/usr/bin/env node
/**
 * 抓「原插件」的真实翻译网络流量。
 *
 * 目的（docs/HANDOFF.md §5.2 待办 1「收敛 U-003 措辞差异」）：
 * 搞清楚原版在网页翻译时**实际打的是哪个端点**、**一次请求带几段**。
 * 对比矩阵的措辞指标异常（google 组合 17%～96% 差异），
 * 怀疑是「原版侧没真正切到 Google」或「两端批组成不同」。
 *
 * 用法：
 *   node tools/capture-original-network.mjs --engine=google
 *   node tools/capture-original-network.mjs --engine=bing
 *   node tools/capture-original-network.mjs --side=ours --engine=google
 *
 * 输出：终端摘要 + `tests/comparison/results/network/<side>-<engine>.json`
 *
 * 实现要点：
 *   1. service worker 里 **打补丁 fetch** —— 原版可能在 SW 或 content script
 *      发起请求，两边都抓（页面侧用 puppeteer 的 request 事件）。
 *   2. 本地 HTTP 服务器提供**已知长度**的英文段落，
 *      便于从请求体反推「一次请求带几段」。
 */

import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ORIGINAL_PATH =
  '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0'
const OUR_PATH = join(root, 'dist')

/** 抓包要关注的 URL 片段。 */
const WATCH = ['translate', 'bing', 'microsofttranslator', 'immersivetranslate', '/v1/']

function parseArgs(argv) {
  const args = { side: 'original', engine: 'google', paragraphs: 40, url: '' }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'side') args.side = value
    else if (key === 'engine') args.engine = value
    else if (key === 'paragraphs') args.paragraphs = Number(value)
    else if (key === 'url') args.url = value
  }
  return args
}

/** 造一段长度可控的英文文本。 */
function makeText(index, length) {
  const words = [
    'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog', 'translation',
    'engine', 'batch', 'paragraph', 'context', 'window', 'browser', 'extension',
  ]
  let out = `Paragraph ${index}: `
  let i = 0
  while (out.length < length) {
    out += words[(index * 7 + i) % words.length] + ' '
    i += 1
  }
  return out.slice(0, length).trim()
}

/** 本地页面：N 个长度递增的段落。 */
function startServer(count) {
  const body = Array.from({ length: count }, (_, i) => {
    const len = 30 + ((i * 37) % 150)
    return `<p>${makeText(i + 1, len)}</p>`
  }).join('\n')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>capture</title></head><body><main>${body}</main></body></html>`
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(html)
  })
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolvePromise({ url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(r)) })
    })
  })
}

/** 在 service worker 里包一层 fetch，记录请求。 */
const PATCH_FETCH = `(() => {
  globalThis.__netlog = [];
  const SECRET = ['authorization', 'x-goog-api-key', 'api-key', 'ocp-apim-subscription-key', 'cookie'];
  const redact = (headers) => {
    if (!headers) return null;
    const out = {};
    for (const [k, v] of Object.entries(headers)) {
      out[k] = SECRET.includes(String(k).toLowerCase()) ? '<redacted>' : String(v).slice(0, 200);
    }
    return out;
  };
  const orig = globalThis.fetch;
  globalThis.fetch = async function (...args) {
    let entry = null;
    try {
      const input = args[0];
      const init = args[1] || {};
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      const method = init.method || (input && input.method) || 'GET';
      let body = init.body;
      if (body && typeof body !== 'string') body = String(body);
      entry = {
        url: String(url).slice(0, 500),
        method,
        body: typeof body === 'string' ? body.slice(0, 40000) : null,
        headers: redact(init.headers),
        t: Date.now(),
      };
      globalThis.__netlog.push(entry);
    } catch {}
    const response = await orig.apply(this, args);
    try {
      if (entry) {
        entry.status = response.status;
        const clone = response.clone();
        entry.response = (await clone.text()).slice(0, 8000);
      }
    } catch {}
    return response;
  };
  return true;
})()`

/** 统计一个请求体里带了几段（按原版的分隔符切）。 */
function countSegments(body, kind) {
  if (!body) return null
  try {
    if (kind === 'form') {
      const params = new URLSearchParams(body)
      return params.getAll('q').length
    }
    const parsed = JSON.parse(body)
    // [[texts, sl, tl], 'te_lib']
    const texts = Array.isArray(parsed?.[0]?.[0]) ? parsed[0][0] : null
    if (Array.isArray(texts)) return texts.length
    // AI 批量：字符串数组
    if (Array.isArray(parsed)) return parsed.length
  } catch {
    return null
  }
  return null
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const extensionPath = args.side === 'ours' ? OUR_PATH : ORIGINAL_PATH
  const server = await startServer(args.paragraphs)
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/microsoft-edge',
    headless: true,
    // 扩展重启后 worker 上下文会重建，evaluate 可能要等更久
    protocolTimeout: 120_000,
    args: [
      '--disable-dev-shm-usage',
      '--no-first-run',
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  })

  const pageRequests = []
  try {
    await new Promise((r) => setTimeout(r, 3000))
    const workerTarget = await browser.waitForTarget(
      (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
      { timeout: 30_000 },
    )
    let activeTarget = workerTarget
    let worker = await workerTarget.worker()
    if (!worker) throw new Error('拿不到 service worker')

    /**
     * 在 worker 里求值（带重试）。
     *
     * 扩展重启后旧 worker 上下文会被拆掉 → evaluate 直接抛超时；
     * 这里重试几次并重新取 worker。
     */
    const evalInWorker = async (fn, ...args) => {
      let lastError = null
      const extensionId = /chrome-extension:\/\/([a-p]{32})\//.exec(activeTarget.url())?.[1] ?? ''
      for (let i = 0; i < 20; i += 1) {
        // **逐个试，探活到能回话的那个为止**：
        // 扩展重启后旧 target 还在列表里但执行上下文已被拆掉 →
        // evaluate 抛「Execution context is not available in detached frame or worker」
        // （2026-11-03 实测：抓包工具因此整个失败）。
        const candidates = browser.targets().filter(
          (t) =>
            t.type() === 'service_worker' &&
            t.url().startsWith('chrome-extension://') &&
            (!extensionId || t.url().includes(extensionId)),
        )
        for (const target of candidates) {
          const w = await target.worker().catch(() => null)
          if (!w) continue
          const alive = await Promise.race([
            w.evaluate(() => 1 + 1).catch(() => undefined),
            new Promise((resolve) => setTimeout(() => resolve(undefined), 3000)),
          ])
          if (alive !== 2) continue
          activeTarget = target
          try {
            return await w.evaluate(fn, ...args)
          } catch (error) {
            lastError = error
          }
        }
        await new Promise((r) => setTimeout(r, 1000))
      }
      throw new Error(`service worker 求值失败：${lastError?.message ?? '未知'}`)
    }

    if (args.side === 'original') {
      await evalInWorker(async (engine) => {
        const all = await chrome.storage.local.get(null)
        const current = all.fullLocalUserConfig ?? {}
        await chrome.storage.local.set({
          fullLocalUserConfig: {
            ...current,
            translationService: engine,
            translationMode: 'dual',
            targetLanguage: 'zh-CN',
            translationPosition: 'after',
          },
        })
      }, args.engine)
      // 写完 storage 再**重启扩展**：原版 service worker 启动时把配置读进内存，
      // 只写 storage 不生效（实测：请求仍发往原版默认的 bing）。
      // 延迟重启：evaluate 里直接 reload 会把当前 worker 上下文拆掉 → 调用超时
      await evalInWorker(() => {
        setTimeout(() => chrome.runtime.reload(), 100)
      })
      // ⚠️ **等原版的「服务端配置」到达**（E-002）：
      // 原版 service worker 启动后会拉 `https://config.immersivetranslate.com/default_config.json`，
      // 用服务端的**站点规则**覆盖内置规则（服务端 803 条 vs 内置 801 条，285 条有差异）——
      // 规则决定**哪些元素被翻译**，不决定请求形态。
      // 等配置到达再触发翻译，抓到的才是原版的真实稳态行为。
      //
      // ⚠️ 2026-11-01 实测更正：**服务定义**（google/bing/deepl/openai/claude/gemini）
      // 服务端与内置**逐字段相同**，重启前后请求形态不变（Bing 始终 HTML 形态 + `<cN>` 标签）。
      await new Promise((resolve) => setTimeout(resolve, 45_000))
    } else {
      await evalInWorker(async (engine) => {
        await chrome.storage.local.set({
          immersiveTranslateConfig: {
            translationService: engine,
            translationMode: 'dual',
            targetLanguage: 'zh-CN',
            translationPosition: 'after',
          },
        })
      }, args.engine)
    }

    // 扩展重启后 service worker 会换新 → 等**新**的 target（旧的会先消失）
    if (args.side === 'original') {
      // puppeteer 25 的 Target 只有私有 `_targetId`
      const oldId = workerTarget._targetId
      let next = null
      for (let i = 0; i < 60; i += 1) {
        await new Promise((r) => setTimeout(r, 500))
        next =
          browser
            .targets()
            .find(
              (t) =>
                t.type() === 'service_worker' &&
                t.url().startsWith('chrome-extension://') &&
                t._targetId !== oldId,
            ) ?? null
        if (next) break
      }
      if (!next) {
        // 兜底：重启后 target id 可能没变 → 重新取当前的 target
        next =
          browser
            .targets()
            .find(
              (t) =>
                t.type() === 'service_worker' &&
                t.url().startsWith('chrome-extension://'),
            ) ?? null
        if (!next) throw new Error('扩展重启后没找到 service worker')
      }
      activeTarget = next
      // ⚠️ **重启后要叫醒 SW**：MV3 的 service worker 是懒启动的，
      // 重启后没人叫它就不醒 → target 列表里没有它 → 抓包直接失败
      // （2026-11-03 实测：连续两次失败在这里）。
      const extId = /chrome-extension:\/\/([a-p]{32})\//.exec(next.url())?.[1]
      if (extId) {
        for (const rel of ['options.html', 'popup.html', 'popup/index.html']) {
          const wake = await browser.newPage()
          try {
            await wake.goto(`chrome-extension://${extId}/${rel}`, {
              waitUntil: 'domcontentloaded',
              timeout: 10_000,
            })
          } catch {
            // 试下一个候选路径
          } finally {
            await wake.close().catch(() => undefined)
          }
          await new Promise((r) => setTimeout(r, 1200))
          if (browser.targets().some((t) => t.type() === 'service_worker' && t.url().includes(extId))) break
        }
      }
    }
    await evalInWorker(PATCH_FETCH)

    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900 })
    let logged = 0
    page.on('console', (message) => {
      if (logged++ > 20) return
      console.log('[page]', message.text().slice(0, 200))
    })
    page.on('request', (req) => {
      const url = req.url()
      if (!WATCH.some((w) => url.includes(w))) return
      let body = null
      try {
        body = req.postData()
      } catch {
        body = null
      }
      pageRequests.push({ url: url.slice(0, 500), method: req.method(), body: body?.slice(0, 40000) ?? null })
    })
    await page.goto(args.url || server.url, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 4000))

    // 触发翻译：原版用快捷键 Alt+W（开关），我方走 popup 消息
    if (args.side === 'original') {
      const fingerprint = () =>
        page.evaluate(() => {
          const sel = 'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary, pre'
          let hash = 0
          for (const el of document.querySelectorAll(sel)) {
            const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
            for (let i = 0; i < text.length; i += 1) {
              hash = (hash * 31 + text.charCodeAt(i)) | 0
            }
            hash = (hash * 31 + 10) | 0
          }
          return hash
        })
      const beforeText = await fingerprint()
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        await page.bringToFront()
        await page.keyboard.down('Alt')
        await page.keyboard.press('w')
        await page.keyboard.up('Alt')
        await new Promise((r) => setTimeout(r, 6000))
        const now = await page.evaluate(() => ({
          mode: document.documentElement.getAttribute('imt-state') ?? '',
          wrappers: document.querySelectorAll('.immersive-translate-target-wrapper').length,
        }))
        console.log(`[capture] 第 ${attempt} 次按 Alt+W：${JSON.stringify(now)}`)
        // `imt-state` 反映的是**配置里的模式**，不是「是否正在翻译」——
        // 用它判成功会误判 → 再按一次 → 把刚起来的翻译取消。
        if (now.mode === 'original') continue
        if (now.wrappers > 0) break
        if ((await fingerprint()) !== beforeText) break
      }
    } else {
      const popup = await browser.newPage()
      const extensionId = new URL(workerTarget.url()).host
      await popup.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: 'domcontentloaded' })
      const tabId = await evalInWorker(async (prefix) => {
        const tabs = await chrome.tabs.query({})
        return (
          tabs.find((t) => t.url?.startsWith(prefix))?.id ??
          tabs.find((t) => t.url?.startsWith('http://127.0.0.1'))?.id
        )
      }, args.url || 'http://127.0.0.1')
      await popup.evaluate(
        async (id) => chrome.runtime.sendMessage({ type: 'translate:page', payload: { tabId: id } }),
        tabId,
      )
      await popup.close()
    }

    // 等收敛
    for (let i = 0; i < 40; i += 1) {
      await new Promise((r) => setTimeout(r, 1000))
      const count = await page.evaluate(
        () => document.querySelectorAll('.immersive-translate-target-inner').length,
      )
      if (count > 0 && i > 8) break
    }

    const swLog = await evalInWorker(() => globalThis.__netlog ?? [])
    const translated = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-inner').length,
    )
    const effectiveConfig = await evalInWorker(async () => {
      const all = await chrome.storage.local.get(null)
      const user = all.fullLocalUserConfig ?? {}
      return {
        translationService: user.translationService ?? null,
        targetLanguage: user.targetLanguage ?? null,
        translationMode: user.translationMode ?? null,
        keys: Object.keys(user).join(','),
      }
    })

    const swCalls = swLog
      .filter((entry) => WATCH.some((w) => entry.url.includes(w)))
      .map((entry) => ({
        ...entry,
        segments: countSegments(entry.body, entry.body?.includes('q=') ? 'form' : 'json'),
        bodyLen: entry.body?.length ?? 0,
      }))
    const pageCalls = pageRequests.map((entry) => ({
      ...entry,
      segments: countSegments(entry.body, entry.body?.includes('q=') ? 'form' : 'json'),
      bodyLen: entry.body?.length ?? 0,
    }))

    const out = {
      side: args.side,
      engine: args.engine,
      capturedAt: new Date().toISOString(),
      paragraphs: args.paragraphs,
      translatedCount: translated,
      effectiveConfig,
      swCalls,
      pageCalls,
    }
    const outPath = join(root, 'tests', 'comparison', 'results', 'network', `${args.side}-${args.engine}.json`)
    await mkdir(dirname(outPath), { recursive: true })
    await writeFile(outPath, JSON.stringify(out, null, 2), 'utf8')

    console.log(`\n[捕获] 译文段落 ${translated} / ${args.paragraphs}`)
    console.log(`[捕获] service worker 请求 ${swCalls.length} 条，页面请求 ${pageCalls.length} 条`)
    for (const call of [...swCalls, ...pageCalls]) {
      console.log(
        `  · ${call.method} ${call.url.slice(0, 110)}  段数=${call.segments} 体长=${call.bodyLen}`,
      )
      if (call.body) console.log(`     body: ${call.body.slice(0, 300)}`)
    }
    console.log(`[捕获] 已写入 ${outPath}`)
  } finally {
    await browser.close().catch(() => undefined)
    await server.close()
  }
}

await main()
