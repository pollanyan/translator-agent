/**
 * 术语库 zod schema（设置持久化用）。
 *
 * 模型与排序语义见 `src/shared/term-catalog.ts`（纯函数，零 zod）。
 * 证据：原版 `entry.js` 的 `rLe()` / `oLe()` / `aLe()`（4103838-4106300）——
 * 每个术语库是独立对象，带 `active` / `order` / `lastUserOpTime` / `glossaries`。
 */

import { z } from 'zod'

import {
  createDefaultTermLibrary,
  createCustomTermLibrary,
  DEFAULT_TERM_LIBRARY_ID,
  isCustomTermLibrary,
  mergeTermCatalog,
  parseGlossaryCsv,
  sortTermLibraries,
  type GlossaryPair,
  type TermCatalogEntry,
  type TermLibrary,
  type TermListEntry,
} from '../term-catalog.ts'

export const glossaryPairSchema = z.looseObject({
  k: z.string(),
  v: z.string(),
  tl: z.string().optional(),
})

export const termLibrarySchema = z.looseObject({
  id: z.string(),
  name: z.string().default(''),
  description: z.string().default(''),
  author: z.string().default('immersive'),
  active: z.boolean().default(false),
  order: z.number().optional(),
  lastUserOpTime: z.number().optional(),
  langs: z.array(z.string()).default([]),
  langsHash: z.record(z.string(), z.string()).default({}),
  matches: z.array(z.string()).optional(),
  glossaries: z.array(glossaryPairSchema).default([]),
  i18ns: z
    .record(
      z.string(),
      z.looseObject({
        name: z.string().optional(),
        description: z.string().optional(),
      }),
    )
    .default({}),
})

/**
 * 顶层 `termLibraries`。
 *
 * ⚠️ **不能给 `[]` 默认值**：旧配置根本没有这个字段，UI 用「字段是否存在」
 * 区分「旧配置 ⇒ 合成默认库」与「用户删除了默认库 ⇒ 保持空列表」。
 * 写死 `.default([])` 会让两种情况都变成空数组，默认术语库永远消失。
 */
export const termLibrariesSchema = z.array(termLibrarySchema).optional()

export {
  createDefaultTermLibrary,
  createCustomTermLibrary,
  DEFAULT_TERM_LIBRARY_ID,
  isCustomTermLibrary,
  mergeTermCatalog,
  parseGlossaryCsv,
  sortTermLibraries,
}
export type { GlossaryPair, TermCatalogEntry, TermLibrary, TermListEntry }
