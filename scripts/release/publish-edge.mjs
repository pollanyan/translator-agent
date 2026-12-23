/**
 * Microsoft Edge Add-ons Publish API v1.1：上传 dist ZIP 并提交发布。
 *
 * 所需环境变量：
 *   EDGE_PRODUCT_ID    Partner Center 的 128 位 product ID（GUID）
 *   EDGE_CLIENT_ID     Microsoft Entra 应用（API）Client ID
 *   EDGE_CLIENT_SECRET Microsoft Entra 应用 Client Secret
 *   PACKAGE_PATH       ZIP 包路径（默认 dist-release/extension.zip）
 *
 * 缺失凭据时清晰报错并退出，不静默跳过。
 */

import { readFileSync } from 'node:fs'

const required = ['EDGE_PRODUCT_ID', 'EDGE_CLIENT_ID', 'EDGE_CLIENT_SECRET']
const missing = required.filter((k) => !process.env[k])
if (missing.length) {
  console.error(`[edge] 缺少凭据：${missing.join(', ')}。请在仓库 Secrets 中配置。`)
  process.exit(1)
}
const packagePath = process.env.PACKAGE_PATH ?? 'dist-release/extension.zip'
const pkg = readFileSync(packagePath)
const api = 'https://api.addons.microsoftedge.microsoft.com/v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const tokenRes = await fetch(
  'https://login.microsoftonline.com/5c9eedce-81bc-42f3-8823-48ba6258b391/oauth2/v2.0/token',
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.EDGE_CLIENT_ID,
      client_secret: process.env.EDGE_CLIENT_SECRET,
      scope: 'https://api.addons.microsoftedge.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  },
)
if (!tokenRes.ok) {
  throw new Error(`[edge] 获取 access token 失败 (${tokenRes.status}): ${await tokenRes.text()}`)
}
const { access_token: token } = await tokenRes.json()
const auth = { Authorization: `Bearer ${token}` }

async function fail(res, action) {
  throw new Error(`[edge] ${action} 失败 (${res.status}): ${await res.text()}`)
}

async function pollOperation(location, action) {
  for (let i = 0; i < 60; i++) {
    const res = await fetch(location, { headers: auth })
    if (!res.ok) await fail(res, `查询${action}状态`)
    const text = await res.text()
    const status = text.trim()
    if (status === '202' || status === 'InProgress') {
      await sleep(2000)
      continue
    }
    let parsed = { status }
    try {
      parsed = JSON.parse(text)
    } catch {
      // 非 JSON 响应保留原始 status 文本
    }
    if (parsed.status && parsed.status !== 'Succeeded' && parsed.status !== 'Completed') {
      throw new Error(`[edge] ${action} 未完成：${text}`)
    }
    return parsed
  }
  throw new Error(`[edge] ${action} 轮询超时`)
}

// 1. 上传草稿包
const uploadRes = await fetch(
  `${api}/products/${process.env.EDGE_PRODUCT_ID}/submissions/draft/package`,
  {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/zip' },
    body: pkg,
  },
)
if (uploadRes.status !== 202) await fail(uploadRes, '上传 ZIP')
const uploadLocation = uploadRes.headers.get('location')
if (!uploadLocation) throw new Error('[edge] 上传响应缺少 Location 头')
await pollOperation(uploadLocation, '上传')
console.log('[edge] ZIP 上传成功')

// 2. 提交草稿发布
const publishRes = await fetch(`${api}/products/${process.env.EDGE_PRODUCT_ID}/submissions`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({ notes: `Release ${process.env.GITHUB_REF_NAME ?? 'manual'}` }),
})
if (publishRes.status !== 202) await fail(publishRes, '提交发布')
const publishLocation = publishRes.headers.get('location')
if (publishLocation) await pollOperation(publishLocation, '发布')
console.log('[edge] 已提交发布')
