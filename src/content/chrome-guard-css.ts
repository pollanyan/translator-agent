/**
 * 顶栏「悬浮译文」CSS（F-372）：保住整页双语口径下 OpenAI 站点的顶部菜单，
 * 同时让译文保持正常字号可读。
 *
 * 演进（真机取证 2026-12-21，Edge 1280×900，openai.com 首页 + /business/learn/）：
 * - F-371 用 `inline` + `0.55em` 小字把译文塞进菜单项 ⇒ 6 项能完整显示，但
 *   译文只有 7.15px、用户反馈「中文太小」。
 * - 加大字号实测：0.8em 时 Customers/Pricing 被右侧按钮挤出；1em 时站点
 *   `nav-desktop:mask-*` 渐变遮罩把右侧菜单淡出；译文 block 换行仍被挤出。
 *   ⇒ 1280 宽下「6 项原文+译文并排 + 正常字号 + 完整可见」物理上放不下。
 * - F-372 改为悬浮：菜单项保持原文正常字号（宽度与翻译前一致，不触发折叠），
 *   译文 wrapper 改成 hover/focus 才显示的浮层、字号 1em、深色底高对比浅字。
 *
 * 真机 DOM 链（两页一致）：`FONT.wrapper` → `SPAN.relative`(已 position:relative)
 * → `SPAN` → `A/BUTTON` → `LI.relative`。浮层挂在 SPAN.relative 上，触发点用
 * A/BUTTON 的 :hover/:focus-visible（键盘可达），浮层 `pointer-events:none` 不挡点击。
 * 首页还会在翻译后撤掉 `nav-desktop` 桌面导航开关，让 nav 的父容器变
 * `display:none`；因此同时用 `:has(> nav)` 保住父容器，否则 nav 自身 display
 * 正确但几何尺寸仍是 0×0（真机复现）。
 * 站点原生菜单还会裁切溢出：nav 带水平 mask、顶层 ul 是 overflow-x-hidden
 * （纵轴随之变 auto），浮层从 64px 菜单行向下伸出时会被裁掉；守卫同时取消
 * 这两层裁剪，否则用户只看到中文上半截。
 *
 * 只作用于 OpenAI 域名的 `body + dual`，不动 main 口径 / 仅译文 / 其它站点。
 * 窄屏（< 63.75rem）不注入，走站点原生折叠；宽屏（>=96rem / 1536px）改为
 * Claude 同款 inline 自动撑宽（收紧菜单项左右 padding 后 1536 可无重叠放下），
 * 1280–1535px 因右侧按钮占位放不下，继续走 hover/focus 浮层。
 */
export const OPENAI_CHROME_GUARD_CSS = `
@media (min-width: 63.75rem) {
  /* 站点原生菜单为避免溢出会裁切：nav 带水平 mask、顶层 ul 是 overflow-x-hidden；
     浮层从 64px 菜单行向下伸出会被它们裁掉/渐隐，因此只在守卫生效时取消。 */
  header nav {
    display: block !important;
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
  /* OpenAI 首页翻译后会撤掉桌面导航开关，nav 的父容器从 flex 变 none；
     只强制 nav 自身 display 仍会得到 0×0，必须同时保住直接父容器。 */
  header div:has(> nav) { display: flex !important; }
  header nav > ul { overflow: visible !important; }
  /* 站点下拉面板 #header-nav-dropdown-panel 是 header 下另一个 fixed z-51 兄弟节点，
     且晚于 header-bar 绘制；不抬高 header-bar 时，面板会盖住伸出 64px 的浮层下半截。 */
  header div[class*="z-51"][class*="fixed"] { z-index: 2147483647 !important; }
  /* 浮层模式同样收紧菜单项左右 padding（16px → 12px）：body+双语下右侧按钮也变宽，
     原菜单在 1280 会溢出 37px 盖到 Log in 上；收紧后 6 项可完整留在 nav 内。 */
  header nav > ul > li > a > span,
  header nav > ul > li > button > span {
    padding-left: 0.75rem !important;
    padding-right: 0.75rem !important;
  }
  header nav .immersive-translate-target-wrapper {
    position: absolute !important;
    top: 100% !important;
    left: 0 !important;
    z-index: 2147483647 !important;
    display: block !important;
    width: max-content !important;
    max-width: 16rem !important;
    padding: 0.35rem 0.6rem !important;
    margin-top: 0.25rem !important;
    font-size: 1em !important;
    line-height: 1.35 !important;
    white-space: normal !important;
    color: #fff !important;
    background: #1f2937 !important;
    border: 1px solid rgba(255, 255, 255, 0.18) !important;
    border-radius: 0.375rem !important;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35) !important;
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
    transition: opacity 120ms ease !important;
  }
  header nav a:hover .immersive-translate-target-wrapper,
  header nav a:focus-visible .immersive-translate-target-wrapper,
  header nav button:hover .immersive-translate-target-wrapper,
  header nav button:focus-visible .immersive-translate-target-wrapper {
    opacity: 1 !important;
    visibility: visible !important;
  }
  @media (prefers-reduced-motion: reduce) {
    header nav .immersive-translate-target-wrapper { transition: none !important; }
  }
}
/* 宽屏（>=1536px / 96rem）按 Claude 同款 inline 自动撑宽：
   - 1280/1440 下 inline 双语会撞右侧搜索/Log in/Try ChatGPT，故从 1536 启用；
   - 站点菜单项原 px-4（左右各 16px）产生大片空白，inline 模式收紧到左右 6px，
     让总宽从约 781/880px 收到约 681/756px，阈值随之从 1680 降到 1536；
   - 需同时放开顶栏容器 max-width，否则首页 1440px 容器仍会把最后一项压到右侧按钮上。 */
@media (min-width: 96rem) {
  header div[class*="max-w-container-desktop"] { max-width: none !important; }
  header div:has(> nav) {
    width: auto !important;
    max-width: none !important;
    flex: 1 1 auto !important;
  }
  header nav > ul { width: auto !important; }
  header nav > ul > li > a > span,
  header nav > ul > li > button > span {
    padding-left: 0.375rem !important;
    padding-right: 0.375rem !important;
  }
  header nav .immersive-translate-target-wrapper {
    position: static !important;
    display: inline !important;
    width: auto !important;
    max-width: none !important;
    padding: 0 !important;
    margin: 0 0 0 0.3em !important;
    font-size: 1em !important;
    line-height: inherit !important;
    white-space: nowrap !important;
    color: inherit !important;
    background: none !important;
    border: 0 !important;
    box-shadow: none !important;
    opacity: 1 !important;
    visibility: visible !important;
    pointer-events: auto !important;
    transition: none !important;
  }
}`

/** 只有 OpenAI 域名需要该守卫（其它站点顶栏不触发该响应式折叠）。 */
export function isOpenAiHost(hostname: string): boolean {
  return /(^|\.)openai\.com$/i.test(hostname)
}

/**
 * 按口径 / 模式 / 站点计算顶栏守卫 CSS；不满足条件时返回空串（不注入）。
 */
export function buildChromeGuardCss(
  translationArea: 'body' | 'main',
  mode: 'dual' | 'translation',
  hostname: string,
): string {
  if (translationArea !== 'body' || mode !== 'dual') return ''
  if (!isOpenAiHost(hostname)) return ''
  return OPENAI_CHROME_GUARD_CSS
}
