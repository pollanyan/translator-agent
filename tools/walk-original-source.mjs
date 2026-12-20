#!/usr/bin/env node
/**
 * 原版 `content_main.js`（当前基线 v1.36.5，约 5 MB 打包产物）的**函数级走读工具**。
 *
 * 背景（2026-11-07 用户指出）：本项目此前主要靠零散 grep 打包文件片段，
 * 没有系统走读原版实现；`recovery-v1.34.4-unpack/deobfuscated/` 是 v1.33.3 副本
 * （2026-11-11 复核：`wakaru-unpack/` 已随主目录合并归位）。本工具把打包文件切成带名字/偏移的
 * 函数清单，使「原版函数 ←→ 本项目实现」可逐条对照。
 *
 * 用法：
 *   node tools/walk-original-source.mjs --list                # 全部函数清单
 *   node tools/walk-original-source.mjs --fn=M9               # 打印某函数体
 *   node tools/walk-original-source.mjs --grep=paragraph      # 名字/体含关键词
 *   node tools/walk-original-source.mjs --map                 # 生成分类地图到 docs/
 *   node tools/walk-original-source.mjs --stats               # 统计
 *
 * 环境变量：ORIGINAL_PLUGIN_PATH（默认：工作区内 recovery-v1.36.5-unpack/original-1365，本机取证目录、不入库）
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { resolveOriginalPluginDir } from './lib/original-plugin.mjs'

const root = resolve(import.meta.dirname, '..')
const originalDir = resolveOriginalPluginDir()
const sourcePath = join(originalDir, 'content_main.js')

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, '').split('=')
    return [key, rest.length ? rest.join('=') : true]
  }),
)

/** 按 JS 词法近似跳过的字符状态：找出与起点 `{` 配对的 `}`。 */
function matchingBrace(source, openIndex) {
  let depth = 0
  let quote = null
  let escape = false
  let lineComment = false
  let blockComment = false
  let templateExpr = 0
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i]
    const next = source[i + 1]
    if (lineComment) {
      if (ch === '\n') lineComment = false
      continue
    }
    if (blockComment) {
      if (ch === '*' && next === '/') {
        blockComment = false
        i += 1
      }
      continue
    }
    if (quote) {
      if (escape) {
        escape = false
        continue
      }
      if (ch === '\\') {
        escape = true
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '/' && next === '/') {
      lineComment = true
      i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      blockComment = true
      i += 1
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') {
      depth += 1
      if (ch === '`' && templateExpr) templateExpr += 1
      continue
    }
    if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

/** 提取所有 `function NAME(` 与 `NAME=(...)=>{`/`NAME=function(` 形态。 */
function extractFunctions(source) {
  const out = []
  const seen = new Map()
  const patterns = [
    /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/g,
    /\b([A-Za-z_$][\w$]*)\s*=\s*function\s*\(([^)]*)\)\s*\{/g,
    /\b([A-Za-z_$][\w$]*)\s*=\s*\(([^)]*)\)\s*=>\s*\{/g,
  ]
  for (const re of patterns) {
    let m
    while ((m = re.exec(source))) {
      const name = m[1]
      const open = source.indexOf('{', m.index + m[0].length - 1)
      if (open < 0) continue
      const close = matchingBrace(source, open)
      if (close < 0 || close - open > 200_000) continue
      const key = `${name}@${m.index}`
      if (seen.has(key)) continue
      seen.set(key, true)
      out.push({
        name,
        start: m.index,
        open,
        end: close,
        params: m[2].slice(0, 120),
        length: close - m.index,
        body: source.slice(open + 1, close),
      })
    }
  }
  return out.sort((a, b) => a.start - b.start)
}

/** 按语义关键字给函数打标签（用于生成走读地图）。 */
const TAGS = [
  ['段落扫描', /paragraph|Paragraph|scanParagraph|isBlock|blockSelector|fce\(|pce\(|yce\(|hce\(/],
  ['排除规则', /excludeSelector|M9\(|OGe\(|Sr\(|default-translate|noTranslate/],
  ['富文本构造', /Rce|Ore|t1\(|buildRich|placeholder|delimiter|Fre\(|Ure\(/],
  ['译后还原', /Bre\(|jre\(|Hre\(|zre\(|restore|unescape/],
  ['译文渲染', /target-wrapper|target-inner|render|Qm\(|loading-spinner|wrapperClass/],
  ['请求调度', /translateList|fetch\(|batch|RateLimiter|concurrency|iBe|Y\$|qn\./],
  ['视口观察', /IntersectionObserver|rootMargin|visibleObserver|deferredRender/],
  ['同语言/检测', /sameLang|detectLanguage|languageByLocal|Yr\(/],
  ['状态与主题', /imt-state|translationTheme|globalAttributes|theme-/],
]

function tagOf(fn) {
  return TAGS.filter(([, re]) => re.test(fn.body) || re.test(fn.name)).map(([tag]) => tag)
}

async function main() {
  const source = await readFile(sourcePath, 'utf8')
  const fns = extractFunctions(source)
  if (args.stats) {
    console.log(`源文件 ${source.length} 字符，提取函数 ${fns.length} 个`)
    for (const [tag, re] of TAGS) {
      const hits = fns.filter((fn) => re.test(fn.body) || re.test(fn.name))
      console.log(`  ${tag.padEnd(12)} ${hits.length} 个函数`)
    }
    return
  }
  if (args.fn) {
    const hits = fns.filter((fn) => fn.name === args.fn)
    if (!hits.length) {
      console.error(`未找到函数 ${args.fn}`)
      process.exitCode = 1
      return
    }
    for (const fn of hits) {
      console.log(`\n=== ${fn.name} @${fn.start} (${fn.length} 字符) params=(${fn.params}) ===`)
      console.log(fn.body.slice(0, Number(args.limit ?? 12_000)))
    }
    return
  }
  if (args.grep) {
    const re = new RegExp(String(args.grep), 'i')
    for (const fn of fns.filter((x) => re.test(x.name) || re.test(x.body))) {
      console.log(
        `${String(fn.start).padStart(9)}  ${fn.name.padEnd(18)} ${String(fn.length).padStart(7)}  ${tagOf(fn).join('/')}`,
      )
    }
    return
  }
  if (args.list) {
    for (const fn of fns) {
      console.log(
        `${String(fn.start).padStart(9)}  ${fn.name.padEnd(18)} ${String(fn.length).padStart(7)}  ${tagOf(fn).join('/')}`,
      )
    }
    return
  }
  if (args.export) {
    // **基于本机 v1.34.4 原插件重新生成可读源码副本**。
    // 与 v1.33.3 的 `recovery-v1.34.4-unpack/deobfuscated/` 无关，也不依赖 wakaru CLI。
    // v1.34.4 取证目录已归档到 ~/translator-agent-recovery-archive/ ⇒ 本机工作副本
    //   写到被忽略的 `.cache/`，避免在仓库里复活一个大目录。
    const outDir = join(root, '.cache', 'original-source-v1.34.4', 'content_main')
    await mkdir(outDir, { recursive: true })
    const header = [
      '/* eslint-disable */',
      '// 由 tools/walk-original-source.mjs --export 从 v1.36.5 content_main.js 切分生成。',
      '// 每段 = 一个原版函数，注释含字符偏移，可用 --fn=NAME 回查原文。',
      '// 变量名仍是打包短名；本副本用于「原版函数 ←→ 本项目实现」逐条对照。',
      '',
    ].join('\n')
    const render = (fn) =>
      `// ---- ${fn.name} @${fn.start} (${fn.length}B) params=(${fn.params}) ----\n` +
      `function ${fn.name}(${fn.params}) {${fn.body}}\n`
    const indexLines = [
      '# v1.36.5 `content_main.js` 可读函数副本',
      '',
      '> 生成：`node tools/walk-original-source.mjs --export`',
      '> 来源：仓库 `recovery-v1.36.5-unpack/original-1365/content_main.js`（v1.36.5，' +
        `${source.length} 字符）`,
      '> ⚠️ 不是 wakaru ESM 解包（CLI 在本环境不可用），而是**函数级切分副本**：',
      '> 保留原版函数体与变量名，按语义分类组织，带偏移可回查。',
      `> 共 ${fns.length} 个函数。`,
      '',
      '| 分类文件 | 函数数 | 用途 |',
      '|---|---|---|',
    ]
    for (const [tag, re] of TAGS) {
      const hits = fns.filter((fn) => re.test(fn.body) || re.test(fn.name))
      const slug = tag.replace(/[^\w\u4e00-\u9fa5]/g, '-')
      const file = `by-tag/${slug}.js`
      await mkdir(join(outDir, 'by-tag'), { recursive: true })
      await writeFile(
        join(outDir, file),
        `${header}\n// 分类：${tag}\n\n${hits.map(render).join('\n')}`,
        'utf8',
      )
      indexLines.push(`| \`${file}\` | ${hits.length} | ${tag} |`)
    }
    await writeFile(
      join(outDir, 'all-functions.js'),
      `${header}\n${fns.map(render).join('\n')}`,
      'utf8',
    )
    indexLines.push('', '| `all-functions.js` | ' + fns.length + ' | 全量函数，按偏移排序 |')
    indexLines.push('', '## 用法', '', '```bash')
    indexLines.push('node tools/walk-original-source.mjs --fn=M9       # 打印某函数体')
    indexLines.push('node tools/walk-original-source.mjs --grep=paragraph  # 按名字/体检索')
    indexLines.push(
      'node tools/walk-original-source.mjs --map         # 生成 docs/process/reports/ORIGINAL-SOURCE-MAP.md',
    )
    indexLines.push('```')
    await writeFile(join(outDir, 'INDEX.md'), indexLines.join('\n'), 'utf8')
    console.log(`已生成 ${outDir}（${fns.length} 个函数，${TAGS.length} 个分类文件 + 全量副本）`)
    return
  }
  if (args.map) {
    const lines = [
      '# 原版 content_main.js 函数走读地图（v1.36.5）',
      '',
      '> 由 `tools/walk-original-source.mjs --map` 从本机原插件打包产物生成。',
      '> 用途：把「原版函数 ←→ 本项目实现」逐条对照，避免零散 grep。',
      '> ⚠️ 函数名是打包后的短名；`start` 是字符偏移，用 `--fn=NAME` 打印函数体。',
      '',
      `源文件 ${source.length} 字符，函数 ${fns.length} 个。`,
      '',
    ]
    for (const [tag, re] of TAGS) {
      const hits = fns.filter((fn) => re.test(fn.body) || re.test(fn.name)).slice(0, 60)
      lines.push(`## ${tag}（${hits.length}）`, '')
      lines.push('| 偏移 | 函数 | 长度 |')
      lines.push('|---|---|---|')
      for (const fn of hits) lines.push(`| ${fn.start} | \`${fn.name}\` | ${fn.length} |`)
      lines.push('')
    }
    const targetDir = join(root, 'docs', 'process', 'reports')
    await mkdir(targetDir, { recursive: true })
    const target = join(targetDir, 'ORIGINAL-SOURCE-MAP.md')
    await writeFile(target, lines.join('\n'), 'utf8')
    console.log(`已写入 ${target}`)
    return
  }
  console.log('用法：--list | --fn=NAME | --grep=PATTERN | --map | --stats')
}

await main()
