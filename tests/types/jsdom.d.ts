/**
 * jsdom 的类型声明。
 *
 * 单元测试用 jsdom 搭 DOM（SPEC §5.2：单测中 chrome 全局不存在，需打桩）。
 * jsdom 自带类型但未发布 @types/jsdom，这里只声明用到的那一部分。
 */
declare module 'jsdom' {
  export class JSDOM {
    constructor(html?: string, options?: Record<string, unknown>)
    window: Window & typeof globalThis
  }
}
