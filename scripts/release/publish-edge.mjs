/**
 * Microsoft Edge Add-ons Publish API v1.1：上传 dist ZIP 并提交发布。
 *
 * 所需环境变量（store-release 环境 Secrets）：
 *   EDGE_API_KEY       Partner Center Publish API 页面的 API key
 *   EDGE_CLIENT_ID     Partner Center Publish API 页面的 Client ID
 *   EDGE_PRODUCT_ID    Partner Center 扩展概览页的 128 位 Product ID（GUID）
 *   PACKAGE_PATH       ZIP 包路径（默认 dist-release/extension.zip）
 *
 * 缺失凭据时清晰报错并退出，不静默跳过。
 */

import { readFileSync } from 'node:fs'

const required = ['EDGE_PRODUCT_ID', 'EDGE_CLIENT_ID', 'EDGE_API_KEY']
const missing = required.filter((k) => !process.env[k])
if (missing.length) {
  console.error(`[edge] 缺少凭据：${missing.join(', ')}。请在 store-release 环境 Secrets 中配置。`)
  process.exit(1)
}
const packagePath = process.env.PACKAGE_PATH ?? 'dist-release/extension.zip'
const pkg = readFileSync(packagePath)
const api = 'https://api.addons.microsoftedge.microsoft.com/v1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// v1.1：Client ID + API key，无需 OAuth 令牌
const auth = {
  Authorization: `ApiKey ${process.env.EDGE_API_KEY}`,
  'X-ClientID': process.env.EDGE_CLIENT_ID,
}
console.log('[edge] 鉴权模式：v1.1（ApiKey + X-ClientID）')

async function fail(res, action) {
  throw new Error(`[edge] ${action} 失败 (${res.status}): ${await res.text()}`)
}

const product = process.env.EDGE_PRODUCT_ID

/** Location 头可能是完整 URL，也可能只含 operationID（GUID）。 */
function operationUrl(location, basePath) {
  const loc = location.trim()
  if (/^https?:\/\//i.test(loc)) return loc
  return `${api}/products/${product}/${basePath}/operations/${loc}`
}

async function pollOperation(location, basePath, action) {
  const url = operationUrl(location, basePath)
  for (let i = 0; i < 60; i++) {
    const res = await fetch(url, { headers: auth })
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
    if (parsed.status === 'InProgress') {
      await sleep(2000)
      continue
    }
    if (parsed.status && parsed.status !== 'Succeeded' && parsed.status !== 'Completed') {
      throw new Error(`[edge] ${action} 未完成：${text}`)
    }
    return parsed
  }
  throw new Error(`[edge] ${action} 轮询超时`)
}

// 1. 上传草稿包
const uploadRes = await fetch(`${api}/products/${product}/submissions/draft/package`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/zip' },
  body: pkg,
})
if (uploadRes.status !== 202) await fail(uploadRes, '上传 ZIP')
const uploadLocation = uploadRes.headers.get('location')
if (!uploadLocation) throw new Error('[edge] 上传响应缺少 Location 头')
await pollOperation(uploadLocation, 'submissions/draft/package', '上传')
console.log('[edge] ZIP 上传成功')

// 2. 提交草稿发布
const publishRes = await fetch(`${api}/products/${product}/submissions`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({ notes: `Release ${process.env.GITHUB_REF_NAME ?? 'manual'}` }),
})
if (publishRes.status !== 202) await fail(publishRes, '提交发布')
const publishLocation = publishRes.headers.get('location')
if (publishLocation) await pollOperation(publishLocation, 'submissions', '发布')
console.log('[edge] 已提交发布')
