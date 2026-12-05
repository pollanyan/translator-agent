# toast / 错误提示子系统 —— 实施方案

> 2026-12-05 · 证据基线 `recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`
> 状态：**待用户批复后实施**

## 0. 为什么做这个

不是「为了消灭 parity 列表里的数字」。真实原因是**当前用户看不到任何翻译失败**：

| 现状 | 后果 |
|---|---|
| `src/content/index.ts` 里 11 个 `catch` 全部 `console.warn` 或静默 | 翻译失败时页面**毫无变化**，用户以为「这站没内容」 |
| 无 `showErrorModal` / 无内联错误元素 | 没有「重试」入口 —— 只能整页重新触发 |
| 无任何 toast | `aiTranslatedCheck`（页面已被别的 AI 工具翻译过）无法告知用户 |

原版在同样场景是**页内可见**的：译文位置替换成
`font.immersive-translate-error`（「重试」「错误原因」两个按钮）。

## 1. 原版机制（逐段取证）

### 1.1 `showErrorModal` —— 唯一的错误出口

`entry.js:646016` 附近的 `Jnt(e, t)`：

```js
var gE = 0                       // 全局错误计数
function Bv() { gE = 0; fz(false) }   // 重置计数

function Jnt(e, t) {
  let t_message = t.message
  if (t instanceof Te) {                 // Te = 扩展自定义错误类
    let r = t.uiConfig(e)
    t_message = JSON.stringify(r)
    // Mh() = `suppressAutoShow !== true`；sb() = 频控判定
    if (!Mh(r) || (gE += 1, !sb(r, gE, e.rule.toastErrorMinTimes))) {
      return t_message                    // ← 不弹，只在返回值里带出
    }
    Je('showErrorModal', r)               // ← 真正弹窗
  } else {
    gE += 1
  }
  return t_message
}
```

### 1.2 频控 `sb()`

```js
function sb(e, t, toastErrorMinTimes, r = false) {
  if (e.suppressAutoShow) return false          // 显式抑制 ⇒ 永不弹
  return r || t === (e.immediateShow ? 1 : toastErrorMinTimes)
}
```

- `immediateShow` ⇒ **第 1 次**错误就弹
- 否则 ⇒ **第 `toastErrorMinTimes` 次**才弹
- `r === true` ⇒ 强制弹（`z8e()` 里传 `r === e.length`，即**批量最后一条**）

**出厂值**：`generalRule.toastErrorMinTimes = 20`

⇒ 默认行为：连续失败攒到第 20 次才弹一次窗。这不是「敏感度」参数，
是**抗刷屏**参数。

### 1.3 `z8e()` —— 批量翻译收尾

`entry.js:3002510` 附近：

```js
function z8e(e, t, n, r, i) {
  if (!(i instanceof Te)) return
  let o = i.uiConfig(t)
  if (o.action === 'retry') o.action = 'none'
  if (sb(o, n, t.rule.toastErrorMinTimes, r === e.length)) {   // ← 最后一条强制弹
    Je('showErrorModal', o)
  }
}
```

### 1.4 内联错误元素形态

`entry.js:28045-28100`（此前已取证）：

```
font.immersive-translate-error
  └ font.immersive-translate-error-wrapper
      ├ font.immersive-translate-clickable-button   ← 文案 = errorTooltipTitle
      │   title = `${errorTooltipTitle}: ${message}`
      │   onClick → sendMessage(..., 'retryFailedParagraphs')
      │   children: [svg(重试图标), text(「重试」)]
      └ font.immersive-translate-help-button
          children: 「错误原因」
```

文案真值（`locales/zh-CN.json`）：

| key | 值 |
|---|---|
| `errorTooltipTitle` | 点击查看错误原因 |
| `error.retry` | 重试 |
| `error.reason` | 错误原因 |

### 1.5 `aiTranslatedCheck`（出厂 `true`）

`entry.js:635375`：

```js
let Fye = false
function fz(e) { Fye = e }
function jye(e) {
  if (It() /* 版本判断 */ && e.config.aiTranslatedCheck && !Fye) {
    fz(true)                                     // 只提示一次
    Je('showToast', { type: 'aiTranslated' })
  }
}
```

### 1.6 `runtimePressureToast`（出厂 `{ enabled: false }`）

`entry.js` 中三处 key：`runtimePressureToast.renderAndNetwork` /
`.render` / `.network`。出厂关闭 ⇒ **默认零行为**。

## 2. 本项目现状盘点

| 需要 | 现状 | 缺口 |
|---|---|---|
| 错误对象带 UI 配置 | `TranslationError` 有 `code` / `message` | 无 `uiConfig()` |
| 错误计数 + 频控 | 无 | 全缺 |
| 错误弹窗 | 无 | 全缺 |
| 内联错误元素（重试按钮） | 无 | 全缺 |
| `retryFailedParagraphs` 消息 | 无 | 全缺（需 background + content 两侧） |
| toast 容器 | 只有 `same-lang-toast.ts`（单一用途、固定文案） | 需泛化 |
| 错误原因弹层 | 无 | 全缺 |

## 3. 方案（分 4 步，每步可独立验收）

### 第 1 步：泛化 toast 容器（最小、无争议）

把 `same-lang-toast.ts` 抽成 `src/content/toast.ts`：

```ts
export type ToastKind = 'sameLang' | 'aiTranslated' | 'pressure'
export function showToast(kind: ToastKind, opts?: { message?: string }): void
```

- 保留现有「同语言」调用点不变（`showSameLangToast` 改为薄封装）
- `aiTranslated` 文案待查 `locales`（下一步）

**验收**：现有 same-lang 测试全绿；新增 `showToast('aiTranslated')` 单测。

### 第 2 步：接通 `aiTranslatedCheck`（出厂 true，默认生效）

需要先解决一个前置问题：**怎么判断「页面已被别的 AI 工具翻译过」？**

- 原版 `jye()` 的调用点在 `It()`（版本判断）之后，实际检测逻辑我要再取证
- 若判据依赖原版专有标记，可能落进 §3.2 排除

**验收**：能给出「检测到 X 特征 ⇒ 提示一次」的可执行判据，或明确记录「判据不可复刻」。

### 第 3 步：错误出口 + 频控（`toastErrorMinTimes`）

1. `TranslationError` 增 `uiConfig()` → `{ message, action: 'retry'|'none', suppressAutoShow?, immediateShow? }`
2. 新增 `src/content/error-report.ts`：`gE` 计数 + `sb()` 频控（**逐字照抄原版语义**）
3. 11 个 `catch` 里属于**翻译失败**的接到 `reportTranslationError()`
   - ⚠️ 不是全部 11 个都该接（有的是 DOM 挂载失败，不该弹）
4. 新建 `src/content/error-modal.ts`：模态层（**原版 UI 形态待取证**，先用内容脚本注入的浮层）

**验收**：单测覆盖 `sb()` 四种组合（`suppressAutoShow` / `immediateShow` / 第 N 次 / 强制）；
手动在断网下翻译 ⇒ 第 20 次弹一次，前 19 次静默。

### 第 4 步：内联错误元素 + 重试协议（最大）

1. `src/content/error-inline.ts`：按 §1.4 结构重建 `font.immersive-translate-error`
2. `retryFailedParagraphs` 消息：content → background → 重译该批段落
3. 「错误原因」按钮 → 展开 `message` 详情

**验收**：断网翻译 ⇒ 译文位显示「重试」按钮，点击后恢复网络能成功重译。

> `runtimePressureToast` 出厂关闭 ⇒ **不实现**，在报告里标注「出厂 disabled，零行为」。

## 4. 需要你裁决的三点

### Q1 范围：做到第几步？

- **A. 只做第 1+3 步**（toast + 错误频控，`toastErrorMinTimes` 落地）：中等工作量，
  但用户**仍然看不到错误**（只弹 Modal，无重试入口）
- **B. 做到第 4 步**（完整）：用户能看到错误 + 能重试，工作量最大
- **C. 只做第 2 步**（`aiTranslatedCheck`）：最小，但需先确认判据可复刻

我倾向 **B**，因为「用户看不到失败」是真实体验缺陷，只做频控等于有闸门没水管。

### Q2 错误弹窗的 UI 形态

原版 `showErrorModal` 的消费者在 **background / UI 层**（`Je()` 是跨上下文消息），
我还没取证它长什么样。两个选择：

- **A. 先取证原版 UI 再实现**（慢但照原版）
- **B. 先用浏览器原生 `alert` / 自制浮层**（快但不是复刻）

按项目铁律应选 **A**。你确认的话我先取证 `showErrorModal` 在 options/popup 侧的实现。

### Q3 `aiTranslatedCheck` 的判据

需要我先查「原版怎么检测页面已被 AI 翻译过」。如果它的判据依赖原版专有 DOM 标记
（如 `class="immersive-translate-*"`），那本项目只能检测**自己**，检测不了竞品 ——
这种情况我记录为「不可复刻」，不算缺口。你同意这个处理方式吗？

## 5. 我不打算做的事（附理由）

| 字段 | 理由 |
|---|---|
| `runtimePressureToast` | 出厂 `{enabled:false}`，零行为 |
| `enableServerDetectLanguage` | 依赖原版后端 `Tt({text})`，本项目无远端（§3.2） |
| `settingsPageVariant` | 本项目只有 modern 版，无 legacy 分支；埋点依赖远端 |
| `longHtmlTextLength` | 500000 字符触发路径，效果极低 |
| `waitForSelectorsTimeout` | 本项目无 `waitForSelectors` 机制 |
