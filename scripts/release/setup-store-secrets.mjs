#!/usr/bin/env node
/**
 * 自动创建 GitHub 仓库环境 `store-release` 并写入商店发布凭据（Secret / Variable）。
 *
 * 用法：node scripts/release/setup-store-secrets.mjs [--repo pollanyan/translator-agent]
 *
 * 读取同名环境变量（不打印值）：
 *   Variables: CWS_ENABLED, CWS_PUBLISHER_ID, EDGE_ENABLED
 *   Secrets:   CWS_EXTENSION_ID, CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN,
 *              EDGE_PRODUCT_ID, EDGE_CLIENT_ID, EDGE_CLIENT_SECRET
 *
 * 依赖已登录的 `gh`（`gh auth status`），通过 gh 命令写入并验证；
 * 缺少任一凭据时只写已提供的项，不打印凭据内容。
 */

import { execFileSync } from 'node:child_process'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const repo = arg('repo', 'pollanyan/translator-agent')
const ENV = 'store-release'

const VARIABLE_NAMES = ['CWS_ENABLED', 'CWS_PUBLISHER_ID', 'EDGE_ENABLED']
const SECRET_NAMES = [
  'CWS_EXTENSION_ID',
  'CWS_CLIENT_ID',
  'CWS_CLIENT_SECRET',
  'CWS_REFRESH_TOKEN',
  'EDGE_PRODUCT_ID',
  'EDGE_CLIENT_ID',
  'EDGE_CLIENT_SECRET',
]

const gh = (args, input) =>
  execFileSync('gh', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()

try {
  gh(['auth', 'status'])
} catch {
  console.error('[setup] 请先运行 gh auth login 登录 GitHub')
  process.exit(1)
}

// 1. 创建环境（PUT 幂等）
gh(['api', '-X', 'PUT', `repos/${repo}/environments/${ENV}`, '--input', '-'], '{}')
console.log(`[setup] 环境 ${ENV} 就绪`)

const provided = (names) =>
  names.filter((n) => process.env[n] !== undefined && process.env[n] !== '')
const vars = provided(VARIABLE_NAMES)
const secrets = provided(SECRET_NAMES)
if (!vars.length && !secrets.length) {
  console.error('[setup] 未提供任何凭据环境变量（见脚本头部清单）')
  process.exit(1)
}

for (const name of vars) {
  gh(['variable', 'set', name, '--env', ENV, '--repo', repo, '--body', process.env[name]])
  console.log(`[setup] variable ✓ ${name}`)
}
for (const name of secrets) {
  gh(['secret', 'set', name, '--env', ENV, '--repo', repo, '--body', process.env[name]])
  console.log(`[setup] secret   ✓ ${name}`)
}

const listNames = (kind) => {
  const plural = kind === 'secret' ? 'secrets' : 'variables'
  const res = JSON.parse(gh(['api', `repos/${repo}/environments/${ENV}/${plural}`]))
  return (res[plural] ?? []).map((row) => row.name)
}
console.log(`[setup] 当前环境变量：${listNames('variable').join(', ') || '(无)'}`)
console.log(`[setup] 当前环境密钥：${listNames('secret').join(', ') || '(无)'}`)
