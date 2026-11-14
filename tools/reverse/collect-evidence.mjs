#!/usr/bin/env node
// 从原插件安装目录重建 recovery-v1.34.4-unpack/ 的精选证据层（对应 1.33.3 的同名产物）。
//
// 产出：
//   original-default-config.json        原插件完整配置
//   original-default-config.content.json 内容脚本配置
//   original-services-index.json        服务注册表索引（提取摘要字段）
//   request_modifier_rule.json          原版请求改写规则（本项目不使用，仅存档对照）
//
// 用法: node tools/reverse/collect-evidence.mjs <原插件目录> <输出目录>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const pluginDir = process.argv[2]
const outDir = process.argv[3]
if (!pluginDir || !outDir) {
  console.error('用法: node collect-evidence.mjs <原插件目录> <输出目录>')
  process.exit(1)
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))

// ---- 1. 原样拷贝配置 ----
for (const [src, dst] of [
  ['default_config.json', 'original-default-config.json'],
  ['default_config.content.json', 'original-default-config.content.json'],
  ['request_modifier_rule.json', 'request_modifier_rule.json'],
]) {
  const from = join(pluginDir, src)
  if (!existsSync(from)) {
    console.warn(`[skip] ${src} 不存在`)
    continue
  }
  writeFileSync(join(outDir, dst), readFileSync(from))
  console.log(`[ok] ${dst}`)
}

// ---- 2. 服务注册表索引 ----
const cfg = readJson(join(pluginDir, 'default_config.json'))
const services = cfg.translationServices ?? {}
const index = {
  source: 'default_config.json',
  total: Object.keys(services).length,
  services: Object.entries(services).map(([id, s]) => ({
    id,
    extends: s.extends ?? null,
    group: s.group ?? null,
    defaultVisible: s.defaultVisible ?? false,
    maxTextGroupLengthPerRequest: s.maxTextGroupLengthPerRequest ?? null,
    requestTimeout: s.requestTimeout ?? null,
    limit: s.limit ?? null,
    concurrencyLimit: s.concurrencyLimit ?? null,
    enableRichTranslate: s.enableRichTranslate ?? false,
    defaultEndpoint: s.defaultEndpoint ?? null,
    provider: s.provider ?? null,
  })),
}
writeFileSync(join(outDir, 'original-services-index.json'), JSON.stringify(index, null, 1))
console.log(`[ok] original-services-index.json (${index.total} 个服务)`)
