#!/usr/bin/env node
/**
 * 把浏览器里已安装的「原版」（沉浸式翻译 1.36.5）复制成一个可加载的解包目录。
 *
 * ⚠️ 2026-12-11（F-353）：产物默认位置改为工作区内
 * `recovery-v1.36.5-unpack/original-1365/`（与其它工具读同一份；本机取证目录、不入库）。
 * 此前默认落在家目录 `~/translator-agent-original-plugin/`，那份实际是
 * **v1.34.4** ⇒ 多个工具各读各的版本、结论不可比。该家目录副本已删除。
 *
 * 用法（在**自己的终端**里跑）：
 *
 *   node tools/prepare-original-plugin.mjs
 *   node tools/prepare-original-plugin.mjs --dest=/Users/me/Desktop/original
 *   node tools/prepare-original-plugin.mjs --source="/Users/me/.../Extensions/<id>/1.36.5_0"
 *
 * ⚠️ macOS 对 Chrome 的个人目录有 TCC 保护：终端若没有「完全磁盘访问」权限，
 * 读 Extensions 目录会返回 EPERM。这时脚本会**明确打印每个目录的错误码**，
 * 不再静默跳过。两条替代路线见 docs/process/HANDOFF.md §5.1.0：
 *   A. 直接在采集用的独立 Chrome 里从商店安装原版（零命令，推荐）；
 *   B. 用 --source 传入你从 Finder / chrome://extensions 找到的扩展目录。
 *
 * 判据与 `tests/comparison/collect.ts` 一致：
 * `manifest.commands.toggleTranslateTheWholePage.suggested_key.default === "Alt+W"`
 * （我们自己的扩展绑 Alt+Shift+W，不会误认）。
 *
 * 复刻基线是 **v1.36.5**（`BASELINE_VERSION`）；版本不符会告警，但脚本不删改任何东西。
 */

import { cp, mkdir, readFile, readdir, stat } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import { homedir, platform } from 'node:os'
import { join, resolve } from 'node:path'
import { BASELINE_VERSION, REPO_ORIGINAL_DIR } from './lib/original-plugin.mjs'

const DEFAULT_DEST = REPO_ORIGINAL_DIR

/** 各平台浏览器安装扩展的根目录（含多 profile）。 */
function extensionRoots() {
  const home = homedir()
  const macSupport = join(home, 'Library', 'Application Support')
  const bases =
    platform() === 'darwin'
      ? [
          join(macSupport, 'Google', 'Chrome'),
          join(macSupport, 'Microsoft Edge'),
          join(macSupport, 'Google', 'Chrome for Testing'),
        ]
      : [
          join(home, '.config', 'google-chrome'),
          join(home, '.config', 'chromium'),
          join(home, '.config', 'microsoft-edge'),
        ]
  const roots = []
  for (const base of bases) {
    roots.push(join(base, 'Default', 'Extensions'))
    try {
      for (const entry of readdirSync(base)) {
        if (/^Profile \d+$/.test(entry)) roots.push(join(base, entry, 'Extensions'))
      }
    } catch {
      // base 不存在 / 无权读取；诊断信息在扫描阶段打印
    }
  }
  return roots
}

/** 是不是原版？与采集器同一判据。 */
function isOriginal(manifest) {
  const command = manifest?.commands?.toggleTranslateTheWholePage
  const key = command?.suggested_key?.default
  return typeof key === 'string' && key.toUpperCase() === 'ALT+W'
}

/** manifest 里有没有同名命令（用于诊断：键不对时也列出来）。 */
function translateCommandKey(manifest) {
  return manifest?.commands?.toggleTranslateTheWholePage?.suggested_key?.default ?? null
}

async function findInstalledOriginal() {
  const found = []
  const diagnostics = []
  for (const root of extensionRoots()) {
    let ids = []
    try {
      ids = await readdir(root)
    } catch (error) {
      diagnostics.push(`  ✗ ${root} → ${error.code ?? error.message}`)
      continue
    }
    let manifestCount = 0
    const nearMisses = []
    for (const id of ids) {
      const idDir = join(root, id)
      let versions = []
      try {
        versions = await readdir(idDir)
      } catch {
        continue
      }
      for (const version of versions) {
        const dir = join(idDir, version)
        try {
          const info = await stat(dir)
          if (!info.isDirectory()) continue
          const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'))
          manifestCount += 1
          const key = translateCommandKey(manifest)
          if (isOriginal(manifest)) {
            found.push({ id, version, dir, manifestVersion: manifest.version, name: manifest.name })
          } else if (key !== null) {
            nearMisses.push(`${id} (${key}, v${manifest.version})`)
          }
        } catch {
          // 不是扩展目录 / 读不到 manifest
        }
      }
    }
    let line = `  ✓ ${root} → ${ids.length} 个扩展目录 / ${manifestCount} 个 manifest`
    if (nearMisses.length) line += `；同名命令但键不符：${nearMisses.join(', ')}`
    diagnostics.push(line)
  }
  return { found, diagnostics }
}

async function main() {
  const destArg = process.argv.find((a) => a.startsWith('--dest='))
  const sourceArg = process.argv.find((a) => a.startsWith('--source='))
  const dest = resolve(destArg ? destArg.slice('--dest='.length) : DEFAULT_DEST)

  if (existsSync(dest)) {
    console.error(
      `✋ 目标已存在，不覆盖：${dest}\n   如需重建请先自行移走该目录，或用 --dest 换一个名字。`,
    )
    process.exitCode = 1
    return
  }

  let chosen
  if (sourceArg) {
    const source = resolve(sourceArg.slice('--source='.length))
    const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'))
    console.log(`使用 --source：${source}（v${manifest.version}）`)
    chosen = {
      id: '(手动指定)',
      version: manifest.version,
      dir: source,
      manifestVersion: manifest.version,
      name: manifest.name,
    }
  } else {
    console.log('扫描浏览器 profile：')
    const { found, diagnostics } = await findInstalledOriginal()
    for (const line of diagnostics) console.log(line)
    if (found.length === 0) {
      console.error(
        '\n✋ 没找到已安装的原版扩展。\n' +
          '   若上面出现 EPERM：给终端「系统设置 → 隐私与安全性 → 完全磁盘访问」授权后重跑，\n' +
          '   或改用更省事的两条路：\n' +
          '     A. 在采集用的独立 Chrome 里直接从商店安装原版（不用本脚本）；\n' +
          '     B. 从 chrome://extensions 记下扩展 ID / 用 Finder 找到目录，再用 --source=<目录> 传给本脚本。\n' +
          '   详见 docs/process/HANDOFF.md §5.1.0。',
      )
      process.exitCode = 1
      return
    }
    found.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))
    chosen = found[0]
    console.log(`\n找到原版：${chosen.name} · v${chosen.manifestVersion} · id=${chosen.id}`)
    console.log(`  源目录：${chosen.dir}`)
  }

  await mkdir(dest, { recursive: true })
  await cp(chosen.dir, dest, {
    recursive: true,
    // Chrome 不接受带 `_metadata` 的目录作为「已解压的扩展程序」。
    filter: (src) => !src.split('/').includes('_metadata'),
  })

  const manifest = JSON.parse(await readFile(join(dest, 'manifest.json'), 'utf8'))
  console.log(`✅ 已生成：${dest}（manifest version = ${manifest.version}）`)
  if (String(manifest.version).replace(/_.*$/, '') === BASELINE_VERSION) {
    console.log(`✅ 版本与复刻基线 ${BASELINE_VERSION} 一致，可作为对比基准。`)
  } else {
    console.warn(
      `⚠️ 版本 ${manifest.version} ≠ 复刻基线 ${BASELINE_VERSION}：用它跑出来的对比矩阵**不可信**。`,
    )
  }
  console.log('\n下一步：在独立 profile 的 Chrome 里打开 chrome://extensions → 开发者模式 →')
  console.log(`  「加载已解压的扩展程序」→ 选 ${dest}`)
  console.log('  本项目这一侧选项目仓库的 dist/ 目录。')
}

await main()
