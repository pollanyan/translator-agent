/**
 * `content_guard.js` 式注入守卫（原版 v1.34.4 的「是否该在此 frame 运行主脚本」
 * 判定，逐字复刻可观察行为）。
 *
 * 原版架构：manifest `content_scripts` 只声明轻量 `content_guard.js`
 * （`document_start` + `all_frames` + `match_about_blank`），由它判断当前
 * frame 是否该注入 4MB 的 `content_main.js`。判定链（`content_guard.js` 逐字）：
 *
 * ```js
 * function X(){ try{ return globalThis.self !== globalThis.top } catch{ return true } }
 * // 顶层 frame → Ze("top-frame") 无条件注入主脚本
 * // iframe → Yt() 检查：
 * function Yt(t){
 *   let e=false; try{ globalThis.parent.location.href; e=true } catch{ e=false }  // 同源
 *   try{
 *     let g=globalThis.frameElement;
 *     if(g instanceof HTMLIFrameElement){
 *       let C=g.clientWidth, f=g.clientHeight;
 *       if(q(C,f)){ /* 尺寸<=1 → 隐藏 iframe *\/ t(); return }   // skip load
 *     }
 *   } catch{ /* 跨域 frameElement 访问被阻断 *\/ }
 *   // 其余：postMessage 确认「load-visible」后注入；「response invisible」跳过
 * }
 * function q(t,e){ return t<=1 || e<=1 }
 * ```
 *
 * 本项目 `content.js` 仅 148KB（远小于原版 4MB），不搞「轻守卫 + 动态 import
 * 主脚本」的两段式，而是**在 content 入口处等价复刻守卫的判定**：隐藏 iframe
 * （`frameElement` 的 clientWidth 或 clientHeight <= 1px）不启动翻译逻辑。
 * 这是对原版守卫**可观察行为**（隐藏 iframe 不翻译）的等价实现，避免在
 * 第三方隐藏 iframe（广告/跟踪）里产生无效扫描与请求。
 *
 * ⚠️ 只复刻「隐藏 iframe 跳过」这一条守卫；原版还有 domain 黑名单
 * （`login.dingtalk.com` / `open.weixin.qq.com`）与 cloudflare challenge 页
 * 判定，二者都依赖运行时配置/网络判断，且不在 DESIGN §6.1 的守卫范围内，
 * 登记为有意不实现（见 ALIGNMENT）。
 */

export interface FrameGuardContext {
  /** 当前 window 是否为 iframe（`self !== top`）。 */
  isIframe: boolean
  /** iframe 元素的 clientWidth（非 iframe 时为 0）。 */
  frameClientWidth: number
  /** iframe 元素的 clientHeight（非 iframe 时为 0）。 */
  frameClientHeight: number
  /**
   * 是否成功读到了 iframe 尺寸（同源 iframe 能读到；跨域 iframe 的 frameElement
   * 为 null/不可读 ⇒ false）。跨域时尺寸未知，不能据此判「隐藏」——原版
   * content_guard.js 走 postMessage 协商确认可见后注入，等价于放行。
   */
  sizeKnown: boolean
}

/**
 * 读取当前 frame 的守卫上下文（纯读取，不做判定）。
 *
 * 顶层 frame：`isIframe=false`（`self === top`），或跨域访问 `top` 抛错时
 * 视为 iframe（原版 `X()` 的 `catch { return true }`）。
 */
/**
 * 读取 iframe 元素的客户区尺寸（原版 `content_guard.js` 的 `g.clientWidth/f`）。
 *
 * 2026-11-20（v0.0.42）从 `readFrameGuardContext` 抽出为纯函数，便于单测覆盖
 * isolated world 的构造器陷阱：内容脚本的 `HTMLIFrameElement` 与主世界 DOM 不是
 * 同一个构造器 ⇒ 旧代码 `frame instanceof HTMLIFrameElement` 恒 false ⇒ 尺寸 0 ⇒
 * 可见 iframe 被误判为隐藏、整个 iframe 不翻译。改用 nodeType + tagName 判定，
 * 与项目 isConnectedElement 等处一致，不依赖构造器。
 */
export function readIframeSize(frame: unknown): { width: number; height: number } {
  if (
    frame &&
    typeof frame === 'object' &&
    (frame as Node).nodeType === 1 &&
    (frame as Element).tagName === 'IFRAME'
  ) {
    return {
      width: (frame as HTMLElement).clientWidth,
      height: (frame as HTMLElement).clientHeight,
    }
  }
  return { width: 0, height: 0 }
}

export function readFrameGuardContext(): FrameGuardContext {
  let isIframe = false
  try {
    isIframe = globalThis.self !== globalThis.top
  } catch {
    // 跨域访问 top 抛错 → 原版 X() 返回 true（视为 iframe）
    isIframe = true
  }
  let frameClientWidth = 0
  let frameClientHeight = 0
  let sizeKnown = false
  if (isIframe) {
    try {
      const frame = globalThis.frameElement
      // 跨域 iframe 里 frameElement 为 null（或访问抛错）⇒ 尺寸未知。
      if (frame && (frame as Node).nodeType === 1 && (frame as Element).tagName === 'IFRAME') {
        const size = readIframeSize(frame)
        frameClientWidth = size.width
        frameClientHeight = size.height
        sizeKnown = true
      }
    } catch {
      // 跨域 frameElement 访问被阻断 → sizeKnown 保持 false（放行）
    }
  }
  return { isIframe, frameClientWidth, frameClientHeight, sizeKnown }
}

/**
 * 是否应跳过当前 frame 的翻译逻辑（原版 `q(C,f) = C<=1 || f<=1`）。
 *
 * 顶层 frame 永不跳过（原版 `Ze("top-frame")` 无条件注入）。
 * 隐藏 iframe（任一尺寸 <= 1px）跳过。
 */
export function shouldSkipInvisibleFrame(ctx: FrameGuardContext): boolean {
  if (!ctx.isIframe) return false
  // 跨域 iframe 读不到 frameElement（sizeKnown=false）⇒ 不能据 0 尺寸判隐藏。
  // 原版 content_guard.js 对此走 postMessage 协商确认可见后注入 ⇒ 等价于放行；
  // 这里直接放行，让跨域 iframe 正常翻译（用户三语页正文正是这种跨域 iframe）。
  if (!ctx.sizeKnown) return false
  // 原版 q(C,f)：同源 iframe 的 clientWidth 或 clientHeight 任一 <= 1 即判隐藏。
  return ctx.frameClientWidth <= 1 || ctx.frameClientHeight <= 1
}
