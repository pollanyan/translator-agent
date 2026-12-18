# B 段「真缺口」7 个的逐条定性（2026-12-05）

> 背景：`verify:parity` B 段 = 「schema 声明、本项目源码零消费」。经 F-177 修正
> `originalReads()` 口径后，「原版也读取」的从 9 降到 7。本文逐条定性。

## 判定方法

对每个字段：
1. 在 `recovery-*-unpack/wakaru-unpack/content_main/`（380 个 js，8.09 MB）
   里用 `rule.<f>` / `config.<f>` 前缀定位**读取点**，打印上下文；
2. 追到**最终消费点**（它改变了什么可观察行为）；
3. 判定：真实缺口 / 依赖不存在的子系统 / 零行为 / 性能策略。

## 逐条

### 1. `toastErrorMinTimes`（读取 3 次）

- **消费点**：`sb(e, t, toastErrorMinTimes, r)` —— 错误弹窗的**频控阈值**
- **出厂值**：`generalRule.toastErrorMinTimes = 20`
- **语义**：连续失败攒到第 20 次才弹一次窗（`immediateShow` 或批量末条除外）
- **判定**：**真实缺口** —— 依赖 toast/弹窗子系统，已在 `TOAST-PLAN.md` 方案中，
  等用户批复后实施

### 2. `aiTranslatedCheck`（读取 1 次）

- **消费点**：`jye()`（`entry.js:20446`）→ `Je('showToast', {type:'aiTranslated'})`
- **调用时机**：渲染成功后（`entry.js:25417`），**零 DOM 特征检测**
- **前置条件**：`It()`（`OY.js:399`）= **分发渠道判断**（`region_plugin === 'mainland'`）
- **文案**：`aiTranslatedTip = "译文由 AI 生成，请仔细甄别"`
- **判定**：**不可复刻**（本项目无地区渠道分发）。⚠️ 不属功能缺口

### 3. `runtimePressureToast`（读取 1 次）

- **消费点**：`yE(e,t)` 里 `Hrt({...e.config.runtimePressureToast, ...rawUserConfig?.runtimePressureToast})`，
  随后 `if (!r.enabled) { Uv = 0; return }`
- **出厂值**：`{ enabled: false }`
- **判定**：**零行为**（出厂关闭，直接 return）。不实现

### 4. `enableServerDetectLanguage`（读取 3 次）

- **消费点**：`VX(e)` / `Rze(e,t)` / 语言解析处，均调 `Tt({text})` = **服务端检测 API**
- **判定**：**依赖原版后端**（§3.2 无远端）。不实现

### 5. `settingsPageVariant`（读取 1 次）

- **消费点**：`tu(e.ctx.config.useOnlineOptions) + (e.isMobileLayout && ctx.config.settingsPageVariant === 'modern' ? '#settings-directory' : '#floating')`
- **第二处**：埋点 `float_ball_status` / `popup_mode`
- **判定**：**只有 modern 版**（本项目无 legacy 分支）；埋点依赖远端。不实现

### 6. `longHtmlTextLength`（读取 2 次）

⚠️ **上一轮定性错了**：我写的是「超长 HTML 的特殊路径、效果低、触发面极窄」。
实测不是这么回事：

- **真实消费点**：`mit({ctx, engineCtx, paragraphs, isLongImmediateHtml, inArticleContext})`
  末尾 `const s = ctx.rule.longHtmlTextLength || LONG_TEXT_LENGTH`
- **唯一调用者**（`content_main` 偏移 `3072911`）把返回值赋给 `b`，然后：

  ```js
  R.shouldDeferTranslationCommit = b || !!R.isHoverTranslate
  ```

- **它决定的是**：**译文是否延迟提交**（`shouldDeferTranslationCommit`）
- **出厂值**：`500000`（字符）
- **语义**：长文（>50 万字符）+ 文章上下文 + `translationStartMode === 'immediate'` 时，
  倾向延迟提交以缓解渲染压力

- **判定**：**性能策略，不是缺失功能**。本项目已用 `src/content/deferred-render.ts`
  实现「译文先隐藏、进视口才显示」的独立机制（该文件 `:38` 明确登记
  「原版 `user-visible` 优先级队列本项目没有，故不复刻」）。两个机制解决同一问题
  （长页渲染压力），实现途径不同。

- **深追到底（本轮已查清）**：

  ```js
  R.shouldDeferTranslationCommit = b || !!R.isHoverTranslate
  bn.configureSample(j, {
    commitMode: R.shouldDeferTranslationCommit ? 'deferred' : 'inline',
    commitBudgetMs: Lbe          // Lbe = 12
  }, ...)
  ```

  ⇒ 它控制的是**译文提交队列**的 `commitMode`（`deferred` 每帧 12ms 分批提交 /
  `inline` 立即提交）。

- **本项目实测**：`grep commitMode|commitBudget|batchCommit src/` **零命中**
  ⇒ 本项目**没有提交队列**（与 `deferred-render.ts:38` 的登记一致）。

- **两条不同的线，不要混**：

  | 机制 | 原版 | 本项目 |
  |---|---|---|
  | 译文**显示**延迟（进视口才显示） | `W9()` + IntersectionObserver | ✅ `deferred-render.ts` |
  | 译文**提交**延迟（每帧 12ms 分批） | `shouldDeferTranslationCommit` + `commitMode` | ❌ 无提交队列 |

- **判定**：**架构差异，不是缺陷**。本项目译文是同步插入（无队列），
  所以「分批提交」这个优化没有落点。长文性能靠 `deferred-render` 的视口机制兜底。
  登记为 D-* 有意差异。

### 7. `waitForSelectorsTimeout`（读取 1 次）

- **消费点**：`if (e.rule?.waitForSelectors?.length) await qvt(e.rule.waitForSelectors, e.rule.waitForSelectorsTimeout)`
- **实测**：`waitForSelectorsTimeout` **在 schema 里**（`user-settings.ts:513`，
  出厂 3000），但 `waitForSelectors` **本体不存在**（`grep` 全仓零命中）
  ⇒ 这是个**孤立的配置项**：有超时参数，没有要用它的选择器列表。
- **判定**：原版机制 = 「等某个选择器出现再开始翻译」（站点适配）。
  本项目未实现该机制 ⇒ 超时参数成了死配置。登记为 D-* 未对齐项，
  若要补需先加 `waitForSelectors` 字段 + 等待逻辑。

## 汇总

| 字段 | 判定 | 处理 |
|---|---|---|
| `toastErrorMinTimes` | **真实缺口** | TOAST-PLAN 第 3 步，待批复 |
| `longHtmlTextLength` | **架构差异**（无提交队列 ⇒ 无落点） | 登记 D-* |
| `waitForSelectorsTimeout` | 未对齐机制 | 登记 D-* 差异 |
| `aiTranslatedCheck` | 不可复刻（渠道） | 关闭 |
| `runtimePressureToast` | 零行为（出厂关闭） | 关闭 |
| `enableServerDetectLanguage` | 依赖后端 | 关闭 |
| `settingsPageVariant` | 只有 modern 版 | 关闭 |

⇒ **真正待做的只有 1 个**：`toastErrorMinTimes`（摊销在 toast 子系统里，方案已出）。

其余 6 个全部有明确归属：1 个架构差异（`longHtmlTextLength`）、
1 个未实现机制（`waitForSelectors` 选择器等待）、4 个不可复刻/零行为。

### 8. `isEnableGuideTips`（补充定性 · 2026-12-16）

- **原版消费点**：新功能引导（仅视频字幕/引导浮层相关，见 `ALIGNMENT`）。
- **本项目**：无引导/字幕子系统（SPEC §3.2 排除），schema 字段仅作配置保真。
- **判定**：**依赖被排除的子系统** —— 「关于」页对应开关已按用户要求删除，不实现。

### 9. `telemetry`（补充定性 · 2026-12-16）

- **原版消费点**：匿名遥测上报（`telemetryGeneration` 等）。
- **本项目**：SPEC 验收清单明确**不采集任何遥测**，零上报实现。
- **判定**：**不做（产品裁决）** —— schema 字段保留配置保真；「关于」页禁用开关已按
  用户要求删除。

### 10. `termsDomainWithSelf`（补充定性 · 2026-12-17）

- **原版消费点**：文章术语术语库构建（`buildGlossaryRegex(..., config.termsDomainWithSelf)`）：
  控制文章术语匹配是否把当前站点域名视为术语库适用域。
- **本项目**：文章术语走自有轻量提取/术语库匹配链路，不区分「当前域术语库」的域名归属
  过滤；该字段在 schema 保留以配置保真，运行时不消费（已无 UI 绑定：设置页「显示已生效
  术语」行按原版实际绑定到 `showArticleTerminologyHighlights`）。
- **判定**：**保留配置保真（无文章术语域过滤子系统）** —— 记为与文章术语领域过滤相关的
  已知差异；后续如补文章术语域名级术语库，再接入消费点。
