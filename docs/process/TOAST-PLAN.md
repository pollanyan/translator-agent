# toast / 错误提示子系统 —— 实施方案

> 2026-12-05 · 证据基线 `recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`
> 状态：**已落地（第 1 / 3 / 4 步），第 2 步判为不可复刻**（2026-12-11 更正）
>
> ⚠️ **2026-12-11 更正**：本文件顶部原写「待用户批复后实施」—— **已过时**。
> 实际落地情况：
>
> | 步骤 | 内容 | 落地情况 |
> | :--- | :--- | :--- |
> | 第 1 步 | 泛化 toast 容器 | ✅ **F-196**（v0.0.191）：`src/content/toast.ts`（`showToast(kind, {message})`），`same-lang-toast.ts` 改薄封装 |
> | 第 2 步 | 接通 `aiTranslatedCheck` | ❌ **判为不可复刻**（F-179 / F-180）：原版 `aiTranslated` toast 是**大陆渠道专属**提示（`IMMERSIVE_TRANSLATE_CN_CHROME === '1'`），本项目无地区渠道分发 ⇒ 属**记录为不可复刻，不是功能缺口** |
> | 第 3 步 | 错误出口 + 频控 | ✅ **F-196**：`src/content/error-report.ts`（`sb()` 逐字照抄）+ `src/content/error-modal.ts`（Shadow DOM 弹窗） |
> | 第 4 步 | 内联错误元素 + 重试协议 | ✅ **F-197**（v0.0.192）：`src/content/error-inline.ts`（`mountInlineError()`，见 `src/content/index.ts:1334`） |
>
> ⇒ **本文档从「实施方案」转为「已落地的方案存档」**；下方 §2「本项目现状盘点」里的
> 「全缺」是 **2026-12-05 的盘点**，**已被上述实现推翻**，保留原文只为可追溯。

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
4. 新建 `src/content/error-modal.ts`：Shadow DOM 模态框，照 §4-Q2 的实测结构
   （`{前缀}-modal-root[shadow] > .{前缀}-modal.notranslate > -content > 关闭× / -title / -body / -footer`）
   - 样式：`style.all = 'initial'` + `zIndex = 2147483647` + `translate="no"`
   - body 必须**消毒**后再 `innerHTML`（原版用 DOMPurify，`ADD_ATTR: ['target']`）
   - 关闭：点 `×` 或点遮罩；遮罩监听 `setTimeout(..., 100)` 后才挂（防误触）

**验收**：单测覆盖 `sb()` 四种组合（`suppressAutoShow` / `immediateShow` / 第 N 次 / 强制）；
手动在断网下翻译 ⇒ 第 20 次弹一次，前 19 次静默。

### 第 4 步：内联错误元素 + 重试协议（最大）

**前置事实**：本项目 `grep retryFailedParagraphs src/` **零命中** —— 重试协议完全没有，
不是「接线」而是**从零建**。这是四步里唯一需要新消息协议的一步。

1. `src/content/error-inline.ts`：按 §1.4 结构重建错误元素（类名用 `imt-` 前缀，非原版品牌名）
2. 消息协议：content → background → `translatePage({ toPageEnd })` 或按段落 ID 重译
   - 原版是 `sendMessage('content', 'retryFailedParagraphs')`，由 content 侧自己的
     消息总线路由；本项目 `translatePage()` 是统一入口（`src/content/index.ts:2149`），
     可直接按段落重入队，**不一定要走 background**
   - 待实现时按原版语义选：整批重试还是单段重试（原版 `retryAllButton` = 「重试全部错误段落」）
3. 「错误原因」按钮 → 展开 `message` 详情

**验收**：断网翻译 ⇒ 译文位显示「重试」按钮，点击后恢复网络能成功重译。

> `runtimePressureToast` 出厂关闭 ⇒ **不实现**，在报告里标注「出厂 disabled，零行为」。

## 4. 取证补完（原 §4 的三个问号已全部查清）

### Q2 的答案：错误弹窗 = Shadow DOM 模态框

`entry.js:88911` `hEe()` —— **不是浏览器原生 alert，也不是轻量浮层**：

```js
function hEe(e, t = {}) {
  if (CW()) return false                  // 已有同名 root ⇒ 不重复开
  SW = Ybt(t.onClose)
  const n = `${brandId}-modal-root`, r = `${brandId}-modal`
  i = document.createElement('div')
  i.setAttribute('translate', 'no')
  i.className = `no-translate ${brandId}-error-modal-shadow-root`
  i.style.all = 'initial'
  i.style.zIndex = '2147483647'
  document.body.appendChild(i)
  const l = i.attachShadow({ mode: 'open' })   // ← 关键：Shadow DOM 隔离
  const u = document.createElement('style')
  u.textContent = getEnv()['input.css']        // ← 样式与页内注入同源
  l.appendChild(u)
  // 结构：div#{brand}-modal.notranslate > div#...-content
  //   ├ span#...-close ("×")
  //   ├ div#...-modal-title
  //   ├ div#...-modal-body
  //   └ div#...-modal-footer
}
```

关闭：点 `×`（`PS("close_button")`）或点遮罩（`PS("overlay")`，且 `setTimeout(...,100)` 后才挂，
防误触）。`PS()` 移除整个 root。

### 内容填充 `yEe()`（`entry.js:89069`）

```js
function yEe(e, t, n, r = 'retry', i, o, a, s, l, u) {
  a.innerText = t || ue('networkError')          // title
  s.innerHTML = rn.sanitize(`<div style="word-break: break-all;">${n || ue('unknownError')}</div>`,
    { ADD_ATTR: ['target'] })                    // body（**经过 DOMPurify 消毒**）
  if (r === 'retry') {
    f = ue('retryAllButton')                     // "重试全部错误段落"
    y.setAttribute(`data-${brandId}-action`, 'retry')
    // 内联 SVG 图标 + 文案
    y.onclick = () => {
      o.style.display = 'none'
      sendMessage('content', 'retryFailedParagraphs')   // ← 重试协议
      u(y, true)
    }
  }
  // 其他 action：agreeProtocol / login / upgrade / setting /
  //              changeService / changeProService / proServiceTrialLimit …
}
```

**结论**：`action` 是个**分支表**，只有 `retry` / `setting` / `changeService`
这几支与「免费用户」有关；`login` / `upgrade` / `proServiceTrialLimit` 属 §3.2 排除。

### Q3 的答案：`aiTranslatedCheck` 不是「检测竞品」

`jye()`（`entry.js:20446`）：

```js
let Fye = false
function jye(e) {
  if (It() && e.config.aiTranslatedCheck && !Fye) {   // It() = 地区判断！
    fz(true)                                          // 只提示一次
    Je('showToast', { type: 'aiTranslated' })
  }
}
```

调用点在**渲染成功后**（`entry.js:25417`，`yE(i, 'translation_callback')` 之前），
**没有任何 DOM 特征检测**。

`It()`（`OY.js:399`）实为**分发渠道判断**：

```js
export function It(e = false) {
  const t = Ft()
  if (BY() || FY()) return true
  if (!e && t.region_plugin) return t.region_plugin === 'mainland'
  return uC(a0) && t.IMMERSIVE_TRANSLATE_CN_CHROME === '1'
}
```

⇒ 语义是「**大陆版渠道**下，渲染成功后提示一次『译文由 AI 生成，请仔细甄别』」。
文案 `aiTranslatedTip = "译文由 AI 生成，请仔细甄别"`。

**判定**：这是**渠道专属的用户告知**，且条件里带着「渲染成功」而非「检测到 AI 译文」。
本项目无地区渠道分发 ⇒ **记录为不可复刻，不是功能缺口**。

## 4.5 现在真正需要你裁决的只有两点

### Q1 范围：做到哪一步？

| 选项 | 内容 | 用户可感知变化 |
|---|---|---|
| **A** | 只做 ③（错误出口 + 频控） | 失败 20 次后弹一次窗，**无重试按钮** |
| **B** | ③ + ④（+ 内联重试元素） | 失败可见、可重试 |
| **C** | 只做 ①（泛化 toast） | 无变化（纯重构） |

我建议 **B**。理由：只做 ③ 等于「有闸门没水管」——弹窗告诉用户失败了，却没给重试入口。

### Q2 `brandId` 用什么

原版所有 class/id 都带 `brandId` 前缀（`${brandId}-modal-root`）。本项目对外的
CSS 前缀是 `imt-`（如 `imt-same-lang-toast`）。两个选择：

- **A. 用 `imt-`**（与既有约定一致）
- **B. 逐字用原版的 `immersive-translate-`**（像素级复刻，但与项目「不搬运品牌名」的红线冲突）

按 CLAUDE.md「不得搬运原版品牌名」⇒ 应选 **A**，并在 ALIGNMENT 记 D-* 有意差异。

## 5. 我不打算做的事（附理由）

| 字段 | 理由 |
|---|---|
| `runtimePressureToast` | 出厂 `{enabled:false}`，零行为 |
| `enableServerDetectLanguage` | 依赖原版后端 `Tt({text})`，本项目无远端（§3.2） |
| `settingsPageVariant` | 本项目只有 modern 版，无 legacy 分支；埋点依赖远端 |
| `longHtmlTextLength` | 500000 字符触发路径，效果极低 |
| `waitForSelectorsTimeout` | 本项目无 `waitForSelectors` 机制 |
