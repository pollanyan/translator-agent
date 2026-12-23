#!/usr/bin/env node
/**
 * **manifest / _locales 合法性审计**（F-302）。
 *
 * ## 为什么必须要有
 *
 * 实测事故：`public/_locales/*\/messages.json` 里有 3 个非法 message key
 * （`browser.openOptionsPage` / `browser.toggleTranslatePage` / `show-original`，
 * 含 `.` 与 `-`）⇒ **Chrome 拒绝加载整个扩展**：
 *
 *   Name of a key "browser.openoptionspage" is invalid.
 *   Only ASCII [a-z], [A-Z], [0-9] and "_" are allowed.
 *
 * 而那时：12 步门禁全绿、`ui-smoke` “通过”（它降级成 `file://`）、
 * `verify:i18n` 也通过（只校验源键是否都在，**不管多余键**）。
 * ⇒ 用户手动加载时才暴露。**没有任何门禁检查「Chrome 能否接受这个扩展」**。
 *
 * 用法：`node tools/audit-manifest.mjs [--strict]`
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')
const problems = []
const report = (msg) => problems.push(msg)

/** message key 合法字符：Chrome 硬要求 `[A-Za-z0-9_]`。 */
const MSG_KEY_RE = /^[A-Za-z0-9_]+$/

// ── 1. manifest 基本结构 ──
const MANIFEST = join(root, 'public', 'manifest.json')
if (!existsSync(MANIFEST)) {
  report('public/manifest.json 不存在')
} else {
  const m = JSON.parse(readFileSync(MANIFEST, 'utf8'))

  if (m.manifest_version !== 3) report(`manifest_version 应为 3，实际 ${m.manifest_version}`)
  if (!m.name) report('缺少 name')
  if (!m.version) report('缺少 version')
  if (!m.background?.service_worker) report('缺少 background.service_worker')

  /** MV3 合法权限白名单（含少量 MV2 遗留，只用于抓「明显写错的键」）。 */
  const KNOWN_PERMISSIONS = new Set([
    'storage',
    'activeTab',
    'scripting',
    'contextMenus',
    'declarativeNetRequest',
    'declarativeNetRequestWithHostAccess',
    'tabs',
    'alarms',
    'notifications',
    'offscreen',
    'cookies',
    'webNavigation',
    'downloads',
    'unlimitedStorage',
    'webRequest',
    'idle',
    'clipboardWrite',
    'clipboardRead',
    'sidePanel',
  ])
  for (const p of m.permissions ?? []) {
    if (!KNOWN_PERMISSIONS.has(p)) {
      report(`permissions 里有可疑项 "${p}" —— 不是已知 MV3 权限（顶层键如 commands 不能放这里）`)
    }
  }

  // Chrome Web Store manifest 的 description 上限 132 字符（__MSG_extensionDescription__ 解析后）
  const descKey = /__MSG_([A-Za-z0-9_]+)__/.exec(m.description ?? '')?.[1]
  if (descKey) {
    const enPath = join(root, 'public', '_locales', m.default_locale ?? 'en', 'messages.json')
    if (existsSync(enPath)) {
      const desc = JSON.parse(readFileSync(enPath, 'utf8'))[descKey]?.message ?? ''
      if (desc.length > 132) {
        report(
          `_locales/${m.default_locale ?? 'en'}/${descKey} 长度 ${desc.length} > 132（Chrome Web Store 会拒收）`,
        )
      }
    }
  } else if ((m.description ?? '').length > 132) {
    report(`manifest.description 长度 ${m.description.length} > 132（Chrome Web Store 会拒收）`)
  }

  // CSP 必须自洽（MV3 不允许 remote script）
  const csp = m.content_security_policy?.extension_pages
  if (csp && !/script-src 'self'/.test(csp)) {
    report(`content_security_policy.extension_pages 应包含 script-src 'self'，实际 ${csp}`)
  }
}

// ── 2. _locales 全部 message key 合法 ──
const LOCALES = join(root, 'public', '_locales')
if (existsSync(LOCALES)) {
  const langs = readdirSync(LOCALES).filter((d) => statSync(join(LOCALES, d)).isDirectory())
  for (const lang of langs) {
    const file = join(LOCALES, lang, 'messages.json')
    if (!existsSync(file)) {
      report(`_locales/${lang}/ 缺少 messages.json`)
      continue
    }
    let parsed
    try {
      parsed = JSON.parse(readFileSync(file, 'utf8'))
    } catch (e) {
      report(`_locales/${lang}/messages.json 不是合法 JSON：${e.message}`)
      continue
    }
    for (const key of Object.keys(parsed)) {
      if (!MSG_KEY_RE.test(key)) {
        report(
          `_locales/${lang}/messages.json 的键 ${JSON.stringify(key)} 含非法字符 ` +
            `⇒ **Chrome 会拒绝加载整个扩展**（只允许 [A-Za-z0-9_]）`,
        )
      }
      const entry = parsed[key]
      if (!entry || typeof entry.message !== 'string') {
        report(`_locales/${lang}/${key} 的 message 字段不是字符串`)
      }
    }
  }
  if (!langs.includes('en')) report('default_locale 对应的 _locales/en/ 不存在')
}

// ── 3. manifest 里引用的 __MSG_xxx__ 必须在 en 包里有 ──
const EN = join(LOCALES, 'en', 'messages.json')
if (existsSync(EN) && existsSync(MANIFEST)) {
  const en = JSON.parse(readFileSync(EN, 'utf8'))
  const raw = readFileSync(MANIFEST, 'utf8')
  for (const mm of raw.matchAll(/__MSG_([A-Za-z0-9_]+)__/g)) {
    if (!en[mm[1]]) report(`manifest 引用了 __MSG_${mm[1]}__，但 _locales/en/messages.json 里没有`)
  }
}

// ── 汇总 ──
if (problems.length === 0) {
  console.log('[audit:manifest] ✅ manifest 与 _locales 合法（Chrome 可加载）')
  process.exit(0)
}
console.log(`[audit:manifest] ${strict ? '❌' : 'ℹ️'} 发现 ${problems.length} 个问题：`)
for (const p of problems) console.log(`  - ${p}`)
process.exit(strict ? 1 : 0)
