/**
 * Microsoft Edge Add-ons Publish API：上传 dist ZIP 并提交发布。
 *
 * 支持两种 Partner Center 凭据形态（v1.1 与 v1 自动识别）：
 *   v1.1（新体验）：Client ID + API key
 *     EDGE_API_KEY       Partner Center Publish API 页面生成的 API key
 *   v1（旧体验）：Client ID + Client secret + Access token URL
 *     EDGE_CLIENT_SECRET Partner Center 生成的 Client secret
 *     EDGE_TOKEN_URL     Partner Center 页面显示的 Access token URL（可覆盖默认租户）
 *   EDGE_CLIENT_ID       Partner Center 的 Client ID（两种形态都需要）
 *   EDGE_PRODUCT_ID      Partner Center 的 128 位 product ID（GUID）
 *   PACKAGE_PATH         ZIP 包路径（默认 dist-release/extension.zip）
 *
 * 缺失凭据时清晰报错并退出，不静默跳过。
 */

import { readFileSync } from 'node:fs'

const required = ['EDGE_PRODUCT_ID', 'EDGE_CLIENT_ID']
const missing = required.filter((k) => !process.env[k])
if (missing.length) {
  console.error(`[edge] 缺少凭据：${missing.join(', ')}。请在 store-release 环境 Secrets 中配置。`)
  process.exit(1)
}
if (!process.env.EDGE_API_KEY && !process.env.EDGE_CLIENT_SECRET) {
  console.error('[edge] 缺少 EDGE_API_KEY 或 EDGE_CLIENT_SECRET（至少一项）。')
  process.exit(1)
}
const packagePath = process.env.PACKAGE_PATH ?? 'dist-release/extension.zip'
const pkg = readFileSync(packagePath)
const api = 'https://api.addons.microsoftedge.microsoft.com/v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let auth
if (process.env.EDGE_API_KEY) {
  // v1.1：Client ID + API key，无需 OAuth 令牌
  auth = {
    Authorization: `ApiKey ${process.env.EDGE_API_KEY}`,
    'X-ClientID': process.env.EDGE_CLIENT_ID,
  }
  console.log('[edge] 鉴权模式：v1.1（ApiKey + X-ClientID）')
} else {
  // v1：向 Partner Center 提供的 Access token URL 请求 Bearer 令牌
  const tokenUrl =
    process.env.EDGE_TOKEN_URL ??
    'https://login.microsoftonline.com/5c9eedce-81bc-42f3-8823-48ba6258b391/oauth2/v2.0/token'
  const tokenRes = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.EDGE_CLIENT_ID,
      client_secret: process.env.EDGE_CLIENT_SECRET,
      scope: 'https://api.addons.microsoftedge.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  })
  if (!tokenRes.ok) {
    throw new Error(
      `[edge] 获取 access token 失败 (${tokenRes.status}): ${await tokenRes.text()}\n` +
        `提示：请核对 Partner Center Publish API 页面显示的 Access token URL，并在 store-release 环境设置 EDGE_TOKEN_URL。`,
    )
  }
  const { access_token: token } = await tokenRes.json()
  auth = { Authorization: `Bearer ${token}` }
  console.log('[edge] 鉴权模式：v1（Bearer token）')
}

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
