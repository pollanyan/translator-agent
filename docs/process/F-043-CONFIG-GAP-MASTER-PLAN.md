# F-043 配置缺口总方案（28 个真缺口的分组与定夺清单）

> 创建：2026-11-16 · 状态：**三组取证完成，待用户核对，未开工**
> 触发来源：`verify:parity` B 类 35 个「本项目零消费」字段
> ⇒ 逐字段检索原版后，**28 个原版确实消费**（真缺口），
> **10 个是出厂死配置**（schema 保留仅为配置保真）。
> 逐字段取证：`docs/process/ALIGNMENT-ORIGINAL.md` F-043。
> 分组方案：第 1 组见 `CSS-GLOBAL-ATTR-REPLICA-PLAN.md`；
> 第 2/3 组取证见 F-043 补录小节。

## 0. 一句话结论

35 个字段里只有 **7 个出厂值非空、会影响默认可观察行为**，
其余要么出厂默认无影响、要么本项目已有等价实现、要么接了会成空壳。
⇒ **不必全做**，也不该全做。按下表分 3 批，每批独立可验证。

## 1. 全量分类表（分母）

### 1.1 真缺口且**出厂值非空、影响默认行为**（7 项）⇒ 建议做

| 字段 | 出厂值 | 影响的维度 | 组 | 复刻成本 |
|---|---|---|---|---|
| `injectedCss` | 9 条 CSS | **译文外观** | 1 | 中（有静态 CSS 需先比对合并） |
| `globalAttributes` | `{x-p:{translate:"unset;"}}` | **页面元素属性** | 1 | 低 |
| `mainFrameMinTextCount` / `WordCount` | 50 / 5 | **何时开翻** | 2 | 中（改开翻时序） |
| `urlChangeDelay` | 50 | **换页重翻延迟** | 2 | 低（两处消费） |
| `domCheckTimeout` | 500 | 开翻竞速超时 | 2 | 低 |
| `enableServerDetectLanguage` | true | **源语言 auto 路径** | 2 | 低（复用现有检测） |
| `asideMaxTextCount` / `asideMaxWordCount` | 1000 / 200 | **侧栏豁免**（少译方向） | 3 | **低**（主体已实现，只补两道判定） |
| `asideMaxTextCountPerParagraph` / `WordCountPerParagraph` | 67 / 12 | 同上 | 3 | 低 |
| `waitForSelectorsTimeout` | 3000 | — | — | ⛔ **建议不接**（本项目无 `waitForSelectors` ⇒ 空壳） |

⚠️ 校验记录（本轮用脚本逐字段核对过）：28 个原版消费的字段里，
**出厂值非空** 21 个、**出厂为空/0/false** 6 个（1.2）、
**出厂不存在但原版读 `config.*`** 1 个（`sameLangTranslationTheme`，见 1.2b）。
⇒ 1.1 表是「出厂就影响默认行为」的**完整**清单（9 组字段 / 12 个字段名）。

### 1.2 真缺口但**出厂默认无影响**（可缓）⇒ 不急

`additionalInjectedCss`（`[]`）、`globalStyles`（`{}`）、
`initialGlobalAttributes`（`{}`）、`detectTextBufferLength`（`0`）、
`lineBreakMaxTextCount`（`0`）、`skipEditableCheck`（false = 默认做检查，行为等价）。

⚠️ 「出厂默认无影响」≠「永远无影响」：站点规则可覆盖这些值
⇒ 属**配置保真度**问题（用户改了配置应有效果），优先级低于 1.1。

### 1.2b 出厂**非空但影响面窄 / 条件苛刻**（单独列，别混进 1.1）

| 字段 | 出厂值 | 实际影响面 | 结论 |
|---|---|---|---|
| `likePreSelectors` | `["pre"]` | 只在 `isTransformPreTagNewLine` 为真时生效（`entry.js:17314`）；而 `advanceTransformPreTagNewLine` 出厂为 false ⇒ **默认不触发** | 可缓 |
| `longHtmlTextLength` | 500000 | 超长 HTML（>50 万字符）才走特殊路径 ⇒ 常态不触发 | 可缓 |
| `longBuildPageLength` | 50 | 页高 > 50 倍才触发 ⇒ 常态不触发 | 可缓 |
| `toastErrorMinTimes` | 20 | 错误 toast 频次（本项目需先核对现有 toast 机制是否已有等价） | 可缓 |
| `initTranslationServiceAsSoonAsPossible` | true | **仅 deepl 分支**（`entry.js:110669`）；本项目常用引擎 bing/google ⇒ 无影响 | 可缓 |
| `pageLangDetectWeight` | `{html:1,body:1,tab:1}` | html 与 body 权重相同 ⇒ **Chrome/Edge 上权重无差**；只有 `isMonkey() \|\| isSafari()` 才改**顺序** | 可缓（但页面级投票本身要补） |
| `sameLangTranslationTheme` | **出厂配置里不存在**（读的是 `config.sameLangTranslationTheme`，`entry.js:17843-17854` `k9()`） | 仅当 `translationTheme === "none"` 时才生效 ⇒ 默认无影响 | 可缓 |

### 1.3 本项目**已有等价实现**（不是缺口）⇒ 登记即可

| 字段 | 本项目等价物 |
|---|---|
| `initialSelectorGlobalAttributes` | `applyInitialGlobalAttributes()`（`exclude-regexps.ts:63`）+ `index.ts:1242` |
| `mutationChangeDelay`（不是 B 类，但同族） | `urlChangeDebounceMs()`（`url-rule-watch.ts:75`） |

### 1.4 真死配置（出厂即无代码消费）⇒ **不接**，只登记

`atomicBlockTags`、`cacheCleanIntervalDay`、`cleanIntervalDay`、
`enableDynamicIgnore`、`floatEffectParagraphNum`、`languageDetectMinTextCount`、
`longBuildDomLength`、`preWhitespaceDetectedTags`、`shadowRootSelectors`、
`visibleDelay`。
⇒ schema 保留默认值**只为配置保真**（与 `buildTimeout` / `consumeTimeout`
   同类口径，已在 `CODE-PARITY.md` 第二十五轮定案）。

### 1.5 接了会成**空壳**⇒ **建议不接**

`waitForSelectorsTimeout`（本项目无 `waitForSelectors`）、
`cacheMaxAgeDay` / `maxAgeDay`（本项目无段落缓存）。
⇒ 违反「不实现的绝不出现空壳」铁律。

## 2. 建议的执行顺序（每批独立可验证）

| 批 | 内容 | 风险 | 预计改动面 |
|---|---|---|---|
| **批 1** ✅ 已落地（2026-11-16，F-047） | 侧栏阈值豁免（`Ree` + `bce` 两道判定） | 低（主体已实现，只补判定） | 小，~60 行 + 单测 |
| **批 2** | `globalAttributes`（`Q3` 等价物） | 低（只在扫描中写属性） | 小，~40 行 + 单测 |
| **批 3** | 页面级语言投票（`Sge` 等价物） | 中（改源语言基线 ⇒ 措辞率变） | 中 |
| **批 4** | `urlChangeDelay` + `domCheckTimeout` | 中（改时序） | 中 |
| **批 5** | `mainFrameMin*`（推迟开翻） | 中高（改开翻流程） | 中 |
| **批 6** | `injectedCss` 合并（需先比对静态 CSS） | 高（可能改坏现有样式） | 大 |
| — | `waitForSelectorsTimeout` / 缓存类 | ⛔ 不接 | — |

批 1 实现记录见 `ASIDE-THRESHOLD-REPLICA-PLAN.md` §6 与 ALIGNMENT F-047。
⚠️ **B7 口径更正**：`Cce()` 调用（entry.js:24768）在
`translationArea === "main"` 块内 ⇒ **不需要拆调用点**（初版详案误判）；
`body` 口径不打属性，采集快照矩阵不受批 1 影响。
⚠️ **批 3～6 会改可观察行为 ⇒ 每批之后必须 `FORCE=1` 全量重采 16 组并逐组核对**
（措辞率不参与判定，但须观察是否恶化）。
⚠️ 批 1/2 合并一次重采（批 1 改动全在 main 门控内、采集口径是 body，
由构造不影响矩阵；若批 2 也不影响 body 采集则同样合并，落点接线/按行分片落地后统一重采）。

## 3. 与其它两条主线的次序

现有三条待开工方案都会动渲染链，**同一时间只开一项**：

| 方案 | 动什么 | 文件 |
|---|---|---|
| 落点接线（F-039） | `container` / `display` / `text` 输入 | `scanner.ts` / `rich-text.ts` |
| 按行分片（F-041） | **请求体** | `batching.ts` / 服务层 |
| 配置缺口（F-043） | 判定与时机 | 多处 |

⇒ 建议次序：**批 1（侧栏阈值，改动最小、方向最明确）→ 批 2（属性）→
落点接线 → 按行分片**（后两项要重采的次数多，越后做越省事）。

## 4. 通用验收口径（每批通用）

- 分母 = 对应方案的「原版逐项对照表」+ 本文的分类表，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）/ 出厂死配置」。
- 必跑：`npm run check`、`npm run verify:snapshot`、`npm run test:e2e`、
  `npm run test:ui`、lint / format / build；
  改动后 `FORCE=1` 全量重采 16 组并逐行核对五维（+ 该批特有的维度）。
- **禁止**改归一化 / 比较器 / 阈值刷矩阵（F-029）；采集期间**禁止 build**。
- **禁止**在 `src/` 注释里写原版函数/字段名（会让 `verify:parity` A 类产生
  虚假改善，F-041 已踩过）。

## 5. 待用户定夺

1. **批 1～6 是否全做？** 还是只做 1.1 表里的 7 项？或只做批 1？
2. **1.2（出厂默认无影响但配置保真）那批**：做还是登记为「配置保真度缺口」？
3. **批 6（`injectedCss` 合并）**：风险最高（可能改坏现有样式），
   是否放在最后、甚至本轮不做？
4. 与落点接线（F-039）/ 按行分片（F-041）的先后次序是否按 §3 建议？
