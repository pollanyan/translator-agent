/**
 * Chrome Web Store Publish API v2：上传 dist ZIP 并提交发布。
 *
 * 所需环境变量：
 *   CWS_EXTENSION_ID   商店 32 位扩展 ID
 *   CWS_PUBLISHER_ID   开发者后台 Publisher > Settings 的 Publisher ID
 *   CWS_CLIENT_ID      Google OAuth2 client ID（chromewebstore scope）
 *   CWS_CLIENT_SECRET  Google OAuth2 client secret
 *   CWS_REFRESH_TOKEN  已授权的 refresh token
 *   PACKAGE_PATH       ZIP 包路径（默认 dist-release/extension.zip）
 *
 * 缺失凭据时清晰报错并退出，不静默跳过。
 */

import { readFileSync } from 'node:fs'

const required = [
  'CWS_EXTENSION_ID',
  'CWS_PUBLISHER_ID',
  'CWS_CLIENT_ID',
  'CWS_CLIENT_SECRET',
  'CWS_REFRESH_TOKEN',
]
const missing = required.filter((k) => !process.env[k])
if (missing.length) {
  console.error(`[chrome] 缺少凭据：${missing.join(', ')}。请在仓库 Secrets/Variables 中配置。`)
  process.exit(1)
}
const packagePath = process.env.PACKAGE_PATH ?? 'dist-release/extension.zip'
const pkg = readFileSync(packagePath)
const item = `publishers/${process.env.CWS_PUBLISHER_ID}/items/${process.env.CWS_EXTENSION_ID}`
const base = 'https://chromewebstore.googleapis.com/v2'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function request(url, init, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, init)
    if (res.status < 500 || attempt === retries) return res
    await sleep(1000 * 2 ** attempt)
  }
  throw new Error('unreachable')
}

async function fail(res, action) {
  throw new Error(`[chrome] ${action} 失败 (${res.status}): ${await res.text()}`)
}

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: process.env.CWS_CLIENT_ID,
    client_secret: process.env.CWS_CLIENT_SECRET,
    refresh_token: process.env.CWS_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  }),
})
if (!tokenRes.ok) await fail(tokenRes, '获取 OAuth2 access token')
const { access_token: token } = await tokenRes.json()
const auth = { Authorization: `Bearer ${token}` }

// 1. 上传新版本 ZIP
const uploadRes = await request(`https://chromewebstore.googleapis.com/upload/v2/${item}:upload`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/zip' },
  body: pkg,
})
if (!uploadRes.ok) await fail(uploadRes, '上传 ZIP')
let upload = await uploadRes.json()
for (let i = 0; i < 30 && upload.uploadState === 'IN_PROGRESS'; i++) {
  await sleep(2000)
  const statusRes = await request(`${base}/${item}:fetchStatus`, { headers: auth })
  if (!statusRes.ok) await fail(statusRes, '查询上传状态')
  const status = await statusRes.json()
  upload = { uploadState: status.lastAsyncUploadState }
}
if (upload.uploadState !== 'SUCCEEDED') {
  throw new Error(`[chrome] 上传未完成：${JSON.stringify(upload)}`)
}
console.log('[chrome] ZIP 上传成功')

// 2. 提交审核 / 发布
const publishRes = await request(`${base}/${item}:publish`, {
  method: 'POST',
  headers: auth,
})
if (!publishRes.ok) await fail(publishRes, '提交发布')
const result = await publishRes.json()
console.log(`[chrome] 已提交发布：${JSON.stringify(result)}`)
