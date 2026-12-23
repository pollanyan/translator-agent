/**
 * F-372：顶栏「悬浮译文」CSS 的口径 / 模式 / 站点三条件守卫。
 *
 * 该函数决定是否在页面注入 OpenAI 顶栏修复样式（见 src/content/chrome-guard-css.ts）。
 * 真机证据与 CSS 策略出处见该模块头注释；这里锁住「何时注入 / 何时不注入」，
 * 防止未来改动把规则泄漏到 main 口径、仅译文模式或非 OpenAI 站点。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  buildChromeGuardCss,
  isOpenAiHost,
  OPENAI_CHROME_GUARD_CSS,
} from '../../src/content/chrome-guard-css.ts'

describe('buildChromeGuardCss：仅整页 + 双语 + OpenAI 域名注入顶栏悬浮译文守卫', () => {
  it('body + dual + openai.com ⇒ 返回 nav 强制显示与 hover/focus 浮层 CSS', () => {
    const css = buildChromeGuardCss('body', 'dual', 'openai.com')
    assert.equal(css, OPENAI_CHROME_GUARD_CSS)
    assert.match(css, /header nav\s*\{[^}]*display:\s*block\s*!important/)
    assert.match(
      css,
      /header nav\s*\{[^}]*mask-image:\s*none\s*!important/,
      '取消 nav 的水平 mask，避免右侧菜单项/浮层被渐隐',
    )
    assert.match(
      css,
      /header nav > ul\s*\{[^}]*overflow:\s*visible\s*!important/,
      '放开顶层 ul 的 overflow，避免向下伸出的浮层被裁切',
    )
    assert.match(css, /header div:has\(\s*>\s*nav\s*\)\s*\{[^}]*display:\s*flex\s*!important/)
    assert.match(
      css,
      /header nav \.immersive-translate-target-wrapper\s*\{[^}]*position:\s*absolute\s*!important/,
    )
    assert.match(
      css,
      /header nav \.immersive-translate-target-wrapper\s*\{[^}]*font-size:\s*1em\s*!important/,
    )
    assert.match(
      css,
      /header nav \.immersive-translate-target-wrapper\s*\{[^}]*pointer-events:\s*none\s*!important/,
    )
    assert.match(
      css,
      /header div\[class\*="z-51"\]\[class\*="fixed"\]\s*\{[^}]*z-index:\s*2147483647\s*!important/,
      'header-bar 必须抬到站点下拉面板 z-51 之上，否则浮层底部被弹出菜单盖住',
    )
    assert.match(
      css,
      /padding-left:\s*0\.75rem\s*!important/,
      '浮层模式应收紧菜单项 padding，避免 1280 下 Foundation 溢出盖到 Log in',
    )
    assert.ok(
      css.includes('header nav a:hover .immersive-translate-target-wrapper'),
      '鼠标悬停应显示译文浮层',
    )
    assert.ok(
      css.includes('header nav a:focus-visible .immersive-translate-target-wrapper'),
      '键盘聚焦应显示译文浮层',
    )
    assert.ok(
      css.includes('header nav button:focus-visible .immersive-translate-target-wrapper'),
      'button 键盘聚焦也应显示译文浮层',
    )
    assert.ok(
      css.includes('@media (prefers-reduced-motion: reduce)'),
      '减少动效偏好下应关闭浮层淡入过渡',
    )
    assert.doesNotMatch(css, /font-size:\s*0\.55em/, '不得退回挤在菜单行里的小字方案')
    assert.match(css, /@media \(min-width: 63\.75rem\)/, '窄屏仍走站点原生折叠')
    assert.ok(css.includes('@media (min-width: 96rem)'), '1536px 起应启用 Claude 式 inline 撑宽')
    const wideCss = css.slice(css.indexOf('@media (min-width: 96rem)'))
    assert.match(
      wideCss,
      /header div\[class\*="max-w-container-desktop"\]\s*\{\s*max-width:\s*none\s*!important/,
      '宽屏需放开首页 1440px 顶栏容器，否则撑宽后仍撞右侧按钮',
    )
    assert.match(
      wideCss,
      /padding-left:\s*0\.375rem\s*!important/,
      '宽屏 inline 应收紧菜单项左右 padding，避免大片空白并降低阈值',
    )
    assert.match(
      wideCss,
      /\.immersive-translate-target-wrapper\s*\{[^}]*position:\s*static\s*!important/,
      '宽屏译文应回到 inline 文档流',
    )
    assert.match(
      wideCss,
      /\.immersive-translate-target-wrapper\s*\{[^}]*display:\s*inline\s*!important/,
      '宽屏译文应以 inline 撑开菜单项',
    )
    assert.match(wideCss, /\.immersive-translate-target-wrapper\s*\{[^}]*opacity:\s*1\s*!important/)
    assert.match(
      wideCss,
      /\.immersive-translate-target-wrapper\s*\{[^}]*visibility:\s*visible\s*!important/,
    )
  })

  it('main 口径不注入（顶栏被 default-translate=no 排除，菜单本就正常）', () => {
    assert.equal(buildChromeGuardCss('main', 'dual', 'openai.com'), '')
  })

  it('仅译文模式不注入（in-place 不改 DOM 结构，菜单本就正常）', () => {
    assert.equal(buildChromeGuardCss('body', 'translation', 'openai.com'), '')
  })

  it('非 OpenAI 域名不注入（其它站点不触发该响应式折叠）', () => {
    assert.equal(buildChromeGuardCss('body', 'dual', 'example.com'), '')
    assert.equal(buildChromeGuardCss('body', 'dual', 'notopenai.com'), '')
  })

  it('isOpenAiHost：子域名命中、后缀伪装不命中', () => {
    assert.equal(isOpenAiHost('openai.com'), true)
    assert.equal(isOpenAiHost('www.openai.com'), true)
    assert.equal(isOpenAiHost('platform.openai.com'), true)
    assert.equal(isOpenAiHost('OPENAI.COM'), true)
    assert.equal(isOpenAiHost('notopenai.com'), false)
    assert.equal(isOpenAiHost('openai.com.evil.test'), false)
  })
})
