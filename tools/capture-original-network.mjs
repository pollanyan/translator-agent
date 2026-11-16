#!/usr/bin/env node
/**
 * 抓「原插件」的真实翻译网络流量。
 *
 * 目的（docs/process/HANDOFF.md §5.2 待办 1「收敛 U-003 措辞差异」）：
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
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/**
 * 原版插件路径：优先 `ORIGINAL_PLUGIN_PATH`，否则 macOS 的 CRX 解包目录，
 * 再退回旧的 Linux 安装目录（保持历史行为）。
 */
const ORIGINAL_PATH =
  process.env.ORIGINAL_PLUGIN_PATH ??
  [
    join(homedir(), 'translator-agent-original-plugin'),
    '/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0',
  ].find((path) => existsSync(path))
// `OUR_EXTENSION_PATH` 指向 `BUILD_OUT_DIR` 产出的独立扩展目录，用于
// 采集长任务期间的离线 A/B；默认仍是主 `dist/`。
const OUR_PATH = process.env.OUR_EXTENSION_PATH ?? join(root, 'dist')

/** 浏览器路径：macOS / Linux 都支持，可用 `EDGE_PATH` 覆盖。 */
const EDGE_PATH =
  process.env.EDGE_PATH ??
  [
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/microsoft-edge',
  ].find((path) => existsSync(path)) ??
  '/usr/bin/microsoft-edge'

/** 抓包要关注的 URL 片段。 */
const WATCH = ['translate', 'bing', 'microsofttranslator', 'immersivetranslate', '/v1/']

function parseArgs(argv) {
  const args = {
    side: 'original',
    engine: 'google',
    paragraphs: 40,
    url: '',
    offline: false,
    page: 'default',
    /**
     * 翻译收敛后**向下滚动多少屏**再抓一次增量请求（2026-11-16 加）。
     *
     * 背景：原版有**视口门禁**（`W9()` 延迟渲染），只渲染「视口 + N 屏」内的
     * 段落 ⇒ 页面首屏之外的内容**不发请求**、抓包里看不到。
     * 实测：`--page=p3snapshot` 原版 `translatedCount = 0`（P3 快照过大，
     * 信息框/侧栏都在首屏之外）；`--page=p2snapshot` 只抓到 105 段导航区，
     * **维基信息框的表格段（正是 D-025 的差异样本）根本不在请求里**。
     *
     * ⇒ 滚动后原版的延迟渲染会补翻 ⇒ 能拿到差异样本的真实请求体。
     */
    scroll: 0,
  }
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    if (key === 'side') args.side = value
    else if (key === 'engine') args.engine = value
    else if (key === 'paragraphs') args.paragraphs = Number(value)
    else if (key === 'url') args.url = value
    else if (key === 'page') args.page = value
    else if (key === 'offline') args.offline = true
    else if (key === 'scroll') args.scroll = Number(value)
  }
  return args
}

/** 造一段长度可控的英文文本。 */
function makeText(index, length) {
  const words = [
    'the',
    'quick',
    'brown',
    'fox',
    'jumps',
    'over',
    'lazy',
    'dog',
    'translation',
    'engine',
    'batch',
    'paragraph',
    'context',
    'window',
    'browser',
    'extension',
  ]
  let out = `Paragraph ${index}: `
  let i = 0
  while (out.length < length) {
    out += words[(index * 7 + i) % words.length] + ' '
    i += 1
  }
  return out.slice(0, length).trim()
}

/**
 * 本地页面：N 个长度递增的纯文本段落 + 一组**结构化探针段落**。
 *
 * 结构化段落是 D-026 / D-021 / U-007 的取证靶子：
 *  - 维基式 `<sup class="reference"><a>[1]</a></sup>`（保留原文 → token 前后空格）
 *  - 括号 `(VRS)` 与行内 `<a>`（F-029 里另一种空白差异）
 *  - 标题里的 `¶` headerlink 锚点（D-021）
 *  - `<td>` 里的短 URL / `PHP`（U-007）
 *  - `<header>` / `<nav>` / `<footer>`（多译集中在页面首尾）
 *
 * ⚠️ 两侧必须用**完全相同**的页面，否则请求体不可比。
 */
/**
 * U-007 定案探针（第二十六轮，2026-11-08）。
 *
 * 两个观测面此前给出相反结论：
 *  - 第十八轮（请求体）：`<td>纯文本 URL</td>` 不进引擎 ⇒ 我方便新增了
 *    `scanner.ts::isBareLinkParagraph()`，在**扫描级**整段删除。
 *  - 第二十五轮（P2 快照 DOM）：原版对 10 条 `<a class="external free">`
 *    包裹的 URL 产生了等值译文元素 ⇒ 我方 P2 漏译 10/197 = 5.1%。
 *
 * 本页把三种形态放在**同一个 `<table>`** 里，一次翻译同时看：
 *   ① 请求体里有没有该 URL（`__netlog`）
 *   ② 该行 DOM 里有没有译文元素（wrapper / inner）
 * 形态 ③ 逐字复刻 P2.html 的
 *   `<td><span><span><a rel="mw:ExtLink" class="external free">URL</a></span></span>
 *    <span typeof="mw:Entity">&nbsp;</span><span class="mw-valign-baseline noviewer" …>`
 *
 * 用法：NO_SANDBOX=1 node tools/capture-original-network.mjs \
 *         --side=original --engine=bing --offline --page=u007
 *       （再用 --side=ours 跑一遍做对照）
 */
const U007_URLS = Object.freeze({
  plain: 'https://example.com/plain-alpha',
  anchor: 'https://example.com/anchor-beta',
  anchorWithImage: 'https://example.com/anchor-gamma',
  control: 'JavaScript',
})
const U007_IMG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg=='

function u007Html(count) {
  const plain = Array.from(
    { length: count },
    (_, i) => `<p>${makeText(i + 1, 40 + ((i * 37) % 110))}</p>`,
  ).join('\n')
  const anchor = (url) => `<a rel="mw:ExtLink" href="${url}" class="external free">${url}</a>`
  const editImage = `<span class="mw-valign-baseline noviewer" typeof="mw:File"><a href="#"><img src="${U007_IMG}" width="12" height="12" alt="Edit" class="mw-file-element"></a></span>`
  const table = `<table id="u007-probe"><tbody>
<tr><th scope="row">Plain text URL</th><td data-u007="plain">${U007_URLS.plain}</td></tr>
<tr><th scope="row">Anchor URL</th><td data-u007="anchor">${anchor(U007_URLS.anchor)}</td></tr>
<tr><th scope="row">Anchor plus image</th><td data-u007="anchorWithImage"><span><span>${anchor(U007_URLS.anchorWithImage)}</span></span><span typeof="mw:Entity">&nbsp;</span>${editImage}</td></tr>
<tr><th scope="row">Control</th><td data-u007="control">${U007_URLS.control}</td></tr>
</tbody></table>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>U-007 request-body vs DOM probe</title></head><body>
<main><h1>Bare URL probe</h1>${table}
${plain.slice(0, Math.floor(plain.length / 2))}
<p>Translation studies examines how meaning moves between languages, with enough ordinary words to be translated by the extension.</p>
${plain.slice(Math.floor(plain.length / 2))}
</main></body></html>`
}

function startServer(count, pageKind = 'default') {
  // 第三十轮：把 `--snapshot` 用的固定 DOM（`tests/comparison/snapshots/P<n>.html`）
  // 原样喂给双侧，配合 `--offline` 只录请求体。用来回答「原版到底有没有把
  // 那些多译段落发给引擎」——比实时页面稳定，也不会受 F-034 页面不对称干扰。
  // 用法：--page=p4snapshot（也支持 p1/p2/p3）。
  const snapshotMatch = /^p([1-4])snapshot$/.exec(pageKind)
  if (snapshotMatch) {
    const snapshotPath = join(root, 'tests', 'comparison', 'snapshots', `P${snapshotMatch[1]}.html`)
    const html = readFileSync(snapshotPath, 'utf8')
    const server = createServer((_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(html)
    })
    return new Promise((resolvePromise) => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address()
        resolvePromise({
          url: `http://127.0.0.1:${port}/`,
          close: () => new Promise((r) => server.close(r)),
        })
      })
    })
  }
  if (pageKind === 'u007') {
    const html = u007Html(count)
    const server = createServer((_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(html)
    })
    return new Promise((resolvePromise) => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address()
        resolvePromise({
          url: `http://127.0.0.1:${port}/`,
          close: () => new Promise((r) => server.close(r)),
        })
      })
    })
  }
  const plain = Array.from({ length: count }, (_, i) => {
    const len = 30 + ((i * 37) % 150)
    return `<p>${makeText(i + 1, len)}</p>`
  })
  const probes = [
    '<h2 id="numbers">3.1. Numbers<a class="headerlink" href="#numbers" title="Permalink">&#182;</a></h2>',
    '<p>Translation conveys the meaning of a source-language text by means of an equivalent target-language text.<sup class="reference"><a href="#cite_note-1">[1]</a></sup>English terminology distinguishes this from interpreting.</p>',
    '<p>Video relay service (VRS) is an assistive telecommunication service that allows deaf people to communicate over the telephone.<sup class="reference"><a href="#cite_note-2">[2]</a></sup>See also this <a href="/glossary">glossary entry</a> for details.</p>',
    '<p>The <code>buildRichHtml</code> helper turns inline markup into numbered tags, and the engine returns them <sup class="reference"><a href="#cite_note-3">[3]</a></sup> in the translated string.</p>',
    '<table><thead><tr><th>Language</th><th>Reference</th></tr></thead><tbody><tr><td>PHP</td><td>https://example.com/docs/a</td></tr><tr><td>JavaScript</td><td>https://example.com/docs/b</td></tr></tbody></table>',
    '<p>Translation studies includes the analysis of reference marks [1] and citation markers that appear immediately after punctuation.</p>',
    // —— F-033：see-also / 短链接排除机制探针（2026-11-07）——
    // 真实 P4（en.wikipedia/wiki/Translation）上，原版**看到了**这批
    // `<section><div><ul><li><a>` 短链接（visible=1）却**不成段**
    // （paragraphs=0），我们逐条照译 ⇒ 稳定多译。整页 `body` 口径下
    // `excludeSelectorsRegexes` 按 Si() 会清空，机制不明，用差分探针定案。
    // 每条文本唯一、长度可控，便于从请求体里逐条定位。
    '<section id="see-also-probe"><h2>See also probe</h2><div class="div-col"><ul>' +
      '<li><a href="/s1">Diglossia</a></li>' +
      '<li><a href="/s2">Dummy pronoun</a></li>' +
      '<li><a href="/s3">Equivalence of translation studies</a></li>' +
      '<li><a href="/s4">A considerably longer see also link label that exceeds fifty characters in total length for the threshold experiment</a></li>' +
      '</ul></div></section>',
    '<div class="breadcrumbs"><a href="/b1">Home breadcrumb crumb</a></div>',
    '<nav class="probe-nav"><a href="/n1">Navigation short link label</a></nav>',
    '<p><a href="/p1">A standalone anchor with enough words to translate properly</a></p>',
    // —— 第二十轮：原版 `F()` 给可见 <img> 写 width/height 的取证靶子 ——
    // `content_main.js` @2243500：
    //   j.nodeName==="IMG" && G>0 && Y>0 && g!==!1 &&
    //     (j.setAttribute("width",G), j.setAttribute("height",Y))
    // `g` = filterRule.isModifyImage，默认配置里**不存在**（undefined !== false ⇒ 生效）。
    // `<img>` 属 stayOriginalTags ⇒ 富文本 token 用 outerHTML ⇒ 属性差异会进请求体。
    // 旧探针页没有图片，所以 33/33 逐字符一致覆盖不到这条；真实 P4 满页图片。
    '<p>An inline illustration <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==" style="width:80px;height:40px" alt="figure"> appears inside this sentence about translation studies and terminology.</p>',
    // —— 第二十轮：`Tce()` REJECT 切段取证靶子 ——
    // 原版 TreeWalker 回调（content_main.js @2241300 附近）：
    //   z===FILTER_ACCEPT ? mark : Tce(j,z,n) && v()
    // `Tce` @2234257：被 REJECT + 元素 + childNodes[0].childNodes.length>=1 + al() 块级
    // ⇒ 先 v() 输出当前累积段落并清空。
    // `.notranslate` 在两侧 additionalExcludeSelectors 里 ⇒ 该块被排除。
    // 预期：原版把「Before / After」切成两段；若本项目合成一段即为分段差异。
    '<div id="tce-probe">Before the excluded nested block there is ordinary prose. <div class="notranslate"><div><span>excluded nested content that must not be translated</span></div></div> After the excluded nested block the ordinary prose continues here.</div>',
  ]
  const body = [
    ...plain.slice(0, Math.ceil(count / 2)),
    ...probes,
    ...plain.slice(Math.ceil(count / 2)),
  ].join('\n')
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>request-body probe</title></head><body>' +
    '<header><nav><a href="/">Home</a> <a href="/docs">Documentation</a> <a href="/about">About</a></nav></header>' +
    `<main id="content">${body}</main>` +
    '<footer><p>Copyright 2026 Example Foundation. All rights reserved and licensed terms apply.</p><nav><a href="/privacy">Privacy</a> <a href="/terms">Terms</a></nav></footer>' +
    '</body></html>'
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(html)
  })
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolvePromise({
        url: `http://127.0.0.1:${port}/`,
        close: () => new Promise((r) => server.close(r)),
      })
    })
  })
}

/**
 * 在 service worker 里包一层 fetch，记录请求。
 *
 * `--offline` 时不真发网络：直接返回条数匹配的假译文，只把**请求体**录下来。
 * 这样两侧在同一页面、同一时刻的请求体可以逐字符比对，不受引擎限流 /
 * 覆盖度波动（F-030）影响。
 */
const PATCH_FETCH = (offline, strictEndpoint = false) => `(() => {
  const OFFLINE = ${offline ? 'true' : 'false'};
  const STRICT_ENDPOINT = ${strictEndpoint ? 'true' : 'false'};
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
    // url / init 必须定义在 try 之外：offline 分支也要用，
    // 放 try 内会因为块级作用域报 url is not defined（实测原版抓包失败）。
    const rawInput = args[0];
    const rawInit = args[1] || {};
    const rawUrl = typeof rawInput === 'string' ? rawInput : (rawInput && rawInput.url) || String(rawInput);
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
    let response;
    // 只替换翻译端点；配置 / 遥测等请求仍走真实 fetch，避免改变原版启动行为。
    //
    // ⚠️ **第三十五轮**：默认正则（translate|bing|microsofttranslator）会误命中
    // lang-detect.immersivetranslate.com/api/predict/batch（域名含 translate），
    // 把语言检测响应也换成假译文 ⇒ 离线模式下 Tt() 的 background 候选失真，
    // 20/6/10 这类分批 golden 是「检测器被 mock」口径下的产物。
    // OFFLINE_STRICT_ENDPOINT=1 改用精确的翻译端点白名单，让 lang-detect
    // 走真实网络，用于单独对照；默认保持旧行为，既有离线基线仍可比。
    const shouldMock = STRICT_ENDPOINT
      ? /\\/translatetext|translate_a|translate[.]googleapis|microsofttranslator/i.test(String(rawUrl))
      : /translate|bing|microsofttranslator/i.test(String(rawUrl));
    if (OFFLINE && shouldMock) {
      let count = 1;
      try {
        const q = new URLSearchParams(String(rawInit.body || '')).getAll('q');
        if (q.length) count = q.length;
      } catch {}
      if (count === 1) {
        try {
          const parsed = JSON.parse(String(rawInit.body || 'null'));
          if (Array.isArray(parsed)) {
            count = Array.isArray(parsed[0]) && Array.isArray(parsed[0][0]) ? parsed[0][0].length : parsed.length;
          }
        } catch {}
      }
      const isBing = /edge[.]microsoft[.]com|bing/i.test(String(rawUrl));
      const payload = isBing
        ? Array.from({ length: count }, () => ({ translations: [{ text: '译文内容' }] }))
        : { data: [Array.from({ length: count }, () => ['译文内容', 'source', null, null, 1])] };
      response = new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } else {
      response = await orig.apply(this, args);
    }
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
  const server = await startServer(args.paragraphs, args.page)
  const browser = await puppeteer.launch({
    executablePath: EDGE_PATH,
    headless: true,
    // 扩展重启后 worker 上下文会重建，evaluate 可能要等更久
    protocolTimeout: 120_000,
    args: [
      '--disable-dev-shm-usage',
      '--no-first-run',
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      // 本机 macOS 的 Chrome sandbox 初始化失败（HANDOFF 已登记），
      // 取证工具默认按 NO_SANDBOX=1 运行；Linux CI 可不带此变量。
      ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    ],
  })

  const pageRequests = []
  try {
    await new Promise((r) => setTimeout(r, 3000))
    // MV3 的 SW 是懒启动的：先打开本地页让 content script 注入并把 SW 叫醒，
    // 否则 waitForTarget 在 30s 后超时（实测 macOS ours 侧必现）。
    const wake = await browser.newPage()
    await wake.goto(server.url, { waitUntil: 'domcontentloaded', timeout: 15_000 }).catch(() => {})
    await wake.close().catch(() => undefined)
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
        const candidates = browser
          .targets()
          .filter(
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
        // ⚠️ **必须清缓存**（2026-11-07 修）：探针页每次都用
        // `http://127.0.0.1:<随机端口>/`，origin 相同；原版按 origin 记
        // 「已翻译 URL / 段落缓存」，第二次抓包会直接渲染缓存、不发请求
        // ⇒ 表现为 `wrappers:36` 却 0 条翻译请求（偶发 0 段）。
        // 与 tests/comparison/collect.ts 的清法同口径：删所有 cache 键。
        const cacheKeys = Object.keys(all).filter((key) =>
          /cache|Cache|translatedUrl|TranslatedUrl/i.test(key),
        )
        if (cacheKeys.length) await chrome.storage.local.remove(cacheKeys)
        console.log(`[capture] 已清原版缓存键 ${cacheKeys.length} 个`)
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
      // 离线抓包不需要等服务端配置生效（不依赖它的规则）
      await new Promise((resolve) => setTimeout(resolve, args.offline ? 3_000 : 45_000))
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
      // ⚠️ **必须重启扩展**（2026-11-07 修）：只写 storage 时 background 内存里
      // 仍是默认服务，实测 `--engine=google` 抓 ours 侧却发往
      // `edge.microsoft.com/translate/translatetext`（Bing），而原版发往
      // `translate-pa.googleapis.com/v1/translateHtml` ⇒ 两侧引擎不同，
      // 请求体形态（`id=N` vs `<cN>`）不可比，结论全部失真。
      // 与 tests/comparison/collect.ts 的 configureOurs 同口径。
      await evalInWorker(() => {
        setTimeout(() => chrome.runtime.reload(), 100)
      })
      await new Promise((resolve) => setTimeout(resolve, 3000))
    }

    // 扩展重启后 service worker 会换新 → 等**新**的 target（旧的会先消失）
    // 两侧都会 reload（原版写 fullLocalUserConfig、ours 写 immersiveTranslateConfig），
    // 因此这段统一执行，不再只对原版侧生效。
    {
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
              (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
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
          if (
            browser.targets().some((t) => t.type() === 'service_worker' && t.url().includes(extId))
          )
            break
        }
      }
    }
    await evalInWorker(PATCH_FETCH(args.offline, process.env.OFFLINE_STRICT_ENDPOINT === '1'))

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
      pageRequests.push({
        url: url.slice(0, 500),
        method: req.method(),
        body: body?.slice(0, 40000) ?? null,
      })
    })
    // ⚠️ **每次给本地探针页一个唯一 URL**（2026-11-07 修）：原版按 URL/origin
    // 缓存段落译文，连续多次抓包会命中缓存 ⇒ 渲染出 wrapper 却不发请求
    // （实测 wrappers:36 但 0 条翻译请求）。加 nonce 绕开；服务器对所有
    // 路径返回同一份 HTML，两侧页面内容仍完全一致，请求体可比。
    const probeUrl =
      args.url || `${server.url}?nonce=${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    await page.goto(probeUrl, { waitUntil: 'domcontentloaded' })
    await new Promise((r) => setTimeout(r, 4000))

    // 触发翻译：原版用快捷键 Alt+W（开关），我方走 popup 消息
    if (args.side === 'original') {
      const fingerprint = () =>
        page.evaluate(() => {
          const sel =
            'p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, summary, pre'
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
      await popup.goto(`chrome-extension://${extensionId}/popup.html`, {
        waitUntil: 'domcontentloaded',
      })
      const tabId = await evalInWorker(async (prefix) => {
        const tabs = await chrome.tabs.query({})
        return (
          tabs.find((t) => t.url?.startsWith(prefix))?.id ??
          tabs.find((t) => t.url?.startsWith('http://127.0.0.1'))?.id
        )
      }, args.url || 'http://127.0.0.1')
      await popup.evaluate(
        async (id) =>
          chrome.runtime.sendMessage({ type: 'translate:page', payload: { tabId: id } }),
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

    // ⚠️ **滚动补翻**（2026-11-16 加）：原版的视口门禁只渲染「视口 + N 屏」，
    // 首屏之外的段落**不发请求** ⇒ 抓包里看不到 D-025 的差异样本
    // （维基信息框的 `<td>`、MDN 侧栏）。滚动会触发原版的延迟渲染补翻。
    // 滚动后的**增量请求**会被同一个 SW fetch 补丁录进 `__netlog` ⇒
    // 一次抓包就能同时拿到首屏与深层内容。
    if (args.scroll > 0) {
      for (let s = 1; s <= args.scroll; s += 1) {
        await page.evaluate(() => {
          window.scrollBy(0, window.innerHeight)
        })
        // 等原版把新进入视口的段落翻完（它有延迟渲染 + 请求队列）
        await new Promise((r) => setTimeout(r, 4000))
        const state = await page.evaluate(() => ({
          y: Math.round(window.scrollY),
          inner: document.querySelectorAll('.immersive-translate-target-inner').length,
        }))
        console.log(`[capture] 滚动第 ${s} 屏：${JSON.stringify(state)}`)
      }
      // 最后一屏再等收敛
      for (let i = 0; i < 20; i += 1) {
        await new Promise((r) => setTimeout(r, 1000))
        await page.evaluate(
          () => document.querySelectorAll('.immersive-translate-target-inner').length,
        )
        if (i > 5) break
      }
    }

    const swLog = await evalInWorker(() => globalThis.__netlog ?? [])
    const translated = await page.evaluate(
      () => document.querySelectorAll('.immersive-translate-target-inner').length,
    )
    /** DOM 观测面：每种 URL 形态那一行到底有没有译文元素。 */
    /** 第三十轮：固定快照页的「标记 / 渲染 / 可见性」三态取证。 */
    const snapshotDom = args.page.endsWith('snapshot')
      ? await page.evaluate(() => {
          const refSpans = Array.from(
            document.querySelectorAll(
              'span.mw-reference-text, span.reference-text, ol.references cite',
            ),
          )
          const wrappers = document.querySelectorAll('.immersive-translate-target-wrapper')
          const marked = document.querySelectorAll('[data-imt-p]')
          const inspect = (el) => {
            const r = el.getBoundingClientRect()
            const cs = getComputedStyle(el)
            return {
              display: cs.display,
              visibility: cs.visibility,
              contentVisibility: cs.contentVisibility,
              width: Math.round(r.width),
              height: Math.round(r.height),
            }
          }
          const stat = (list) => ({
            total: list.length,
            marked: list.filter((el) => el.hasAttribute('data-imt-p')).length,
            withWrapper: list.filter((el) =>
              el.querySelector('.immersive-translate-target-wrapper'),
            ).length,
            ancestorWrapper: list.filter((el) => el.closest('.immersive-translate-target-wrapper'))
              .length,
            visible: list.filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width > 0 && r.height > 0
            }).length,
          })
          const failed = Array.from(
            document.querySelectorAll('[data-imt_insert_failed_reason]'),
          ).reduce((acc, el) => {
            const k = el.getAttribute('data-imt_insert_failed_reason') || 'unknown'
            acc[k] = (acc[k] || 0) + 1
            return acc
          }, {})
          return {
            imtState: document.documentElement?.getAttribute('imt-state') ?? '',
            wrapperTotal: wrappers.length,
            markedTotal: marked.length,
            refs: stat(refSpans),
            refSamples: refSpans.slice(0, 4).map((el) => ({
              text: (el.innerText || '').trim().slice(0, 70),
              marked: el.hasAttribute('data-imt-p'),
              hasWrapper: Boolean(el.querySelector('.immersive-translate-target-wrapper')),
              box: inspect(el),
            })),
            failedReasons: failed,
            failedTotal: Object.values(failed).reduce((a, b) => a + b, 0),
          }
        })
      : null
    const probeDom =
      args.page === 'u007'
        ? await page.evaluate((urls) => {
            const rows = Array.from(document.querySelectorAll('[data-u007]'))
            return {
              mode: document.documentElement?.getAttribute('imt-state') ?? null,
              innerTotal: document.querySelectorAll('.immersive-translate-target-inner').length,
              wrapperTotal: document.querySelectorAll('.immersive-translate-target-wrapper').length,
              rows: rows.map((td) => {
                const key = td.getAttribute('data-u007') ?? ''
                const tr = td.closest('tr')
                const text = td.innerText || ''
                const needle = urls[key] ?? ''
                return {
                  key,
                  text: text.slice(0, 180),
                  textOccurrences: needle ? text.split(needle).length - 1 : 0,
                  tdInner: td.querySelectorAll('.immersive-translate-target-inner').length,
                  tdWrapper: td.querySelectorAll('.immersive-translate-target-wrapper').length,
                  trInner: tr?.querySelectorAll('.immersive-translate-target-inner').length ?? 0,
                  trWrapper:
                    tr?.querySelectorAll('.immersive-translate-target-wrapper').length ?? 0,
                  trImtMarks: (tr?.outerHTML.match(/immersive-translate/g) ?? []).length,
                  tdHtml: td.outerHTML.slice(0, 1200),
                }
              }),
            }
          }, U007_URLS)
        : null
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

    /** 请求体观测面：该 URL 有没有被送进翻译引擎（第十八轮的口径）。 */
    const allBodies = [...swCalls, ...pageCalls].map((call) => call.body ?? '').join('\n')
    const probeRequests =
      args.page === 'u007'
        ? Object.fromEntries(
            Object.entries(U007_URLS).map(([key, value]) => [
              key,
              {
                value,
                inRequestBodies: allBodies.includes(value),
                occurrences: allBodies.split(value).length - 1,
              },
            ]),
          )
        : null

    // 取证：插桩版原版把 `a2()` 的 article/nonArticle 分组结果写到
    // `documentElement` 属性上（未插桩的扩展没有该属性 ⇒ null）。
    // 用来定案「请求分批 20/6/10 是否由 `ctx.bodyNode.contains()` 分组产生」，
    // 不再靠反推。常规采集不受影响。
    const a2Trace = await page
      .evaluate(() => {
        const raw = document.documentElement?.getAttribute('data-imt-a2-trace')
        if (!raw) return null
        try {
          return JSON.parse(raw)
        } catch {
          return { parseError: raw.slice(0, 500) }
        }
      })
      .catch(() => null)
    // 同理：累积每次 `o2()` 的段落数与 `inArticleContext`，用来区分
    // 「一次 a2 分两组」与「多次 flush / 分批发请求」。
    const o2Trace = await page
      .evaluate(() => {
        const raw = document.documentElement?.getAttribute('data-imt-o2-trace')
        if (!raw) return null
        try {
          return JSON.parse(raw)
        } catch {
          return [{ parseError: raw.slice(0, 500) }]
        }
      })
      .catch(() => null)
    // 插桩版原版在 `oQe()` 里累积每段的
    // `languageByLocal` / `languageByClient` / `from`，用来定案
    // `Y$()` 按 `${from}->${to}` 分组时的真实分组键。
    const langTrace = await page
      .evaluate(() => {
        const raw = document.documentElement?.getAttribute('data-imt-lang-trace')
        if (!raw) return null
        try {
          return JSON.parse(raw)
        } catch {
          return [{ parseError: raw.slice(0, 500) }]
        }
      })
      .catch(() => null)
    // 第三十五轮：插桩版原版在 `tNe()` @1323847 里累积每次语言投票的
    // 候选数组 / strict / 清洗后文本长度 / 计票 / 结果，用来差分复刻
    // `Tt()` 的逐段语言判定（分批 20/6/10 与 P4-C2 措辞的共同上游）。
    const tneTrace = await page
      .evaluate(() => {
        const raw = document.documentElement?.getAttribute('data-imt-tne-trace')
        if (!raw) return null
        try {
          return JSON.parse(raw)
        } catch {
          return [{ parseError: raw.slice(0, 500) }]
        }
      })
      .catch(() => null)
    // 第三十五轮：`Mb()` 在服务层（SW）执行，document 不可用 ⇒
    // 优先从 worker 全局读插桩数组，DOM 属性作 content-script 侧兜底。
    // 记录第三个参数 isRichTranslate，用来定案「中英空格走哪条分支」。
    const mbTraceWorker = await evalInWorker(() => globalThis.__imtMbTrace ?? null).catch(
      () => null,
    )
    const mbTrace =
      mbTraceWorker ??
      (await page
        .evaluate(() => {
          const raw = document.documentElement?.getAttribute('data-imt-mb-trace')
          if (!raw) return null
          try {
            return JSON.parse(raw)
          } catch {
            return [{ parseError: raw.slice(0, 500) }]
          }
        })
        .catch(() => null))

    const out = {
      side: args.side,
      engine: args.engine,
      offline: args.offline,
      page: args.page,
      extensionPath,
      capturedAt: new Date().toISOString(),
      paragraphs: args.paragraphs,
      translatedCount: translated,
      effectiveConfig,
      swCalls,
      pageCalls,
      probeRequests,
      probeDom,
      snapshotDom,
      a2Trace,
      o2Trace,
      langTrace,
      tneTrace,
      mbTrace,
    }
    const suffix = args.offline ? '-offline' : ''
    // ⚠️ 探针页结果单独落盘，别覆盖默认探针页的请求体基线
    // （`tools/compare-request-bodies.mjs` 读的是不带页面后缀的那份）。
    const pageSuffix = args.page !== 'default' ? `-${args.page}` : ''
    // 离线 A/B：用 `NETWORK_OUT_SUFFIX` 另存结果，保持页面/page 口径不变，
    // 也不冲掉默认请求体基线（`tools/compare-request-bodies.mjs` 读它）。
    const abSuffix = process.env.NETWORK_OUT_SUFFIX ? `-${process.env.NETWORK_OUT_SUFFIX}` : ''
    const outPath = join(
      root,
      'tests',
      'comparison',
      'results',
      'network',
      `${args.side}-${args.engine}${suffix}${pageSuffix}${abSuffix}.json`,
    )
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
    if (args.page === 'u007') {
      console.log(
        `\n[U-007] 请求体 vs DOM（side=${args.side} engine=${args.engine} offline=${args.offline}）`,
      )
      console.log(
        `[U-007] mode=${probeDom?.mode} innerTotal=${probeDom?.innerTotal} wrapperTotal=${probeDom?.wrapperTotal}`,
      )
      for (const row of probeDom?.rows ?? []) {
        const req = probeRequests?.[row.key]
        console.log(
          `  ${row.key.padEnd(17)} 请求体=${req?.inRequestBodies ? 'YES' : 'no '} (x${req?.occurrences ?? 0})` +
            `  tdInner=${row.tdInner} tdWrapper=${row.tdWrapper}` +
            `  trInner=${row.trInner} trWrapper=${row.trWrapper} trImtMarks=${row.trImtMarks}` +
            `  textOccurrences=${row.textOccurrences}`,
        )
      }
      console.log('[U-007] 判读：请求体=YES 且 trInner/trWrapper>0 ⇒ 该形态成段且被翻译；')
      console.log('        请求体=no  但 trInner/trWrapper>0 ⇒ 段落保留、请求体过滤、渲染回声；')
      console.log('        两者都 0 ⇒ 原版在扫描级就不成段（U-007 现行修法正确）。')
    }
    console.log(`[捕获] 已写入 ${outPath}`)
  } finally {
    await browser.close().catch(() => undefined)
    await server.close()
  }
}

await main()
