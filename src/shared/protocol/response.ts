/**
 * 消息响应工具（无 zod 依赖）。
 *
 * 单独成文件，让 UI 侧（popup / options）能引用响应构造器
 * 而不必把 zod 打进 bundle（content.js 已因此从 727KB 降到 15KB）。
 */

/** 统一响应（DESIGN §11.2）。 */
export type Response<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; path?: string } }

/** 构造成功响应。 */
export function ok<T>(data: T): Response<T> {
  return { ok: true, data }
}

/** 构造失败响应。 */
export function fail(code: string, message: string, path?: string): Response<never> {
  return { ok: false, error: { code, message, ...(path ? { path } : {}) } }
}
