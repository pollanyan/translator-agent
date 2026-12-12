# 渲染提交调度（`shouldDeferTranslationCommit`）复刻方案

> 状态：**定案「不实现」**（v0.0.314）。§1-6 是方案评估，§7-8 是量证与最终判定。
> 结论一句话：原版有这条机制（`shouldDeferTranslationCommit`），但我方实测
> 写入 300 段只要 **3 ms**，没有它要解决的问题 ⇒ 不复制，登记为 D-* 附量证。
>
> 依据：`ALIGNMENT` F-288 复核发现 `longHtmlTextLength` 定性错误 —— 它不是
> 「效果低」，而是 `mit()` 里决定 `shouldDeferTranslationCommit` 的输入之一。

## 1. 原版机制（逐行取证）

### 1.1 判定：`mit()`（`content_main/entry.js:22827-22841`）

```js
function mit({ ctx, engineCtx, paragraphs, isLongImmediateHtml, inArticleContext }) {
  let o = ctx.config.rawUserConfig?.adaptiveRenderPressureState
       || ctx.config.adaptiveRenderPressureState
  if (o === "normal") return false
  if (o === "moderate" || o === "high") return true
  let a = ov(ctx)                       // 同 Pj() 归一后的状态
  if (a === "moderate" || a === "high"
      || paragraphs.some((l) => l.isHoverTranslate)
      || Pbe() >= tit                   // ⚠️ 队列积压 ≥ 8 条
      || (isLongImmediateHtml && inArticleContext)) return true
  let s = ctx.rule.longHtmlTextLength || LONG_TEXT_LENGTH   // 出厂 500000
  return !!engineCtx && inArticleContext
      && engineCtx.allTextLength > s
      && engineCtx.ctx?.state?.translationStartMode === "immediate"
}
```

| 常量 | 值 | 位置 |
|---|---:|---|
| `tit` | **8** | `entry.js:22542` |
| `LONG_TEXT_LENGTH` | 500000 | 同模块 |
| `Lbe`（`commitBudgetMs`）| **12** | `entry.js:22544` |

**出厂配置事实**（`original-1354/default_config.json`）：
`adaptiveRenderPressureState` **不存在** ⇒ 走后半段判定。
⇒ 默认配置下，**下列任一条件**开启延迟提交：
- 队列积压 ≥ 8 条
- 该批含悬停翻译段落
- 长即时 HTML + 文章上下文
- 整页纯文本 > 500000 且 `translationStartMode === 'immediate'`

### 1.2 生效点（`entry.js:24775` / `24780` / `25329`）

```js
// 24775
R.shouldDeferTranslationCommit = b || !!R.isHoverTranslate
// 24780 —— 仅埋点
bn.configureSample(j, {
  commitMode: R.shouldDeferTranslationCommit ? 'deferred' : 'inline',
  commitBudgetMs: Lbe,
}, ...)
// 25329 —— 真正分流
if (g.shouldDeferTranslationCommit && !e && t) {
  if (bn.has(l)) bn.mark(l, 'commit_queued', performance.now())
  lit({ onDiscard, priority: git(g), enqueuedAt: performance.now(),
        paragraph: g, paragraphId: g.id, execute })
  return
}
execute()
```

### 1.3 队列与排空（约 300 行）

| 符号 | 位置 | 职责 |
|---|---|---|
| `ao` | 22545 | 三个优先级队列 `user-blocking` / `user-visible` / `background` |
| `lit(e)` | 22757 | 入队 + `kE()`（若该优先级需要立即排空）|
| `kE()` | 22632 | 排空 `AE`（待唤醒的 resolve 集合）|
| `oit(p)` | 22637 | `user-blocking` / `user-visible` ⇒ true（立即排空）|
| `Uz(p)` | 22696 | 启动排空（`ME`/`TE` 防重入）|
| `iit(p)` | 22601 | **按优先级计算等待**：`user-blocking` → `requestAnimationFrame`；其余 → `Mz(p) - vE(p)` 毫秒超时 + `Az()` 空闲调度竞速 |
| `Pbe()` | 22554 | 三队列长度之和（**喂回 `mit()`**）|
| `uit(p)` | ~22770 | 优先级提升（`render_commit_promoted_count`）|
| `Nbe()` | 22645 | 全清（换页/取消时）|

## 2. 我方现状

**没有「延迟提交」这个概念。** 架构是：

```
观察器回调 → enqueueParagraph() → scheduleFlush()（250ms 起，最多 1500ms，≥6 项）
→ flush() → 发请求 → 响应到达 → **同步 for 循环把整批全部落位**
```

- `BATCH_MIN_WAIT_MS = 250` / `BATCH_MAX_WAIT_MS = 1500` / `BATCH_MIN_ITEMS = 6`
- 单批上限当时记录为 300 段
- 写入是同步的（`src/content/index.ts:2785` 起 `for (const entry of batch)`）

⇒ **一批 300 段会在一个任务里连写 300 个 wrapper**。原版 `commitBudgetMs = 12`
正是为了把这件事切成 12ms 一片。

## 3. 差异的实际影响（不夸大）

| 场景 | 原版 | 我方 |
|---|---|---|
| 常规文章（几十段）| 队列积压 < 8 ⇒ **inline**，与现在相同 | 相同 |
| 大页面首次批量（数百段）| 积压 ≥ 8 ⇒ **deferred**，12ms/片 | **一个任务写完** ⇒ 可能长任务（>50ms）|
| 悬停翻译 | 强制 deferred | 悬停是单段即时，无批量 |

⇒ 影响面 = **大页面首次翻译时的主线程长任务**。不是功能错误，
是「首屏卡顿」类体验问题。**不修不会错，修了更接近原版**。

## 4. 三个可选方案

### 方案 A：完整复刻调度器（约 300 行 + 测试）

照抄 `ao` / `lit` / `iit` / `Uz` / `uit` / `Nbe`，`shouldDeferTranslationCommit`
为真时走队列，用 `requestIdleCallback`/`setTimeout` 按 12ms 预算分片。

- ✅ 行为最接近原版（含优先级提升、取消语义）
- ❌ 与现有 `flush()` 架构叠加，重入风险高
- ❌ 300 行新代码 + 需 e2e 验证流畅度（本机 e2e 跑不了，F-267）

### 方案 B：在 `flush()` 的落位循环上分片（约 40 行）

保留现有架构，只把「一批响应 → 落位」拆成按时间预算的分片：

```ts
// 伪代码
const COMMIT_BUDGET_MS = 12   // 原版 Lbe
async function commitInSlices(batch, apply) {
  let start = performance.now()
  for (const entry of batch) {
    apply(entry)
    if (performance.now() - start >= COMMIT_BUDGET_MS) {
      await new Promise((r) => setTimeout(r, 0))   // 让出主线程
      start = performance.now()
    }
  }
}
```

- ✅ 改动小、风险可控、直接解决长任务
- ✅ `12` 有原版证据（`Lbe`）
- ⚠️ **不是**原版机制（原版是「拿到译文先入队，稍后提交」；
  方案 B 是「已经决定提交了，分片写」）⇒ 需在 `ALIGNMENT` 登记为 **D-\*（有意差异）**

### 方案 C：不实现，登记为已知差异

- ✅ 零风险
- ❌ 与原版行为有差异，且**这是 SPEC §8 意义上「可观察行为」**（首屏卡顿能感知）

## 5. 建议（👉 已被 §7 量证推翻，见 §8）

~~**方案 B**~~，理由：

1. 原版的核心目的（**避免一次性写爆 DOM**）达到了；
2. `12ms` 直接取自原版 `Lbe`，不是自拟数值；
3. 风险与改动量最小，不引入第二套调度器；
4. 与原版的差异（入队 vs 分片）**如实登记为 D-\*，不谎称「完整复刻」**。

**但需先量证**：在真实大页面上确认我方当前确实存在 >50ms 长任务。
本机 e2e 无法跑（F-267），只能用 `npm run test:performance` 的既有夹具页
（`tests/e2e/performance.spec.ts`）看能否测到。

## 6. 未决议题（已于 §7 全部作答）

- [x] 是否先做**量证**（长任务实测）再决定 A/B/C？ → 已做，见 §7
- [x] 若选 B，分片间隔用 `setTimeout(0)` 还是 `requestAnimationFrame`？ → 不需要分片
- [x] 分片后 `resolvedIds` / loading 清理时机是否需要跟着改？ → 不改代码

---

## 7. 量证结果（v0.0.314，**推翻第 3 节的假设**）

在真实 Chromium（无头）里实测「一次性插入 N 个译文 wrapper」的耗时，
每个 wrapper 为 `<font.imt-target> > font` + 约 60 字中文（真实段落量级）：

| N | 插入（纯 DOM 构建）| 含强制布局（`getBoundingClientRect`）|
|---:|---:|---:|
| 50 | 0.00 ms | 619 ms（**首次调用的样式计算**，含内联样式表初始化）|
| 100 | 0.00 ms | 2 ms |
| 200 | 0.00 ms | 2 ms |
| 300 | 0.00 ms | **3 ms** |
| 500 | 0.00 ms | **5 ms** |

复测命令（可重现）：在空白页 `evaluate` 里构建 N 个 wrapper 并
`getBoundingClientRect()` 一次。首次 619ms 是**样式表首次计算**的固定开销，
与 N 无关（第二次起 100→500 只从 2ms 涨到 5ms）。

### 结论

**「一批写 300 个 DOM 会卡顿」不成立。** 300 段 ≈ **3 ms**，
远低于长任务阈值（50 ms）。

### 我方落位循环是否有布局抖动？

`src/content/index.ts` 的落位循环（约 2704-2760 行）**不读布局** ——
`getBoundingClientRect` / `getComputedStyle` 只出现在：

| 位置 | 用途 | 是否在落位循环 |
|---|---|---|
| `index.ts:1645` | 跳过隐藏元素的**观测**判定 | ❌ 采集期 |
| `index.ts:2831-2835` | 容器 rect 的**可见性**判定 | ❌ 采集期 |
| `index.ts:2997` | `getBoundingClientRect` 恒 0×0 的元素说明 | ❌ 注释 |

⇒ **无读写交替 ⇒ 无 layout thrashing**。

### 修正后的判定

| 项 | 原假设 | 实测 |
|---|---|---|
| 300 段写入耗时 | 「会卡顿」 | **3 ms** |
| 是否需要分片 | 「需要」 | **不需要** |
| 与原版的可观察差异 | 「首屏卡顿」 | **无可观察差异** |

⇒ `longHtmlTextLength` / `shouldDeferTranslationCommit` 这条链路，
在我方架构下**没有等价缺陷**。原版做延迟提交是为了**在 12ms 预算内穿插
其他优先级任务**（`user-blocking` 用 rAF 抢占），属**调度公平性**，
不是「写入太慢必须切」。

## 8. 最终判定（取代第 5 节的建议）

**方案 C：不实现，登记为已知差异 + 量证结论。**

理由：
1. 原版机制的目的（避免长任务）在我方**实测不存在**（3 ms）；
2. 完整复刻调度器（方案 A）的收益是「优先级公平性」，
   而我方是**批量 flush**，本来就没有多优先级任务竞争 → **无收益**；
3. 方案 B 是在解一个不存在的问题 —— **加了代码反而增加复杂度与回归风险**。

**登记**：`ALIGNMENT` D-* —— 「不实现渲染提交调度器 `shouldDeferTranslationCommit`，
理由是量证显示等价写入耗时 3ms，无长任务风险；原版的优先级公平性在我方
批量架构下无对应场景。附量证表格。」

> 这一条是**证据推翻假设**的典型样本：F-288 复核说「定性错误、有真实缺口」，
> 本轮量证后发现**缺口存在但在我方架构下不可观察** ——
> 既不能继续写「效果低」（那是错的），也不能写「必须补」（那是没量证的）。
