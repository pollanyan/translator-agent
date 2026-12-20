/**
 * 原版插件（Immersive Translate）副本的**唯一解析入口**。
 *
 * ⚠️ 2026-12-11（F-353）：本文件存在的理由是一次真实事故 ——
 * 家目录副本 `~/translator-agent-original-plugin/` 是 **v1.34.4**，
 * 而项目基线现已升级到 **v1.36.5**（SPEC §1 / CLAUDE.md「逆向资产」）。
 * 多个工具（采集器 / 走读 / 抓包 / A-B 对比）各自硬编码家目录路径，
 * 于是同一轮工作里**一半工具读旧基线、一半读 v1.34.4**，
 * 结论不可比且「换机即碎」。家目录副本已删除，本模块成为唯一入口。
 *
 * 规则：
 * 1. **只认 v1.36.5**（当前基线）。读到别的版本 ⇒ 直接抛错，不静默降级。
 * 2. 解析顺序：`ORIGINAL_PLUGIN_PATH` 环境变量 → 工作区内
 *    `recovery-v1.36.5-unpack/original-1365/`（本机取证目录，不入库 git）。
 * 3. 解析结果按**绝对路径缓存**，避免同一进程内多次 stat。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 当前基线版本号 —— 与 SPEC §1 / CLAUDE.md 一致，改基线时这里同步改。 */
export const BASELINE_VERSION = '1.36.5'

const TOOLS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REPO_ROOT = resolve(TOOLS_DIR, '..')

/** 工作区内的长期依据副本（gitignore 掉、不入库，但本地必须存在）。 */
export const REPO_ORIGINAL_DIR = join(REPO_ROOT, 'recovery-v1.36.5-unpack', 'original-1365')

/** 读取 manifest 里的版本号。 */
function versionOf(dir) {
  try {
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
    return String(manifest.version ?? '')
  } catch {
    return ''
  }
}

/**
 * 解析原版插件目录；版本不是基线版本就抛错。
 *
 * @param {{ env?: Record<string, string | undefined>, root?: string }} [opts]
 * @returns {string} 原版插件目录的绝对路径
 */
export function resolveOriginalPluginDir(opts = {}) {
  const envOverride = opts.env?.ORIGINAL_PLUGIN_PATH ?? process.env.ORIGINAL_PLUGIN_PATH
  const root = opts.root ?? REPO_ROOT
  const candidates = []
  if (envOverride) {
    const override = resolve(envOverride)
    // ⚠️ 显式指定的路径**不许静默回退**：指错了就报错，否则用户以为在用
    // 自己那份、实际跑的是仓库里的 —— 这正是 F-353 要治的「各读各的版本」。
    if (!existsSync(join(override, 'manifest.json'))) {
      throw new Error(
        `ORIGINAL_PLUGIN_PATH 指向的目录不是可加载的扩展：${override}\n` +
          `（缺 manifest.json）。请指向 v${BASELINE_VERSION} 的解包副本。`,
      )
    }
    candidates.push(override)
  }
  candidates.push(join(root, 'recovery-v1.36.5-unpack', 'original-1365'))

  const found = candidates.find((dir) => existsSync(join(dir, 'manifest.json')))
  if (!found) {
    throw new Error(
      `找不到原版插件（基线 v${BASELINE_VERSION}）。\n` +
        `已尝试：\n  ${candidates.join('\n  ')}\n` +
        `恢复方式：解包原版 CRX 到仓库 recovery-v1.36.5-unpack/original-1365/，` +
        `或设 ORIGINAL_PLUGIN_PATH 指向 v${BASELINE_VERSION} 的副本。`,
    )
  }

  const version = versionOf(found)
  if (version !== BASELINE_VERSION) {
    throw new Error(
      `原版插件版本不符：期望 v${BASELINE_VERSION}，实际 v${version || '未知'}（${found}）。\n` +
        `⚠️ 混用版本会让对比结论不可比 —— 不要指向 v1.34.4 等历史基线。`,
    )
  }
  return found
}

/** 同上，但找不到就返回 `null` 而不是抛错（用于「可选存在」的场景）。 */
export function tryResolveOriginalPluginDir(opts = {}) {
  try {
    return resolveOriginalPluginDir(opts)
  } catch {
    return null
  }
}
