/**
 * 视口 rootMargin / 延迟渲染开关的差分测试。
 *
 * 手法与 `paragraph-prefilter.test.ts` 一致：把 v1.34.4
 * `content_main.js` @1798683-1799142 的 `joe/zoe/r5/yge` **逐字抄成参考实现**，
 * 再枚举配置组合做差分，避免「自己测自己」。
 *
 * 重点是 `yge()` 的 **px 口径**：出厂 `[0,0,2,0]` × innerHeight(900)
 * = `"0px 0px 1800px 0px"`；本项目此前写 `0px 0px 200% 0px`
 * （按 root 宽度解析 ⇒ 1440 宽屏 ≈ 2880px）。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_DEFERRED_ROOT_MARGIN,
  DEFAULT_VISIBLE_SCREENS,
  deferredRenderRootMargin,
  isDeferredRenderEnabled,
  resolveVisibleScreens,
  visibleRootMargin,
  type ViewportConfig,
  type ViewportRawOverrides,
} from '../../src/content/viewport-margin.ts'

// ---------------------------------------------------------------------------
// 原版参考实现（逐字抄自 content_main.js @1798683 / @1799017 / @1799142 / @2371183）
// ---------------------------------------------------------------------------

interface RefConfig {
  visibleObserverScreens?: number[]
  deferredRenderRootMargin?: string
  enableDeferredRender?: boolean
  rawUserConfig?: ViewportRawOverrides
}

function refJoe(e: RefConfig, t: ViewportRawOverrides = {}): number[] {
  if (t?.visibleObserverScreens) return t.visibleObserverScreens
  if (t?.immediateTranslationTextCount) {
    if (t.immediateTranslationTextCount >= 5e3) return [1, 0, 3, 0]
    if (t.immediateTranslationTextCount >= 1e4) return [2, 0, 4, 0]
    if (t.immediateTranslationTextCount == 0) return [0, 0, 0, 0]
  }
  return e.visibleObserverScreens || [0, 0, 2, 0]
}

function refYge(e: RefConfig, innerHeight: number): string {
  return refJoe(e, e.rawUserConfig || {})
    .map((n) => n * innerHeight + 'px')
    .join(' ')
}

function refZoe(e: RefConfig, t: ViewportRawOverrides = {}): string {
  return t?.deferredRenderRootMargin
    ? t.deferredRenderRootMargin
    : e.deferredRenderRootMargin || '0% 0px 35% 0px'
}

function refR5(e: RefConfig, t: ViewportRawOverrides = {}): boolean {
  return t?.enableDeferredRender === false || e.enableDeferredRender === false
    ? false
    : (t?.enableDeferredRender === true, true)
}

// ---------------------------------------------------------------------------

const CONFIGS: { config: ViewportConfig; raw: ViewportRawOverrides; ref: RefConfig }[] = [
  { config: {}, raw: {}, ref: {} },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: {},
    ref: { visibleObserverScreens: [0, 0, 2, 0] },
  },
  {
    config: { visibleObserverScreens: [0, 0, 0, 0] },
    raw: {},
    ref: { visibleObserverScreens: [0, 0, 0, 0] },
  },
  {
    config: { visibleObserverScreens: [1, 0, 3, 0] },
    raw: { visibleObserverScreens: [0, 0, 2, 0] },
    ref: {
      visibleObserverScreens: [1, 0, 3, 0],
      rawUserConfig: { visibleObserverScreens: [0, 0, 2, 0] },
    },
  },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: { immediateTranslationTextCount: 4999 },
    ref: {
      visibleObserverScreens: [0, 0, 2, 0],
      rawUserConfig: { immediateTranslationTextCount: 4999 },
    },
  },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: { immediateTranslationTextCount: 5000 },
    ref: {
      visibleObserverScreens: [0, 0, 2, 0],
      rawUserConfig: { immediateTranslationTextCount: 5000 },
    },
  },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: { immediateTranslationTextCount: 10000 },
    ref: {
      visibleObserverScreens: [0, 0, 2, 0],
      rawUserConfig: { immediateTranslationTextCount: 10000 },
    },
  },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: { immediateTranslationTextCount: 0 },
    ref: {
      visibleObserverScreens: [0, 0, 2, 0],
      rawUserConfig: { immediateTranslationTextCount: 0 },
    },
  },
  {
    config: { visibleObserverScreens: [0, 0, 2, 0] },
    raw: { immediateTranslationTextCount: 1 },
    ref: {
      visibleObserverScreens: [0, 0, 2, 0],
      rawUserConfig: { immediateTranslationTextCount: 1 },
    },
  },
]

describe('viewport-margin：与原版 joe/yge/zoe/r5 逐字差分', () => {
  it('resolveVisibleScreens 在所有配置组合上与原版一致', () => {
    for (const { config, raw, ref } of CONFIGS) {
      assert.deepEqual(
        resolveVisibleScreens(config, raw),
        refJoe(ref, ref.rawUserConfig),
        `config=${JSON.stringify(config)} raw=${JSON.stringify(raw)}`,
      )
    }
  })

  it('visibleRootMargin 用 innerHeight 的像素值，四种视口高度都一致', () => {
    for (const height of [0, 600, 900, 1440]) {
      for (const { config, raw, ref } of CONFIGS) {
        assert.equal(
          visibleRootMargin(config, raw, height),
          refYge(ref, height),
          `height=${height} config=${JSON.stringify(config)} raw=${JSON.stringify(raw)}`,
        )
      }
    }
  })

  it('出厂配置在 900 高视口下是 0px 0px 1800px 0px（不是 200%）', () => {
    assert.equal(visibleRootMargin({}, {}, 900), '0px 0px 1800px 0px')
    assert.equal(visibleRootMargin({}, undefined, 900), refYge({}, 900))
    assert.ok(!visibleRootMargin({}, {}, 900).includes('%'))
    assert.deepEqual(DEFAULT_VISIBLE_SCREENS, [0, 0, 2, 0])
  })

  it('站点规则 [0,0,0,0] 覆盖出厂值 → 全 0 像素', () => {
    assert.equal(
      visibleRootMargin({ visibleObserverScreens: [0, 0, 0, 0] }, {}, 900),
      '0px 0px 0px 0px',
    )
  })

  it('immediateTranslationTextCount 的不可达分支按原版保留（>=10000 先被 >=5000 截胡，0 因 falsy 不进）', () => {
    assert.deepEqual(
      resolveVisibleScreens({}, { immediateTranslationTextCount: 10000 }),
      [1, 0, 3, 0],
    )
    assert.deepEqual(resolveVisibleScreens({}, { immediateTranslationTextCount: 0 }), [0, 0, 2, 0])
  })

  it('deferredRenderRootMargin 与 zoe 一致（raw 优先、空串回退）', () => {
    const cases: [ViewportConfig, ViewportRawOverrides, RefConfig][] = [
      [{}, {}, {}],
      [{ deferredRenderRootMargin: '' }, {}, {}],
      [
        { deferredRenderRootMargin: '10px 0px 0px 0px' },
        {},
        { deferredRenderRootMargin: '10px 0px 0px 0px' },
      ],
      [
        { deferredRenderRootMargin: '10px 0px 0px 0px' },
        { deferredRenderRootMargin: '50% 0px 0px 0px' },
        {
          deferredRenderRootMargin: '10px 0px 0px 0px',
          rawUserConfig: { deferredRenderRootMargin: '50% 0px 0px 0px' },
        },
      ],
    ]
    for (const [config, raw, ref] of cases) {
      assert.equal(
        deferredRenderRootMargin(config, raw),
        refZoe(ref, ref.rawUserConfig),
        `${JSON.stringify(config)} / ${JSON.stringify(raw)}`,
      )
    }
    assert.equal(DEFAULT_DEFERRED_ROOT_MARGIN, '0% 0px 35% 0px')
  })

  it('isDeferredRenderEnabled 与 r5 一致：只有显式 false 才关闭', () => {
    const cases: [ViewportConfig, ViewportRawOverrides, RefConfig][] = [
      [{}, {}, {}],
      [{ enableDeferredRender: true }, {}, { enableDeferredRender: true }],
      [{ enableDeferredRender: false }, {}, { enableDeferredRender: false }],
      [{}, { enableDeferredRender: false }, { rawUserConfig: { enableDeferredRender: false } }],
      [
        { enableDeferredRender: false },
        { enableDeferredRender: true },
        { enableDeferredRender: false, rawUserConfig: { enableDeferredRender: true } },
      ],
      [{}, { enableDeferredRender: true }, { rawUserConfig: { enableDeferredRender: true } }],
    ]
    for (const [config, raw, ref] of cases) {
      assert.equal(
        isDeferredRenderEnabled(config, raw),
        refR5(ref, ref.rawUserConfig),
        `${JSON.stringify(config)} / ${JSON.stringify(raw)}`,
      )
    }
  })
})
