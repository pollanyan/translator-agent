#!/usr/bin/env node
/**
 * Chrome 侧对比矩阵「准备 + 检查」：备好原版副本 → 检查两个扩展是否已加载 → 打印采集命令。
 *
 * ⚠️ **不要**试图用 CDP `Browser.installExtension` 代替人工加载：实测在品牌版
 * Chrome 156 上它是**会话级**的 —— CDP 断开/浏览器重启后扩展消失，采集器为隔离
 * 两侧而切换启用开关时还会把它标成 DISABLED，随后报「未找到扩展的 service worker」。
 * 与 docs/process/HANDOFF.md §5.1 记录的 Chrome 153 结论一致：**必须人工加载**。
 *
 * 前置：独立 profile 的 Chrome 已在 CDP 端口运行（macOS 上通常是
 * `http://[::1]:9222`，启动命令见 docs/process/HANDOFF.md §5.1.0）。
 *
 *   node tools/chrome-matrix-setup.mjs
 *   CDP_URL=http://127.0.0.1:9222 node tools/chrome-matrix-setup.mjs
 *
 * 做的事：
 *  1. 若本机 `recovery-v1.36.5-unpack/original-1365/` 不存在，从 Chrome 商店
 *     更新端点取 CRX（固定 id `bpoadfkcbjbfhfodiogcnhhhpibjhbnh`）并解包到该目录，
 *     跳过 `_metadata`，校验 manifest.version === 当前基线（`BASELINE_VERSION=1.36.5`）；
 *  2. 连接 CDP 检查两个扩展是否**已通过 chrome://extensions 人工加载**；
 *     缺失时打印需要选择的目录（不假装自动装成功）；
 *  3. 校验原版版本 = 1.36.5，并打印接下来该跑的采集命令。
 *
 * ⚠️ 2026-12-11（F-353）：解包目标从家目录 `~/translator-agent-original-plugin/`
 * （实际是 v1.34.4）改为工作区内 `recovery-v1.36.5-unpack/original-1365/`（不入库），
 * 与其它工具读同一份基线副本。
 *
 * ⚠️ Chrome Web Store 版原版的 id 与 Linux/Edge 安装目录里的
 * `amkbmndfnliijdhojkpoglbnaaahippg` **不同**，别按旧 id 找。
 * 解包产物只放在本机（不入库，与项目「不搬运原插件产物」的口径一致）。
 */

import puppeteer from 'puppeteer-core'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BASELINE_VERSION, REPO_ORIGINAL_DIR } from './lib/original-plugin.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const ORIGINAL = REPO_ORIGINAL_DIR
const CDP = process.env.CDP_URL ?? 'http://[::1]:9222'
const STORE_ID = 'bpoadfkcbjbfhfodiogcnhhhpibjhbnh'

/** 家目录里没有原版副本时，直接从商店更新端点下载 CRX 并解包。 */
function ensureOriginalDirectory() {
  if (existsSync(join(ORIGINAL, 'manifest.json'))) {
    console.log(`原版副本已存在：${ORIGINAL}`)
    return
  }
  if (existsSync(ORIGINAL)) {
    throw new Error(`目标已存在但没有 manifest.json：${ORIGINAL}（请自行检查）`)
  }
  const crx = join('/tmp', 'translator-agent-original.crx')
  const url =
    'https://clients2.google.com/service/update2/crx?response=redirect' +
    `&prodversion=156.0&acceptformat=crx2,crx3&x=id%3D${STORE_ID}%26uc`
  console.log('下载商店版 CRX …')
  execFileSync('curl', ['-L', '-s', '--max-time', '60', '-o', crx, url], { stdio: 'inherit' })

  // Node 没有内置 zip；用系统 python3 解析 CRX3 头（12 字节 + header_len）并解包。
  const py = `
import struct, zipfile, io, os, json
src, dest = ${JSON.stringify(crx)}, ${JSON.stringify(ORIGINAL)}
data = open(src, 'rb').read()
if data[:4] != b'Cr24': raise SystemExit('下载的不是 CRX：' + src)
hlen = struct.unpack('<I', data[8:12])[0]
z = zipfile.ZipFile(io.BytesIO(data[12 + hlen:]))
os.makedirs(dest)
for info in z.infolist():
    name = info.filename
    if name.startswith(('_metadata/', '__MACOSX', '/')): continue
    target = os.path.join(dest, name)
    if not os.path.abspath(target).startswith(os.path.abspath(dest) + os.sep): continue
    if info.is_dir(): os.makedirs(target, exist_ok=True); continue
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with z.open(info) as f, open(target, 'wb') as out: out.write(f.read())
m = json.load(open(os.path.join(dest, 'manifest.json'), encoding='utf8'))
print('解包完成：version =', m.get('version'))
if str(m.get('version')) != ${JSON.stringify(BASELINE_VERSION)}:
    raise SystemExit('⚠️ 商店版本不是复刻基线，对比结果不可信')
`
  execFileSync('python3', ['-c', py], { stdio: 'inherit' })
}

/** 从已加载的扩展里按 manifest 判据找一个。 */
async function findInstalled(browser, predicate) {
  const ids = new Set()
  for (const target of browser.targets()) {
    const match = /^chrome-extension:\/\/([a-p]{32})/.exec(target.url())
    if (match) ids.add(match[1])
  }
  for (const id of ids) {
    const page = await browser.newPage()
    try {
      await page.goto(`chrome-extension://${id}/manifest.json`, {
        waitUntil: 'domcontentloaded',
        timeout: 10_000,
      })
      const manifest = JSON.parse(await page.evaluate(() => document.body?.innerText ?? '{}'))
      if (predicate(manifest)) return { id, manifest }
    } catch {
      // 该扩展没有可直接读取的 manifest.json
    } finally {
      await page.close().catch(() => undefined)
    }
  }
  return undefined
}

/**
 * 从 `chrome://extensions` 的 WebUI 按**加载路径**读扩展状态。
 *
 * 比遍历 CDP targets 可靠：MV3 的 service worker 是懒启动的，刚加载完的扩展
 * 可能没有任何 target，只看 targets 会误报「未加载」（2026-11-05 实测踩过）。
 *
 * Chrome 156 的 WebUI 结构：`extensions-manager.shadowRoot`
 * → `extensions-item-list.shadowRoot` → `extensions-item.data.{path,state}`。
 */
async function installedByPath(browser, path) {
  let page = (await browser.pages()).find((p) => p.url().startsWith('chrome://extensions'))
  let created = false
  if (!page) {
    page = await browser.newPage()
    created = true
    await page.goto('chrome://extensions/', { waitUntil: 'domcontentloaded', timeout: 15_000 })
  }
  await new Promise((r) => setTimeout(r, 800))
  const items = await page.evaluate(() => {
    const mgr = document.querySelector('extensions-manager')
    const list = mgr?.shadowRoot?.querySelector('extensions-item-list')
    return Array.from(list?.shadowRoot?.querySelectorAll('extensions-item') ?? []).map((it) => ({
      id: it.id,
      path: it.data?.path,
      state: it.data?.state,
    }))
  })
  if (created) await page.close().catch(() => undefined)

  const hit = items.find((it) => it.path === path && it.state === 'ENABLED')
  if (!hit) return undefined
  const manifest = JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'))
  return { id: hit.id, manifest }
}

const isOurs = (m) => String(m.name ?? '').includes('translator-agent')
const isOriginal = (m) => {
  const key = m.commands?.toggleTranslateTheWholePage?.suggested_key?.default
  return typeof key === 'string' && key.toUpperCase() === 'ALT+W'
}

async function main() {
  if (!existsSync(join(DIST, 'manifest.json'))) {
    throw new Error('dist/ 不存在，请先 npm run build')
  }
  ensureOriginalDirectory()

  const browser = await puppeteer.connect({
    browserURL: CDP,
    defaultViewport: null,
    protocolTimeout: 90_000,
  })
  console.log('已连接：', await browser.version())

  const ours = (await findInstalled(browser, isOurs)) ?? (await installedByPath(browser, DIST))
  const original =
    (await findInstalled(browser, isOriginal)) ?? (await installedByPath(browser, ORIGINAL))
  console.log(ours ? `✅ 本项目扩展已在场：${ours.id}` : '❌ 本项目扩展未加载')
  console.log(
    original ? `✅ 原版已在场：${original.id} · v${original.manifest.version}` : '❌ 原版未加载',
  )

  const missing = []
  if (!ours) missing.push(['本项目', DIST])
  if (!original) missing.push(['原版', ORIGINAL])
  if (missing.length) {
    console.log('\n请在 chrome://extensions → 开发者模式 →「加载未打包的扩展程序」里逐个选择：')
    for (const [label, path] of missing) console.log(`  ${label}: ${path}`)
    console.log('（都在家目录 / 项目目录，Finder 可见；文件选择框里按 Cmd+Shift+G 可粘路径）')
    console.log('加载完成后重新运行本脚本确认。')
    await browser.disconnect()
    process.exitCode = 2
    return
  }

  const version = String(original.manifest.version ?? '')
  if (version !== BASELINE_VERSION) {
    console.warn(`⚠️ 原版版本 ${version} ≠ 复刻基线 ${BASELINE_VERSION}，对比结果不可信`)
  } else {
    console.log(`✅ 原版版本与复刻基线一致（${BASELINE_VERSION}）`)
  }
  console.log('\n接下来（Agent 可跑）：')
  console.log(`  npm run test:comparison -- --browser=chrome --attach=${CDP} --side=ours`)
  console.log(`  npm run test:comparison -- --browser=chrome --attach=${CDP} --side=original`)
  console.log(`  npm run test:comparison -- --browser=chrome --report`)

  await browser.disconnect()
}

await main().catch((error) => {
  console.error('准备失败：', error.message)
  process.exitCode = 1
})
