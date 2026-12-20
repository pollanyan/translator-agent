/**
 * `tools/lib/original-plugin.mjs` 的类型声明。
 *
 * 该模块是 `.mjs`（供 `tools/*.mjs` 与 `tests/comparison/collect.ts` 共用），
 * TS 需要显式声明才能在 `tsc --noEmit` 下通过。
 */

/** 当前基线版本号（与 SPEC §1 一致）。 */
export declare const BASELINE_VERSION: string

/** 工作区内的长期依据副本目录（本机取证目录、不入库）。 */
export declare const REPO_ORIGINAL_DIR: string

export interface ResolveOriginalPluginOptions {
  /** 环境变量（默认 `process.env`）。 */
  env?: Record<string, string | undefined>
  /** 仓库根目录（默认由本文件位置推导）。 */
  root?: string
}

/** 解析原版插件目录；版本不是基线版本就抛错。 */
export declare function resolveOriginalPluginDir(opts?: ResolveOriginalPluginOptions): string

/** 同上，但失败时返回 `null` 而不抛错。 */
export declare function tryResolveOriginalPluginDir(
  opts?: ResolveOriginalPluginOptions,
): string | null
