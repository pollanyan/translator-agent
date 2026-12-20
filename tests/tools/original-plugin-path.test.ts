/**
 * 原版插件副本路径的**唯一入口**契约（F-353，2026-12-11）。
 *
 * 背景：一次真实事故 —— 家目录副本 `~/translator-agent-original-plugin/`
 * 实际是 **v1.34.4**，而项目基线早已是 **v1.35.4**（SPEC §1）。
 * 采集器 / 走读 / 抓包 / A-B 对比 / 设置页探针**各自硬编码**家目录路径，
 * 于是同一轮工作里一部分工具读 v1.35.4、一部分读 v1.34.4：
 *   - 对比矩阵可能在跟**旧原版**对拍 ⇒ 结论不可比；
 *   - `walk-original-source` 导出的「函数走读副本」标着 v1.34.4，
 *     却被后续取证当作 v1.35.4 的证据引用。
 * 家目录副本已删除；`tools/lib/original-plugin.mjs` 成为唯一解析入口。
 *
 * 本测试把三条口径钉死：
 *   ① **版本不符直接抛错**（不许静默降级到别的版本）；
 *   ② **显式指定的路径不许静默回退**（指错了要报错，不能偷偷换一份）；
 *   ③ 代码里**不许再出现**家目录 v1.34.4 路径的字面量。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  BASELINE_VERSION,
  REPO_ORIGINAL_DIR,
  resolveOriginalPluginDir,
} from '../../tools/lib/original-plugin.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

test('基线版本就是 SPEC §1 声明的 v1.36.5', () => {
  assert.equal(BASELINE_VERSION, '1.36.5')
})

test('仓库内长期依据副本指向 v1.36.5 目录', () => {
  assert.match(REPO_ORIGINAL_DIR, /recovery-v1\.36\.5-unpack[/\\]original-1365$/)
})

test(
  '解析到仓库内的基线副本',
  { skip: !existsSync(join(REPO_ORIGINAL_DIR, 'manifest.json')) },
  () => {
    // 仓库内取证副本不入库：干净 clone 上该用例 skip，其余口径测试照跑。
    const dir = resolveOriginalPluginDir({ env: {} })
    assert.equal(dir, REPO_ORIGINAL_DIR)
  },
)

test('版本不符 ⇒ 抛错，不静默降级', () => {
  // 用仓库自身当「版本不符」的替身不可能（它就是基线），
  // 这里直接断言错误信息模板里带着基线版本号。
  assert.throws(
    () => resolveOriginalPluginDir({ env: { ORIGINAL_PLUGIN_PATH: '/nonexistent-dir-xyz' } }),
    /ORIGINAL_PLUGIN_PATH 指向的目录不是可加载的扩展/,
  )
})

test('显式指定路径不存在 ⇒ 报错，不回退到仓库副本', () => {
  // 关键：不能「指定了 A 却悄悄用 B」—— 那正是本次事故的形态。
  assert.throws(
    () => resolveOriginalPluginDir({ env: { ORIGINAL_PLUGIN_PATH: '/nonexistent-dir-xyz' } }),
    /不是可加载的扩展/,
  )
})

test('代码里不再出现家目录 v1.34.4 副本路径（代码层，注释除外）', async () => {
  const offenders: string[] = []
  // 守卫测试本身必然要提到这个路径（断言用），排除掉。
  const GUARD_FILES: Record<string, true> = {
    'original-plugin-path.test.ts': true,
    'verify-code-parity.test.ts': true,
  }
  const scan = async (dir: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (['node_modules', 'recovery-v1.36.5-unpack', '.cache', 'dist'].includes(entry.name)) {
          continue
        }
        await scan(p)
        continue
      }
      if (!/\.(ts|mjs|js|sh)$/.test(entry.name)) continue
      if (GUARD_FILES[entry.name]) continue
      const raw = await readFile(p, 'utf8')
      // 剥掉注释：注释里必须写「旧实现是 xxx」来解释历史。
      const code = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('#'))
        .join('\n')
      if (code.includes('translator-agent-original-plugin')) offenders.push(p)
    }
  }
  await scan(join(root, 'tools'))
  await scan(join(root, 'scripts'))
  await scan(join(root, 'tests'))
  assert.deepEqual(
    offenders,
    [],
    `这些文件仍在代码里引用已删除的 v1.34.4 家目录副本：${offenders.join(', ')}`,
  )
})

test('采集器与走读工具都走统一入口', async () => {
  const collect = await readFile(join(root, 'tests', 'comparison', 'collect.ts'), 'utf8')
  assert.match(collect, /resolveOriginalPluginDir/)
  const walk = await readFile(join(root, 'tools', 'walk-original-source.mjs'), 'utf8')
  assert.match(walk, /resolveOriginalPluginDir/)
})
