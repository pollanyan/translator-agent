# 详细设计（象译 · 翻页通事 - AI 双语网页翻译 / translator-agent）

> **本文档是「具体规格」，对应 `docs/delivery/SPEC.md` 的要求。**
>
> **前提（三条，详见 SPEC 顶部）：**
>
> 1. SPEC = 要求与验收，本文件 = 具体规格；
> 2. **实现依据 = 原插件 Immersive Translate v1.36.5 的逆向证据**
>    （临时 CRX 解包 + Edge 真机 dump），无证据不实现；
> 3. backup2 不是实现依据，仅作背景了解，不复用其 `src/` 代码。
>
> **证据基线**：现行基线为 **v1.36.5**（`manifest version=1.36.5`，2026-12-16 实测商店最新）。
> 版本沿革见 `docs/process/BASELINE-HISTORY.md`；历史资产 `recovery-*-unpack/` 仅作追溯，
> 旧坐标不得当 v1.36.5 坐标使用；新增/变更项一律按 v1.36.5 取证。
>
> **状态**：本文档为**定稿候选**。历史条目按当时证据填实，凡标注「旧基线」的坐标/取值
> 均为已废弃历史记录，不代表现行 v1.36.5 口径；新变更必须按 v1.36.5 复核并在代码注释回引证据。

---

## 0. 文档地图

| 节  | 内容                               | 对应 SPEC | 证据                                   |
| --- | ---------------------------------- | --------- | -------------------------------------- |
| §1  | 模块划分与依赖方向                 | §6 流程   | —                                      |
| §2  | 翻译任务生命周期                   | §3.1      | `content_main/qn.js`                   |
| §3  | 源语言检测与同语言判断             | §3.1      | `content_main/gK_2.js`                 |
| §4  | 翻译引擎层与协议                   | §3.1 / §4 | `content_main/EP.js`、`k6.js`          |
| §5  | 站点规则                           | §3.1      | `default_config.json` → `rules`        |
| §6  | 权限清单与数据外发边界             | §5.1 / §8 | `manifest.json`                        |
| §7  | 内置提供商目录表                   | §4.3      | —                                      |
| §8  | 对比指标计算口径与测试规范（§8.6） | §7.1      | —                                      |
| §9  | 性能门槛                           | §8 DoD    | —                                      |
| §10 | 配置 schema（zod）                 | §5.3      | `default_config.json`                  |
| §11 | 消息协议                           | §3.1      | `content_main/gK_2.js`                 |
| §12 | DOM 落点结构                       | §3.1      | `content_main/Se.js`、`chunk_MN.js`    |
| §13 | 快捷键与命令                       | §3.1      | `manifest.json` → `commands`           |
| §14 | 对齐与差异登记                     | §3.3      | —                                      |
| §15 | 实现顺序建议                       | —         | —                                      |
| §16 | UI 文案与错误定位                  | §4.2      | —                                      |
| §17 | 整改定案附录                       | §3.1      | 历史方案原文在 `docs/process/archive/` |

> §17 是 **2026-12-24 文档规整**新增：原 `docs/process/` 下 16 份已完成/已定案的一次性
> 复刻方案（PLAN / TRIAGE / DIFF / GAP）的**定案、取舍、量证与验收结论**按主题并入本文，
> 原文整体移入 `docs/process/archive/` 保留可追溯；交付判定一律以本文为准。

---

## 0.1 证据标注规范与工程约束

> 本节是**规格层**：定义证据指针在源码里怎么写、依据资产怎么定位，以及实现必须遵守的
> 工程约束。「要求与素材边界」见 `SPEC.md` 附录 A；贡献流程与命令见 `CONTRIBUTING.md`；
> 面向开源读者的产品描述见根目录 `README.md`。三处不重复展开。

### 证据指针的标注格式

每个行为点的实现处必须有一条能回溯到依据的注释，格式按证据类型区分：

| 证据类型            | 标注形式                                     | 示例                                   |
| ------------------- | -------------------------------------------- | -------------------------------------- |
| 原版函数 / 源码偏移 | `// 原版 <函数名>() @<content_main.js 偏移>` | `// 原版 $d() @1367206`                |
| 解包模块坐标        | `// 证据：content_main/<模块>.js[:行号]`     | `// 证据：content_main/entry.js:18094` |
| 出厂配置字段        | `// 出厂：default_config.json → <字段路径>`  | `// 出厂：default_config.json → rules` |
| 本文档条目          | `// DESIGN §<节号>`                          | `// DESIGN §4.4.2`                     |

**坐标口径**：偏移与模块坐标指向 `recovery-v1.34.4-*/` 里的**历史依据资产**——
该目录已于 2026-12-02 归档到 `~/translator-agent-recovery-archive/`，**不在工作区**。
本表的 `content_main/*.js`、`mK_2.js`、`Se.js`、`gK_2.js` 等模块名**只对 v1.34.4 成立**；
旧基线已全部漂移，**不得据此在 `recovery-*-unpack/` 里找代码**，
应按代码内容重新定位。历史存档证据在 `recovery-*-unpack/original-*/`
（出厂配置 / UI）与 `wakaru-unpack/`（模块树）。
我方源码行号（`src/content/index.ts:1097` 等）同样被过程文档引用，属于另一套坐标，
**拆分或移动源码时必须同步维护**，详见 `SPEC.md` 附录 A.3。

### 依据资产的定位手段

```sh
node tools/walk-original-source.mjs --fn=NAME   # 在 v1.36.5 的 8185 个函数切片里定位函数
node tools/walk-original-source.mjs --map       # 重建分类地图（docs/process/reports/ORIGINAL-SOURCE-MAP.md）
npm run verify:config                          # 213 项出厂配置逐字段对账 + 30 显式 / 96 前缀豁免（默认读 .cache/align/；--source=live 读取证副本；对齐路径）
npm run test:align                             # 原版对齐测试（自动先 sync:align 生成 .cache/align/，部分用例需取证副本）
npm run check:align                            # 对齐门禁：sync:original --check + live 校验 + test:align + verify:parity + verify:snapshot
npm run verify:parity                          # 接线诊断：零出现 / 死配置 / 未接线 / 白名单分母
```

### 实现必须遵守的工程约束

| 约束                 | 规格                                                                                                                                       | 违反后果                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| 双 tsconfig          | `tsconfig.json`（ES2022 + DOM + DOM.Iterable，types `chrome` + `node`）与 `tsconfig.worker.json`（ES2022 + WebWorker，types `chrome`）分开 | 两套 lib 放进同一 program 会重复声明 |
| MV3 打包边界         | content script / service worker 产出为**单文件、无 import** 的 esbuild bundle；`tsc` 只做类型门禁、不产出运行代码                          | 运行时报模块解析错误                 |
| 相对导入             | 必须带 `.ts` 后缀（`import { x } from './base.ts'`），配合 `allowImportingTsExtensions`                                                    | Node 类型剥离与 esbuild 均无法解析   |
| `erasableSyntaxOnly` | 禁用 `enum` / `namespace` / 参数属性 / 装饰器                                                                                              | Node 原生类型剥离会失败              |
| 配置单一事实来源     | schema 用 `zod` 写在 `src/shared/schema/`，用 `z.infer` 反推类型                                                                           | 配置校验与实现漂移                   |
| 依赖单向             | `src/background` 只允许依赖 `src/shared`，全局禁止环                                                                                       | MV3 上下文隔离被破坏                 |
| 保真度门禁           | 分母必须覆盖「该声明的都声明了」，字段是否生效要追踪打包产物里的解构别名 / 短变量到使用点，不能数字面量次数                                | 假阳性「全绿」                       |

### 门槛与口径的不可变性

§8.4 / §8.5 定义的五维指标、归一化规则与阈值**不得为了让对比矩阵通过而调整**（F-029）。
第四十轮的四项修正改的是「指标语义」（区分我方缺陷 vs 对照侧缺陷 / 引擎噪音 / DOM 不对称），
`normalize()` 与阈值本身未变。达标明细以
`docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 为唯一依据。

---

## 1. 模块划分与依赖方向

**约束**：依赖单向，禁止环。`src/background` 只允许依赖 `src/shared`。

```
src/
  shared/                       跨上下文共享（无 DOM、无 chrome 运行时假设）
    schema/                     zod schema（配置、服务定义、提供商目录、站点规则、响应）
      index.ts                  schema 汇总导出
      user-settings.ts          用户设置
      service-definition.ts     服务定义（discriminated union）
      provider-catalog.ts      内置提供商目录
      custom-provider.ts        自定义模型 API 记录
      ai-common-settings.ts     AI 通用设置
      site-rules.ts             站点规则
      translate-response.ts     各引擎响应结构
    protocol/                   消息协议类型（§11）
    constants.ts                常量（类名前缀、消息前缀、默认值）
    lang.ts                     语言码工具（映射、别名、RTL）
    url.ts                      URL / 域名匹配工具
    text.ts                     文本工具（实体反转义、空白、计数）
  background/                   Service Worker
    index.ts                    入口（消息路由）
    router.ts                   消息分发
    services/                   翻译服务实现（§4）
      base.ts                   服务基类（限流/并发/重试/批处理）
      google.ts                 Google 免费引擎
      bing.ts                   Bing 免费引擎
      ai-openai.ts              OpenAI 兼容协议
      ai-anthropic.ts           Anthropic Messages 协议
      ai-gemini.ts              Gemini 协议
    scheduler.ts                队列 / 限流 / 并发（§2）
    fallback.ts                 降级链（§4.6）
    config-store.ts             chrome.storage.local 读写 + zod 校验
    cache.ts                    段落翻译缓存
    language-detect.ts          服务端语言检测（§3）
  content/                      内容脚本
    index.ts                    入口
    scanner.ts                  DOM 扫描与段落切分（§12.3）
    rules.ts                    站点规则匹配与合并（§5）
    renderer.ts                 译文 DOM 构造（§12.2）
    observer.ts                 MutationObserver 增量处理
    theme.ts                    主题样式
  ui/
    popup/                      工具栏弹窗
    options/                    设置页
      provider-editor/          AI 引擎配置界面（SPEC §4）
  styles/
    inject.css                  注入样式（对应原版 styles/inject.css）
```

### 1.1 共享代码的归属判定规则

| 判据                                     | 归属                              |
| ---------------------------------------- | --------------------------------- |
| 纯函数 + 无 `window` / `chrome` 依赖     | `shared`                          |
| 需要 `chrome.storage` / `chrome.runtime` | 调用方所属上下文，**不放 shared** |
| 需要 `document` / `DOMParser`            | `content`（DOM 上下文）           |
| 需要 `fetch` + Service Worker 生命周期   | `background`                      |
| 类型定义（消息、schema 派生类型）        | `shared`                          |

### 1.2 构建产物

| 入口                      | 产物                 | 约束                                            | 实测体积               |
| ------------------------- | -------------------- | ----------------------------------------------- | ---------------------- |
| `src/content/index.ts`    | `dist/content.js`    | MV3 要求**单文件、无 import**（esbuild bundle） | 14.9 KB                |
| `src/background/index.ts` | `dist/background.js` | 同上                                            | 781 KB（含 zod，见下） |
| `src/ui/popup/index.ts`   | `dist/popup.js`      | 可 bundle                                       | 3.8 KB                 |
| `src/ui/options/index.ts` | `dist/options.js`    | 可 bundle                                       | 11.4 KB                |

`tsc --noEmit` 只做类型门禁，不产出运行代码（SPEC §5.2）。

### 1.3 zod 的打包边界（重要）

zod 是**运行时依赖**（SPEC §5.3），但**只有 background 需要它**：

| 上下文              | 是否打包 zod | 做法                                                                                                                |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------- |
| `background`        | ✅ 是        | 运行时校验用户配置与服务注册表                                                                                      |
| `content`           | ❌ 否        | 从 background 取**已校验**的设置；类型用 `import type`（编译期擦除）                                                |
| `popup` / `options` | ❌ 否        | 响应工具拆到 `src/shared/protocol/response.ts`；提供商目录数据拆到 `src/shared/providers/catalog-data.ts`（无 zod） |

**实测**：未做此拆分前 `content.js` 为 727 KB（zod 占 99%）；
拆分后降到 **14.9 KB**。`options.js` 同步从 722 KB 降到 11.4 KB。

> 这也是 §1.1「共享代码归属判定规则」的补充：
> **凡是需要 zod 运行时校验的模块，不得被 content / UI 直接 import**。

---

## 2. 翻译任务生命周期

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/qn.js`（服务基类 `Bt`）、
`recovery-v1.34.4-unpack/wakaru-unpack/content_main/gK_2.js`（批处理调度器 `iBe`）。

### 2.1 服务基类默认参数

```ts
// qn.js:64-80
class Bt {
  maxTextLength = 1800 // 单请求文本字符上限（可被服务配置覆盖）
  maxTextGroupLength = 50 // 每批段数上限（可被服务配置覆盖）
  requestTimeout = 30_000 // 单请求超时
  retry = 2 // 重试次数
  minTextCount = 2 // 最小可译文本长度
  isSupportList = true // 是否支持数组批量
}
```

### 2.2 排队与限流

| 项               | 规则                                                        | 证据            |
| ---------------- | ----------------------------------------------------------- | --------------- |
| 默认限流         | `{ limit: 7, interval: 1250 }`（7 次 / 1250ms）             | `qn.js:226`     |
| 服务覆盖         | `serviceConfig.limit` / `serviceConfig.interval`            | `qn.js:211-216` |
| **小数限流换算** | `limit < 1` → `interval = round(1000 / limit)`，`limit = 1` | `qn.js:219-225` |
| 限流等待         | 每批任务前 `await dn(x)`，按服务限流器排队                  | `gK_2.js` `iBe` |
| 队列上限         | **原版无显式队列长度上限**；节流由限流器承担                | `gK_2.js` `iBe` |
| 排队顺序         | **FIFO，按批次生成顺序**；批内并发                          | `gK_2.js` `iBe` |

> **实现口径**：本项目按「批次 FIFO + 批内并发」实现，不设队列长度上限。
> 队列溢出时不丢弃任务，而是靠限流器自然降速。

### 2.3 并发

| 项           | 规则                                                 | 证据            |
| ------------ | ---------------------------------------------------- | --------------- |
| 默认并发上限 | **200**                                              | `qn.js:232`     |
| 服务覆盖     | `serviceConfig.concurrencyLimit`（> 0 且有限才生效） | `qn.js:235-245` |
| 实际生效点   | **服务之间**并发；同一服务内部由限流器节流           | `gK_2.js` `iBe` |

```ts
// qn.js:235
getConcurrencyLimit(): number {
  const def = 200
  const cfg = this.serviceConfig?.concurrencyLimit
  if (cfg) {
    const n = Number(cfg)
    if (Number.isFinite(n) && n > 0) return n
  }
  return def
}
```

### 2.4 取消

- **AbortSignal 贯穿全链路**：`iBe` 的每个任务在执行前检查 `c?.throwIfAborted()`；
  服务请求的 `fetch` 接受 `signal: t.signal`（`k6.js` Bing 请求构造可见）。
- 用户再次点击翻译 / 切换语言 / 切换模式 → **中止在途请求**。
- 中止后已渲染的译文**保留**（不回滚）。

> **实现口径**：`AbortController` 由 content 侧持有，随翻译会话创建；
> `background` 侧每个在途请求携带同一个 `signal`。

### 2.4.1 切换翻译模式（双语 ⇄ 仅译文）

原版 `switchTranslationMode()`（`content_main/entry.js:116321`）：

```js
if (getPageStatus() === "Original") { translatePage(o, ...); return; }
globalThis.immersiveTranslateSwitchTranslateState(mode);   // 用内存译文重渲染
```

- **未翻译**（页面处于 Original）⇒ 按新模式**直接开翻**；
- **已翻译** ⇒ 用会话内的译文缓存（本项目 `state.renders[].translation`）
  重渲染，**不重新请求**（`switchMode()` 只处理带 `parts` 的段落记录）；
- **同一「容器 + 源文本」幂等**：`renderParagraph()` 渲染前会淘汰同一容器的旧译文记录并
  还原旧 wrapper，避免并发/重入路径（整页翻译与悬停并发、重复触发翻译、动态重扫交叠）
  因两次译文文本不同而各插一份（用户截图的两段重复中文译文；D-229）；
- popup 发完 `toggle:mode` 即关闭（原版 `Bd(…, true)` 100ms 后 `close()`）。

> 详见 ALIGNMENT D-185 / D-187 / D-229 与 `src/content/index.ts` 的 `switchMode()` /
> `mode:changed` / `translatePage()` 分支。

### 2.5 超时

| 项                       | 值         | 证据                                                                |
| ------------------------ | ---------- | ------------------------------------------------------------------- |
| 基类默认                 | 30 000 ms  | `qn.js:71`                                                          |
| Google                   | 15 000 ms  | `default_config.json` → `translationServices.google.requestTimeout` |
| Bing                     | 10 000 ms  | 同上 → `bing.requestTimeout`                                        |
| DeepL                    | 30 000 ms  | 同上 → `deepl.requestTimeout`                                       |
| OpenAI / Claude / Gemini | 101 000 ms | 同上                                                                |
| 语言检测服务             | 1 500 ms   | `gK_2.js` `jX(e, t = 1500)`                                         |

超时实现：请求的 `timeout` 参数 + `AbortController` 双保险。

### 2.6 重试

| 项           | 规则                             | 证据                      |
| ------------ | -------------------------------- | ------------------------- |
| 默认重试次数 | 2                                | `qn.js:72`                |
| 服务覆盖     | `serviceConfig.retry`            | `qn.js:88-90`             |
| Google       | 1                                | `default_config.json`     |
| Bing         | 2（1.34.3 起显式声明）           | `default_config.json`     |
| Gemini       | 1                                | `default_config.json`     |
| 退避策略     | **原版未实现指数退避**，直接重试 | `qn.js` 未见 backoff 逻辑 |

**可重试判定**：网络错误（`fetchError`）、5xx、429 可重试；4xx（除 429）与解析错误不重试，
直接进入降级（§4.6）。

### 2.7 批次切分

```ts
// qn.js:156 getTextLengthLimits
maxTextLength = serviceConfig.maxTextLengthPerRequest ?? 1800
maxTextGroupLength = serviceConfig.maxTextGroupLengthPerRequest ?? 50
// AI 服务走 aiBatch 分支（§4.5）
```

切分由 `CP()` 完成：先按 `maxTextLength` 切，再按 `maxTextGroupLength` 分组。
每组内段落用 `%%` 连接（`placeholderDelimiters` 机制，见 §4.4）。

#### 2.7.1 切分的三个前提（2026-10-29 抓包实测补齐）

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:9660`（`Y$`）、
`mK_2.js:9666-9675`（按 `from->to` 分组）；
抓包工具 `tools/capture-original-network.mjs`，
样本 `tests/comparison/results/network/original-google.json`。

| 前提     | 原版行为                                                                                                                                          | 本项目实现                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **分组** | 段落按**请求用的 `from`** 分组（`${from}->${to}`），同组才进同一个请求。⚠️ **不是**「逐段检测出的源语言」——那个只用于「同语言不译」的判定（§3.4） | `src/content/index.ts` 的 `groupByKey()`（键 = 请求用的 `from`，见 §3.3） |
| **顺序** | 组内保持 **DOM 顺序**                                                                                                                             | 同左（`Paragraph.id` 升序）                                               |
| **切分** | 组内贪心切：字符数 > 1800 或段数 ≥ 50 就收批                                                                                                      | `src/shared/batching.ts` 的 `splitItemsByLimits()`                        |

> **分组键为什么重要**（2026-11-04 实测，ALIGNMENT F-014）：
> 我们此前把「逐段检测出的源语言」当分组键 ⇒ 整页被拆成 N 个语言组
> （例：python 文档的语言/版本下拉框 22 个选项 → 22 个语言组）⇒
> **请求数暴增 ⇒ 被引擎限流** ⇒ 整批不译（实测 P1-C2 有 12 批 Bing `httpError`
> ⇒ 那些段落一个都没译 ⇒ 报成「多译 + 措辞差异」）。
> 改成「请求用的 `from`」之后：限流失败消失 ⇒ **漏译 1.7% → 0%**、
> **措辞 15.5% → 8.5%**。

抓包实测（原版，40 段本地页）：

```
sl=auto  1 段  （标题）
sl=auto  6 段  326 字符
sl=en   14 段 1784 字符   ← 加下一段会超 1800
sl=en   15 段 1723 字符
sl=en    5 段  584 字符
```

**为什么必须对齐**：同一个引擎在**不同上下文**里给出的措辞不同。
批次组成不一致 → 措辞差异指标失真（实测修前 68.1%，修后 30.7%，
剩余差距的 75% 来自「原版发 HTML 富文本」这一项，见 D-012）。

> **实测补充（2026-10-29）**：即便端点、协议、段落集合都一致，
> **同一段文本在不同批次里的输出也可能不同** ——
> 原版一轮 26 段（`sl=auto`、含 HTML 段）里 "IPA transcription"
> 的引擎响应是 `IPA转录`，而原版页面上呈现的是 `IPA 转录`（多一个空格）。
> 抓包样本：`tests/comparison/results/network/original-google.json`
> （含响应体）；DOM 样本：`tools/probe-original-dom.mjs`。
> ⇒ 措辞残差的主因是**轮次组成**（批次边界不同 → 上下文不同 → 选词不同）。
>
> **2026-11-02 已按原版口径改写**（原版的分轮不是「增量 DOM 扫描」，
> 而是「**视口可见批次 + 批次窗口**」）：
>
> - **视口外段落不入队**（`entry.js:23203-23222`）——进视口才入队；
> - **攒够 250 ms 且 ≥6 段**才发，等不到则 **1500 ms** 强制发
>   （常量 `entry.js:21220-21225`，判据 `XWe` `entry.js:22978-23019`）；
> - 单请求仍按 50 段 / 1800 字符切（见上）。
>
> 本项目此前是「一次扫描 + **固定 120 ms** 合并」——首批往往只含一两段
> 就发出去，同一句话在两侧落入不同批次 → 措辞差异。
> 已改为上述窗口口径（`src/content/index.ts` 的 `scheduleFlush`）。

**实现位置**：内容脚本按服务的限额切批（限额由 `config:get` 下发），
background 侧再切一次（幂等）作为兜底。

---

## 3. 源语言检测与同语言判断

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/gK_2.js`
（`Tt` 本地检测、`M0` 服务端检测、`JRe` 候选选择、`Rs` 引擎侧源语言决策）、
`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/chunk_Rs.js`。

### 3.1 检测策略：**服务端检测为主**（混合）

`generalRule.enableServerDetectLanguage = true`（`default_config.json`）。

**服务端检测**（`M0` → `jX`）：

```
POST <语言检测端点>
Content-Type: application/json
{ "texts": ["text1", "text2"] }        // 文本 trim + toLocaleLowerCase
超时 1500 ms
响应：[[{"en": 0.99}], ...]  → 取首个 key 作为语言，值为 confidence
```

**本地检测**（`Tt`）作为**服务端检测的前置**，按候选优先级：

| 优先级 | 来源             | 说明                                       |
| ------ | ---------------- | ------------------------------------------ |
| 1      | `locale-chinese` | 客户端 locale 中文判定                     |
| 2      | `google-model`   | 客户端内置模型判定                         |
| 3      | `background`     | 后台检测（仅非登录域名可用时）             |
| 3'     | `js-lib`         | JS 语言检测库（`background` 不可用时替代） |
| +      | 页面语言 `xr()`  | `<html lang>` 等页面声明语言               |

**本地检测的最小长度**：`minLength: 2`（`Tt` 内部），**不是 15**。

> **订正 SPEC §3.1 的「15 字符阈值」线索**：1.34.3/1.34.4 证据中**不存在 15 字符的检测阈值**。
> 实际阈值是客户端检测的 `minLength: 2`，且仅当服务端检测不可用或需前置判定时才走客户端路径。

### 3.2 候选选择（`JRe`）

```ts
// gK_2.js JRe
function JRe(candidates, strictCheck, text) {
  const count = {}
  candidates.forEach((c) => {
    if (c && c !== 'auto') count[c] = (count[c] || 0) + 1
  })
  let best = candidates[0],
    max = 0
  Object.entries(count).forEach(([lang, n]) => {
    if (n > max) {
      best = lang
      max = n
    }
  })
  // 只有一个候选且文本 > 20 字符，或 strictCheck，或存在重复票 → 直接采纳
  if ((Object.keys(count).length === 1 && text.length > 20) || strictCheck || max > 1) return best
  return 'auto'
}
```

### 3.3 发送给引擎的源语言（`Rs`）

```ts
// chunk_Rs.js
async function Rs({ text, ctx }) {
  let lang = 'en'
  const pageLang = xr()
  if (ctx.sourceLanguage && ctx.sourceLanguage !== 'auto') lang = ctx.sourceLanguage
  else if (pageLang !== 'auto') lang = pageLang
  if (!ctx.rule.enableServerDetectLanguage) return lang
  const local = await Tt({ text })
  if (local && local !== 'auto') return local
  const server = await M0([text])
  if (!server || !server.length) return lang
  return server[0].lang
}
```

**判定顺序**：

1. 用户显式指定的源语言（非 `auto`）→ 直接采用
2. **页面语言**（`xr()` = 用户设置，否则 `mZ` = **客户端检测**的结果）→ 采用
3. 客户端本地检测（`Tt`）→ 非 `auto` 则采用
4. 服务端检测（`M0`）→ 采用首个结果的 `lang`
5. 兜底：第 1/2 步的值，最终缺省 `en`

> **注意**：本地检测优先于服务端检测（与 §3.1 的候选表顺序一致），
> 服务端检测在本地检测返回 `auto` 时兜底。
>
> ⚠️ **第 2 步的「页面语言」不是 `<html lang>` 属性**，而是**客户端检测**的结果
> （`mZ`）。本机没有语言模型 ⇒ 它是 `'auto'`
> ⇒ **原版抓包实测对 python 文档发的是 `sl=auto`**
> （`tests/comparison/results/network/original-google.json`）。
> 用 `lang` 属性（`'en'`）去发 ⇒ 与原版的请求不一致 ⇒ 措辞差异变大
> （实测 Chrome P1-C1：措辞 19.7% → 23.7%）。
>
> ⚠️ 这个 `from` 同时是**分组键**（§2.7）⇒ **整页一个 `from`** ⇒ 只有一个分组
> ⇒ 请求数与原版一致。
> 我们此前把「逐段检测出的语言」当分组键 ⇒ 请求数暴增 ⇒ 被限流
> （ALIGNMENT F-014）。

### 3.4 同语言判断

| 项                  | 值                                           | 证据                                                  |
| ------------------- | -------------------------------------------- | ----------------------------------------------------- |
| `sameLangCheck`     | `false`（**旧基线出厂**；v1.34.4 为 `true`） | `recovery-*-unpack/original-default-config.json` 顶层 |
| `aiTranslatedCheck` | `true`                                       | 同上                                                  |

**行为**：源语言 == 目标语言时**跳过翻译**（不发起请求），保留原文。
`aiTranslatedCheck` 用于识别「已是 AI 译文」的段落，避免二次翻译。

> **实现口径**：同语言判定在**调度前**做（content 侧），命中的段落直接标记为
> 「无需翻译」，不进入请求队列。判定所用语言为 §3.3 得到的 `from`。

### 3.5 逐段源语言判定（2026-10-29 抓包实测补齐）

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:24102`（**每段**都做本地检测 `Tt`）、
`entry.js:24124-24125`（`languageByLocal` = 逐段检测结果；`languageByClient` = 用户指定的源语言）、
`entry.js:23642-23645`（`oQe`：客户端指定优先，否则用逐段结果，**检测不出就是 `auto`**）。

**原版行为**：

1. 用户显式指定源语言 → **所有段落**用它，不做逐段检测；
2. 否则**逐段**本地检测，检测不出 → 该段的 `from` 是 `auto`。

**为什么重要**：§2.7.1 的分组按 `from` 来 —— 逐段判定直接决定请求的分组。
抓包实测原版同一页里既有 `sl=auto` 的请求、也有 `sl=en` 的请求。

**本项目实现**：`src/content/source-language.ts` 的 `detectParagraphLanguages()`
—— 先问 background（`chrome.scripting` + `world: 'MAIN'`）用浏览器内置
`LanguageDetector` 逐段检测；**模型不可用时**（Edge 155 实测
`NotSupportedError: Model not available`，且 `new LanguageDetector()` 抛
`Illegal constructor`）退化为 `guessLanguage()` 的脚本判定：
非拉丁文字按字符集给出语言，拉丁文字用页面声明的语言
（**必须在引擎支持的语言表里** —— `gpe.wikipedia.org` 声明 `lang="gpe"`，
直接发给引擎会 400、整页 0 译文）。

> **已知偏差**：原版自带 `google-model` 候选（`Tt()`，mK_2.js:8045），
> 判定精度高于本项目的脚本兜底；拉丁字母的其它语言（法语 / 德语 …）
> 会被本项目判成页面语言或 `en`，原版能判准。
> 影响范围仅限**分组**（§2.7.1），实测对措辞指标影响 < 1%。

---

## 4. 翻译引擎层与协议

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/qn.js`（基类）、
`EP.js`（Google）、`k6.js`（Bing）、`default_config.json`（服务注册表）。

### 4.1 支持的服务类型

SPEC §5.3 要求的 discriminated union 成员：
**Google / Bing / DeepL / OpenAI 兼容 / Claude / Gemini**。
本项目实现 6 类，其余 97 个原版服务**跳过而非报错**（SPEC §5.3）。

| 服务   | 协议                                                           | 原版是否 `defaultVisible` |
| ------ | -------------------------------------------------------------- | ------------------------- |
| Google | Google Translate v2（`translate_a/t`）                         | ✅                        |
| Bing   | Edge Translate（`edge.microsoft.com/translate/translatetext`） | ✅                        |
| DeepL  | DeepL v2（`api-free.deepl.com/v2/translate`）                  | ✅                        |
| OpenAI | OpenAI Chat Completions                                        | ✅                        |
| Claude | Anthropic Messages                                             | ✅                        |
| Gemini | Google Generative Language                                     | ✅                        |

### 4.2 Google 免费引擎

**证据**：`content_main/EP.js:487`

```js
this.apiUrl = enableBrowserApi
  ? 'https://translate-pa.googleapis.com/v1/translateHtml' // 富文本模式
  : 'https://translate.googleapis.com/translate_a/t' // 纯文本模式
this.publicKey = 'AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520' // 内置公开密钥
```

**请求**（两条路径的形态**不同**，实现时不要混用 —— 原版 `EP.js:525-585`
的 `fetchWithoutToken` 按 `enableBrowserApi` 分支）：

|              | 浏览器 API（`enableBrowserApi: true`，原版默认值）     | gtx 端点                                                                                                       |
| ------------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| URL          | `https://translate-pa.googleapis.com/v1/translateHtml` | `https://translate.googleapis.com/translate_a/t?client=gtx&dt=t&sl=<源>&tl=<目标>`（富文本再加 `format=html`） |
| content-type | `application/json+protobuf`                            | `application/x-www-form-urlencoded`                                                                            |
| 其它头       | `x-goog-api-key: <publicKey>`                          | —                                                                                                              |
| 请求体       | `[[[<texts>], <源>, <目标>], "te_lib"]` —— **两层**    | 表单，每段一个 `q`：`q=第一段&q=第二段`                                                                        |

> **gtx 端点必须用 POST + 表单体**：GET 形式会被 Google 拦成「sorry」页。
> 浏览器 API 的请求体是 **两层** `[[[texts], sl, tl], "te_lib"]` —— 少一层会被
> 判为 `enable_hindi_colloquial_model` 类型错误。

**响应解析**（两种响应形状**不同**）：

|          | 浏览器 API                                                  | gtx 端点                                      |
| -------- | ----------------------------------------------------------- | --------------------------------------------- |
| 原始响应 | `[["<译文1>", "<译文2>", …]]` —— **一个**内层数组装全部译文 | `["<译文1>", "<译文2>", …]` —— 扁平字符串数组 |

归一化（原版 `EP.js`：`if (Array.isArray(o) && Array.isArray(o[0])) a = o[0]; else a = o`）：
**首元素是数组**就剥掉最外层；随后 `u => Array.isArray(u) ? u[0] : u` 取译文。

> ⚠️ 实测：浏览器 API 的响应是 `[[t1,t2,…,tn]]`（**一个**内层数组），
> 不是「每段一个数组」。剥错一层会让每批只拿到第一条译文 —— 表现为
> 「Google 只译了第一批的段落」。

**实体反转义**（浏览器 API 与 gtx 都适用）：

```js
data
  .map((u) => (Array.isArray(u) ? u[0] : u))
  .map((u) => u.replace(/％3C/gi, '&lt;').replace(/％3E/gi, '&gt;')) // 全角百分号先还原
  .map((u) =>
    u
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#34;/gi, '"')
      .replace(/&#38;/gi, '&')
      .replace(/&#60;/gi, '<')
      .replace(/&#62;/gi, '>')
      .replace(/&#160;/gi, ' '),
  )
```

> **实现口径**：实体反转义必须**逐字照搬**上表的顺序与全集——
> 这是「回声/措辞差异」对比指标的主要来源之一。

> **契约测试**（`tests/background/services/protocol.test.ts`）：
> 请求的 URL / content-type / api-key / 请求体形状、以及两种响应形状的解析，
> 都必须由 mock fetch 的断言守住。端点与密钥看得出形状，**请求体与响应形状看不出来** ——
> 这几处只靠联网对比才能发现，代价太大。

**语言码映射**（`langMap`，客户端码 → Google 码，70 条）：

| 客户端            | Google  | 说明                       |
| ----------------- | ------- | -------------------------- |
| `zh-CN`           | `zh-CN` | 简体中文                   |
| `zh-HK` / `zh-TW` | `zh-TW` | 繁体中文统一映射到 `zh-TW` |
| `yue`             | `yue`   | 粤语                       |
| `pt-br`           | `pt`    | 巴西葡语 → 葡语            |
| `pt`              | `pt-PT` | 欧洲葡语                   |
| 其余              | 同码    | `auto` 透传                |

### 4.3 Bing 免费引擎

**证据**：`content_main/k6.js:21,388`

```js
apiUrl = 'https://edge.microsoft.com/translate/translatetext'
```

**请求**：

```
POST https://edge.microsoft.com/translate/translatetext?from=<lang>&to=<lang>&isEnterpriseClient=false
Content-Type: application/json
body: ["text1", "text2"]           // 纯文本数组
```

- `from` 为 `auto` 时**不传该参数**
- `bodyConfigs` 存在时改用模板插值（`{{texts}}` / `{{from}}` / `{{to}}`）
- `credentials: "omit"`
- 请求体是**纯文本数组**：`["text1", "text2"]`

> **契约测试**：同 Google（`tests/background/services/protocol.test.ts`）——
> URL 参数、`Content-Type`、请求体数组形态、返回条数校验都要断言。

**响应解析与校验**：

```js
if (!this.isValidResult(result, text.length)) {
  throw new he(
    'bingInvalidResponse',
    `Microsoft translate returned ${result.length} results for ${text.length} texts`,
  )
}
return { text: result.map((c) => c.translations[0].text), from, to }
```

> **实现口径**：返回条数必须与请求条数**严格相等**，否则判定该引擎失败并进入降级。

### 4.4 批次分隔与占位符机制

**证据**：`default_config.json`（各服务 `placeholderDelimiters`）、`qn.js:261`（`Po`）

| 服务   | `placeholderDelimiters`      | 含义                           |
| ------ | ---------------------------- | ------------------------------ |
| Google | `["{", "}"]`                 | 富文本占位用 `{id}`            |
| Bing   | `["<code>", "</code>", "b"]` | 富文本占位用 `<code>id</code>` |
| DeepL  | `["{{", "}}", "b"]`          | 富文本占位用 `{{id}}`          |
| OpenAI | `["{", "}"]`                 | 同 Google                      |
| Claude | `["{{", "}}", "code"]`       | 同 DeepL                       |

> **服务端运行时配置与内置配置的服务定义部分逐字段相同**
> （2026-11-01 实拉 `https://config.immersivetranslate.com/default_config.json` 比对：
> google / bing / deepl / openai / claude / gemini 六个服务全字段一致）。
> 差异只在**站点规则**（服务端下发版 vs 内置 814 条，条数随版本变化）→ ALIGNMENT E-002 不涉及请求形态。
> ⇒ 直接用上表的**内置配置**即可，不要另设「运行时覆盖」。

- **多段落分隔符固定为 `%%`**（SPEC §4.4，与原版一致）
- `formatAndTranslateList()` 用 `delimiters` 判定哪些句子「无需翻译」
  （判定函数 `Zd`，参数：`text` / `delimiters` / `minTextCount` / `minWordCount: 1` / `noTranslateRegexp`），
  **过滤掉的句子不发给引擎**，返回时按原索引回填。
- `minTextCount` 基类默认 **2**，来自 `translationOptions.minTextCount`。

### 4.4.1 译文里的「中英空格」（服务层后处理）

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:10204`（`Mb`）、
`mK_2.js:10242`（`UNe` 切分文本/标签）、`mK_2.js:17591`（调用点）。

原版在**服务层**对每句译文做一步后处理：

```js
let q = Mb(text[D], tempSentenceGroup.to, translationInstance.isRichTranslate || false)
```

`Mb(译文, 目标语言, 是否富文本)`：

| 情形                        | 行为                                                                        |
| --------------------------- | --------------------------------------------------------------------------- |
| 非富文本                    | 整段正则插空格                                                              |
| 富文本 + 目标语言不是 `zh*` | **原样返回**                                                                |
| 富文本 + 译文里没有拉丁字母 | **原样返回**                                                                |
| 其余                        | 按「文本 / 标签」分段，只在**标签边界**处按中英判断插空格，段内再正则插空格 |

段内插空格的正则：

```js
text
  .replace(/([a-zA-Z0-9]+)([\u4e00-\u9fa5]+)/g, '$1 $2')
  .replace(/([\u4e00-\u9fa5]+)([a-zA-Z0-9]+)/g, '$1 $2')
```

**为什么必须做**：引擎返回 `Claude开发者平台`，原版渲染成 `Claude 开发者平台`；
抓包实测（`tools/probe-original-dom.mjs`）：引擎响应 `"IPA转录"` →
原版页面呈现 `"IPA 转录"`。不做这一步，**每个中英混排的段落**都会被
对比测试判成「措辞差异」。

**本项目实现**：`src/shared/spacing.ts` 的 `insertCjkSpacing()`，
在 `src/background/services/base.ts` 的 `translateWithRetry()` 里对每句译文应用
（与原版同在服务层）。

### 4.4.2 富文本的 HTML 形态（2026-10-30 按原版算法重做）

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17891`（`t1`）、
`mK_2.js:18583`（`Ore`：按「块」拼段落 HTML）、
`mK_2.js:18649`（`Bre`：变量 → token）、
`mK_2.js:18663`（`Fre`：标签 → `<id>` 记入变量表）、
`mK_2.js:18683`（`Ure`：`<id>` → `<tag id=N>` / `<c0>`）、
`mK_2.js:18790`（`zre`：按 `richTag` 还原）、
`mK_2.js:18809`（`Hre`：按 `richIdName` 还原）、
`mK_2.js:18823`（`Vre`：净化 + 取节点的 HTML）、
`mK_2.js:18904`（`wc`：按服务与模式决定是否走富文本）。

**原版发给引擎的三种形态**（抓包实测，`tests/comparison/results/network/original-google.json`）：

| 源段落           | 发给引擎的字符串                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| 纯文本（单节点） | `IPA transcription`                                                                             |
| 带行内标签       | `<b id=0>Wikipedi</b> be a free-content …`                                                      |
| 表格单元格       | `<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>` |

**算法**（原版 `t1` → `Ore` → `Bre` → `Fre` → `Ure`）：

1. **是否走 HTML 形态**：由 `wc()`（mK_2.js:18904）决定 ——
   服务 `enableRichTranslate` 为真，且该模式（双语 / 仅译文）没有把富文本关掉。
   默认配置下 **Google / Bing** 走 HTML 形态，AI 服务仅在「仅译文」模式走。
2. **单节点段落 → 纯文本**（原版 `Ore`：`n.length <= 1` 返回空）。
3. **按「块」拼 HTML**（原版 `Ore`）：块 = 段落的公共祖先下的**直接子节点**；
   块的**全部文本**与本段落在该块里的文本一致 → 用块的 HTML；
   否则 → 用纯文本。
4. **「保留原文」的元素 → token**（原版 `Bre`）：整块换成
   `Rce(delimiters, id)`，token **带前后空格**（按前后文计算）。
5. **标签编号与属性**（原版 `Fre` / `Ure`）：
   - 段落里的**所有**标签按出现顺序编号（`id=N` 的 N 是这个序号）；
   - 标签属性先被**净化**（原版用 DOMPurify）——净化后**还有属性**的标签
     才补 `id=N`（属性被剥掉，译后按 id 还原）；
   - 没有属性的标签原样保留（`<span>`，不带 id）。
6. **实体转义**（原版 `Fre` 尾部）：`&&` → `%26%26`、`<` → `%3C`、`>` → `%3E`。
7. **译后还原**（原版 `jre` → `Hre` / `zre`）：
   - 普通形态：`<a id=0>` → `<a href=…>`；
   - `richTag` 形态（Bing 的 `c`）：`<c0>` → `<a href=…>`、`</c0>` → `</a>`；
   - `richIdName` 形态（DeepL 的 `data-dl-uid`）：`<a data-dl-uid="0">` → `<a href=…>`。

**本项目实现**：

| 模块                                  | 内容                                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/content/rich-text.ts`            | `buildRichHtml()`（上述 2–6 步）、`buildRichText()`（文本形态）、`restoreRichTags()`（第 7 步） |
| `src/content/html-sanitize.ts`        | DOMPurify 等价的**属性白名单**（HTML/SVG/MathML + `data-*` + `aria-*`）                         |
| `src/background/services/registry.ts` | `getServiceRichConfig()` 按 `wc()` 的口径算 `htmlForm`；经 `config:get` 下发                    |
| `src/content/index.ts`                | HTML 形态下不做「译文 == 原文 → 不产生译文元素」的判定                                          |

> **与原版的差异**（登记在 ALIGNMENT-ORIGINAL.md D-012）：
> 净化只做**属性白名单**，不实现 DOMPurify 的**标签白名单**。
>
> **自 v0.0.412 起**：原版 `Ure` 的第二遍「同名标签嵌套」折叠**已完整实现**
> （`rich-text.ts` 的 `pairStack` / `pairs` / `times` 升级 + `restoreRichTags()` 递归还原），
> 并补了 3 条用例（空对嵌套折叠 / 折叠记录递归还原 / 单层不折叠）。
> 此前本节写「未实现」是**过时描述**。

### 4.5 AI 引擎

**证据**：`default_config.json` → `translationServices.ai`（基类定义）

#### 4.5.1 请求构造

| 项              | 值                                                                     |
| --------------- | ---------------------------------------------------------------------- |
| 端点基址        | `baseUrlApiPath`，默认 `/chat/completions`                             |
| Claude 端点     | `/messages`（`baseUrlApiPath: "/messages"`）                           |
| OpenAI 默认基址 | `https://api.openai.com/v1`（不含端点路径，端点由基址 + 路径拼接）     |
| Claude 默认基址 | `https://api.anthropic.com/v1`（缺省不回退到 OpenAI 域名）             |
| 分隔符          | `%%`                                                                   |
| 每批段数        | `maxTextGroupLengthPerRequest`（各服务不同：OpenAI/Claude/Gemini = 4） |
| 单段长度        | `aiBatch.textLengthPerItem` = 200                                      |

**多段协议（2026-11-21 按原版 `background.js` 逐字取证并修正）**

⚠️ 上表的「分隔符 `%%`」**只适用于单条请求与兼容路径**。原版 v1.34.4 的 AI
**批量**路径（`translateList()` → `mJ()` → `Sh()` → `_translate()`）
**不是**用 `%%` 拼接，而是用**逐项编号的标记协议**：

```text
# 请求正文（user 消息里的 {{text}}）
[[p0]]
第一段原文
[[p1]]
第二段原文
[[source_end]]

# 期望的响应
[[p0]]
第一段译文
[[p1]]
第二段译文
[[end]]
```

| 原版函数（`background.js` 字符偏移） | 作用                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `Bz()` @840414                       | 构造标记文本（`[[id]]` + 正文 + `[[source_end]]`）                                  |
| `Sh()` @840650                       | 选协议：**多条** ⇒ 标记；**单条** ⇒ 纯文本；源文本含协议标记（冲突）⇒ 抛错          |
| `g7()` @840337                       | 冲突检测（源文本里出现协议标记行）                                                  |
| `Uz()` @841900 / `jz()` @841988      | 解析响应（按 id；容忍缺 `[[end]]`；截断 `[[terms]]`；剥尾部 `[[source_end]]`）      |
| `_translate()` @1364684              | 选提示词：系统 = `aiBatch.taskSystemPrompt` + 协议说明；用户 = `aiBatch.userPrompt` |

⚠️ **为什么必须按 id 而不是按下标**：原版把译文存 `Map<id, text>`，
缺失的 id 记为「未解决」并走恢复（`recoveryPolicy: "budgeted_fallback"`）。
本项目此前按**下标**回填 ⇒ 模型少回一条时，后面所有段落**全部错位**成空 ⇒
页面上表现为「只有一部分段落被翻译」（用户 2026-11-21 主诉）。
⇒ **必须按 id 回填**；未解决的 id 按原版走「缺失条目合成一批重发」的恢复。

**AI 批量策略 `generalRule.aiBatchPolicy`（D-239）**

出厂对象（`default_config.json`）：`sameTextFallback:false`、`sameTextMinCharacters:4`、
`sameTextIgnoredLanguagePairs:['en2auto','zh-CN2zh-TW','zh-TW2zh-CN']`、`enableArticleTerminology:false`。

| 子字段                         | 行为（证据：原版 `Vw()` @1734998 / `yj()` @1335891、`Bfe()` @1263688、`Ofe()` @1263539、`Nfe()` @1263389、`Pie()` @4064959、`Die()` @4060536、background `Bfe` @1425767）                                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sameTextFallback`             | `true` 且语言对非豁免时，译文与原文去首尾空白小写相等且原文长度 ≥ `sameTextMinCharacters` 视为**未译**，进入既有缺失恢复流程（最多 `maxRecoveryNodeRequests` 轮）；仍同文返回空串按失败处理。`false`（默认）原样接受同文。                                                                                                                                   |
| `sameTextMinCharacters`        | 归一化 ≥1 向下取整，否则 4；仅在启用同文回退时生效。                                                                                                                                                                                                                                                                                                         |
| `sameTextIgnoredLanguagePairs` | 命中 `from2to` 或归一化后同语言 ⇒ 豁免同文检测。                                                                                                                                                                                                                                                                                                             |
| `enableArticleTerminology`     | `true` 时向批量协议系统提示词填入原版 `ai_batch_terminology_enabled_prompt`（逐字），并从响应 `[[terms]]` 区块解析术语（原版 `cie()` @869907、`Rie()` @880557、`ah()` @878495、`er()` @878794：3 行一组、≤12 条、≤200 字符、证据校验）；AI / Gemini 结果经 `translate:with-service` 的 `newTerms` 返回，内容脚本并入 `state.articleTerms` 供后续批次与高亮。 |

- 背景：`translate:with-service` 按 `applySiteRules` 合并后的 `generalRule.aiBatchPolicy` 归一化后注入 AI（`extends:'ai'`）服务配置；
  站点规则 `aiBatchPolicy` 裸键浅合并保留默认子字段；划词 `promptOverride` 路径不套用。
- **架构映射**：原版 `enableArticleTerminology` 只作用于 `pdf_pro`/`pdf_free`/`html`/`epub`
  文档场景的 articleTerminology 会话（`content_main.js:2086063`），web_page 走顶层
  `enableArticleTerminology` 智能提取（D-181）；本项目无 PDF/Ebook 场景（SPEC §3.2），将其映射为
  AI 批量内联术语协议（默认 `false`，不影响 D-181 既有智能提取与快照矩阵）。

⚠️ `%%` 仍保留在两处：

1. **单条纯文本协议**（原版 `l7`：「Return only the processed text, without source text,
   markers, titles, …」）——单条请求时响应**不切分**，整段就是这一条的译文；
2. **兼容路径**：模型完全无视协议（响应里一个 `[[pN]]` 都没有）⇒ 退回 `%%` 切分。

**Claude 必需请求头**（原版 `headerConfigs`，SPEC §4.4 要求保留）：

```json
{
  "anthropic-version": "2023-06-01",
  "anthropic-dangerous-direct-browser-access": "true"
}
```

**请求体通用字段**：

```json
{ "model": "<model>", "messages": [...], "max_tokens": 4096, "temperature": 0 }
```

`modelsOverrides` 可按模型名覆盖 `apiUrl` / `temperature` / `bodyConfigs`
（如 Claude 的 `thinking: { type: "disabled" }`）。

#### 4.5.1.1 各服务的单请求上限 / 每批段数（2026-11-22 按原版**逐类扫描**对齐）

原版的服务基类默认值（`background.js` 逐个类扫出）：

| 原版类             | `maxTextLength` | `maxTextGroupLength` | 对应服务                                |
| ------------------ | --------------- | -------------------- | --------------------------------------- |
| 基类 `De`          | 1800            | 50                   | 通用兜底                                |
| **AI 基类 `cd`**   | **1200**        | **1**                | openai / claude / gemini / 自定义提供商 |
| **google 类 `jy`** | **1200**        | **25**               | google                                  |
| `ci` / `wu` / `g9` | 1800 / 800      | 50 / 3               | 本项目未实现的服务                      |

⚠️ **类默认值 ≠ 有效值**：原版 `getTextLengthLimits()` 里
**服务配置的 `maxTextLengthPerRequest` / `maxTextGroupLengthPerRequest` 优先**：

```js
let r = this.maxTextLength;                                       // 类默认
if (this.serviceConfig?.maxTextLengthPerRequest) r = this.serviceConfig.maxTextLengthPerRequest;
...
a = li(this.serviceConfig?.maxTextGroupLengthPerRequest) ?? this.maxTextGroupLength;
```

⇒ 本项目已实现的 6 类服务的**有效值**（对齐后）：

| 服务                  | 单请求字符                              | 每批段数                      | 来源                      |
| --------------------- | --------------------------------------- | ----------------------------- | ------------------------- |
| google                | **1200**                                | 50                            | 类默认 1200 + 服务配置 50 |
| bing                  | 1800                                    | 50                            | 服务配置                  |
| deepl                 | 1800                                    | 50                            | 服务配置                  |
| claude                | 2000                                    | 4（custom）/ 8（recommended） | 服务配置                  |
| gemini                | 3000                                    | 4 / 8                         | 服务配置                  |
| openai / 自定义提供商 | **1200**（custom）/ 1600（recommended） | 4 / 8                         | AI 基类 + AI 通用设置     |

⚠️ **AI 服务在 recommended 模式下，服务级的 `maxTextLengthPerRequest` 不参与计算**
（原版 recommended 分支算 `批段数 × textLengthPerItem`）⇒ 生产路径必须先
`applyAiCommonSettings()`（默认 `itemsPerRequest = 8`）⇒ **8 段 × 200 = 1600 字符**。
⚠️ **未合并 AI 通用设置时会落到原版代码兜底 `itemsPerRequest ?? 16`**
⇒ 16 段 × 200 = **3200 字符** —— 这正是 v0.0.38 踩到的 **MiniMax 单请求 hang** 配置
（v0.0.40 据此把出厂默认定成 8）。两条口径都有单测钉住。

#### 4.5.2 提示词（**逐字保留**，SPEC §4.5）

| 字段           | 原版键                                      | 说明                                                              |
| -------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| 系统提示词     | `systemPrompt`                              | 单段输入用（**批量路径不用**，见下）                              |
| 多段系统提示词 | `multipleSystemPrompt`                      | 多段输入用（**批量路径不用**，见下）                              |
| 用户提示词     | `prompt` / `multiplePrompt`                 | 默认 `Translate to {{to}} (output translation only):\n\n{{text}}` |
| 字幕提示词     | `subtitlePrompt`                            | `Translate to {{to}}:\n\n{{text}}`                                |
| 选择翻译提示词 | `selectionSystemPrompt` / `selectionPrompt` | 划词翻译                                                          |
| 批量任务提示词 | `aiBatch.taskSystemPrompt`                  | **批量路径实际使用的系统提示词**                                  |
| 批量协议提示词 | `aiBatch.protocolSystemPrompt`              | 批量模式的输出协议（追加到系统提示词末尾）                        |
| 批量用户提示词 | `aiBatch.userPrompt`                        | **批量路径实际使用的用户提示词**（recommended 模式）              |

> **分语言提示词（`langOverrides`，2026-11-22 按原版源码 + 真实抓包补齐）**：
> 原版按 `${源语言}2${目标语言}` **逐对**换提示词（`auto2zh-CN` ⇒「翻译为简体中文：」），
> 覆盖项表 = `translationServices.ai.langOverrides.add_v.[1.17.2]`（**12 条**，逐字）。
> 匹配 / 合并语义见原版 `F3()`：`auto` 匹配任意语言；命中多条时按表内顺序依次合并，
> `extends` 指向的**先**合、自身**后**合；`aiBatch` 是**浅合并** ⇒ 覆盖项的
> `aiBatch.taskSystemPrompt` / `userPrompt` **覆盖**服务级的。
> 本项目：`scripts/gen-ai-lang-overrides.mjs` 从原版配置**生成**
> `src/shared/schema/ai-lang-overrides-data.ts`（不手抄），
> `src/shared/schema/ai-lang-overrides.ts` 实现匹配与套用，
> background 在**注入 AI 上下文之前**套用（原版顺序相同）。
> ⚠️ **与原版一致的后果**：命中覆盖项时，用户在 options 改的「系统提示词 /
> 用户提示词」会被覆盖（原版同样如此）；只有无覆盖项的目标语言才用用户/出厂提示词。
>
> **批量路径的提示词选择**（原版 `_translate()` @1364684）：
> 批量请求恒用 `aiBatch.taskSystemPrompt` 作系统提示词（**不是** `systemPrompt` /
> `multipleSystemPrompt`）；`custom` 模式用服务级 `prompt` 作用户提示词，
> `recommended` 模式用 `aiBatch.userPrompt`。
> 原版 options 里「系统提示词」字段就是 `aiBatch.taskSystemPrompt`
> （`Ez = { name: "aiBatch.taskSystemPrompt", labelKey: "field.systemPrompt" }`），
> 「批量用户提示词」就是 `aiBatch.userPrompt` ⇒ 本项目 options 的同名两个字段
> **读写 `aiBatch.*` 这两个键**（服务级 `systemPrompt` / `prompt` 仅作兼容回退）。

**占位符全集**（原版实际出现，SPEC §4.5 已列，此处补齐 1.34.3 新增）：

| 占位符                                                                         | 用途                 | 出现处                                 |
| ------------------------------------------------------------------------------ | -------------------- | -------------------------------------- |
| `{{text}}`                                                                     | 待译正文             | 全部提示词                             |
| `{{to}}`                                                                       | 目标语言             | 全部提示词                             |
| `{{from}}`                                                                     | 源语言               | 选择翻译                               |
| `{{terms_prompt}}`                                                             | 术语库提示           | 系统/多段提示词                        |
| `{{title_prompt}}`                                                             | 标题提示             | 系统/多段提示词                        |
| `{{summary_prompt}}`                                                           | 摘要提示             | 系统/多段提示词                        |
| `{{imt_style_guide}}`                                                          | 风格指南             | 系统/多段提示词                        |
| `{{imt_terms}}` / `{{imt_terms_with_domain}}` / `{{imt_terms_without_domain}}` | 术语                 | `terms_prompt` 模板                    |
| `{{context_text}}` / `{{summary_context}}`                                     | 上下文               | 选择翻译                               |
| `{{imt_title}}` / `{{imt_theme}}`                                              | 文档元数据           | `title_prompt` / `summary_prompt` 模板 |
| `{{ai_batch_terminology_prompt}}`                                              | 批量术语指令         | `protocolSystemPrompt`                 |
| `{{target_language}}`                                                          | 目标语言（另一写法） | 部分提示词                             |

> **实现口径**：提示词原文存放在 `src/shared/schema/ai-common-settings.ts` 或独立常量文件，
> **逐字复制**，并在配置保真度校验脚本（§10.2）中做字节级比对。

#### 4.5.3 批量翻译模式（`aiBatch.mode`）

**证据**：`default_config.json` → `translationServices.ai.aiBatch.mode = "custom"`；
`gK_2.js` 的 `eBe()`（决定每批段数）与 `qn.js` 的 `getTextLengthLimits()`（决定单请求上限）。

> **2026-11-18 修订（v0.0.32 / v0.0.33，用户铁律：新插件效率不得低于原版）**：
> **出厂默认 = recommended（增强）**，与原插件**运行时有效默认**一致 ——
> 原版 SDK `Ic(e)=pn(e)??"recommended"`（entry.js:10954，未配置即增强），且灰度
> `versionNumber>13301 && abTagNumber<10` 覆盖约 90% 用户注入 recommended；
> 原插件实际截图即「增强模式」。default_config.json 里的 raw `mode:custom` 会被
> SDK/灰度覆盖，不是有效默认（旧文档 D-002 把它误当有效默认，是错的）。
> 本项目 v0.0.33 起 schema/UI/base 三处默认全部改为 recommended（每批 8 段）。
>
> **切批全链路必须用合并后的 aiBatch**：config:get 返回的 `batch.maxTextGroupLength`
> 与 translate:with-service 的二次切批都要用合并了 aiBatch 的服务配置，否则出现
> 「引擎按 8/16 段、内容按 4 段切批」错配 ⇒ 大量小批串行、翻译奇慢（MiniMax 实测）。
> 旧实现用未合并的原始 config（固定 4）是 bug，v0.0.32 已修。

**两种模式的实际行为差异**（`eBe` + `getTextLengthLimits`）：

| 项                             | `custom`（**出厂默认**）                                            | `recommended`（AB 灰度注入）                                         |
| ------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 每批段数来源                   | **`maxTextGroupLengthPerRequest`**（服务级；AI 服务实际都是 **4**） | **`aiBatch.itemsPerRequest`**（默认 16）                             |
| 每批段数上限                   | 无额外上限（就是服务配置值）                                        | `aiBatch.itemsPerRequestLimit` = **32**                              |
| 字幕每批段数                   | `maxTextGroupLengthPerRequestForSubtitle`                           | `aiBatch.itemsPerRequestForSubtitle` = 12                            |
| 单请求字符上限                 | 沿用 `maxTextLengthPerRequest`（服务级，未声明则 1800）             | **`批段数 × aiBatch.textLengthPerItem`（200）**，动态计算            |
| 「整页批量」放大               | 无                                                                  | `increaseDefaultArticleBatchSize` 时批段数 **× 1.5**（仍受 32 封顶） |
| **AI 文章术语**（远端子系统）  | 不启用（判定 `not_recommended`）                                    | 启用                                                                 |
| **本地术语库**（`glossaries`） | **可用**                                                            | **可用**                                                             |

> ⚠ **易错点 1**：`custom` 模式**不读** `aiBatch.itemsPerRequest`。
> 那个字段只在 `recommended` 分支被使用。
> 出厂配置 `ai.aiBatch.itemsPerRequest = 8`，但 `eBe` 的代码兜底是 **16**
> （`hc(i?.itemsPerRequest) ?? 16`）——配置值 8 生效，代码默认 16 只在字段缺失时兜底。
>
> ⚠ **易错点 2**：受 `recommended` 限制的只是**「AI 文章术语」远端子系统**
> （原版会员功能，本项目不实现）。**本地术语库**（`generalRule.glossaries` +
> 用户术语）在 `iBe` 的批处理中**无 mode 判定**——两种模式都注入术语提示。
> 本项目的术语库属本地功能，**不受模式限制**。

**「recommended 从哪来」**：`advanceMergeConfig` 中唯一一条注入：

```json
{
  "condition": "versionNumber>13301 && abTagNumber<10",
  "advanceConfig": { "translationServices": { "ai": { "aiBatch": { "mode": "recommended" } } } }
}
```

这是按版本号 + AB 分组号的**运营灰度**，本项目不复刻灰度体系（D-001）。

**本项目实现口径（方案 A）**：

| 项                     | 决定                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 支持的模式             | `custom` / `recommended` **两档都实现**（原版确实存在这两个分支，不实现即复刻缺陷）                                                                     |
| 默认值                 | **`custom`**（对齐原版出厂值，保证对比测试可比性）                                                                                                      |
| UI 文案                | 「自定义」/「增强」                                                                                                                                     |
| `custom` 的批大小      | 取服务配置的 `maxTextGroupLengthPerRequest`（AI 服务 = 4）；**UI 的「每批最大段落数」（1–32，默认 8）**仅在 `recommended` 模式生效                      |
| `recommended` 的批大小 | 取 `aiBatch.itemsPerRequest`（**原版出厂配置值 8**），上限 `itemsPerRequestLimit` = 32；单请求上限 = 批段数 × 200；「整页批量」可再 × 1.5（受 32 封顶） |
| 本地术语库             | **两种模式都注入术语提示**（`iBe` 无 mode 判定）                                                                                                        |
| AI 文章术语            | 远端提取改由用户配置的翻译服务经后台 `terms:extract` 完成；本地启停/加载、文章术语注入与手动选区卡片已实现（D-224 / D-227）                             |

**订正 SPEC §4.5**：原版出厂默认是 **`custom`（自定义）**，不是「增强模式」。
「增强模式 / recommended」由 `advanceMergeConfig` 的 AB 条件注入。
已同步写回 SPEC §4.5 的表格与 §4.6，登记见 `docs/process/ALIGNMENT-ORIGINAL.md` D-002。

> **UI 文案的来源说明**：「自定义」/「增强」是**本项目拟定**的中文文案，
> 非原版文案（原版 `_locales` 属会员文案，不搬运）。
> 内部标识符 `custom` / `recommended` 与原版一致。

#### 4.5.4 拒答过滤（`ignoreResRegexs`）

**证据**：`default_config.json` → `translationServices.openai.ignoreResRegexs`

原版样例（节选，逐字保留）：

```json
[
  "^抱歉.*要求",
  "^抱歉.*请求",
  "^抱歉.*翻译",
  "^很抱歉.*翻译",
  "^我很抱歉.*翻译",
  "^对不起，我无法直接翻译",
  "^抱歉.*我无法",
  "^I'm sorry, but I cannot",
  "^I'm sorry, but I cannot provide",
  "^I'm sorry, I can't assist with that."
]
```

**行为**：响应命中任一正则 → 判定该引擎**失败** → 触发降级（§4.6）。

> **实现口径**：`ignoreResRegexs` 是**服务级**配置（不是全局），
> 提取到 `serviceDefinition` schema 的 `ignoreResRegexs` 字段。

### 4.6 降级链

**证据**：`content_main/lse.js`（`sendMessageStreamByFallback`）、`gK_2.js`（`budgeted_fallback`）

#### 4.6.1 免费引擎降级（SPEC §4 要求的 `fallbackToFreeEngines`）

**触发**：主引擎请求失败（网络错误 / 5xx / 429 超限 / 拒答命中 / 响应条数不匹配）。

**降级顺序**：`generalRule.detectionServiceOrder` 同构 —— 原版默认：

```json
["free-model", "google", "bing", "babel-lite-free", "siliconcloud", "zhipu"]
```

> **实现口径**：本项目的降级链为 **`google` → `bing`**（SPEC §3.1 只实现这两个免费引擎）。
> 配置键 `fallbackToFreeEngines`，默认 `true`。

**行为**：切换备用引擎时**中止原请求**（`AbortController.abort(reason)`），
用备用引擎重发同一批段落。

#### 4.6.2 AI 批量模式的预算化恢复（`budgeted_fallback`）

```json
"recoveryPolicy": "budgeted_fallback",
"maxRecoveryNodeRequests": 2,
"recoveryFallbackService": { "pro": "babelfast-pro", "nonPro": "bing-free" }
```

**行为**：批量请求部分段落缺失时，最多再发 **2 次**恢复请求；
仍失败则回退到 `bing-free`（非会员）/ `babelfast-pro`（会员）。

> **实现口径**：本项目无会员概念，固定回退到 `bing`。

#### 4.6.3 错误分类

| 错误码                              | 含义                     | 可重试 | 触发降级 |
| ----------------------------------- | ------------------------ | ------ | -------- |
| `fetchError`                        | 网络错误                 | ✅     | ✅       |
| `parseResponseError`                | 响应解析失败             | ❌     | ✅       |
| `google translate API_SERVER_ERROR` | Google 返回空            | ❌     | ✅       |
| `bingInvalidResponse`               | Bing 条数不匹配          | ❌     | ✅       |
| `translationServiceDiscontinued`    | 服务已下线               | ❌     | ✅       |
| `unsupportedOperation`              | 不支持的操作             | ❌     | ✅       |
| `contextInvalidated`                | 上下文失效（页面已卸载） | ❌     | ❌       |
| 拒答命中 `ignoreResRegexs`          | 模型拒答                 | ❌     | ✅       |

**用户可见行为**：全部引擎失败 → 该段落标记错误（`data-immersive-translate-error-id`），
显示错误提示；错误累计 ≥ `toastErrorMinTimes`（20）时才弹 toast，避免刷屏。

**诊断**：错误记入 `chrome.storage.local` 的诊断表（§6.2），设置页可查看；
**不记录原文**，只记段落 id、引擎、错误码、时间戳。

---

## 5. 站点规则

**现行构建真值（v1.36.5）**：`data/site-rules.json`（**扩展运行时数据**，随仓库分发）收录 `rules` **814 条**（811 个唯一 id，含 `windhawk` / `common-vtt` / `toonily` 3 条重复 id；新增 6 条，新增字段 `mixedMode` / `siteParagraphCacheFallback` 已随 D-237 纳入消费，其余如 `restoreFloatBallOnRemoval` 等未消费字段按白名单忽略）。该文件由 `npm run sync:original` 从本机取证副本 `recovery-v1.36.5-unpack/original-1365/default_config.json`（不入库）同步而来；原版出厂配置 / 语言表 / 映射文案等对齐快照不入库，仅在对齐时动态生成到 `.cache/align/`。
`scripts/build.mjs` 直接读 `data/site-rules.json` 生成 `dist/site-rules.json`（不读取证目录，也不读对齐快照）；`verify:config` 属对齐路径，按 814 条校验。

**历史证据（v1.34.4）**：`recovery-v1.34.4-unpack/original-default-config.json` → `rules`（798 唯一 id，数组 801 条，含 3 条重复 id）；下方字段分布为 1.34.4 统计。

**历史快照（旧基线，仅作追溯）**：`recovery-*-unpack/original-*/default_config.json` → `rules` **808 条**（新增 7 / 变更 49，含 3 条重复 id），已由 v1.36.5 的 814 条基线取代。

### 5.1 数据结构

规则是**数组**，每项：

```ts
{
  id: string                    // 唯一标识
  matches?: string[]             // 域名/URL 通配匹配
  excludeMatches?: string[]      // 排除匹配
  selectorMatches?: string[]     // 元素选择器匹配
  // ... 其余为 generalRule 字段的覆盖，语义与合并规则见 §5.3
}
```

**字段分布**（1.34.4 统计，字段种类 180 种）：

| 出现条数 | 字段                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------ |
| 801      | `id`                                                                                                                     |
| 777      | `matches`                                                                                                                |
| 209      | `excludeSelectors.add`                                                                                                   |
| 192      | `subtitleRule.add`                                                                                                       |
| 156      | `imageRule.add`                                                                                                          |
| 123      | `mutationExcludeSelectors.add`                                                                                           |
| 111      | `injectedCss.add`                                                                                                        |
| 86       | `excludeSelectors`                                                                                                       |
| 71       | `selectors`                                                                                                              |
| 66       | `globalStyles`                                                                                                           |
| 48       | `additionalExcludeSelectors.add`                                                                                         |
| 44       | `selectorMatches` / `excludeTags.remove` / `extraBlockSelectors.add` / `mainFrameMinTextCount` / `mainFrameMinWordCount` |
| 41       | `domCheckTimeout`                                                                                                        |
| 40       | `additionalExcludeSelectors.remove`                                                                                      |

### 5.2 合并语义

**裸键 = 替换** / **`.add` = 追加** / **`.remove` = 移除**（SPEC §5.3 已定，此处给出精确定义）：

| 形式                | 语义                                      | 示例                                                  |
| ------------------- | ----------------------------------------- | ----------------------------------------------------- |
| `key: value`        | **整体替换** `generalRule` 的对应键       | `{ "matches": "a.com", "paragraphMinTextCount": 10 }` |
| `key.add: value`    | **追加**到 `generalRule` 的数组末尾       | `{ "excludeSelectors.add": [".x"] }`                  |
| `key.remove: value` | **移除** `generalRule` 数组中匹配的元素   | `{ "excludeTags.remove": ["PRE"] }`                   |
| `key.add_v.[版本]`  | **按版本门槛追加**（版本号 ≥ 门槛才生效） | `{ "excludeSelectors.add_v.[1.24.1]": [...] }`        |

**版本化字段**（`*_v.[x.y.z]`）：以 `versionNumber`（如 `13403`）与门槛比较。
`add_v.[1.34.1]` 表示 v1.34.1 起生效。

⚠️ **比较的版本是原版基线 `1.34.4`**，不是本项目的包版本 ——
规则来自 v1.36.5 出厂真值（仓库内 `data/site-rules.json`（扩展运行时数据），由 `npm run sync:original` 从 `recovery-v1.36.5-unpack/original-1365/default_config.json` 同步；对齐快照动态生成于 `.cache/align/`（不入库）；历史快照 808 条、v1.34.4 798 条），门槛按 `BASELINE_VERSION`（当前 `1.36.5`）判定。
例：github 规则的 `enableRichTranslate: false` +
`enableRichTranslate.add_v.[1.12.1]: true` 在 v1.34.4 上生效
（合并后是数组 `[true]`，**真值**）→ 该站走 **HTML 形态**。

### 5.3 匹配算法

| 阶段 | 规则                                                                        |
| ---- | --------------------------------------------------------------------------- |
| 1    | `matches` 命中 URL/域名（支持 `*.` 通配，如 `*.wikipedia.org`）→ 应用该规则 |
| 2    | `excludeMatches` 命中 → **跳过**该规则（即使 `matches` 命中）               |
| 3    | `selectorMatches` 命中页面内元素 → 应用该规则                               |
| 4    | 多条规则命中 → 按 `rules` 数组**顺序**依次合并，后者覆盖前者                |

**域名通配语义**（以 `*.wikipedia.org` 为例）：匹配 `en.wikipedia.org`、
`zh.wikipedia.org`，**不匹配** `wikipedia.org` 本身（`*` 要求至少一段前缀）。
`matches` 可以是字符串或字符串数组。

### 5.4 迁移口径

**迁移条数**：原版 **814 条**全部迁入 `src/shared/schema/site-rules.ts` 的数据文件
（扩展运行时数据 `data/site-rules.json` 的 `rules`；由 `npm run sync:original` 从
`recovery-v1.36.5-unpack/original-1365/default_config.json` 同步，原始取证副本不入库，对齐快照动态生成于 `.cache/align/`（不入库），见 SPEC §A.5）。

> 版本沿革：v1.34.4 = 798 条 → 旧基线 = 808 条 → **v1.36.5 = 814 条**（当前构建基线）。

**筛选口径**：**全部迁移，不做筛选**。理由：

1. 规则是数据驱动的，筛选会引入「哪条该迁」的判断误差；
2. 排除项功能（字幕 / 漫画 / 图片）的规则迁入后**不生效**——
   本项目的规则合并只处理**翻译相关字段**（见下表），其余字段在 schema 中显式忽略。

**本项目消费的规则字段**（其余 160+ 字段**显式忽略**，登记在 §10.1）：

| 字段                                                                                          | 用途                     |
| --------------------------------------------------------------------------------------------- | ------------------------ |
| `id` / `matches` / `excludeMatches` / `selectorMatches`                                       | 匹配                     |
| `selectors` / `additionalSelectors`                                                           | 正文选择器               |
| `excludeSelectors` / `additionalExcludeSelectors` / `excludeTags`                             | 排除                     |
| `excludeMatches`                                                                              | 排除匹配                 |
| `extraBlockSelectors` / `extraInlineSelectors`                                                | 强制块级 / 行内          |
| `paragraphMinTextCount` / `paragraphMinWordCount` / `blockMinTextCount` / `blockMinWordCount` | 阈值覆盖                 |
| `mainFrameMinTextCount` / `mainFrameMinWordCount`                                             | 主框架阈值               |
| `injectedCss`                                                                                 | 站点注入 CSS             |
| `globalStyles` / `globalAttributes`                                                           | 站点样式                 |
| `urlChangeDelay` / `domCheckTimeout`                                                          | 时序                     |
| `isTranslateTitle` / `enableRichTranslate` / `detectParagraphLanguage`                        | 行为开关                 |
| `wrapperPrefix` / `wrapperSuffix`                                                             | 落点包装                 |
| `likePreSelectors`                                                                            | `<pre>` 保留原文         |
| `isTransformPreTagNewLine`                                                                    | `<pre>` 换行处理         |
| `bodyRule.add` → `bodySelector` / `articleSelector`                                           | 正文容器（扫描根，见下） |

**排除项相关字段（迁入但不生效）**：`subtitleRule.*`、`imageRule.*`、`inputConfig.*`、
`preTranslateLimiter.*`（部分）。

> `bodyRule.*` 于 2026-11-04 起进入消费清单（`CONSUMED_RULE_FIELDS`），
> 2026-11-05 起真正参与扫描根计算 —— 早期版本「迁入但不生效」的表述已作废。

#### 正文容器（扫描根）

`src/content/index.ts` 的 `resolveScanRoot(rule, translationArea)` 决定
`scanParagraphs({ root })` 的遍历起点；**首轮翻译与动态重扫必须共用它**，
否则正文容器外新出现的内容会被重扫补翻进来。

| 条件                                                                 | 扫描根                                          |
| -------------------------------------------------------------------- | ----------------------------------------------- |
| `translationArea === "main"` 且站点规则给了 `articleSelector` 且命中 | 该元素（维基 `#bodyContent`）                   |
| 同上，但 `articleSelector` 缺失 / 非法 / 未命中                      | 回退 `bodySelector` 命中元素（维基 `#content`） |
| 同上，但 `bodySelector` 也不可用                                     | `document.body`                                 |
| `bodyRule.enable === false`（站点规则显式关闭）                      | `document.body`                                 |
| `translationArea === "body"`（整页口径）                             | `document.body`，**不收敛**                     |

- 证据：`recovery-*-unpack/original-*/default_config.json` → `rules[].bodyRule.add`
  （814 条里 20 条，含维基 / BBC / Reuters / CNN / ScienceDirect 等）；
  原版 `Vce()` `entry.js:18849`、`jce()` `entry.js:18863-18941`、
  `translateTheMainPage()` `entry.js:111119`、`bodyIsRoot` `entry.js:18921`。
- **整页口径不收敛的依据**（ALIGNMENT D-019 实采）：整页口径下原版也译
  `[edit]` 链接与 `Donate` / `Search` / `Log in` 等页头 UI ⇒ 收敛会造成漏译。
- **不启用启发式**：`findTranslationRoot()` 的「像文章的容器」近似判据
  实测在 MDN 上少译 40 段，保留待 D-019 第二步照原版 `uqe()` 重做。
- 回归保护：`tests/content/scanner.test.ts` 的「站点规则正文容器」用例组。

> **实现口径**：站点规则以 **JSON 数据文件**形式随扩展打包
> （`dist/site-rules.json`，由 `scripts/build.mjs` 从仓库内运行时数据 `data/site-rules.json` 生成，814 条；
> `data/site-rules.json` 由 `npm run sync:original` 从 `recovery-v1.36.5-unpack/original-1365/default_config.json` 同步，对齐快照动态生成于 `.cache/align/`（不入库）），
> **不打进 JS 源码字符串**，避免 500KB+ 的 bundle，构建也不依赖本机取证目录。

---

## 6. 权限清单与数据外发边界

**证据**：原版 `manifest.json`（1.34.4）

### 6.1 权限清单

原版权限：`storage`、`activeTab`、`contextMenus`、`webRequest`、
`declarativeNetRequestWithHostAccess`、`declarativeNetRequestFeedback`、
`declarativeNetRequest`、`offscreen`、`sidePanel`。

本项目按下表裁剪：

| 权限                                | 是否申请 | 用途                                        | 理由                                                                                                                                                                                                                                                                                                             |
| ----------------------------------- | -------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                           | ✅       | 配置、凭据、段落缓存、诊断                  | 必需                                                                                                                                                                                                                                                                                                             |
| `activeTab`                         | ✅       | 工具栏弹窗触发翻译当前页                    | 必需                                                                                                                                                                                                                                                                                                             |
| `scripting`                         | ✅       | 动态注入内容脚本（`content_guard` 式守卫）  | 必需                                                                                                                                                                                                                                                                                                             |
| `contextMenus`                      | ✅       | 右键「翻译此页」                            | 必需                                                                                                                                                                                                                                                                                                             |
| `commands`（顶层键，非 permission） | ✅       | 快捷键（7 条，§13.1）                       | 必需（§13）                                                                                                                                                                                                                                                                                                      |
| `offscreen`                         | ❌       | —                                           | 本项目不需要离屏 DOM 操作；译文渲染在 content 侧完成                                                                                                                                                                                                                                                             |
| `sidePanel`                         | ❌       | —                                           | SPEC §3.2 明确去除                                                                                                                                                                                                                                                                                               |
| `webRequest`                        | ❌       | —                                           | 原版用于请求改写；本项目直连服务，不改写请求                                                                                                                                                                                                                                                                     |
| `declarativeNetRequest`             | ✅       | 移除自定义 AI 提供商的 `Origin` / `Referer` | **2026-12-01 用户实测变更**：扩展内 `fetch()` 会带 `Origin: chrome-extension://…`，被网关 WAF 判 403（「opentoken 始终测试不成功」）。原版用 `request_modifier_rule.json` 做同一件事（32 条枚举）；本项目按用户配置**动态生成**同等规则（`src/background/request-headers.ts`），语义一致、覆盖面更准。取代 D-006 |

**host 权限**：`<all_urls>`（内容脚本需在任意页面运行）。
`content_scripts.matches` 沿用原版：`<all_urls>`、`file:///*`、`*://*/*`，
`all_frames: true`、`run_at: document_start`、`match_about_blank: true`。

**CSP**：`script-src 'self'`（原版有 `wasm-unsafe-eval`，本项目不用 wasm，故不需要）。

### 6.2 数据外发边界

| 项       | 要求                                       | 实现                                                                        |
| -------- | ------------------------------------------ | --------------------------------------------------------------------------- |
| 遥测     | **不采集任何遥测**                         | 无遥测代码路径                                                              |
| 翻译文本 | 仅发往**用户所选的服务商**                 | 请求只在 background 侧发出，目标 URL 来自服务配置                           |
| 凭据     | 仅存 `chrome.storage.local`                | 不写 `default_config.json`，不进日志                                        |
| 日志原文 | **不记录原文**                             | 诊断只记段落 id、引擎、错误码、时间戳                                       |
| 段落缓存 | 存 `chrome.storage.local`，**加密/可关闭** | `cache: true`（原版默认），`cacheCleanIntervalDay: 1`，`cacheMaxAgeDay: 30` |

**缓存键**：`from>to>text`（原版语义），存储在 background 侧统一管理。

---

## 7. 内置提供商目录表

SPEC §4.3 首批 7 家。**数据驱动**（单一目录 + zod schema），新增只追加数据。

> 本项目支持三种 API 协议（SPEC §4.4）：
> `openai-chat-completions` / `openai-responses` / `anthropic-messages`。
> 下表的「协议」列填协议标识符。
>
> **核实状态**：7 家的 base URL、协议、环境变量、默认模型清单**已全部核实**
> （2026-10-25，官方文档一手来源，见各行「来源」列）。

| 提供商       | 默认 base URL                                                                | 协议                                                                  | 密钥环境变量         | 默认模型清单                                                                                                                         | 获取模型                  | 来源                                                       |
| ------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | ---------------------------------------------------------- |
| OpenRouter   | `https://openrouter.ai/api/v1`                                               | `openai-chat-completions`                                             | `OPENROUTER_API_KEY` | 见 §7.1                                                                                                                              | ✅ `GET {base}/models`    | 原版 `translationServices.openrouter.apiUrl`               |
| OpenCode Zen | `https://opencode.ai/inference` **⚠ 分模型族**                               | `openai-chat-completions` ⚠                                           | `OPENCODE_API_KEY`   | 见 §7.1                                                                                                                              | ✅ `GET {base}/v1/models` | 官方文档 `opencode.ai/docs/en/zen`                         |
| DeepSeek     | `https://api.deepseek.com/v1`                                                | `openai-chat-completions`                                             | `DEEPSEEK_API_KEY`   | `deepseek-flash`、`deepseek-v4-pro`                                                                                                  | ✅ `GET {base}/models`    | 原版 `translationServices.deepseek.apiUrl`                 |
| MiniMax      | `https://api.minimax.io/v1`（国际）<br>`https://api.minimaxi.com/v1`（国内） | `openai-chat-completions`<br>或 `anthropic-messages`                  | `MINIMAX_API_KEY`    | `MiniMax-M3.1-Flash`、`MiniMax-M3`                                                                                                   | ✅ `GET {base}/models`    | 官方文档 `platform.minimax.io/docs/guides/text-generation` |
| GLM          | `https://open.bigmodel.cn/api/paas/v4`                                       | `openai-chat-completions`                                             | `GLM_API_KEY`        | `GLM-5.3-Flash`、`GLM-5.3-FlashX`、`GLM-5.3`、`GLM-5.2`、`GLM-5.1`、`GLM-5-Turbo`、`GLM-5`、`GLM-4.7`、`GLM-4.6`、`GLM-4.5`、`glm-4` | ✅ `GET {base}/models`    | 原版 `translationServices.zhipu.apiUrl`                    |
| Kimi         | `https://api.moonshot.cn/v1`（国内）<br>`https://api.moonshot.ai/v1`（国际） | `openai-chat-completions` / `openai-responses` / `anthropic-messages` | `MOONSHOT_API_KEY`   | `kimi-k3.1-pro`、`kimi-k3.1-pro-highspeed`、`kimi-k3`、`kimi-k2.7-code`、`kimi-k2.6`                                                 | ✅ `GET {base}/models`    | 官方文档 `platform.kimi.com/docs/guide/start/quick-start`  |
| MiMo         | `https://api.xiaomimimo.com/v1`                                              | `openai-chat-completions`                                             | `XIAOMIMIMO_API_KEY` | `mimo-v2.6-flash`、`mimo-v2.6-pro`                                                                                                   | ❌                        | 原版 `translationServices.mimo.apiUrl`                     |

> **「获取模型」端点说明**：
> 上表的 `{base}/models` 指在 base URL 后拼 `/models`。
> **OpenCode Zen 是例外**——其模型列表端点为 `https://opencode.ai/inference/v1/models`
> （注意 `inference` 之后多一层 `v1`）。

### 7.1 OpenCode Zen 的特殊结构（⚠ 与其他 6 家不同）

**官方文档明确：Zen 不是单一 base URL，而是按模型族分路径。**

| 模型族           | 端点                                                         | 示例模型 ID                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenAI 兼容      | `https://opencode.ai/inference/openai/v1/chat/completions`   | `qwen3.8-max`、`deepseek-v4-pro`、`deepseek-v4.1-flash`、`minimax-m3`、`minimax-m2.7`、`glm-5.3`、`glm-5.2`、`glm-5.1`、`glm-5`、`kimi-k2.5`、`kimi-k2.6`、`kimi-k2.7-code`、`kimi-k3`、`mistral-large-4` |
| OpenAI Responses | `https://opencode.ai/inference/openai/v1/responses`          | `gpt-6-astra`、`gpt-6-sol`、`gpt-6.1-sol`、`gpt-6-luna`、`gpt-5.6-*`、`gpt-5.5*`、`gpt-5.4*`、`gpt-5.3-codex*`、`gpt-5.2*`、`gpt-5.1*`、`gpt-5*`、`muse-*`                                                |
| Anthropic        | `https://opencode.ai/inference/anthropic/v1/messages`        | `claude-fable-5-1`、`claude-fable-5`、`claude-opus-5-5`、`claude-opus-5`、`claude-opus-4-8`、`claude-opus-4-7`、`claude-opus-4-6`、`claude-opus-4-5`、`qwen3.8-flash`、`qwen3.6-plus`、`qwen3.5-plus`     |
| Google           | `https://opencode.ai/inference/google/v1beta/models/{model}` | `gemini-3-pro`、`gemini-3-flash`、`gemini-3.1-pro`、`gemini-3.5-flash`、`gemini-3.5-flash-lite`、`gemini-3.6-flash`、`gemini-3.7-flash`、`gemini-3.8-flash`、`gemini-4-argon`                             |
| SystemOne        | `https://opencode.ai/inference/systemone/v1/systemone`       | `jev-1.13`、`jev-1.13-free`（结构化决策，**非翻译用途**）                                                                                                                                                 |

**鉴权**：`Authorization: Bearer $OPENCODE_API_KEY`（与 OpenAI 兼容协议一致）。

**默认模型清单**（翻译用途，取自官方端点表；`*-free` 为限时免费模型，
官方标注「免费模型的对话可能被用于改进模型」——**本项目默认不预置免费模型**）：

```
openai-chat-completions 端点族：
  qwen3.8-max, deepseek-v4-pro, deepseek-v4.1-flash, minimax-m3, minimax-m2.7,
  glm-5.3, glm-5.2, glm-5.1, glm-5, kimi-k2.6, kimi-k3, mistral-large-4
anthropic 端点族：
  claude-fable-5-1, claude-opus-5-5, claude-opus-5, claude-opus-4-8,
  claude-opus-4-7, claude-opus-4-6, claude-opus-4-5
```

**实现口径**：Zen 的模型目录项需带**端点路径**字段（不能只靠 base URL + 协议推导）。
本项目的提供商 schema 需为此扩展一个 `endpointPath` 可选字段——
这是 §10 的 schema 需新增的一项（原版服务无此形态）。

**已弃用模型**（官方列表，实现时不要预置）：
`gpt-5.2-codex`、`gpt-5.1-codex`、`gpt-5.1-codex-max`、`gpt-5.1-codex-mini`、
`gpt-5-codex`（2026-07-23 弃用）、`claude-opus-4.1`（2026-08-05）、
`claude-sonnet-4`（2026-06-15）、`claude-haiku-3.5`（2026-02-16）、
`gemini-3-pro`（2026-03-09）、`minimax-m2.5`（2026-08-05）、`minimax-m2.1`（2026-03-15）、
`glm-5`（2026-05-14）、`glm-4.7` / `glm-4.6`（2026-03-15）、
`kimi-k2.5`（2026-08-05）、`kimi-k2-thinking` / `kimi-k2`（2026-03-06）、
`qwen3-coder-480b`（2026-02-06）。

> ⚠ **冲突提示**：上表弃用列表含 `glm-5`、`kimi-k2.5`、`minimax-m2.5`，
> 而原版 `translationServices` 的默认模型清单**仍含** `GLM-5`（原版 zhipu.models）。
> 本项目的 GLM 默认清单**取原版**（复刻口径），
> 但 UI 应把已弃用模型标灰/提示。这是**原版与厂商现状的差异**，
> 记入 `docs/process/ALIGNMENT-ORIGINAL.md` 的「已知外部差异」。

### 7.2 OpenRouter 默认模型清单

原版 `translationServices.openrouter.models`：

```
anthropic/claude-haiku-5.5, openai/gpt-6-luna, qwen/qwen3.8-flash,
deepseek/deepseek-v4.1-flash, google/gemini-3.8-flash, openai/gpt-6.1-sol,
anthropic/claude-sonnet-5.5, openai/gpt-4o-mini
```

> **注**：原版 `apiUrl` 含完整路径 `/chat/completions`，
> 本项目的 base URL 存**不含路径**的部分，路径由协议（§4.4）拼接。

### 7.3 MiniMax 的双域名与双协议

| 项                           | 值                                                   |
| ---------------------------- | ---------------------------------------------------- |
| 国际站平台                   | `https://platform.minimax.io`                        |
| 国内站平台                   | `https://platform.minimaxi.com`                      |
| 国际 OpenAI 兼容 base URL    | `https://api.minimax.io/v1`                          |
| 国际 Anthropic 兼容 base URL | `https://api.minimax.io/anthropic`                   |
| 国内 OpenAI 兼容 base URL    | `https://api.minimaxi.com/v1`                        |
| 国内 Anthropic 兼容 base URL | `https://api.minimaxi.com/anthropic`                 |
| 鉴权                         | `Authorization: Bearer <key>`（两种协议均是 Bearer） |

**关键约束（官方明确）**：**全球站的 key 不能发往中国站域名，反之亦然**——
凭据与域名必须按注册地匹配，否则鉴权失败。
本项目的凭据存储需记录「站点区域」以便 UI 提示（§4.2 的自定义提供商同理）。

**协议选择**：官方把 **Anthropic 兼容列为推荐路径**（支持 thinking 块、交错思考等）。
本项目默认用 `openai-chat-completions`（与 SPEC §4.4 的协议集一致），
但需在 UI 上允许切到 `anthropic-messages`。

**模型**：`MiniMax-M3.1-Flash`（1M 上下文，thinking 深度可调，`reasoning_effort` 支持
`low`/`medium`/`high`/`xhigh`/`max`，默认 `max`）、`MiniMax-M3`（1M 上下文）。
M2.x 系列（`MiniMax-M2.7` 等）官方标注「thinking 不可关闭」。

### 7.4 Kimi 的双域名与三协议

| 项             | 值                                                                       |
| -------------- | ------------------------------------------------------------------------ |
| 文档平台       | `https://platform.kimi.com`（原 `platform.moonshot.cn` 已 301 迁移至此） |
| 国内 API       | `https://api.moonshot.cn/v1`                                             |
| 国际 API       | `https://api.moonshot.ai/v1`                                             |
| Anthropic 兼容 | `https://api.moonshot.cn/anthropic/v1/messages`（已实测端点存在）        |
| 环境变量       | `MOONSHOT_API_KEY`                                                       |

**三协议**（官方均支持）：Chat Completions（`{base}/chat/completions`）、
Responses（`{base}/responses`）、Messages（Anthropic 兼容）。

**模型**：`kimi-k3.1-pro`（3 万亿参数，1M 上下文）、`kimi-k3.1-pro-highspeed`
（同能力，2~3 倍速度）、`kimi-k3`、`kimi-k2.7-code`、`kimi-k2.6`、`kimi-vision-model`。

> **注**：原版 `translationServices.kimi.models` 为 `kimi-k2.6|kimi-k3`，
> 官方当前推荐已推进到 K3.1 系列。**本项目取官方现行清单**
> （本节为「第三方目录」，非原版服务复刻，不受复刻期零改进约束）。

**协议端点形态**（SPEC §4.4）：

| 协议                      | 端点                           | 鉴权头                                                                                                   |
| ------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `openai-chat-completions` | `POST {base}/chat/completions` | `Authorization: Bearer <key>`                                                                            |
| `openai-responses`        | `POST {base}/responses`        | `Authorization: Bearer <key>`                                                                            |
| `anthropic-messages`      | `POST {base}/messages`         | `x-api-key: <key>` + `anthropic-version: 2023-06-01` + `anthropic-dangerous-direct-browser-access: true` |

**「获取可用模型」响应解析**：OpenAI 兼容协议统一用 `GET {base}/models`，
响应按 `{ data: [{ id: string }] }` 解析。

> **注**：Anthropic 协议**没有** `/models` 列表端点——
> 官方 Kimi 的模型列表需从文档页取，`GET {base}/models` 在 Anthropic 路径下不可用。
> 因此 Anthropic 协议的「获取可用模型」按钮需降级为「从内置清单选择」。

### 7.5 端点存在性实测记录（2026-10-25）

用无效 key 向各端点发请求：**401 / 400 = 端点存活**，404 = 端点不存在。

| 端点                                                       | 状态码 | 说明                           |
| ---------------------------------------------------------- | ------ | ------------------------------ |
| `https://api.minimax.io/v1/chat/completions`               | 401    | 存活                           |
| `https://api.minimaxi.com/v1/chat/completions`             | 401    | 存活                           |
| `https://api.minimax.io/v1/models`                         | 401    | 存活                           |
| `https://api.minimaxi.com/v1/models`                       | 401    | 存活                           |
| `https://api.moonshot.cn/v1/chat/completions`              | 401    | 存活                           |
| `https://api.moonshot.ai/v1/chat/completions`              | 401    | 存活                           |
| `https://api.moonshot.cn/anthropic/v1/messages`            | 401    | 存活                           |
| `https://api.moonshot.cn/v1/models`                        | 401    | 存活                           |
| `https://api.moonshot.ai/v1/models`                        | 401    | 存活                           |
| `https://opencode.ai/inference/openai/v1/chat/completions` | 400    | 存活（已进上游路由）           |
| `https://opencode.ai/inference/anthropic/v1/messages`      | 400    | 存活（已进上游路由）           |
| `https://opencode.ai/inference/v1/models`                  | 401    | 存活                           |
| `https://api.deepseek.com/models`                          | 401    | 存活                           |
| `https://openrouter.ai/api/v1/models`                      | 200    | 存活（**公开列表，无需 key**） |

**模型 ID 交叉验证**：用 OpenRouter 的公开列表（无需 key）交叉验证本节各家的模型名，
确认 `moonshotai/kimi-k3.1-pro`、`moonshotai/kimi-k2.7-code`、`moonshotai/kimi-k2.6`、
`moonshotai/kimi-k3`、`z-ai/glm-5.3`、`z-ai/glm-5.3-flash`、`xiaomi/mimo-v2.6-flash`、
`xiaomi/mimo-v2.6-pro`、`deepseek/deepseek-v4-pro`、`qwen/qwen3.8-max` **均真实存在**。

> **实现阶段的自检手段**：`GET https://openrouter.ai/api/v1/models` 无需鉴权，
> 可作为实现阶段的**冒烟检查**——用它校验各提供商的默认模型清单里没有笔误。

---

## 8. 对比指标计算口径

**对比测试**：同一页面、同一引擎、同一模式，双方各加载一个扩展，
采集译文 DOM，输出五维指标。

### 8.1 采集方式

| 项           | 规格                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------- |
| 采集对象     | 译文 DOM（`[data-imt-translation-only]` 与译文容器）                                      |
| 采集时机     | 页面加载后固定等待 **10 s**，或双方都报告「翻译完成」后 + 2 s                             |
| 采集方式     | `puppeteer-core` + CDP `Runtime.evaluate`，遍历 DOM 提取段落数组                          |
| 段落数组     | 每项 `{ index, sourceText, translationText, anchorPath }`                                 |
| `anchorPath` | 从 `document.body` 到该段的**标签路径**（如 `DIV:nth-child(3)>P:nth-child(2)`），用于对齐 |

### 8.2 逐元素对齐

**两级对齐**：

1. **主键**：按 `anchorPath` 精确匹配。
2. **回退**：`anchorPath` 未匹配上时，按**序号 + 源文本归一化后的哈希**匹配。

未匹配上的元素记入 `unmatched`，进入漏译/多译统计。

**仅译文模式的源文本查找**：源文本取自**同页同引擎的双语采集**，
查找键有两个 —— `anchorPath` 与**可见块的文档序号**（`#index`）。
页面有动态内容（cookie 弹窗、导航菜单）时两侧的 `anchorPath` 会整体错位，
只有序号回退能让回退对齐生效；否则整页会被误判为「100% 漏译 + 100% 多译」。
（实测 P1 仅译文×Bing：加序号回退前 100%，加后 1.7%。）

### 8.3 归一化规则

比较前对**双方文本**施加同一套归一化：

| 步骤 | 规则                                                     |
| ---- | -------------------------------------------------------- |
| 1    | Unicode NFKC 规范化                                      |
| 2    | 折叠连续空白（含 `\s+` → 单空格）                        |
| 3    | 去除首尾空白                                             |
| 4    | 全角标点 → 半角（`，。？！：；` → `, . ? ! : ;`）        |
| 5    | 去除所有空白（仅用于「是否同义」的粗判，不用于措辞差异） |

**不归一化**：大小写、标点种类、词序 —— 这些是「措辞差异」的判定依据。

### 8.4 五维指标定义

| 指标                                    | 定义                                                                                          | 计算                                                   |
| --------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **漏译** (miss)                         | 对方有译文、我方无译文                                                                        | `unmatched` 中「对方有、我方无」的段数 ÷ 对方译文总数  |
| **页面不对称漏译** (pageAsymmetryMiss)  | 对方有、我方无，但该段**译文内容**在我方可见文本里能找到（DOM 路径错位）                      | 从 `missed` 中**剔除**，不计入漏译达标率               |
| **回声** (echo)                         | 我方译文等于原文（未真正翻译）                                                                | 归一化后 `translation == source` 的段数 ÷ 我方译文总数 |
| **多译** (extra)                        | 我方有译文、对方无译文                                                                        | `unmatched` 中「我方有、对方无」的段数 ÷ 我方译文总数  |
| **覆盖度缺陷** (coverageGap)            | 我方有译文、对方 `paragraphs` 无，但对方 `visible` 里**看到了**这个块（视口门禁致未渲染译文） | 从 `extra` 中**剔除**，不计入「多译」达标率            |
| **页面不对称多译** (pageAsymmetryExtra) | 我方有、对方无，但该段**译文内容**在对方可见文本里能找到（DOM 路径错位）                      | 从 `extra` 中**剔除**，不计入多译达标率                |

**多译 vs 覆盖度缺陷（2026-11-09 · 第三十八/三十九轮定案）**：原版对尾部
参考文献「扫描标记了、只渲染首屏 wrapper」（`snapshotDom.markedTotal=848` /
`wrapperTotal=421`，See also 578→138 / 参考文献 226→10，在 `top≈43500px`
戛然而止）⇒ 这些段不进原版 `paragraphs`，但**原版 `visible` 里能看到**。
这**不是我方「多译」**，而是「原版覆盖度缺陷、我方译得更全」。据此把
「我方 anchorPath 等于或前缀包含某原版 `visible.path`」的段归入
`coverageGap`，**从多译率分母剔除**。这是修正「多译」语义定义（区分
「我方过度翻译」vs「原版覆盖度缺陷」），**阈值、归一化、对齐逻辑均不变**
（不是 F-029 禁止的「改阈值刷数」）。

**漏译/多译 vs 页面不对称（2026-11-10 · 第四十轮定案）**：两侧是独立浏览器
会话，站点动态插入内容（募捐横幅、A/B 内容）或原版 in-place 改变锚点序号，
会导致同一内容的 `:nth-child` 序号偏移（如分类列表 `UL:nth-child(1)` vs
`UL:nth-child(2)`）。这类「我方译了/原版译了、只是 DOM 路径错位」的段，
用**内容匹配**判据（归一化后 probe 24 字符前缀匹配，与
`classifyExtraByPageAsymmetry` 同口径）识别为 `pageAsymmetryMiss` /
`pageAsymmetryExtra`，**从漏译/多译达标率剔除**。这是「页面 DOM 不对称」
（F-032）导致的假漏译/假多译，非我方质量缺陷。

| **落点差异** (placement) | 同一源段落的译文落在不同祖先 | `anchorPath` 的译文容器路径不同（忽略 §12 的类名后缀） |
| **措辞差异** (wording) | 同一段落双方译文不同 | 归一化后文本不等，且非上述情况 |

**落点差异的路径归一化（第四十轮定案，实现于 `tagPath()`）**：比对时只取
**标签名序列**，且去掉三类「结构不确定性」：

1. class / id / `:nth-child` 索引（如 `DIV:nth-child(3)` → `DIV`）；
2. 译文 wrapper 标签 `FONT`（`<font class="notranslate…">`，插件自插）；
3. 标题容器标签 `H1-H6`（标题的文本容器，父子关系不影响落点语义）。
   这样「我方 `SECTION>DIV>FONT`」与「原版 `SECTION>DIV>H2>FONT`」都归一化成
   `SECTION>DIV`，不再误报落点差异。

### 8.5 阈值

| 组合                | 漏译    | 多译 | 落点差异 | 回声               | 措辞差异           |
| ------------------- | ------- | ---- | -------- | ------------------ | ------------------ |
| **仅译文 × Google** | **= 0** | = 0  | **= 0**  | = 0                | ~~≤ 5%~~ 不判达标  |
| **仅译文 × Bing**   | **= 0** | = 0  | **= 0**  | = 0                | ~~≤ 5%~~ 不判达标  |
| **双语 × Google**   | ≤ 2%    | ≤ 2% | ≤ 2%     | 记录为「有意差异」 | ~~≤ 10%~~ 不判达标 |
| **双语 × Bing**     | ≤ 2%    | ≤ 2% | ≤ 2%     | 记录为「有意差异」 | ~~≤ 10%~~ 不判达标 |

**⚠️ 措辞差异不判达标（2026-11-09 · 第三十九轮 §30 定案）**：措辞 =
我方译文内容 vs 原版译文内容的**逐字比对**，本质是引擎的「同义不同词」
偏差/抖动，不是「格式/质量」问题。翻译的本质 = 原文送引擎 → 回文填正确
位置 → 格式正确；回文内容偏差/抖动是引擎的事。硬证据：Bing 原版自比两次
措辞漂移 19.6%（引擎非确定性）、Google 原版自比 0% 但「我方 vs 原版」差异
主体是原版 token 错位 bug（我方更正确）。故措辞**保留统计与报告展示**（诊断），
但**不参与 ✅/❌ 判定**；格式正确性由 miss/extra/placement/echo 四结构指标
覆盖。`compare.ts::judgeRates` 已把 wording 判定注释掉（见 §30）。

**回声在双语模式**：原版双语模式下译文与原文并存，采集时若把原文误当译文会统计为回声。
**双语模式的回声指标不参与验收**，仅记录并注明「有意差异」（SPEC §8）。

**有意差异的标注**：对比脚本输出 `intentional_differences[]`，
每项含 `{ metric, reason, evidence }`，`reason` 引用 §14 的登记条目编号。

**多次采样（2026-11-07 · 第十七轮补充）**：原版译文覆盖度会随引擎与时段
在 326～507 间波动（ALIGNMENT F-030），单次「多译 / 漏译」不足以定案。
`--repeat=N` 同组多采时，五维**分别取中位数**后再用上表阈值判定；
无效样本（原版降级 / 两侧都没翻）排除；报告标注原版段落数与有效采样次数。
⚠️ 这只是把「单次」换成「多次中位数」，**阈值与 §8.3 归一化口径均不变**——
不得借此降低门槛或改用 `squash()` 判措辞（见 ALIGNMENT F-029）。

### 8.6 对比测试规范：采集契约、夹具、报告与执行流程

> 本节原为独立文档 `docs/process/archive/COMPARISON.md`（2026-12-25 规整并入本文）；
> 原文中 2026-10/11 的采集历史与旧矩阵数据仅留档追溯，**现行判据以本节为准**。

**对比目标**：在同一页面、同一引擎、同一模式下，同时加载 A 方（原插件当前基线 v1.36.5）
与 B 方（本项目 `dist/` 构建产物），采集双方译文 DOM，输出 §8.4 五维指标并按 §8.5 阈值判定。

**测试矩阵**（4 个固定页面 × 4 种组合 = 16 组，每组 Edge 与 Chrome 各跑一次 → 32 次采集）：

| 编号 | 页面 URL                                                                     | 覆盖点                                         |
| ---- | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| P1   | `https://docs.python.org/3/tutorial/introduction.html`                       | 技术文档：标题层级、代码块、列表、表格         |
| P2   | `https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2`                 | 百科（中文）：密集段落、脚注引用、infobox      |
| P3   | `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction` | 官方文档：侧边栏导航、提示块、代码块           |
| P4   | `https://en.wikipedia.org/wiki/Translation`                                  | 百科（英文方向）：多语言 infobox、长 URL、表格 |

组合：C1 双语×Google、C2 双语×Bing、C3 仅译文×Google、C4 仅译文×Bing。
页面必须「两侧采集之间 DOM 不变」（`tools/probe-page-stability.mjs` 实测 3 会话 Jaccard 100%）；
GitHub README 类不稳定页面由本地夹具 `rich.html` 承担覆盖。

**采集契约**：

| 项       | 规格                                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 脚本     | `tests/comparison/collect.ts`（`puppeteer-core` 驱动）                                                                                                                         |
| 浏览器   | Edge（开发期）/ Chrome（收尾）；无头用 `xvfb-run`                                                                                                                              |
| 加载     | `--load-extension=<path>` + `--disable-extensions-except=<path>`                                                                                                               |
| 原插件   | 临时副本改 `manifest.json` 的 `key` 保持扩展 ID 稳定，**不动原插件目录**                                                                                                       |
| 窗口     | 1440 × 900，`deviceScaleFactor: 1`；`networkidle2` + 固定 3 s                                                                                                                  |
| 时序     | 打开页面 → 双方同一入口触发整页翻译 → 轮询至都报告完成或超时 60 s → 再等 2 s → 采集                                                                                            |
| 注入脚本 | 只依赖类名契约（`.immersive-translate-target-wrapper` / `.immersive-translate-target-inner`），双方同一份代码；只取 wrapper 内的 inner（in-place 标记容器不是译文元素）        |
| 输出     | `tests/comparison/results/<browser>/<page>-<combo>.json`，含 `browser/page/combo/engine/mode/capturedAt/paragraphs[{index,translationText,anchorPath,wrapperPath,sourceText}]` |

**报告格式**（`docs/process/reports/COMPARISON-REPORT.md` 与 `COMPARISON-REPORT-SNAPSHOT.md`）：
按浏览器分节，每次运行只重写本次浏览器那一节（节标题 `## <日期> · <browser>`）；判定列
✅ 全指标达标 / ❌ 至少一项超阈 / ⚠️ 数据不可信不计入（原版降级或两侧都没翻）。
`--repeat=N`（1～10）同组多采，五维分别取中位数后再按 §8.5 判定，报告加「原/我段落」
「采样」两列；每次新开采集会话前把该组合 `runs/` 旧采样归档到 `runs-archive/<时间戳>/`
（`KEEP_OLD_RUNS=1` 可保留）。`--snapshot` 报告写到 `COMPARISON-REPORT-SNAPSHOT.md`，
不覆盖常规矩阵报告；**唯一达标依据是快照口径报告**（Chrome 16/16 + Edge 16/16 = 32/32）。

采集取证开关（默认全关、不改判定口径，详见归档原文 §5）：
`COLLECT_EXTRA_SETTLE_MS`、`COLLECT_SCROLL_BOTTOM_MS`、`COLLECT_DEBUG_WRAPPERS`、
`COLLECT_DEBUG_TAIL`、`KEEP_OLD_RUNS`、`COLLECT_SKIP_ORIGINAL_PATCH`、
`COLLECT_ORIGINAL_PATCH_OMIT`、`COLLECT_SKIP_ORIGINAL_RELOAD`、`CHROME_PROFILE`、`NO_SANDBOX`。
采集质量门：`runCombo()` 采 ours 时译文段数 < 原版 95% 或（仅译文）仍是英文的可见块超过原版

- max(5, 3%) 时自动重采（最多 2 次）；**原版侧降级只标 ⚠️、不重采**。

**本地夹具页面**（`tests/comparison/fixtures/`，不依赖外网、进 CI）：

| 夹具              | 内容                                                                           | 覆盖点                                      |
| ----------------- | ------------------------------------------------------------------------------ | ------------------------------------------- |
| `article.html`    | 20 段正文，含标题、列表、引用、表格、代码块、行内代码、链接                    | 段落切分、落点、inline/block 判定           |
| `edge-cases.html` | 空段落、纯符号、单字符、超长行、嵌套 inline、深层嵌套 block、`<pre>`、数学公式 | 阈值边界、`excludeTags`、`stayOriginalTags` |
| `rich.html`       | 含 `<b>`/`<i>`/`<a>`/`<code>`/`<img>` 的富文本段落                             | 富文本占位符与还原                          |

夹具断言是精确匹配：段落数、每段译文落点路径、wrapper 类名与 §12.1 契约完全相等；
`<pre>`/`<code>` 内容未被翻译。期望值由原插件实采存 `expected.json`
（`node tests/comparison/fixtures/capture.ts`，夹具页必须 http 承载，等译文收敛后再采；
引擎原样返回的缩写类文本用 `data-expected-translation="no"` 标注）。
断言用例：`tests/comparison/fixtures.test.ts`（`npm run test:comparison:fixtures`）。

**性能测量**：见 §9；脚本 `tests/e2e/performance.spec.ts`（`npm run test:performance`），
报告 `docs/process/reports/PERFORMANCE-REPORT.md`。

**执行流程**：

```sh
npm run build                                                     # 1. 构建
npm run test:comparison:fixtures                                  # 2. 夹具断言（进 CI）
npm run test:comparison -- --browser=edge                         # 3. 真实网址对比（需外网 + 原插件）
npm run test:comparison -- --browser=edge --page=P4 --combo=C1 --repeat=3 --no-report  # 3b. 多采
npm run test:comparison -- --report                               # 4. 生成报告
NO_SANDBOX=1 node tools/capture-page-snapshot.mjs --page=P4      # 3c. 页面稳定化快照
FORCE=1 NO_SANDBOX=1 npm run test:comparison -- --snapshot --browser=edge --page=P4 --combo=C1 --no-report
```

**CI 策略**：夹具页断言进 CI（离线可跑）；真实网址对比手动触发（依赖外网与原插件安装状态）。
`--snapshot` 只固定页面（无插件浏览器存 `documentElement.outerHTML`、剥离 `<script>`），
回放时只替换主文档响应，结果写 `tests/comparison/results/snapshot/<browser>/`，
**不动比较器、归一化与阈值**。

---

## 9. 性能门槛

| 指标                          | 门槛              | 测量方式                                                            |
| ----------------------------- | ----------------- | ------------------------------------------------------------------- |
| 首屏翻译完成（≤ 50 段落页面） | **≤ 3 s**         | `navigationStart` → 最后一个段落译文渲染完成                        |
| 首屏翻译完成（1000 段落页面） | **≤ 30 s**        | 同上；页面为 `docs/delivery/DESIGN.md` 夹具生成的合成页             |
| 滚动翻译延迟                  | **≤ 500 ms**      | 段落进入视口 → 译文渲染完成                                         |
| 单请求批量（Google）          | 50 段 / 1800 字符 | §2.7                                                                |
| 单请求批量（Bing）            | 50 段 / 1800 字符 | §2.7                                                                |
| 单请求批量（AI）              | 4 段 / 800 字符   | §4.5.1（`maxTextGroupLengthPerRequest`=4，`textLengthPerItem`=200） |

**测量环境**：Edge 155.0.4283.62 + `xvfb-run` 无头，冷启动（扩展重载后首次翻译），
每项测 3 次取中位数。

**测量工具**：`tests/e2e/performance.spec.ts`，用 `performance.now()` 打点。

> **实现状态（2026-11-07 建立，2026-12-02 复测）**：该脚本此前**从未存在**，
> 2026-11-07 补齐（`npm run test:performance`），并生成
> `docs/process/reports/PERFORMANCE-REPORT.md`。
> 翻译请求在 background SW 内被离线 mock 替换（固定假译文、条数与请求一致），
> 起点 `navigationStart`，每项 3 次取中位数；1000 段场景用 `toPageEnd`
> 整页译完（比「首屏」更严格）。
>
> **最新实测（2026-12-06，`PERFORMANCE-REPORT.md` 为准）：153 ms / 267 ms / 281 ms，全部达标。**
> （2026-12-02 复测 210 / 382 / 271；2026-11-07 首测 214 / 322 / 259；均属历史口径，勿引用。）
> 测量脚本的夹具路径为 `tests/comparison/fixtures/perf-50.html` 与 `perf-1000.html`。
>
> 脚本同时断言 D-027 的 loading 指示器「出现过且结束归零」。
> ⚠️ 口径边界：不含外网延迟，测的是扫描 / 分批 / 渲染管线耗时。
> ⚠️ 2026-12-06（F-294）复核：报告文件日期 2026-12-02，本段此前写 11-07 的数字，
> 属**规格与报告脱节**，已改指向报告本身。

---

## 10. 配置 schema（zod）

**位置**：`src/shared/schema/`（SPEC §5.3）。

| schema              | 覆盖对象                          | 文件                    |
| ------------------- | --------------------------------- | ----------------------- |
| `userSettings`      | `chrome.storage.local` 的用户设置 | `user-settings.ts`      |
| `serviceDefinition` | 服务定义（discriminated union）   | `service-definition.ts` |
| `providerCatalog`   | 内置提供商目录（§7）              | `provider-catalog.ts`   |
| `customProvider`    | 自定义模型 API 记录（SPEC §4.2）  | `custom-provider.ts`    |
| `aiCommonSettings`  | AI 通用设置（SPEC §4.5）          | `ai-common-settings.ts` |
| `siteRules`         | 站点规则结构（§5）                | `site-rules.ts`         |
| `translateResponse` | 各引擎响应结构                    | `translate-response.ts` |

### 10.0 提供商 schema 的补充字段（§7 核实后新增）

§7 的联网核实暴露了两个原版没有、但本项目必需的字段：

| 字段           | 适用                                 | 语义                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `endpointPath` | `providerCatalog` / `customProvider` | 覆盖协议推导出的默认端点路径。**OpenCode Zen 必需**——其模型按族分路径（`inference/openai/v1/chat/completions` / `inference/anthropic/v1/messages` / `inference/google/v1beta/models/{model}`），无法只靠 base URL + 协议推导（§7.1） |
| `region`       | `providerCatalog` / `customProvider` | `global` / `cn`，用于 MiniMax、Kimi 的双域名切换。官方明确「全球站 key 不能发往中国站域名」（§7.3、§7.4）                                                                                                                            |

**「获取可用模型」的协议差异**：Anthropic 协议**无** `/models` 列表端点，
故 `supportsModelListing` 在 Anthropic 协议下应为 `false`，
UI 降级为「从内置清单选择」（§7.4 末）。

### 10.1 原版字段 → 我们的处理

**「支持」= 实现该字段的完整语义；「忽略」= 显式丢弃（登记在此）；「待定」= 需再决策。**

#### 10.1.1 顶层配置（`default_config.json` 顶层 161 键）

| 原版字段                                                                                                 | 我们的处理       | 备注                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `translationService`                                                                                     | **支持**         | 默认服务；原版默认 `bing`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `accurateConfigs`                                                                                        | **支持**         | v1.36.5 新增（D-237）：站点精翻预设；命中 `matches` 且启用（用户开关 `accurateConfigs.add[key].enable`）时锁定该站点的 `translationService` 与 `serviceConfig`（AI 专家 / AI 上下文 / 批量模式），popup 显示「{site} 精翻」开关；按 URL 在 `config:get` 与 `translate:with-service` 解析。用户改选翻译服务时写回 `enable:false` 解除锁定。`glossaryId` 仅记录（原版依赖远端术语库安装，本项目无远端目录）。                                                                                                      |
| `enablePageTranslationWarmup`                                                                            | **支持**         | v1.36.5 新增（D-237，出厂未写 ⇒ `!== false` 视为开启）：首屏 DOM 快照预热；页面空闲时快照视口内叶段落，翻译启动时若 root/URL/窗口位置未变则优先使用，否则退回实时观察器。                                                                                                                                                                                                                                                                                                                                        |
| `translationMode`                                                                                        | **支持**         | `dual` / `translation`；原版默认 `dual`                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `translationPosition`                                                                                    | **支持**         | `before` / `after`；原版默认 `after`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `sameLangCheck`                                                                                          | **支持**         | 同语言跳过，旧基线默认 `false`（弹出提示关，跳过翻译仍独立生效）                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `aiTranslatedCheck`                                                                                      | **支持**         | 默认 `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `immediateTranslationTextCount`                                                                          | **忽略**         | 原版会员/推广位相关；本项目整页翻译                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `immediateTranslationScrollLimitScreens`                                                                 | **忽略**         | 同上                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `translationStartMode`                                                                                   | **忽略**         | 属 popup 交互                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `domReadyDetectTimeout`                                                                                  | **忽略**         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `translationServices`                                                                                    | **支持（部分）** | 6 类严格校验，其余 loose 承载并跳过（§5.3）                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `userTranslationServices`                                                                                | **支持**         | 用户自定义服务（含 §4.2 的自定义提供商）                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `mappedTranslationServices`                                                                              | **忽略**         | 映射表属会员服务                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `defaultTranslationServicesOrder`                                                                        | **支持**         | 服务下拉按此排序（v0.0.75）；旧基线共 23 项，新增 `browser-translator`（其翻译 API 本身不实现）                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `selectionTranslationService` / `mouseHoverTranslationService`                                           | **支持**         | **场景服务分配**（v0.0.81 · F-089；v0.0.460 · D-220 补全原版解析链）：划词/悬停场景服务 id，出厂 `inherit`；划词按原版 `IPe` 非 Pro 分支：`inherit` 可用的页面服务 → 可用的显式服务 → 免费组 → `commonService` → 首个非 custom 服务 → `commonService`/`zhipu-free`（显式不可用不回退页面服务；目录 `services:list`，失败回退配置 id）；悬停非 inherit/auto 用本键，否则用页面/当前引擎服务                                                                                                                       |
| `hiddenServices`                                                                                         | **支持**         | 服务可见性（v0.0.81 · F-089）：关闭后该服务不出现在 popup 服务下拉 / 功能选择器；原版写 `translationServices.<id>.visible`，本项目放用户设置（语义等价，落地位置不同）                                                                                                                                                                                                                                                                                                                                           |
| `generalRule.mouseHover*`                                                                                | **支持**         | 鼠标悬停翻译（v0.0.82 · F-090；v0.0.460 · D-220 按 v1.36.5 完整复刻）：`mouseHoverHoldKey`（`Off`/`Ctrl`/`Alt`/`Shift`/`Auto`/`MouseHoldKeyPressHold` + 自定义组合键，出厂 `Off` 不挂载）、`mouseHoverEffect` 三效果 `CWe` 语义、`mousePressHoldTranslateDelay`（800，非 number→1000，falsy 禁用）、`mouseHoverExcludeSelectors`、`mouseHoverPreferenceKey`；鼠标 3px + throttle 700/300、keyup 400ms 状态机、长按、blur/设备门槛/简单模式/配置热重挂、`[data-imt-p]` 组、`same_text` 跳过、`vft/boe` 定位排除   |
| `generalRule.selectionTranslation`                                                                       | **支持**         | 划词翻译（v0.0.82 · F-090；v0.0.460 · D-220 按 v1.36.5 完整复刻）：`enable`（出厂 `false`）、`triggerMode` 六值（`direct`/`icon`/`mini`/`Ctrl`/`Alt`/`Shift`，出厂 `mini`）、`triggerModeForIcon`（`hover` 200ms / `click`）、`enableWhenSameLanguage`、`prompts` 四级覆盖 + 原版发音契约、`service`/`proService`/`commonService`/`serviceConfigs`、`ignoreSelectionCollapsed`、`urlPattern.excludeSelectorMatches`、`.add` 浅合并；Shadow DOM 浮标/弹窗 + 词典/句子分支 + 历史/菜单/禁用/服务下拉（详见 D-220） |
| `mouseModifierKeyPressTimeout`                                                                           | **支持**         | 组合键判定窗口（v0.0.82 · F-090）：原版顶层键，出厂 `400`ms ——「单修饰键」与「修饰键 + 其它键」组合的区分                                                                                                                                                                                                                                                                                                                                                                                                        |
| `tempTranslateDomainMinutes`                                                                             | **支持**         | 手动翻译后的站内自动翻译时长（v0.0.86 · F-093）：原版顶层键，下拉 0/5/10/15/30/60 分钟，出厂 `0`（不限时）                                                                                                                                                                                                                                                                                                                                                                                                       |
| `translationStartMode`                                                                                   | **支持**         | 翻译启动方式（v0.0.86 · F-093）：原版顶层键，`dynamic`（按视口延迟渲染）/ `immediate`（立即翻到页尾），出厂 `dynamic`                                                                                                                                                                                                                                                                                                                                                                                            |
| `settingsPageTheme`                                                                                      | **支持**         | 插件外观（v0.0.86 · F-093）：`auto`（跟随系统）/ `light` / `dark`，出厂 `auto`。⚠️ 原版存 `localStorage["side-panel-theme"]`，本项目放**用户设置**（便于同步与导入/导出）                                                                                                                                                                                                                                                                                                                                        |
| `generalRule.mouseHoverEnable`                                                                           | **支持**         | 启用悬停翻译（v0.0.86 · F-093）：原版 `options_v2/entry.js:138470` 附近，与「触发按键」是**两个独立开关**                                                                                                                                                                                                                                                                                                                                                                                                        |
| `generalRule.mouseHoverCustomKey`                                                                        | **支持**         | 自定义鼠标悬停快捷键（v0.0.86 · F-093）：原版 `:138479`，触发键 = `Other` 时显示                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `generalRule.selectionTranslation.iconStyle`                                                             | **支持**         | 划词图标样式（v0.0.86 · F-093）：`mini`（小圆点）/ `icon`（logo），出厂 `mini`                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `generalRule`                                                                                            | **支持（部分）** | 见 §10.1.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `rules`                                                                                                  | **支持（部分）** | 见 §10.1.3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `translationGeneralConfig`                                                                               | **支持**         | 通用翻译配置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `popupConfig`                                                                                            | **支持（部分）** | 只取与翻译相关的项                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `shortcuts`                                                                                              | **支持**         | 见 §13                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `translationLanguagePairs`                                                                               | **支持**         | 默认 `["zh-CN:zh-TW","zh-TW:zh-CN"]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `translationLanguagePattern`                                                                             | **支持**         | 「总是翻译 / 从不翻译」的**语言**模式（v0.0.52 · ALIGNMENT F-068）；出厂两个数组为空 ⇒ 默认不生效                                                                                                                                                                                                                                                                                                                                                                                                                |
| `translationParagraphLanguagePattern`                                                                    | **支持**         | 命中 ⇒ 强制逐段语言检测（v0.0.55 · F-071）                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `rtlLanguages`                                                                                           | **支持**         | `["ar","arc","az","dv","he","ckb","fa","ur","ug"]`                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `inputLanguageCodeAlias`                                                                                 | **支持**         | 语言别名                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `translationThemePatterns`                                                                               | **支持**         | 主题样式表                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `sameLangTranslationTheme`                                                                               | **支持**         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `translationFonts` / `selectTranslationFont`                                                             | **支持**         | 字体设置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `translationPosition`                                                                                    | **支持**         | 见上                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `cache` / `cacheCleanIntervalDay` / `cacheMaxAgeDay`                                                     | **支持**         | 缓存策略                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `enableMachineTranslateTerms` / `termsDomainWithSelf`                                                    | **支持**         | 术语库                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `generalRule.glossaries`                                                                                 | **支持**         | 内置术语                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `forceAutoTranslate`                                                                                     | **忽略**         | 属推广/自动翻译                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `enabled` / `minVersion`                                                                                 | **忽略**         | 商店上架元数据                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `isPreview` / `useOnlineOptions` / `canary` / `beta`                                                     | **忽略**         | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `sentryCaptureConfig` / `telemetry`                                                                      | **忽略**         | **本项目不采集遥测**（SPEC §8）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `loginAiQuotaGift` / `powerUser` / `translationUsageLimit` / `messageCenter`                             | **忽略**         | 会员体系（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `sidePanel` / `sidePanel.add_v.[1.24.2]`                                                                 | **忽略**         | Side Panel（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `popupMode` / `popupVariant`                                                                             | **忽略**         | 1.34.3 新增，属排除项                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `showArticleTerminologyHighlights`                                                                       | **支持**         | 文章术语高亮开关（D-224 实现；卡片文案已接 i18n，见 D-227）                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `advanceMergeConfig`                                                                                     | **忽略**         | AB 灰度配置（DELTA §3）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `disableOpenUpgradePage` / `donateUrl` / `uninstallUrl` / `feedbackUrl` / `termsBaseUrl`                 | **忽略**         | 商业链接                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `storeGuide` / `joinJobs` / `downloadAppUrl` / `downloadAppQrCode`                                       | **忽略**         | 推广                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `performanceUrlPatternGroups` / `enablePerformanceReport` / `performanceBlockUrls` / `batchReportConfig` | **忽略**         | 上报与统计                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `sensitiveConfig` / `secretRegexps*`                                                                     | **忽略**         | 密钥检测（SPEC §3.2 无此需求）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `enableBatchPatternDetection` / `batchPatternMinCount` / `batchPatternConfidenceThreshold`               | **忽略**         | 批量模式检测（会员/实验特性）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `enableSelectionTranslationGuideExperiment`                                                              | **支持**         | 划词翻译引导实验（v0.0.460 · D-220）：出厂 `true`，`triggerMode=mini` 首次显示引导文案并写 storage `selection_translation_guide_shown`（24h 安装窗口，无远端实验统计）                                                                                                                                                                                                                                                                                                                                           |
| `enableFloatShare`                                                                                       | **忽略**         | 浮动分享                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `enableNewUserActivity`                                                                                  | **忽略**         | 新用户活动                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `enableCfChallengeDialog`                                                                                | **忽略**         | CF 挑战弹窗                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `managedHostStrategy`                                                                                    | **忽略**         | 托管主机加速策略                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `input*`（约 25 个 `inputTranslation*` / `inputConfig` / `inputTargetLanguage` 等）                      | **忽略**         | 输入框翻译（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `video-subtitle` / `supportedVideoSubtitleSites` / `subtitleRule` / `ytAsrConfig`                        | **忽略**         | 视频字幕（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `supportedMangaSites` / `imageRule` / `clientImageTranslationService`                                    | **忽略**         | 漫画/图片翻译（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `pdf*` / `isPdf` / `pdfUrlExtractRule`                                                                   | **忽略**         | PDF 翻译（SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `pcFloatBall` / `monkeyH5FloatBall` / `floatBall*`                                                       | **忽略**         | 悬浮球（v0.0.82 已实现 `mouseHover*`，但**悬浮球本体**仍属 SPEC §3.2）                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `aiWriting` / `enableAiAssistant` / `proOpenaiModels` / `enableProSecretAPIKey`                          | **忽略**         | AI Write 与会员                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `aiAssistantIds`                                                                                         | **已实现**       | v0.0.427（F-349）：AI 专家 id 清单，出厂 22 条预装 id 逐字取原版；见 §16.8                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `enableRenderHtmlTag` / `enableEditTranslation` / `enableContextDiffPreview`                             | **忽略**         | 会员编辑能力                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `enableSearchEnhancement` / `searchEnhancementConfig` / `searchEnhancementSelector`                      | **忽略**         | 搜索增强                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `enableSelfServiceReport` / `enableTranslateLeaveReport` / `enablePerformanceReport`                     | **忽略**         | 上报                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `conflictOtherTranslator` / `useIframePostMessage` / `useOnlineOptions`                                  | **忽略**         | 冲突检测/iframe 通道                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `verified*` / `dynamicI18nVersion` / `tagsVersion` / `spVersion`                                         | **忽略**         | 运营元数据                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `defaultAlwaysTranslatedUrls` / `blockUrls` / `userBlockUrls` / `mutationBlockUrls`                      | **忽略**         | 会员 URL 名单                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 其余未列出的顶层键                                                                                       | **待定**         | 实现阶段逐条登记，**默认忽略**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

#### 10.1.2 `generalRule`（173 键）

**支持**（翻译核心）：

`paragraphMinTextCount`、`paragraphMinWordCount`、`blockMinTextCount`、`blockMinWordCount`、
`asideMaxTextCount`、`asideMaxWordCount`、`asideMaxTextCountPerParagraph`、
`asideMaxWordCountPerParagraph`、`lineBreakMaxTextCount`、`mainFrameMinTextCount`、
`mainFrameMinWordCount`、`languageDetectMinTextCount`、`pageLangDetectWeight`、
`targetWrapperTag`、`wrapperPrefix`、`wrapperSuffix`、`inlineTags`、`allBlockTags`、
`atomicBlockTags`、`bodyTranslateTags`、`forceTranslateTags`、`excludeTags`、
`stayOriginalTags`、`globalAttributes`、`initialGlobalAttributes`、`translationClasses`、
`mixedMode`、`siteParagraphCacheFallback`、`aiBatchPolicy`、`preWhitespaceDetectedTags`、`enableServerDetectLanguage`、
`domCheckTimeout`、`repeatTranslateNum`、`detectTextBufferLength`、`smallCodeLength`、
`longHtmlTextLength`、`longBuildDomLength`、`longBuildPageLength`、
`floatEffectParagraphNum`、`floatBlockEffectParagraphs`、`toastErrorMinTimes`、
`urlChangeDelay`、`mutationChangeDelay`、`visibleDelay`、`visibleObserverScreens`、
`deferredRenderRootMargin`、`enableDeferredRender`、`purifyRichHtml`、`excludeRegexps`、
`noTranslateRegexp`、`excludeSelectorsRegexes`、`detectParagraphLanguage`、
`paragraphFirstLetterFontSize`、`detectionServiceOrder`、`isTranslateTitle`、
`skipEditableCheck`、`enableDynamicIgnore`、`normalizeBody`、`waitForSelectorsTimeout`、
`lineBreakRegexStr`、`initTranslationServiceAsSoonAsPossible`、`selectors`、
`excludeSelectors`、`additionalSelectors`、`additionalExcludeSelectors`、
`stayOriginalSelectors`、`additionalStayOriginalSelectors`、`extraInlineSelectors`、
`extraBlockSelectors`、`mouseHoverExcludeSelectors`、`mutationExcludeSelectors`、
`mutationExcludeContainsSelectors`、`skipIgnoreSelectors`、`skipBuildContainerSelectors`、
`buildContainerSelectors`、`enableSkipBuildContainer`、`atomicBlockSelectors`、
`ignoreRichSelectors`、`shadowRootSelectors`、`globalStyles`、`additionalInjectedCss`、
`injectedCss`、`glossaries`、`waitForSelectors`、`minZIndex`、`isTranslateTitle`、
`bodyRule`、`translationBlockStyle`、`isTransformPreTagNewLine`、
`advanceTransformPreTagNewLine`、`advanceTransformPreTagMinTextCount`、
`advanceTransformPreTagMinLineCount`、`likePreSelectors`、`forceFormatPre`、
`skipTrailTextRegex`、`richMoreWordPercent`、`urlChangeUpdateRule`、
`observeUrlChange`、`additionalInlineTags`、`additionalExcludeTags`、`additionalStayOriginalTags`、
`rich.stayOriginalTags.remove`、`metaTags`、`customAbbreviations`、`preTranslateLimiter`

**忽略**：

`secretRegexps`、`secretRegexpsV2`、`secretRegexpsV2.0`（密钥检测）、
`subtitleRule*`、`ytAsrConfig`（视频字幕）、
`imageRule*`（图片翻译）、
`inputConfig`（输入框翻译）、
`aiRule`（会员 AI 规则）、
`searchEnhancementConfig` / `searchEnhancementSelector`（搜索增强）、
`shareConfig` / `shareCardRule`（分享）、
`pdfUrlExtractRule` / `isPdf`（PDF）、
`isEbook`（Ebook）、
`isOnBoardingPage` / `isInjectOptionsUrl` / `isInjectVersion` / `isInjectMeta`（引导/注入标记）、
`parseImmediateTypes`、`privacyProtocol*`（隐私协议）、
`domPurifyAddTags`（已由 purifyRichHtml 覆盖）、`enableSubtitle`、`disableNewTextTranslate`、
`enableSiteAutoTranslate`、`enableAutoTranslateByReferrer`、
`isTranslateWhenServiceChanged`（运营开关）

> **注**：`enableBatchPatternDetection`、`enableSelectionTranslationGuideExperiment`、
> `enableFloatShare`、`enableNewUserActivity`、`mouseModifierKeyPressTimeout`、
> `enableCfChallengeDialog`、`managedHostStrategy`
> 是**顶层键**而非 `generalRule` 键，归类见 §10.1.1。
> `isEbookBuilder` 是**站点规则 id**（非配置键），见 §5。

#### 10.1.3 `rules`（814 条站点规则）

见 §5.4：全部迁入，字段级处理登记在 §5.4 的「本项目消费的规则字段」表；
其余字段**显式忽略**。

### 10.2 配置保真度校验脚本

**脚本**：`scripts/verify-config-parity.mjs`

**比对内容**：

| 检查项               | 方法                                                                                                                                                         | 失败输出                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| 顶层默认值           | 逐键比对 `default_config.json` 与实现的默认配置                                                                                                              | `顶层字段 X: 原版=<v> 实现=<v>`                                   |
| `generalRule` 默认值 | 逐键比对（只比对 §10.1.2「支持」的字段）                                                                                                                     | `generalRule.X: 原版=<v> 实现=<v>`                                |
| 服务定义             | 6 类服务的关键字段（`requestTimeout` / `limit` / `concurrencyLimit` / `maxTextGroupLengthPerRequest` / `enableRichTranslate` / `placeholderDelimiters`）比对 | `服务 <id>.<field>: 原版=<v> 实现=<v>`                            |
| 站点规则条数         | 实现内规则数 == **814**（v1.36.5 出厂 `rules`；历史值 808 / 798 仅追溯）                                                                                     | `站点规则条数: 原版=814 实现=<n>`                                 |
| 站点规则内容         | 每条规则的关键字段逐条比对（id + matches + 消费字段）                                                                                                        | `规则 <id>.<field>: ...`                                          |
| 系统提示词           | **字节级**比对 `systemPrompt` / `multipleSystemPrompt` / `prompt` / `multiplePrompt` / `subtitlePrompt`                                                      | `提示词 <字段>: 字节级不一致（原版 <len> 字节，实现 <len> 字节）` |
| 占位符全集           | 扫描实现内所有提示词，出现的占位符集合 ⊆ 原版集合                                                                                                            | `占位符 <name>: 原版无此占位符`                                   |

**输出**：退出码 0 = 全通过；1 = 有差异。差异逐条打印，可 `--json` 输出机器可读格式。

**纳入对齐门禁**：`npm run verify:config`（属于 `npm run check:align` 对齐路径，不在日常 `npm run check` 中；配置默认值对齐时运行）。

---

## 11. 消息协议

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/gK_2.js`（`Me` 消息封装）

### 11.1 信封结构

原版消息是**两段式**：`target`（寻址）+ `payload`（方法与数据）。

```ts
// 目标（xPe）
type Target =
  | { type: 'main' }
  | { type: 'popup' }
  | { type: 'background' }
  | { type: 'sidePanel' }
  | { type: 'content'; name?: string }
  | {
      type: string
      name: string
      tabId?: number | 'currentWindowActive'
      topFrame?: boolean
      forwardToSubFrames?: boolean
      frameId?: number
    }

// 载荷（payload）
interface Payload<T = unknown> {
  method: string
  data: T
}
```

原版调用形如：

```js
Me('background', { method: 'queryParagraphCache', data: e })
Me('popup', { method: 'setPageStatus', data: e })
```

### 11.2 本项目的消息协议

**本项目不复刻原版的两段式寻址**，改用 `chrome.runtime.sendMessage` 的
**单对象 discriminated union**（SPEC §5.3 的 zod 校验要求）：

```ts
type Message =
  | { type: 'translate:page'; payload: TranslatePagePayload }
  | { type: 'translate:cancel'; payload: { tabId?: number } }
  | { type: 'status:query'; payload: { tabId?: number } }
  | { type: 'status:changed'; payload: PageStatus }
  | { type: 'config:get'; payload: { key?: string } }
  | { type: 'config:set'; payload: { patch: Partial<UserSettings> } }
  | { type: 'services:list'; payload: { includeHidden?: boolean } }
  | { type: 'credential:set'; payload: { providerId: string; key: string } }
  | { type: 'credential:delete'; payload: { providerId: string } }
  | { type: 'detect:language'; payload: { texts: string[] } }
```

**统一响应**：

```ts
type Response<T = unknown> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string; path?: string } }
```

> **理由**：原版的两段式寻址（`tabId` / `topFrame` / `forwardToSubFrames` / `frameId`）
> 是为多 frame 广播优化的；本项目只需要「当前页 / 全部页 / popup」三档，
> 单对象 union 更易用 zod 校验，也更易测试。

### 11.3 本项目支持的消息（对照原版 114 个方法）

| 本项目 `type`                                                               | 原版对应方法                             | 用途                                                       |
| --------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------- |
| `translate:page`                                                            | `translatePage` / `toggleTranslatePage`  | 翻译整页                                                   |
| `translate:cancel`                                                          | `clearTranslateQueue`                    | 取消在途翻译                                               |
| `status:query`                                                              | `getPageStatus`                          | 查询页面翻译状态                                           |
| `status:changed`                                                            | `setPageStatus` / `snapshotUpdated`      | 状态变更广播                                               |
| `config:get`                                                                | `getConfig` / `getUserConfig`            | 读配置                                                     |
| `config:set`                                                                | `setUserConfig`                          | 写配置                                                     |
| `services:list`                                                             | （原版由 popup 直接读配置）              | 引擎列表                                                   |
| `credential:set` / `credential:delete`                                      | （原版由 options 直接写 storage）        | 凭据管理                                                   |
| `detect:language`                                                           | `detectLanguage`                         | 语言检测                                                   |
| `translate:with-service`                                                    | `translateWithTranslationService`        | 指定引擎翻译                                               |
| `toggle:mode`                                                               | `toggleOnlyTransation`                   | 双语 / 仅译文切换                                          |
| `rule:match`                                                                | `getMatchRule`                           | 查询命中的站点规则（与 `applySiteRules` 共用同一匹配算法） |
| `provider:list` / `provider:create` / `provider:update` / `provider:delete` | （原版由 options 直接写 storage）        | 自定义模型 API 记录 CRUD（SPEC §4.2）                      |
| `provider:fetch-models`                                                     | （原版由 options 直接调用）              | 拉取可用模型；失败保留已填目录（SPEC §4.1）                |
| `ai-settings:get` / `ai-settings:set`                                       | `getConfig` / `setUserConfig` 的 AI 子集 | AI 通用设置读写（SPEC §4.5）                               |

> **2026-11-07 补充**：`translate:page` 的 payload 增加 `area`（`body` / `main`）
> 与 `toPageEnd`，`chrome.commands` 分支与 popup **共用 `handleMessage()`**
> 产生同一条 `translate:start`（§13.3 等价性要求）。`rule:match` 原先是
> 返回空数组的 stub，现改为真实查询。
>
> **2026-12-21 订正（v0.0.489 · F-370）**：`area` **只是本次请求的页面级范围覆盖**
> （`background` 透传给 content → `state.pageTranslationAreaOverride`），
> **绝不写回用户配置 `translationArea`**。原版 popup 主按钮只发 `toggleTranslatePage`
> （`popup.js:106154` / `:107825`），不带范围 ⇒ 按当前配置（出厂 `main`）翻译；
> 只有 More 抽屉的「强制翻译所有内容」先 `config:set` 持久化 `translationArea`
> （`popup.js:102560-102590`）再由 `translate:page` 携带本次 `area`。
> 此前把主按钮的 `area: "body"` 持久化会把默认 `main` 永久改成 `body`
> ⇒ `applyInitialGlobalAttributes` 不再给 `header` / `nav` 打 `default-translate="no"`，
> OpenAI 首页顶栏菜单被双语撑开/折叠（`openai.com/business/learn/` 实测）。

#### 11.3.1 `status:changed` 只接受顶层 frame（v0.0.449 · F-368）

原版 popup 的 `getPageStatus` / `getCurrentPageLanguage` 都只问顶层 frame：

- `Jt()` 默认 `topFrame: true`（`popup.js:106446-106459`），
  `getPageStatus` / `getCurrentPageLanguage` 由它发出（`popup.js:106095` / `:106149`）；
- 内容脚本只在顶层注册 `popup_res` 监听器
  （`content_main/entry.js:28275-28281`）。

⇒ 本项目 `status:changed` **只接受 `sender.frameId === 0`**（缺省按顶层），
子帧上报直接 `ok(null)`。否则跨域 iframe 的页面语言会覆盖顶层：
实测 workbuddy 三语分享页（顶层 body 为空、文章在跨域子帧，
正文 3996 个阿拉伯字母 / 1235 个汉字）会让 popup 源语言从「自动检测」
变成「阿拉伯语 (العربية) (自动检测)」，而原版同页显示「自动检测」。

**不实现**（属排除项）：`inputSelectedTextTranslate`、`selectionTranslate`、
`toggleTranslateManga`、`updateVideoSubtitleStatus`、`openSidePanelTab`、
`toggleSidePanel`、`*PowerUser*`、`*RewardCenter*`、`*LongReading*`、
`createArticleTermGlossary` 等文章术语子系统的远端部分。

#### 11.3.2 页面状态是「状态机」不是「已译段数」（v0.0.450 · F-369）

原版 `getPageStatus()`（`Tte_2.js:2951-2978` 的 `Ut()` / `Mo()`）是
**页面级状态机**：`Original` / `Translating` / `Translated` / `Error`。

- 翻译启动：`Xv()`（`content_main/entry.js:25876-25890`）**无条件**
  `Mo("Translated")` —— 与扫到多少段无关；
- 取消 / 还原：`$d()`（`@26230`）`Mo("Original")`。

⇒ 本项目用 `state.sessionActive` 表示该状态（`translatePage()` 启动置 `true`，
`resetSessionState()` 置 `false`），`status:changed` 的 `translated` 读它，
`translatedCount` 仍单独表示已译段数。

**为什么不能用「已译段数 > 0」**：顶层 `body` 为空、文章在跨域子帧的页面
（workbuddy 三语分享页）扫到 0 段，但引擎已启动 ⇒ 原版 popup 主按钮
（`Yde()` `popup.js:103334-103390`）与右键菜单（`$d()` `background/entry.js:7578-7600`）
都显示「显示原文」；用段数判定会回退成「翻译」（F-369）。

**蒙层切换同样读状态**：`toggleTranslationMask()`（`@115932`）直接按
`getPageStatus()` 分 `Original` / `Translated` 两条路径，本项目读 `sessionActive`
（见 §13.1.1）。

#### 11.3.3 扩展上下文失效与 content 自愈（v0.0.496 · F-377）

扩展 reload / 更新后，旧页面里的 content script 仍存活但 `chrome.runtime` 已失效
（`Extension context invalidated.`）。处理口径：

- `content:ping` **同步回复**：上下文可用回 `{ok:true,runtimeId}`；失效回
  `{ok:false,stale:true}`，卸载旧监听并弹出错误弹窗（正文「插件上下文失效请刷新页面重试」、
  按钮「刷新页面」，幂等不叠加）。
- `selectionDeps.send` / 后台通信捕获失效异常时走同一处理，不再把失效异常打成
  `[content] 消息发送失败` 的 `console.error`；普通通道失败降级为 `console.warn`。
- `ensureContentScript` 探活顺序：`content:ping` 要求 `{ok:true}` → 若页面残留
  有 loaded 标记但无 cleanup 的旧版脚本则放弃注入 → `chrome.scripting.executeScript`
  注入 `content.js` → 3 × 100ms 重试探活。
- 新 content 实例通过 `globalThis.__imtAgentContentCleanup` 调用旧实例清理函数后接管，
  并移除旧实例上下文失效留下的错误弹窗；`teardownContentInstance()` 幂等卸载消息 /
  DOM 监听与页面内 UI。
- 后台批量翻译全失败日志由 `console.error` 降为 `console.warn`（外部服务 / 网关错误
  不再作为扩展错误页噪声）。
- **无 `document` 的异步收尾守卫（v0.0.497 · F-378）**：`handleExtensionContextInvalidated(doc?)`
  不再在默认参数位置直接求值 `document`，`document` 不存在时只执行清理回调、不弹窗；
  `teardownContentInstance()` 在 `document` 不存在时跳过依赖 DOM 的清理（只移除消息监听
  并清标记），避免单测 / 页面销毁后的异步初始化收尾触发
  `ReferenceError: document is not defined`（unhandledRejection / uncaughtException）。

### 11.4 存储键

**原版前缀**：`immersiveTranslate*`（`immersiveTranslateContainer`、
`immersiveTranslatePageTranslatedStatus` 等）。

**本项目**：沿用 `immersiveTranslate` 前缀以保持与原版可对照，
但**不复刻原版全部键**，只保留 **8 个** `chrome.storage.local` 键
（源码真源：`src/shared/constants.ts` `STORAGE_KEYS`）：

| 键                                    | 用途                                                                 |
| ------------------------------------- | -------------------------------------------------------------------- |
| `immersiveTranslateConfig`            | 用户配置（含内置提供商覆盖项 `builtinProviderOverrides`）            |
| `immersiveTranslateCredentials`       | 凭据（`chrome.storage.local`，**不进 sync**；UI 只列 id 不回显明文） |
| `immersiveTranslateParagraphCache`    | 段落缓存                                                             |
| `immersiveTranslateDiagnostics`       | 诊断日志                                                             |
| `immersiveTranslateCustomProviders`   | 自定义模型 API 记录（SPEC §4.2，此前只存 options 内存、刷新即丢）    |
| `immersiveTranslateAiCommonSettings`  | AI 通用设置（SPEC §4.5，此前 schema 存在但从未被读写）               |
| `immersiveTranslateServiceTestStates` | 服务行测速结果（2026-11-27，用户要求持久化；不进导入/导出）          |
| `immersiveTranslateConfigHistory`     | 本地配置历史快照（导入/导出页「本地配置历史」，有限条数）            |

此外 4 个 `localStorage` 键（跨 bundle 传递与抽屉宽度，原版键名照抄）：
`immersiveTranslateSettingsPageTheme`、`immersiveTranslateInterfaceLanguage`、
`settings-v2-service-editor-width`、`side-panel-theme`。

---

## 12. DOM 落点结构

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Se.js:195-320`（常量表）、
`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/chunk_MN.js`（构造逻辑）、
`content_main/entry-auto/chunk_kce.js:120`（行内/块级判定）。

### 12.1 三层结构（**原版真实契约**）

> **例外**：仅译文模式**没有**这套三层结构 —— 原版把译文写回原文的文本节点
> （见 §12.8 in-place mapping）。三层结构是**双语模式**的契约。

```
<font class="immersive-translate-target-wrapper ...">          ← 外层 wrapper
  <font class="immersive-translate-target-translation-block-wrapper ...">   ← 块级译文容器
    <font class="immersive-translate-target-inner notranslate ...">          ← 译文正文容器
      …译文文本…
    </font>
  </font>
</font>
```

行内模式把中间层换成 `immersive-translate-target-translation-inline-wrapper`。

**完整类名常量表**（`Se.js:201` 前缀常量 `V = "immersive-translate"`；
类名常量在 `Se.js:297-309`）：

| 常量  | 行号 | 类名                                                            | 用途                         |
| ----- | ---- | --------------------------------------------------------------- | ---------------------------- |
| `Rt`  | 297  | `immersive-translate-target-wrapper`                            | 外层 wrapper（**译文落点**） |
| `ZE`  | 299  | `immersive-translate-target-inner`                              | 译文正文容器                 |
| `JE`  | 301  | `immersive-translate-target-translation-block-wrapper`          | 块级译文容器                 |
| `e7`  | 309  | `immersive-translate-target-translation-inline-wrapper`         | 行内译文容器                 |
| `mAe` | 300  | `immersive-translate-source-wrapper`                            | 原文容器                     |
| `XE`  | 306  | `immersive-translate-target-translation-vertical-block-wrapper` | 竖排块级                     |
| `fAe` | 307  | `immersive-translate-target-translation-pdf-block-wrapper`      | PDF 块级（**排除项**）       |
| `$E`  | 308  | `immersive-translate-target-translation-pre-whitespace`         | 前导空白标记                 |
| `pAe` | 302  | `immersive-translate-root-translation-theme`                    | 根主题                       |
| `Mv`  | 304  | `immersive-translate-page-theme`                                | 页面主题                     |
| `gAe` | 298  | `immersive-translate-pdf-target-container`                      | PDF 容器（**排除项**）       |

**主题类名**（`chunk_MN.js` 的 `_p()`，`<theme>` 为主题名）：

```
immersive-translate-target-translation-theme-<theme>
immersive-translate-target-translation-inline-wrapper-theme-<theme>
immersive-translate-target-translation-block-wrapper-theme-<theme>
immersive-translate-target-translation-theme-<theme>-inner
```

> **注意**：`<theme>` 是**主题名**，不是 CSS 变量；
> 原版主题共 **24 种**（`Se.js:310` 的 `hAe` 数组）：
> `none` / `dashed` / `underline` / `dashedBorder` / `solidBorder` / `mask` /
> `opacity` / `dotted` / `dividingLine` / `highlight` / `marker` / `marker2` /
> `blockquote` / `weakening` / `grey` / `paper` / `italic` / `bold` /
> `thinDashed` / `wavy` / `nativeDotted` / `nativeDashed` / `nativeUnderline` /
> `background`。

### 12.2 构造规则（`chunk_MN.js` 的 `kN`）

**变量**：`targetWrapperTag`（默认 `font`）、`wrapperPrefix`（默认 `smart`）、
`wrapperSuffix`（默认 `smart`）、`translationPosition`（默认 `after`）、
`translationMode`（默认 `dual`）。

**类名组装**：

```ts
// 内层（译文正文）
innerClassList = ['notranslate', 'immersive-translate-target-inner']
if (theme) innerClassList.push(`immersive-translate-target-translation-theme-${theme}-inner`)

// 外层（wrapper）
classList = ['notranslate']
if (preWhitespace) classList.push('immersive-translate-target-translation-pre-whitespace')
if (theme) {
  classList.push(`immersive-translate-target-translation-theme-${theme}`)
  classList.push(
    inline
      ? `immersive-translate-target-translation-inline-wrapper-theme-${theme}`
      : `immersive-translate-target-translation-block-wrapper-theme-${theme}`,
  )
}
classList.push(...translationClasses)
classList.push(
  inline
    ? 'immersive-translate-target-translation-inline-wrapper'
    : 'immersive-translate-target-translation-block-wrapper',
)
```

**HTML 组装**：

```
inner  = <font class="{innerClassList}" {effectAttr}="1">{译文}</font>

wrapper（position=after）:
  <font {style} class="{classList}" {effectAttr}="1">{inner}</font>

wrapper（position=before）:
  <font {style} class="{classList}" {effectAttr}="1">{inner}</font>
  （且内容顺序反转）

{effectAttr} = data-immersive-translate-translation-element-mark
```

**prefix / suffix 规则**（决定原文与译文的相对位置）：

| 情形                                                     | 前缀                                                                               | 后缀                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------- |
| `inline` + `wrapperPrefix != "smart"`                    | `wrapperPrefix` 字面量                                                             | —                      |
| `inline` + `wrapperPrefix == "smart"` + `mode == "dual"` | `<font class="notranslate" {effectAttr}="1">&#160;&#160;</font>`（两个不换行空格） | —                      |
| `inline` + `wrapperPrefix == "smart"` + `mode != "dual"` | 无                                                                                 | —                      |
| `block` + `wrapperPrefix == "smart"`                     | `<br/>`                                                                            | 无                     |
| `block` + `wrapperPrefix != "smart"`                     | `wrapperPrefix` 字面量                                                             | —                      |
| `position == "after"` + `wrapperSuffix == "smart"`       | —                                                                                  | 无                     |
| `position == "after"` + `wrapperSuffix != "smart"`       | —                                                                                  | `wrapperSuffix` 字面量 |

> **`&#160;&#160;` 的作用**：双语模式下，行内译文前插入两个不换行空格，
> 使原文与译文之间有视觉间隔——这是「双语模式回声」的视觉来源。

### 12.3 行内 / 块级判定

**证据**：`chunk_kce.js:120`

```ts
const wordCount = text.split(' ').length
const lineCount = text.split('\n').length
let inline = false
if (wordCount <= rule.blockMinWordCount && text.length <= rule.blockMinTextCount && lineCount < 2) {
  inline = true
}
if (displayStyle?.includes('flex')) inline = true
```

**即**：三条件**同时成立** → 行内；否则块级。flex 布局强制行内。
默认值：`blockMinWordCount = 4`、`blockMinTextCount = 24`。

### 12.3.1 块级判定（**计算样式优先**，标签白名单只兜底）

> 决定「哪些文本节点聚成同一个段落」的是**块级判定**，与 12.3 的
> 渲染形态（行内 / 块级译文）是两回事。

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:10728-10762`（`al()`）

```js
export function al(
  e,
  { blockSelectors, extraBlockSelectors, extraInlineSelectors, atomicBlockSelectors },
  n,
) {
  if (_s(e, extraInlineSelectors)) return false
  if (_s(e, extraBlockSelectors) || ['br', 'input'].includes(e.nodeName.toLowerCase())) return true
  let u = e.parentNode?.immersiveTranslateComputedStyle
  if (u && u.display === 'inline-flex') return false
  if (!n) n = Kd(e) // ← 计算样式
  let c = g()
  if (c) c = !_s(e, atomicBlockSelectors)
  return c
  function g() {
    if (n?.display) {
      if (n.display === 'none') return false
      return !YNe.includes(n.display)
    }
    return _s(e, blockSelectors) // ← 拿不到样式才用标签白名单
  }
}
```

**规则**（按顺序）：

1. 命中 `extraInlineSelectors`（= `extraInlineSelectors` + `additionalInlineSelectors`）→ **不是**块级；
2. 命中 `extraBlockSelectors`，或标签是 `br` / `input` → **是**块级；
3. 父级计算样式 `display: inline-flex` → **不是**块级；
4. 计算样式 `display: none` → **不是**块级；
5. `display` 不在行内名单 `YNe`（`st.js:68-83`，13 项：
   `inline` / `inline-block` / `inline-flex` / `inline-grid` / `inline-table` /
   `contents` / `ruby` / `ruby-base` / `ruby-base-container` /
   `ruby-text` / `ruby-text-container` / `math` / `inline-math`）→ **是**块级；
6. 命中 `atomicBlockSelectors` → 块级判定被推翻；
7. **拿不到计算样式**时兜底：用 `blockSelectors`
   （= `allBlockTags` 小写 + `extraBlockSelectors`）当选择器匹配。

**实现位置**：`src/content/scanner.ts` 的 `createBlockJudge()`
（计算样式按元素缓存，原版同样用 WeakMap 缓存 `Kd()` 的快照）。

### 12.4 译文落点判定

**证据**：`content_main/entry.js:91640` 的 `querySelectorAll` 与
`chunk_kce.js` 的 `rootFrame: e.commonAncestorContainer`。

**规则**：译文落在**源段落的公共祖先容器**（`commonAncestorContainer`）内。

| 源结构                     | 公共祖先 | 译文落点                        |
| -------------------------- | -------- | ------------------------------- |
| 链接内文本 `<a>文字</a>`   | `<a>`    | 落在 `<a>` **内**，继承链接颜色 |
| 表格单元格 `<td>文字</td>` | `<td>`   | 落在 `<td>` 内                  |
| `<p>文字</p>`              | `<p>`    | 落在 `<p>` 内                   |
| `<li>` 内多段              | `<li>`   | 落在 `<li>` 内                  |

**块级模式**在公共祖先内**追加**（`position: afterend`），行内模式**就地插入**。

> **实现口径**：用 `Range` 取源文本节点的 `commonAncestorContainer`；
> 段落**聚合边界**（哪些文本节点聚成一段）按 §12.3.1 的块级判定，
> 自下而上找第一个块级祖先。

### 12.4.0b 译文 / loading 的插入锚点与「自更新闸门」（v0.0.56 · ALIGNMENT F-072）

> **证据**：`content_main-entry-auto/entry.js`
> `u1()` @22873、`zp()` @22901、`o1()` @21954、`g()` @25426、`XQe()` @25393、
> `eYe()` @25905、`X9()` @25871、`AN()` @16998、`Sg()`/`xN()` @16258。

**插入锚点**（原版 `u1()`，逐字语义）：

| `translationPosition` | 锚点                                       | 落点                                       |
| --------------------- | ------------------------------------------ | ------------------------------------------ |
| `before`              | `rootNodes[0]`（**第一个 rootNode 本身**） | 插到第一个 rootNode **之前**               |
| `after`               | `rootNodes[last].nextSibling`              | 插到最后一个 rootNode **之后**（无则追加） |

**译文与 loading 都插在 `commonAncestorContainer` 内部**（原版 `o1()` @21954 /
loading @23433 的 `zp(ctx, _, k.commonAncestorContainer, [L], O, true)`）。

> ⚠️ 早期实现把 loading 插在**容器外**（`container.nextSibling`）⇒ 该次 mutation 的
> `target` 落在容器外 ⇒ 原版 `g()` 的 `U.closest('[data-imt-p="1"]')` 命中**更大的祖先**
> ⇒ 走 `c2()` 把那一大片译文**成片清除**（实测 307 个 wrapper）⇒ 视口外段落永久丢译文。

**重复 wrapper 检测**（原版 `zp()` 的 `o=true` 分支，三处探针）：
`du(sibling, -1)` / `du(firstChild, 1)` / `du(n.lastChild, -1)`，
其中 `du()` 的语义是「**起点含自身**、文本节点需 `trim()` 非空、元素节点直接命中、
`-1`=previousSibling / `1`=nextSibling」；命中 `.immersive-translate-target-wrapper`
即**不插入**。原版此处 `warn("[imt-insert-skip] duplicate wrapper detected")`；
我方（v0.0.497 · F-378）改为
`console.debug(`[imt-insert-skip] duplicate wrapper detected ${JSON.stringify(payload)}`)`
—— 诊断仍留在 DevTools，但不再被 `chrome://extensions/?errors=` 收集成扩展错误页噪声
（有意差异，载荷字段仍按下方原版字段名）。

⚠️ **告警载荷字段名照抄原版**（v0.0.446 · F-365）—— 三个分支各不相同：

| 分支       | 原版载荷（`content_main.js`）                                      | 探针基准      |
| ---------- | ------------------------------------------------------------------ | ------------- |
| sibling    | `{translationPosition, sibling, meaningfulSibling}`（@2551921）    | `sibling`     |
| firstChild | `{translationPosition, firstChild, meaningfulSibling}`（@2552132） | `firstChild`  |
| append     | `{translationPosition, lastChild, meaningfulSibling}`（@2552449）  | `n.lastChild` |

⚠️ 节点用**可读描述**（`<font class="…">` / `#text("…")`）⇒ 调试面板不显示成
`[object Object]`。

**loading 每个段落只插一次**（v0.0.446 · F-365）

原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
在**任何请求分批之前**为每段插一次 loading ⇒ **每段一辈子只插一次**
（loading 与请求分批**解耦**）。

⚠️ 我方按**批次**推进（`splitItemsByLimits` 按**分片**切 ⇒ 同一段落的分片
可落不同批次；视口增量 / 动态重扫还会再进新轮次）⇒ 第二次进 `showLoadingFor()`
时，批次 1 的 loading 已被 `clearLoadingByIds()` 摘掉，页面上只剩**译文 wrapper**
（它同样带 `.immersive-translate-target-wrapper`）⇒ `zp()` 的 `o=true`
**必然命中** ⇒ 打警告（**这条警告不是错**，原版同一 DOM 状态下也会打，
但原版不会反复探到自己的译文）。

⇒ 实现：`src/content/loading.ts` 按**段落 id** 记住「已插过 loading」
（模块级集合）+ `resetLoadingServed()`（**轮次开始 / 取消 / abort** 三处清
⇒ 重译整页仍能看到 loading）。

**子帧就绪守卫**（v0.0.448 · F-367）

`translate:start` 广播到**所有帧**（`chrome.tabs.sendMessage` 不带 frameId），
而子帧在 `readyState === "loading"` 时可能还没有 `document.body`
（实测：GitHub 仓库页的 mermaid 子帧 `viewscreen.githubusercontent.com`）。
原版 `r4e()`（`content_main.js` @2581555）首句 `if (rm(!1), !document.body) return;`
⇒ `translatePage()` 在隐藏 iframe 守卫之后同样直接返回；否则
`resolveScanRoot()` 返回 null，`bodyAreaExcludeSelectors()` 抛
`TypeError: Cannot read properties of null`。

**自更新闸门**（原版 `XQe()` 的判定顺序，逐条对应）：

| 顺序 | 原版判据                                  | 我方实现                                                           |
| ---- | ----------------------------------------- | ------------------------------------------------------------------ |
| 1    | `target` 是 COMMENT / DOCUMENT_FRAGMENT   | `foldRecord()` 首项 `ignored`                                      |
| 2    | `checkSelfUpdate && eYe(e)`               | `isSelfUpdateMutation()`（逐字复刻 `eYe()`）                       |
| 3    | `isOwnTranslation(target)`                | `isInsideOwnTranslation()`                                         |
| 4    | 排除选择器（祖先链 / 后代）               | `isMutationIgnoredByRule()` / `isMutationRootExcludedByContains()` |
| 5    | `closest('[data-imt-p="1"]')` ⇒ 已译容器  | `element.closest(TRANSLATED_PARAGRAPH_SELECTOR)`                   |
| 6    | `addedNodes.length === 0` ⇒ 忽略          | 同                                                                 |
| 7    | `findDirtyRoot()`（向上找第一个块级元素） | `findDirtyRoot()`                                                  |

`mutationConfig.checkSelfUpdate` 出厂 `true`（原版出厂配置逐字）⇒ **必须被消费**。

**`data-imt-p` 打标时机 = 解析期**（原版 `bO()` @23193，段落解析成功后、渲染之前）；
渲染期保留补打（还原路径会摘标记）。

### 12.4.0c 逐段语言判定：`Tt()` 的候选构造与最终判定链（v0.0.57 · ALIGNMENT F-073）

> **证据**：`content_main-entry-auto/mK_2.js`
> `Tt()` @8045-8122、`yb()` @8017-8043、`eNe()` @8041、`tNe()` @8124、
> `content_main/yd.js:30`（`rG`）、`background-entry-auto/entry.js:17787-17801`（SW handler）。

**候选数组的构造**（原版 `Tt()`，逐字顺序）：

| 步骤 | 原版代码                                                         | 我方实现                                  |
| ---- | ---------------------------------------------------------------- | ----------------------------------------- |
| 0    | `r = eNe(e.text)`；`if (!r) return "auto"`                       | `stripDetectionLinks()` + 空文本早退      |
| 1    | `o = yb("locale-chinese", i)` = `m0(r)`                          | `detectChineseLocally(clean)`             |
| 2    | `a = [o]`                                                        | —                                         |
| 3    | `!e.ignorePageLang` ⇒ `a.push(xr())`（页面语言）                 | `pageLang`（用户显式源语言优先）          |
| 4    | `s = yb("google-model", i)`（`LanguageDetector`）                | 本机无模型 ⇒ 恒 `'auto'`（原版同样）      |
| 5    | `s == "auto"` ⇒ `a.unshift(yb("background", i))`                 | `a.unshift(cldLangs[i])`                  |
| 6    | `a[0]?.startsWith("zh") && o?.startsWith("zh")` ⇒ `a.unshift(o)` | `buildTtCandidates()`（**中文二次加权**） |

⇒ 最终候选数组 = `[background, o, 页面语言]`，中文加权后 = `[o, background, o, 页面语言]`
（`o` 因此**计两票**，会改变 `tNe()` 的平票结果）。

**送 SW 的检测文本**：`yb("background", i)` 送的是 `i.text` = **`eNe()` 去链接后的 `r`**
（SW handler 读 `data.text`）⇒ 不是原始文本。

**最终判定链**（`l = tNe(a, strict, r)` 之后，逐字顺序）：

| 顺序 | 原版判据                                                   | 语义                               | 我方实现                                 |
| ---- | ---------------------------------------------------------- | ---------------------------------- | ---------------------------------------- |
| §1   | `l === "auto" && e.serverDetect` ⇒ `D0([r], true)`         | 服务端兜底（原厂服务器，本项目无） | `serverDetect` + `serverDetected` 注入点 |
| §2   | `l == "auto" && s != "auto"` ⇒ `return s`                  | google-model 通道                  | `googleModel`（本机恒 `'auto'`）         |
| §3   | `l.startsWith("zh") && !o.startsWith("zh")` ⇒ `"auto"`     | **中文守卫**                       | 同                                       |
| §4a  | `l == "auto"` ⇒ `chineseFirst && o.startsWith("zh")` ⇒ `o` | 中文优先（`chineseFirst` 是入参）  | `chineseFirst`（主链恒 `false`）         |
| §4b  | `!e.translateService \|\| !rG.includes(...)` ⇒ `"auto"`    | `rG` = `["caiyun","cai"]`          | `AUTO_FALLBACK_SERVICES`                 |
| §4c  | 否则 `return a[0]`                                         | 候选首项                           | 同                                       |

主链调用点（原版 `s2()` @24102）**未传** `strictCheck` / `chineseFirst` / `serverDetect` /
`ignorePageLang` / `addJsLangDetect` ⇒ 主链这四项恒为「关」。

**落点**：`src/content/language-final.ts`（`AUTO_FALLBACK_SERVICES` / `buildTtCandidates()` /
`decideTtLanguage()`）→ `src/content/language-detect.ts::detectLocalLanguages()`（组合器）
→ `src/content/source-language.ts::detectLocalLanguages()`（薄封装：送 SW 的是去链接后的文本、
透传 `settings.translationService`）。

### 12.4.0d 引擎语言表与「源语言未登记」的兜底口径（v0.0.58 · ALIGNMENT F-074）

> **证据**：`content_main/DP.js:19`（Google 的 `lre`，**113 条**）、`:474`（`static langMap = new Map(lre)`）、
> `:505`（源语言兜底）、`:506`（目标语言兜底）；
> `content_main/I6.js:357`（`static langMap = HP`）、`:396`（源语言兜底）、`:397`（目标语言兜底）、`:399`（写 `from` 的条件）。

**引擎语言表**（我们只实现了 Google / Bing 两张）：

| 引擎   | 原版表                        | 条数 | 我们                                      | 差异               |
| ------ | ----------------------------- | ---- | ----------------------------------------- | ------------------ |
| Google | `content_main/DP.js:19` `lre` | 113  | `GOOGLE_LANG_MAP`（v0.0.58 起同源同条数） | 5 增 2 减已对齐 ✅ |
| Bing   | `content_main/I6.js` `zZ`     | 82   | `BING_LANG_MAP`（逐条一致）               | ✅                 |

- v1.34.3 的 `sre`（110 条）→ v1.34.4 的 `lre`（113 条）：**新增** `fil`→`tl`、`sa`、`sm`、`sq`、`ug`；
  **删除** `ti`、`zh-SG`。
- 目标语言未登记时，原版**原样透传**（`DP.js:506` `e.langMap.get(to) || to`）。

**源语言未登记时的兜底口径**（源与目标**不同**，这是 v0.0.58 修的核心）：

| 引擎   | 原版代码                                                           | 兜底值   | 请求行为                               |
| ------ | ------------------------------------------------------------------ | -------- | -------------------------------------- |
| Google | `DP.js:505` `e.langMap.get(from) \|\| "auto"`                      | `"auto"` | 请求体 `sl=auto`（服务端自动检测）     |
| Bing   | `I6.js:396` `HP.get(from) ?? ""` + `:399` `if (o && o !== "auto")` | `""`     | **不写 `from` 参数**（服务端自动检测） |

⇒ 我方实现（`src/shared/lang.ts`）：

- `toGoogleSourceLang(lang)` = `GOOGLE_LANG_MAP[lang] ?? 'auto'`（Google 源语言）
- `toBingSourceLang(lang)` = `BING_LANG_MAP[lang] ?? ''`（Bing 源语言）
- `toGoogleLang(lang)` / `toBingLang(lang)` = **未命中则原样透传**（**目标**语言口径，保持不变）

**落点**：`src/background/services/google.ts`（源语言走 `toGoogleSourceLang()`）、
`src/background/services/bing.ts`（源语言走 `toBingSourceLang()`，空串 / `auto` ⇒ 不写 `from`）。

### 12.4.0e 目标语言下拉按**当前服务**过滤（v0.0.60 · ALIGNMENT D-028 部分对齐）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> `popup-entry-auto/popup.js:77652-77663`（`kP()`）、`:77635-77650`（`W9()`/`EP()`）、
> `:83845-83855`（目标/源下拉分别用哪个列表）；
> 服务类语言表：`background/entry.js:28548`（google `Wo`→`JM` 113）、
> `:29551`（bing `ci`→`Ry`→`zZ` 82）、`:30089`（deepl `Ly`→`ld`→`aI` 93⇒91 键）、
> `:38863`（gemini `m9`→`eD`→`gs` 116）、`:39168`（claude `f9`→`rD`→`gs` 116）；
> `background/Ra.js:976`（`gs`）；openai `Ky`@`:34033` / `Qy`@`:33862` **无 langMap**。

**原版规则**：

| 环节           | 原版行为                                                                       |
| -------------- | ------------------------------------------------------------------------------ |
| 服务没有语言表 | `EP()`：全部允许（openai / 自定义服务）                                        |
| 服务有语言表   | `EP()`：`!!langMap.get(code)`                                                  |
| 目标语言下拉   | `kP()` 的过滤结果（**去掉 `auto`**）—— 始终按服务过滤                          |
| 源语言下拉     | 仅当过滤结果 **≤30 条** 时才收窄，否则显示全部 128 码（`popup.js:83848`）      |
| 当前语言不支持 | `kP()` 在首位 `unshift("placeholder")`（`:77660`），下拉显示占位、翻译按钮禁用 |

**我方实现**（`src/shared/service-langs.ts`）：

- `SERVICE_LANG_MAPS`：google / bing / deepl / claude / gemini 五张表（openai 无表 ⇒ 放行）。
- `serviceSupportsLanguage(serviceId, code)` = 原版 `W9()`/`EP()`。
- `filterTargetLanguagesForService(serviceId, all, current)` = 原版 `kP()`：
  无表 ⇒ 不过滤；有表 ⇒ 只留支持的；**当前语言不支持时在首位插入当前语言码本身**
  （原生 `<select>` 存不了 `"placeholder"` ⇒ 用当前码占位，语义等价：该项对本服务无效）。
- 落点：`src/ui/popup/index.ts::populateLanguages()`、
  `src/ui/options/index.ts::fillTargetLanguages()`；切换服务时重新过滤。

**效果**：bing 服务下目标语言下拉 127 项 ⇒ **81 项**（82 码 langMap 去掉「自动检测」）。

**历史状态（已收口）**：本段写于 v0.0.60，当时原版的**可搜索自定义下拉**
（`popup.js:83680` 的 `imt-search-languages-css`）与**选中项位置细节**
（`aKe()` `options/entry.js:88254`）尚未对齐；均已在 v0.0.64 对齐（见 §12.4.0i）。

### 12.4.0f 语言下拉的「最近使用」与排序三步顺序（v0.0.61 · ALIGNMENT D-028 部分对齐）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> `popup-entry-auto/popup.js:55262`（`vY()` 置顶/去重/截断 10）、
> `:55272`（`Z3()` 读）、`:55275`（`J3()` 写）、`:55198`（`_E()`）、
> `:55329-55330`（`AY` / `CY` 四个存储键）、`:55234`（`PE()`）、
> `:55281-55320`（`RE()` 排序）、`:83612`（打开时读）、`:83920`（源语言写）、
> `:83806`（目标语言写）、`:83845-83858`（目标/源下拉的列表来源）、
> `:83893-83921`（`zee()` 源下拉参数）、`:83927-83952`（`Hee()` 目标下拉参数）；
> `options-entry-auto/entry.js:9890`（`Y7e()`）、`:9900`（`ml()`）、`:9903`（`Es()`）、
> `:36953`/`:36966`（设置页读/写）、`:36974-36985`（设置页目标下拉）、
> `:36424-36454`（界面语言选择器）、`:88254-88281`（`aKe()` 选中项位置）；
> `options/nn.js:19-23`（四个存储键，popup 与设置页共用）。

**原版规则**：

| 环节     | 原版行为                                                                           |
| -------- | ---------------------------------------------------------------------------------- |
| 最近使用 | `vY()`：新语言**置顶**、去重、截断 **10**；`auto` / `placeholder` 不动             |
| 存储     | `local` 四个键：`recentUsedLanguages` / `…Source…` / `…Target…` / `…Interface…`    |
| 排序     | 优先段 → 最近使用段 → 前 **12**（popup）/ **15**（设置页）个候选 → 其余按本地化名  |
| 目标下拉 | **先按服务过滤**（`kP()`）→ 去 `auto` → 再按 `RE()` 排（`recentLanguageLimit: 5`） |
| 源下拉   | `priorityLanguages: ["auto","en"]`、最近使用**不限条数**（存储封顶 10）            |
| 界面语言 | 优先段用配置项 `ctx.config.interfaceLanguage`（出厂 `"en"`）                       |

**我方实现**（`src/shared/recent-languages.ts`）：

- `promoteRecentLanguage()` = 原版 `vY()`；`readRecentLanguages(scope)` = `Z3()`；
  `rememberRecentLanguage(scope, code)` = `J3()`；存储键与原版逐字一致。
- 接线：popup `init()` 读（`source` / `target`）、`sourceSelect` / `targetSelect`
  的 change 写；设置页 `init()` 读 `target`、`saveGeneral()` 写 `target`。
- 排序：复用 `src/shared/languages.ts::orderLanguages()`（已复刻 `RE()`），
  popup 目标下拉改为「**过滤 → 去 `auto` → 排序**」（此前顺序相反），
  设置页目标下拉 `headCount: 15`。
- ⚠️ **有意偏差**：原版「界面语言」来自配置项 `interfaceLanguage`（出厂 `"en"`），
  我们没有该配置项 ⇒ 取浏览器界面语言并用 `normalizeLangCode()` 归一到码表。

**仍未对齐**：~~原版是**自绘的可搜索下拉面板**（`popup.js:83680`），我们是原生 `<select>`~~
⇒ **v0.0.64 已对齐**（见 §12.4.0i）；原版选中项位置由 `aKe()` 控制
（源语言下拉把选中项追加到末尾、目标下拉不追加、源语言为 `auto` 时列表里不出现 `auto`）
⇒ 同样已在 §12.4.0i 复刻。

### 12.4.0g 「按网址生效」的配置族（v0.0.62 · ALIGNMENT F-075）

原版把「哪些网站自动翻译 / 哪些网站禁用」写在**顶层配置**里，设置页「更多进阶设置」
可直接编辑；本轮起我们用同一批顶层字段承载，不再用自造的站点偏好存储。

| 字段                                   | 语义                              | 出厂默认                | 原版证据                                                                                                     |
| -------------------------------------- | --------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `translationUrlPattern.matches`        | 命中 ⇒ **页面加载即自动翻译**     | `[]`                    | `content_main/MG.js:71-74`、`ppt()` `content_main/entry.js:111725-111744`                                    |
| `translationUrlPattern.excludeMatches` | 命中 ⇒ **只关自动翻译，手动照翻** | `[]`                    | `mpt()` `content_main/entry.js:111721-111724`                                                                |
| `userBlockUrls`                        | 命中 ⇒ **整页不翻**（手动也挡）   | `[]`                    | content_guard `We()` `content_guard-entry-auto/entry.js:766-773`                                             |
| `blockUrls`                            | 命中 ⇒ **整页不翻**               | **57 条**（逐条抄原版） | `XP()` `content_main/mK_2.js:18084-18089`、`recovery-v1.34.4-functions/original-default-config.content.json` |

判定与写入：

- `isAlwaysTranslateUrl(url, pattern)` ≡ 原版 `hk()`（`popup-entry-auto/popup.js:82142-82147`）
  与 `u1e()`（`content_main/entry.js:48792-48797`）：非 http(s) ⇒ false；
  `matches` 命中且 `excludeMatches` 未命中 ⇒ true。
- `isNeverTranslateUrl(url, pattern)` ≡ 原版 `Dot()`（`content_main/entry.js:64377-64378`）。
- `applySiteUrlPatternMode(current, url, mode)` ≡ 原版 `H(he)`（`popup.js:93829-93869`）：
  always ⇒ 从 `excludeMatches` 剔当前网址 + 把 hostname 追加进 `matches`；
  never ⇒ 反之；默认 ⇒ 两边都剔当前网址。
- 通配符匹配沿用 `src/shared/url-pattern.ts` 的 `matchUrlPattern()`（原版 content_guard 的
  `Mt()` 与 options 的 `dy()` 是同一算法）。

落点：

- `src/content/index.ts`：`isBlockedByUrl(settings)` 在 `init()` 与 `translatePage()` 两处挡下；
  自动翻译判定 = `isAlwaysTranslateUrl()` ⇒ 自动翻译，再用 `isNeverTranslateUrl()` 关掉自动翻译。
- `src/ui/popup/index.ts`：抽屉三态读写顶层配置（`config:get` + `config:set`）。
- `src/ui/options/index.ts` + `public/options.html`：三个网址列表块（禁用的网站 /
  总是翻译的网站 / 从不翻译的网站），加进一侧时从另一侧剔除同一条。

### 12.4.0h 按网址**强制源语言 / 覆写翻译模式 / 禁止动态重扫**（v0.0.63 · ALIGNMENT F-076）

F-075（§12.4.0g）只取了原版网址族里三个字段；本轮补齐剩下三个**有运行时消费点**的字段。

| 字段                        | 语义                                      | 出厂默认                                                                           | 原版证据                                                                          |
| --------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `sourceLanguageUrlPattern`  | 命中 ⇒ **强制源语言**，不再走页面语言检测 | `{}`                                                                               | `Lr()` `content_main/mK_2.js:18377-18394`、`content_main/entry.js:110641-110644`  |
| `translationModeUrlPattern` | 命中 ⇒ **覆写用户设定的翻译模式**         | `{dualMatches: [], translationMatches: ['https://app.immersivetranslate.*/pdf/']}` | `See()` `content_main/mK_2.js:11253-11271`、`content_main/entry.js:110646-110651` |
| `mutationBlockUrls`         | 命中 ⇒ **不注册动态容器观察器**（不补翻） | `['*.larkoffice.com', '*.larksuite.com']`                                          | `Lr()` `content_main/mK_2.js:18376`、`content_main/entry.js:24727`、`:24791`      |

判定与落点：

- `resolveSourceLanguageForUrl(url, pattern)` ≡ 原版 `Lr()`：把各语言的 `matches`
  汇总成「模式 → 语言码」映射，取**第一个命中的模式**；未命中 ⇒ `"auto"`。
  命中时原版调 `xa(O[U])` ⇒ `_S`（强制语言）被改写 ⇒ `xr()`（页面语言候选）也被取代
  ⇒ 本项目 `effectiveSourceLanguage()` 的优先级 = **网址强制 > 用户设置 > auto**。
- `resolveTranslationModeForUrl(url, pattern, current)` ≡ 原版 `See()`：
  **`translationMatches` 优先于 `dualMatches`**；都没命中 ⇒ 保留用户设定的模式。
  落点：`renderParagraph()` 的渲染分支、`applyState()`、状态上报 `mode` 三处统一走
  `effectiveTranslationMode()`。
- `mutationBlockUrls` 命中 ⇒ `setupDynamicRescan()` 直接返回 `null`
  ⇒ 既不注册 `document.body` 的 MutationObserver，也不做 mutation 重扫
  （原版 `entry.js:24791` 的「不注册 dynamicContainerObserver」）。
- 逐段语言检测：`src/content/source-language.ts` 的 `detectLocalLanguages()` 新增
  `forcedSourceLanguage` 参数，网址强制的语言**取代**第三候选（优先于用户设置与页面语言）。

### 12.4.0i 语言选择器：原版「可搜索自绘下拉」的完整形态（v0.0.64 · ALIGNMENT D-028 收尾）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> `popup-entry-auto/popup.js:83576`（`Y9()` 组件）、`:82972`（`gm()` 面板 + 搜索框）、
> `:83548`（`Uee()` 列表整形）、`:83845`（`pm()` 目标/源列表来源）、
> `:83891`（`zee()` 源语言）、`:83928`（`Hee()` 目标语言）、`:83903`
> （`autoDetectDisplayStyle: "parentheses"`）、`:78256`（`Tr()` 抽屉）、
> `:83428`（`FP` 样式）、`:82572`（`_P` 下拉样式）、`:54888`（`xp()` 箭头）、
> `:54560`（`dE()` 搜索镜）、`:96874-97124`（现代 popup 布局）；
> `options-entry-auto/entry.js:36945`（`RNe()` 设置页目标语言）、`:30844`（`Ot()` 面板）、
> `:30691`（设置页样式）、`:88254`（`aKe()`）、`:88282`（`l9()`）；
> `options/nn.js:19-23`（存储键）。

| 环节       | 原版行为                                                                      | 我方实现                                                     |
| ---------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 控件形态   | 自绘按钮 + 面板（**不是**原生 `<select>`）                                    | `src/ui/components/language-picker.ts`                       |
| 搜索过滤   | `label.includes(q) \|\| value.includes(q)`                                    | 同                                                           |
| 键盘       | ArrowUp/Down 移动、Home/End 首尾、Enter/Space 选中、Escape 关闭               | 同                                                           |
| popup 面板 | **底部抽屉**（`.select-drawer-panel` + `.select-drawer-body`）                | `variant: 'popup'`                                           |
| 设置页面板 | 锚定下拉（`.options-language-dropdown` + `options-lang-select-trigger` 按钮） | `variant: 'options'`                                         |
| 列表整形   | `Uee()`/`aKe()`：源语言追加选中项到末尾、目标语言不追加、源列表无 `auto`      | 同                                                           |
| 自动检测   | `W = q ? `${q} (${t("languages.auto")})` : j`（已知页面语言时）               | `sourceItemLabel()`；**仅页面语言变化时**重建列表（2s 轮询） |
| 列表高度   | `max(innerHeight - rect.bottom - 20 - 48, 100)`，再 `min(…, 550)`             | `open()` 时夹取                                              |
| 配色       | 原版 `base.css` 调色板（`--c-22/33/99/cc/e6/f5/ff`、`--p-main/--p-weak` 等）  | 以 CSS 变量落在 `src/styles/common.css`（亮/暗两套）         |

接线：`public/popup.html` 的 `#source-lang-cell` / `#target-lang-cell`、
`public/options.html` 的 `#s-target` ⇒ 都挂 `mountLanguagePicker()`。
自绘控件取代原生 `<select>` 后，选中值通过 `data-lang-value` 暴露给测试与 e2e。

### 12.4.0j `translationArea` 两个口径的**扫描根恒为整页**（v0.0.65 · ALIGNMENT D-019 第二步）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js`）：
> `mge()` `:24784-24827`（先 `jp(bodyNode)`，**除非 `bodyIsRoot` 仍 `jp(document.body)`**）、
> `pge()` `:24830-24870`、`Vce()` `:18849-18945`、`Si()` `:19069-19152`
> （`body` 口径清空 `selectors` / `excludeSelectors` / `excludeSelectorsRegexes`）、
> `DQe()` `:24750-24767` + `Cce()` `:16889`（**仅 `main` 口径**给
> `header` / `footer:last-of-type` / `nav:last-of-type` / `nav` 打
> `default-translate="no"`）、`a2()` `:23266-23290`（`inArticleContext`）。

| 维度   | 原版行为                                              | 本项目                                           |
| ------ | ----------------------------------------------------- | ------------------------------------------------ |
| 扫描根 | **恒为 `document.body`**（`bodyNode` 只决定容器顺序） | `resolveScanRoot()` → `document.body`（v0.0.65） |

> **自 v0.0.412 起**：`body` 口径下 `selectors` 一律清空；
> `excludeSelectors` 由 `bodyAreaExcludeSelectors(rule.excludeSelectors, root)`
> 决定 —— **页面上存在 `[default-translate]`（该页已被 `main` 口径翻译过一轮，
> 如出厂 `defaultAlwaysTranslatedUrls` 命中的 `en.wikipedia.org`）就保留整份排除表，
> 否则清空**。`body` 分支**不再**调用 `clearInitialGlobalAttributes`
> （原版 `uot()` 只在 `main` 打标、`restorePage` 不清这些属性）。
>
> v0.0.397 曾照搬 `Hi()` 字面「一律清空」，P2 修好但 P4 回归（多译 0.5%、措辞 8.5%）；
> v0.0.396 及更早保留整份排除表，P2 漏译 3.0%/3.7%。现方案两侧都达标，
> 完整矩阵 16/16。详见 `docs/process/ALIGNMENT-ORIGINAL.md` F-313。
> | `bodyNode` 用途 | ① 容器构建顺序 ② AI 术语上下文分组 ③ 长页复用 | ① 已等价（扫描根恒 `body`，容器按段落建）② **无落点**（本项目无 AI 术语子系统，SPEC §3.2）③ 无需（无长页提交队列）。`bodyRule.bodySelector` 已用于**页面语言检测**（`page-language.ts` 的 `v9()` 等价） |
> | `main` vs `body` | 只差**排除项**（`Si()` 清空三项）+ `DQe()` 只在 `main` 执行 | 同（`buildScanOptions()` + `applyInitialGlobalAttributes()`） |
> | `bodyRule.add` | 合并进 `generalRule.bodyRule`（裸键替换 / `.add` 并集，原版 `Fr()`） | 同（`mergeRule()`） |

**实测**（2026-11-25，edge 快照 P4-C1，main 口径两侧对照，采集器
`COLLECT_OURS_AREA=main` / `COLLECT_ORIGINAL_AREA=main`）：原版 main 译文
**421** 段、body 口径 **424** 段（只差 3 段）⇒ 原版 `main ≈ body`；
原版**照译** `#bodyContent` 之外的 `<NAV>`（TOC / 外观设置侧栏 12 段）。
我们此前按 `articleSelector` 收窄 ⇒ 官方比较器判定**漏译 12/421 (2.9%) >
2.0% 门限** ⇒ 收窄扫描根被删除。

回归守卫：`tests/entry/content-main-area-scan-root.test.ts`（旧代码下必失败）。

### 12.4.0k 纯文本形态的「正则保护」：`excludeRegexps` + 内置秘密正则（v0.0.66 · ALIGNMENT F-077）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> `mee()` `content_main/mK_2.js:10871-10915`（占位符 id 从 **1001** 起、变量值经
> `HV()` `content_main/jV.js:39-41` 转实体、`isOnlyPlaceholder` 判定）、
> 调用点 `content_main/mK_2.js:23910`（**只作用于纯文本形态**）、
> 还原 `content_main/mK_2.js:24079`（`RC()`）、
> `isOnlyPlaceholder` ⇒ **不发请求** `content_main/mK_2.js:24060`、
> 内置秘密正则 `NC` `content_main/PL_2.js:11-27`（3 条**整串**匹配）。

| 维度             | 原版行为                                                    | 本项目                           |
| ---------------- | ----------------------------------------------------------- | -------------------------------- |
| 保护范围         | **纯文本形态**（HTML 形态发的是没过 `mee()` 的 `s.html`）   | 同（`!useHtml` 才保护）          |
| 保护来源         | `generalRule.excludeRegexps` + `secretRegexpsV2 ?? 内置 NC` | `excludeRegexps` + 内置 3 条常量 |
| 占位符 id        | 从 **1001** 起（避开富文本变量 id）                         | 同                               |
| 变量值           | `<`/`>` 转实体（还原后是字面量，不会变成真标签）            | 同                               |
| 整段都是保护内容 | `isOnlyPlaceholder` ⇒ **不发请求**、直接返回纯文本          | 同（`usable` 过滤链首部剔除）    |
| 语言检测用的文本 | `mee()` 发生在语言检测**之后** ⇒ 检测用原文                 | 同（检测仍用未保护的原文）       |

出厂 `generalRule.excludeRegexps` =
`["(&lt;\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)", "(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})", "(<canvas>)"]`
⇒ 前两条是 **HTML 实体形态**（照抄，不改成裸标签正则）。

**有意差异**：原版 `mee()` 无条件对整段文本做正则替换；我们加了「文本超 10 000 字符
不替换」的上限（避免超长正则在长页面拖慢扫描）；出厂三条正则都很短，正常页面不受影响。

**回归守卫**：`tests/content/exclude-text.test.ts`（10 例）+
`tests/entry/content-exclude-regexps.test.ts`（2 例，集成）。

### 12.4.0l 「界面语言」（interface language）：面板语言与目标语言是两个独立维度（v0.0.67 · ALIGNMENT F-078）

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> 配置字段 = 顶层 `config.interfaceLanguage`（运行时字段，不在 `original-default-config.json`）、
> 缺省回退 `background/KC.js:1692-1698`（未配置 ⇒ 取浏览器界面语言）、
> 设置页控件 `INe({config})` `options/entry.js:36425-36500`（`button.select.options-lang-select-trigger`
>
> - `.options-language-dropdown`，选项 = `Xl(wv, 3, …, {priorityLanguages:['en', current], recentLanguageLimit:5})`）、
>   22 项列表 `wv` `options/OM.js`、
>   切换机制 `options/entry.js:204076` 附近 `q9e()`（按 `interfaceLanguage` 取词条、**与目标语言无关**）、
>   请求头消费 `background/Le.js:565/593/621`（`Accept-Language`）。

| 维度           | 原版行为                                          | 本项目                                      |
| -------------- | ------------------------------------------------- | ------------------------------------------- |
| 配置字段       | 顶层 `interfaceLanguage`（不在 `generalRule` 内） | 同（`src/shared/schema/user-settings.ts`）  |
| 缺省值         | 未配置 ⇒ 浏览器界面语言                           | 同（`optionsInterfaceLanguage()`）          |
| 可选语言       | **22 项**固定列表                                 | 同（`src/shared/interface-languages.ts`）   |
| 控件形态       | 自绘下拉（`options-lang-select-trigger`）         | 同（复用 v0.0.64 的 `mountLanguagePicker`） |
| 排序           | 优先段（`en` + 当前）→ 最近使用段（限 5）→ 其余   | 同（`orderLanguages`，headCount 3）         |
| 与目标语言关系 | **完全独立**（目标语言只影响译文语言）            | 同                                          |
| 文案来源       | 自带 `locales.json`（4.18 MB，22 语言）           | 扩展标准 `_locales/<locale>/messages.json`  |

**实现要点**：

- `src/ui/i18n.ts` 增加**文案覆盖表**（`loadUiLocale()` / `setUiMessageOverride()`），
  `t()` 先查覆盖表、再查 `chrome.i18n.getMessage`；载入失败保留上一次成功的覆盖表。
- 设置页 / popup 在 `init()` 开头先 `applyConfiguredInterfaceLocale()`（读配置 ⇒ 校验 ⇒ 载入 ⇒ `applyI18n()`），
  再建语言选择器（保证 placeholder / aria-label 用的是新语言）。

**有意差异**：

- 原版切换语言是**原地重渲染**；我们是**整页重载**（页面有 80+ 处动态 `t('ui_…')`，重载保证一致性，终态相同）。
- 18 个非中英语言（非中文 locale 共 19 个，含 `en` 自身）的 713 条**自有** UI 文案目前落到**英文**
  （`scripts/sync-locales.mjs` 只维护中/英两套，`zh_HK`/`zh_TW` 也共用中文源；原版词条按 SPEC §A.1/§A.5 不搬运）
  ⇒ **翻译债**，已登记。

**回归守卫**：`tests/shared/interface-languages.test.ts`（列表 / 映射 / locale 目录）、
`tests/entry/options-interface-language.test.ts`（控件存在 / 选项 / 写配置 / 回填）、
`tests/ui/i18n.test.ts`（覆盖表优先级 / 失败保持 / 清空回退）。

### 12.4.0m 译文显示样式：「自定义颜色和大小」变量编辑器（v0.0.68 · ALIGNMENT F-079）

> ⚠️ **形态变更（v0.0.96 · D-033）**：本节描述的编辑器所在容器原来是
> **竖排 `<details>` 折叠块**（标题「自定义颜色和大小」），现改为「译文样式」卡底部
> **「颜色和字号」按钮触发的浮层**（原版 modern 页 `kLe()` 的 `actions` 之一）。
> **字段集 / 变量表 / 保存与重置逻辑完全不变**；整体形态见 **§12.4.0p**。

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> 设置页分区 `DNe({config})` `options/entry.js:36540`（主题下拉 `PNe` :36782 + 预览 + 「自定义颜色和大小」:36654 + 「设置字体」:37778）、
> 变量描述符 `VNe(e)` `options/entry.js:37714`（公共 5 项）、
> 各主题额外变量 `m1` `options/de.js:327`（17 个主题）、
> 取值顺序 `options/entry.js:36661`（`pattern[name] || oX(...) || descriptor.default`）、
> 默认值来源 `oX(e,t)` `options/entry.js:29694-29709`（**读内置 CSS 源码文本** `dn()["inject.css"]`）、
> 字段形态 `Ur(e)` `options/entry.js:32481`（color / number / boolean）、
> 防抖保存 :36690 附近（400 ms 写 `config.translationThemePatterns[theme]`）、
> 重置 :36725（保留 zoom / spacingScale）、暗色提示 :36684。

| 维度         | 原版行为                                                | 本项目                                |
| ------------ | ------------------------------------------------------- | ------------------------------------- |
| 公共变量     | 5 项（`VNe`）                                           | 同（`src/shared/theme-variables.ts`） |
| 主题额外变量 | 17 个主题（`m1`）                                       | 同                                    |
| 取值顺序     | 用户值 → CSS 默认 → 描述符默认                          | 同                                    |
| 默认值来源   | **内置 CSS 源码文本**（非 computed style）              | 同（`themeCssDefaultFromText`）       |
| 字段形态     | color（文本框 + 取色器）/ number / boolean              | 同                                    |
| 字段细节     | 空值占位 `#FFFFFF`；数字 label 带「：」；布尔走药丸开关 | 同（视觉自检后补齐）                  |
| 尺寸         | 文本框 8rem / 取色器 5rem / 数字框 196px                | 同                                    |
| 保存         | 400 ms 防抖写 `translationThemePatterns`                | 同                                    |
| 重置         | 保留 zoom / spacingScale，其余清空                      | 同                                    |

**实现要点**：

- `src/shared/theme-css.ts` 抽出**无 DOM 依赖**的 CSS 生成与解析（内容脚本与设置页共用）；
  `src/shared/default-inject-css.ts` 提供构建期内联的 CSS 文本（`scripts/build.mjs` 的
  `__DEFAULT_INJECT_CSS__` 现在同时注入 content.js 与 options.js）。
- 设置页新增 `renderThemeVariableFields()` / `setThemeVariable()` / `saveThemePatterns()`
  （400 ms 防抖）/ `applyThemePreviewCss()` / `resetThemeVariables()`。
- **视觉自检后补齐的三处**（原版 `Ur()` :32838 / `Om` :31980 附近 / `R4` :32245）：
  颜色字段空值时文本框占位 `#FFFFFF` 且取色器用 `#FFFFFF`；数字字段 label 末尾加全角「：」；
  布尔字段改用 `class="inline" role="switch"` 的药丸开关。
  ⚠️ 变量样式选择器必须带 `.theme-vars` 前缀，否则本项目
  `input[type='text'] { width: 100% }`（`src/styles/common.css:149`）会把输入框拉满。

**有意差异**：原版「设置字体」的字体清单与「本机是否安装」的判定已在本轮（F-080，v0.0.69）
按原版补齐，见 §12.4.0n。

**回归守卫**：`tests/shared/theme-variables.test.ts`（变量表 / `themeCssDefaultFromText`）、
`tests/entry/options-theme-variables.test.ts`（**浮层**（v0.0.96 起；此前是折叠块）/
字段集 / 空值占位 `#FFFFFF` / 防抖保存 / 重置）。

### 12.4.0n 译文显示样式：「设置字体」的字体清单下拉（v0.0.69 · ALIGNMENT F-080）

> ⚠️ **形态变更（v0.0.96 · D-033）**：本节描述的字体编辑器所在容器原来是
> **`<details>` 折叠块**（标题「设置字体」），现改为「译文样式」卡底部
> **「字体」按钮触发的浮层**。字体清单与「本机是否安装」判定**不变**；
> 整体形态见 **§12.4.0p**。

> **证据**（`recovery-v1.34.4-unpack/` + 家目录 v1.34.4 副本 —— ⚠️ 该家目录副本
> 已于 2026-12-11（F-353）删除，下面的坐标是**当时的 v1.34.4 取证**，
> 保留原样供可追溯；查历史存档请用 `recovery-*-unpack/original-*/`（现行 v1.36.5 见 SPEC/DESIGN））：
> 出厂配置顶层 `translationFonts`（**79 项**）与 `selectTranslationFont`（出厂空串 = 跟随网页字体）、
> 设置页折叠块 `qNe({config})` `options/entry.js:37778`、
> 字体清单组件 `WNe({config, isOpen})` `options/entry.js:37785`
> （`config.translationFonts.filter(p => jm(p, sample))`，非空时 `unshift("none")`，懒加载）、
> 字体支持性判定 `jm(e, t)` / `tae(e, t)` `options/entry.js:34000`
> （canvas 2D 分别以 `Arial` 与目标字体渲染样本文字、比对**非零像素**）、
> 组合框 `bw({values, value, defaultValue, onChange, label, placeholder, forId})` `options/entry.js:36109`
> （勾选框 + 下拉 `Ot` 的 `hideSearch: true`，或自定义文本输入；勾选初值 = `!values.some(v => v.value === value)`）、
> 不受支持时的提示 `options/entry.js:37802` 附近（**仍然生效**）、
> 选项文案回退 `options/entry.js:37828` 附近（`t('font.<name>')` 取不到 ⇒ 用字体名本身）、
> 原版 `locales.json` zh-CN 的 `font.*` 共 **31 条**（含 `font.none` = 「无」）。

| 维度       | 原版行为                                             | 本项目                                    |
| ---------- | ---------------------------------------------------- | ----------------------------------------- |
| 字体清单   | 出厂配置顶层 79 项（**系统字体名称**，非第三方素材） | 同（`src/shared/translation-fonts.ts`）   |
| 是否安装   | canvas 像素比对（`jm` / `tae`）                      | 同（`src/shared/font-support.ts`）        |
| 「无」选项 | 清单非空时置顶（值 = 空串 = 跟随网页字体）           | 同                                        |
| 勾选框初值 | 当前值不在清单里 ⇒ 直接进自定义形态                  | 同                                        |
| 下拉形态   | `Ot` 的 `hideSearch: true` ⇒ **无搜索框**            | 同                                        |
| 文案       | 中文用 `font.*` 译名，取不到 ⇒ 字体名本身            | 同（30 条译名 + `none` 单独处理）         |
| 不受支持   | 弹 toast 提示，**字体仍然生效**                      | 状态行提示，字体仍然生效（无 toast 组件） |

**实现要点**：

- `src/shared/translation-fonts.ts`：79 项清单 + `FONT_LABELS_ZH`（30 条）+ `fontDisplayName()`；
- `src/shared/font-support.ts`：`isFontSupported(font, sample)`（无 canvas ⇒ false；`Arial` 特判）；
- `src/ui/components/language-picker.ts` 新增 `hideSearch` 选项
  ⚠️ 隐藏搜索框必须走行内 `style.display = 'none'`：`.imt-search-box { display: flex }`
  的特异性高于 UA 的 `[hidden] { display: none }`；
- `src/styles/common.css`：`.imt-dropdown` 补 `z-index: 35`（否则下拉会被下方行的药丸开关盖住）。

**有意差异**：原版「不受支持的字体」弹 **toast**；本项目用设置页**状态行**提示
⇒ 文案与「仍然生效」的语义一致，呈现形态不同。
⚠️ **2026-12-11 更正**：原文括注「本项目无 toast 组件」**已过时** ——
toast 子系统**早已落地**（F-196 · v0.0.191 第 1+3 步 / F-197 · v0.0.192 第 4 步，
`src/content/toast.ts` / `error-report.ts` / `error-modal.ts` / `error-inline.ts`）。
本项差异**仍然成立**（此处刻意用设置页状态行而非 toast），但**理由不再是「没有 toast」**。
原版清单懒加载（展开折叠块才算）；我们载入配置时一次算好 ⇒ 可观察结果相同。

**回归守卫**：`tests/shared/translation-fonts.test.ts`（日常：清单规模）、
`tests/align/translation-fonts-align.test.ts`（对齐：清单与原版出厂配置逐项一致）、
`tests/shared/font-support.test.ts`（canvas 像素比对的四种情形）、
`tests/entry/options-font-picker.test.ts`（折叠块 / 勾选框 / 默认自定义形态 / 写配置 / 切回下拉）。

### 12.4.0o 译文显示样式：「更多译文样式」浮层（v0.0.70 起 · ALIGNMENT F-081 · v0.0.96 改形态）

> ⚠️ **v0.0.96 形态变更**（ALIGNMENT D-033）：原先这三块是 **legacy 页的竖排
> `<details>` 折叠**；原版 **modern 页**（旧基线 `kLe()`，
> `options_v2/entry.js:133929-134075`）是**三段式卡 + 底部横排按钮 + 浮层**
> ⇒ 本节以下的 `<details>` 描述只适用于 **legacy 设置页**；
> modern 页的形态见 **§12.4.0p**。

> **证据**（`recovery-v1.34.4-unpack/wakaru-unpack/options-entry-auto/`）：
> 分区结构 `DNe({config})` `options/entry.js:36540`（主题下拉 → 源文示例 → 译文预览 `v()` →
> 「自定义颜色和大小」`y()` → 「设置字体」`qNe()` → 「预览全部样式」`LNe()`）、
> `LNe({selectedTheme, translationThemes, selectDisplay})` `options/entry.js:36733-36772`
> （`<details>` + `summary`「预览全部样式」+ 每主题一行：radio[name=theme] + 主题名 + 预览文本）、
> 预览类名 `ih(e,t,n,r)` `:30289` / `oh(e)` `:30315` / `jb(e)` `:30327`、
> 类名常量 `options/de.js:290-300`（`cj`/`dj`/`pj`/`H`）、
> 单主题预览 `v()` `:36600`（两层 `<font>`）、locale 文案 `previewAllThemes` / `sampleSourceText` / `sampleTargetText`。

| 维度         | 原版行为                                          | 本项目                      |
| ------------ | ------------------------------------------------- | --------------------------- |
| 折叠块       | 「预览全部样式」+ 24 个主题逐行                   | 同                          |
| 每行         | radio（切主题）+ 主题名 + 带主题类名的示例文本    | 同                          |
| 预览类名     | 外层 `ih()` / 内层 `oh()`（两层 `<font>`）        | 同                          |
| 示例文本     | `t("sampleTargetText")`（本地化，zh/en 互换）     | 同（i18n 键 `ui_2f4e17da`） |
| 单主题预览   | 源文示例 + 译文示例（两层 `<font>`）              | 同                          |
| 主题样式生效 | 预览容器带 `imt-state="dual"` ⇒ `inject.css` 命中 | 同                          |

**实现要点**：

- 预览容器必须带 `imt-state="dual"`：主题样式类在 `styles/inject.css` 里都带
  `[imt-state='dual']` 前缀（原版 `DNe` 的外层 `div.pt-2.text-sm` 就带这个属性）。
- 示例文本单独放一个带 `data-i18n` 的子元素：`applyI18n()` 写 `textContent`，
  会抹掉嵌套的两层 `<font>`。
- 预览外层类名取「块级 + 行级 wrapper」的并集：原版 `ih(theme, false, [], false)` 只加块级，
  但 `dashedBorder` / `solidBorder` / `dividingLine` 的样式只挂在行级 wrapper 类上
  ⇒ 只加块级会让这三个主题的预览「看不出变化」。

**有意差异 / 待补**：~~原版 `v()` 在暗色主题下对用户自定义 `textColor` 做对比度提亮
（`Lb(color, {minContrastRatio: 4.5})`）；我们的单主题预览未做这步提亮
（`src/shared/theme-css.ts` 的 `ensureContrast` 是同一算法，待接入预览）⇒ 登记为待补。~~
⚠️ **2026-12-11 更正：这条「待补」早已过时** —— 提亮**已接入单主题预览**
（`src/ui/options/index.ts:7082`：暗色模式 + 用户自定义 `textColor` 时对
`ensureContrast(userTextColor, { minContrastRatio: 4.5 })` 取值写进
`pThemePreviewInner.style.color`）。
⇒ **本项不再是差异**，原版与我方**行为一致**；删除「待补」定性。

**回归守卫**：`tests/entry/options-theme-all.test.ts`（折叠块 / 24 行 / radio 选中态 /
点 radio 切主题 / 两层 `<font>`）。

### 12.4.0p 译文样式卡：三段式（modern 页 · v0.0.96 · ALIGNMENT D-033）

> **证据**（`recovery-*-unpack/`）：
> `kLe()` `options_v2/entry.js:133929-134075`（卡片结构）、
> `ELe()` `:133869-133884`（预览 iframe）、
> `ext()` `:134075-134130`（颜色和字号浮层）/ `nL()` `:134025-134060`（字体浮层）/
> `XSt()` `:133888-133930`（更多译文样式抽屉）；
> CSS `历史副本/styles/options-v2-webpage.css:138-270` +
> `历史副本/styles/options-v2.css:1563-1573`；
> 文案 `历史副本/locales/zh-CN.json` 的 `settingsV2.webpage.*`。

| 维度     | 原版行为                                                                    | 本项目                                   |
| -------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| 卡结构   | 标题区 / 大预览区 / 底部按钮条（三段）                                      | 同                                       |
| 标题区   | `strong`「译文显示样式」+ `small`「选择用于区分原文与译文的显示效果」+ 下拉 | 同                                       |
| 预览区   | `min-height:224px` + `padding:32px 38px 0` + muted 底                       | 同                                       |
| 底部按钮 | 颜色和字号 / 字体 / 更多译文样式›（`grid` 三等分，高 45px）                 | 同                                       |
| 浮层     | `mv` popover × 2 + `XSt()` 抽屉                                             | 统一居中弹层（内容与控件 id 一致）       |
| 主题关闭 | 下拉选「无」（`translationTheme.none`）                                     | 同（**删掉自创的「启用译文主题」开关**） |

**实现要点**：

- 译文样式卡**不走** `modernizeRow()`：原版标题区是 flex 行（标题+描述在左、下拉在右），
  不是通用行形态 ⇒ 在 `public/options.html` 直接给出完整结构，
  `general-layout.ts` 只负责把它搬进卡片容器 + 换自绘下拉 + 把浮层挂到内容列末尾。
- 预览容器必须带 `imt-state="dual"`：主题样式类在 `styles/inject.css` 里都带
  `[imt-state='dual']` 前缀。
- 原版预览是 iframe，我们沿用 v0.0.70 起的 `imt-state="dual"` + 主题类名方案
  （视觉一致，实现不同）⇒ 登记为有意差异。

**回归守卫**：`tests/entry/options-style-card.test.ts`（三段式结构 / 无「启用译文主题」
开关 / 浮层开合互斥 / 关闭按钮 / Esc）+ `tests/entry/options-theme-all.test.ts`
（浮层 / 24 行 / radio 选中态 / 点 radio 切主题 / 两层 `<font>`）。

### 12.4.0q popup：打开即判定「当前页面能不能翻」（v0.0.97 · ALIGNMENT D-034）

> **证据**（`recovery-*-unpack/wakaru-unpack/popup/popup.js`）：
> 分类 `zF(url, ctx, config)` `:3859004`；判定时机 `gt()` `:3872120` 的 `ie(...)` 回调
> （**content context 到达时**，不等点翻译）；渲染 `lge()` `:3831123`；
> 依赖 `Wi()` `:3653990` / `rj()` `:3653842` / `n5()` `:3653583` / `tt()` `:300059`；
> 文案 `历史副本/locales/zh-CN.json` 的 `noPermissionForThisPage`。

| 分类                 | 触发条件                                                          | 提示文案                                                                                    |
| -------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `local-file`         | `file:` 协议（`rj()`）                                            | `noPermissionForLocalFile`                                                                  |
| `extension-page`     | hostname === 扩展页 hostname（`n5()`）                            | 无（静默禁用）                                                                              |
| `restricted-page`    | `Wi()` 为 false（协议非 http/https/file/data / PDF / 扩展商店页） | **`noPermissionForThisPage`** =「此页面为浏览器内置页面，暂不支持翻译」（v1.36.5 原版文案） |
| `extension-disabled` | `config.enabled === false`                                        | `popup.extensionDisabled`                                                                   |
| `site-disabled`      | 命中 `userBlockUrls`                                              | `popup.siteDisabled`                                                                        |
| `reload-page`        | content script 未注入                                             | `reloadCurrentPage`                                                                         |

**渲染**（`lge()` `:105580`）：`errorMsg` 是**橙黄色 `#D0931D`** 文本；
`!errorMsg &&` 才渲染操作按钮排；主按钮 `disableButton`。

**实现**（`src/ui/popup/index.ts`）：

- `queryActivePageUrl()` —— 取活动页 URL，**排除扩展自身页面**，回退 `currentTabUrl`
  （调试 / headless 下 popup 自己可能是 active tab）。
- `applyPageGate()` —— 照抄 `zF()` 分类顺序，在 `init()` 的 `resolveTab()` 之后调用。
- `setPageGateActive()` —— 加 `.warn` 类、隐藏 `#widgets` 与 `.translate-row`。
- `setStatus(text, isError, isWarn)` —— 第三参控制 `.warn`（`#d0931d` / 13px / 居中）。
- ⚠️ **不**在 gate 里判 `reload-page`：由既有的 `renderPageStatus()`
  （`contentReady === false` ⇒ 禁用主按钮，原版 `M = T && !!e.isContentReady`，
  `popup.js:102973`）覆盖，重复判会让正常未翻译页误报。

**回归守卫**：`tests/entry/popup-page-gate.test.ts`（受限页 → 提示 + 禁用 + 隐藏）

- `tests/entry/popup-page-gate-ok.test.ts`（普通 https 页**不**误判）。

### 12.4.0r popup 品牌行与两个圆形控件（v0.0.98 · ALIGNMENT F-108）

| 元素            | 原版口径                                                                              | 本项目                                                               |
| --------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `?`（ⓘ）        | `img.ml-2`（`popup.js:96405`）⇒ 左边距 **8px**                                        | `.info-dot { margin-inline-start: 8px; flex: 0 0 auto }`             |
| 简洁模式开关    | brand row 右侧、不参与 flex 收缩（`pP()` `popup.js:87913-87934`）                     | `flex: 0 0 auto` + `white-space: nowrap`（去掉 `max-width: 52%`）    |
| 简洁模式圆点    | 14×14 正圆                                                                            | `flex: 0 0 14px`（防 `flex-shrink` 压扁）                            |
| AI 精翻开关滑块 | `width/height: calc(1.25em - 4px)` ⇒ **12.25×12.25**（`tailwind-compat.css:160-183`） | 同（此前 `height: calc(100% - 4px)` 双层扣减成 12.25×**8.25** 椭圆） |
| 「AI」标记      | **原版没有**（本项目自有，标识 AI 能力）⇒ 位置按用户指定                              | 在 `.brand-name-row` 内与「象译」同排                                |

**两个圆形控件变椭圆的两种成因**（修形状时的排查清单）：

1. **伪元素 `calc(100% - Npx)` 在 border-box 下双层扣减** —— `100%` 是**已扣 border 的
   content 尺寸**，再减一次就是双重扣。修法：宽高都用同一绝对值表达式 + `top/left: 0`。
2. **flex 容器里固定尺寸子元素默认 `flex-shrink: 1`** —— 修法：显式 `flex: 0 0 <尺寸>`；
   父级开关同理要 `flex: 0 0 auto`（而非 `0 1 auto` + `max-width`）。

**回归守卫**：`tests/entry/popup-brand-ai-layout.test.ts`（5 条结构断言；
几何本身用真浏览器量，jsdom 无布局引擎算不出）。

### 12.4.0u 服务配置抽屉（v0.0.101 F-111 · v0.0.102 F-112 · v0.0.441 F-363 · v0.0.442 F-363 续）

**入口**：「翻译服务」分组的某行点「配置」→ `<dialog id="svc-editor">`。

> ⚠️ **v0.0.441（F-363）形态已改**：原版是**右侧抽屉**，不是居中弹窗。
> 原版证据：`options_v2.js` 的 `e7e()`（@4282900）用 `Kn()`（@2379374）渲染
> —— `dialog.settings-v2-drawer` > `.settings-v2-drawer-mask` +
> `.settings-v2-drawer-content-wrapper` > `.settings-v2-drawer-panel` >
> `header.settings-v2-drawer-header`（`h2` + 关闭按钮）+ `.settings-v2-drawer-body`。
> 抽屉**标题恒为「翻译服务配置」**（`settingsV2.services.editorTitle`），
> **服务名在正文 `<h3>`**（`BSt()`），描述在其下方
> `.service-setting-header-introduction`。
> 打开态靠 `.is-open` 类（我方无 React 状态机 ⇒ 打开时加、`close` 事件里移除）。

```
dialog.svc-editor.settings-v2-drawer.settings-v2-service-editor
  ├── .settings-v2-drawer-mask                     点它关闭
  └── .settings-v2-drawer-content-wrapper
        └── .settings-v2-drawer-panel
              ├── .settings-v2-drawer-resize-handle   ← 可拖拽调宽（v0.0.442）
              ├── header.settings-v2-drawer-header     h2「翻译服务配置」+ 关闭
              ├── .service-setting-drawer-heading      h3 服务名（+ 图标）
              │                                         + .service-setting-footer「测速」按钮
              │                                         （含左侧 #svc-editor-verify-status；v0.0.459 D-198
              │                                          已移除「恢复为默认设置」按钮）
              ├── .service-setting-header-introduction 服务描述
              ├── .tabs                                两个 tab（tablist）
              └── .panel#pane-free | #pane-catalog | #pane-custom
```

**抽屉可拖拽调宽**（v0.0.442 · F-363 续）

原版证据：`Kn()`（@2379374）的 `resizable:!0` + `resizeStorageKey`；
`e7e()`（@4283107）**只有服务编辑器抽屉**传 `resizable:!0` +
`FSt = "settings-v2-service-editor-width"`（@4282855）
⇒ 其它抽屉（样式 / 导入导出 / 术语库…）**没有**把手。

| 方面     | 规则                                                               | 原版证据                                             |
| -------- | ------------------------------------------------------------------ | ---------------------------------------------------- |
| 宽度来源 | `localStorage["settings-v2-service-editor-width"]`（**键名照抄**） | `N4e()` @2377946 / `gV()` @2378083                   |
| 钳制     | `[480, 视口宽 - 48]`                                               | `hk()` @2377849 / `yk()` @4257890                    |
| CSS 变量 | `--settings-v2-drawer-width`（写在抽屉行内 style）                 | `Kn()` 的 `style: {"--settings-v2-drawer-width": …}` |
| 拖拽     | `startWidth + (clientX - startX) * (isRtl ? 1 : -1)`               | 指针处理 `z`                                         |
| 键盘     | `←`/`→` ±24（RTL 反向）、`Home` ⇒ 480、`End` ⇒ 视口宽-48           | 键盘处理 `G`                                         |
| 修饰键   | 带 `alt`/`ctrl`/`meta` ⇒ 忽略                                      | `G` 的首行判断                                       |
| 窄屏     | `max-width: 600px` ⇒ 不启用（CSS `display:none`）                  | `z` 的判断 + `options-v2.css:1651`                   |

实现：`src/ui/options/drawer-resize.ts` 的 `setupDrawerResize()`
（把原版 React 的 `useState`/`useEffect` 拆成显式函数，我方无状态机）；
CSS 在 `src/styles/options-modern.css`（**逐条照抄** `options-v2.css:476-480`）。

**服务图标**（v0.0.443 · v0.0.444 规格修正）

⚠️ **原版图标是内联 base64，不是远程 CDN**（2026-12-12 重新取证）：
内置表 `TNe`（`options_v2.js` @304921）**38 个条目全部是
`data:image/…;base64,…`**（37 PNG + 1 SVG），**表内 http 出现 0 次**。

⚠️ **2026-12-12 规格修正（用户裁决）**：**禁区的判据是「素材归属」** ——
第三方服务方的公开商标图形（Google / Bing / OpenAI / Claude / DeepL / 豆包 /
Kimi / 智谱 / MiniMax …）**不是禁区** ⇒ 落库 `public/icons/services/`
（37 个文件：36 PNG + 1 SVG），来源与许可说明见该目录 `README.md`。
**原插件运营方**的品牌资产（`TNe.free` 的「LA」粉色 logo / 扩展自身图标 /
品牌名 / 会员文案）⇒ **不搬**，一律自绘。

⚠️ **与传输方式无关**：内联 base64 不构成可搬的依据，「原版里有」也不构成
禁区的依据 —— **唯一判据是素材归属**。

| 位置       | 尺寸           | 原版证据                                           | CSS                                         |
| ---------- | -------------- | -------------------------------------------------- | ------------------------------------------- |
| 服务列表行 | **32×32 圆形** | `De=q.icon\|\|Ei(q.config?.type\|\|q.id)` @4223572 | `options-v2.css:441`（窄屏 24×24：`:1031`） |
| 配置抽屉头 | **48×48**      | `src:s.icon\|\|Ei(s.serviceType\|\|s.id)` @4262223 | `options-v2.css:586` / 抽屉头 `:514`        |

取值链 `KJ(e)`（@487590）= `e.iconUrl || Ei(e.serviceType) || Ei(jt)`
⇒ 用户自配 `iconUrl` 优先，否则查内置表。
⚠️ `Ei()` 查不到时**静默返回 undefined** ⇒ 原版**不显示图标**（不是破图）。

实现（`src/shared/providers/service-icons.ts`）：

- **有官方品牌图标** ⇒ `<img src="chrome-extension://…/icons/services/x.png" alt="">`
  （⚠️ 用**扩展内 URL**而非内联 base64 ⇒ bundle 不膨胀、缓存友好；
  **DOM 结构与原版同型**）；
- **无官方图标**（目录提供商 `minimax` / `glm` / `opencode-zen`、用户自定义）
  ⇒ **自绘**首字母圆底（内联 SVG data URI）；
- `free`（原插件自身「LA」logo）⇒ **自绘**，不搬原版素材。

**两个 Tab（第三方模型提供商 / 自定义模型 API）结构同构**，只差字段来源。

**统一形态**

```
dialog.svc-editor
  ├── .svc-editor-head            h3「配置模型」+ 关闭
  ├── .tabs                       两个 tab（tablist）
  ├── .panel#pane-catalog | #pane-custom
  │     ├── 主字段（row）
  │     ├── <details id="b-advanced">「自定义设置」         ← 第三方 Tab
  │     │     或直接平铺（自定义 Tab 本身就是自定义）
  │     ├── <details id="b-ai-settings"|"c-ai-settings">「翻译通用设置」
  │     └── .actions.svc-editor-actions   取消 + 保存（唯一条）
  └── …
```

> ⚠️ **v0.0.441（F-363）**：上面的 `.svc-editor-head` 结构是**旧形态**（v0.0.441 前的
> 居中弹窗）。现行形态 = 上面那个 `settings-v2-drawer` 结构树。
> `.tabs` / `.panel` 两个 Tab 部分未变。

- 两个 `<details>` 都**默认收起**，`summary` padding 16px，直接挂 `.panel`
  （无缩进包裹层）；`▸` 由 `::before` 旋转 90° 表示展开。
- 底部**只有一套**「取消 / 保存」；保存顺序 = 提供商配置 → 翻译通用设置 →
  自动测速 → 关闭弹窗。**任一环节失败即停**（不测速、不关窗）。

**字段与写入点**

| 字段                         | DOM                                | 写入                                                                                                                                                               | 原版                                                                         |
| ---------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| API 密钥                     | `b-key` / `c-key`                  | `credential:set`                                                                                                                                                   | —                                                                            |
| 测速                         | 密钥行内 `b-test`/`c-test`         | `service:test`                                                                                                                                                     | `settingsV2.services.batchVerify`                                            |
| 测速（列表行）               | 服务行「测速」                     | `service:test`（**不带** `override` ⇒ 用该行已存配置）                                                                                                             | `_0()` @4206121                                                              |
| API 协议                     | `b-protocol`/`c-protocol`          | `builtinProviderOverrides[id].apiProtocol`                                                                                                                         | —                                                                            |
| 模型目录                     | `b-models`/`c-models`              | `models` + `model`（默认）                                                                                                                                         | `Dg.model` 单值                                                              |
| 模型行「显示名称」           | `.m-name`                          | **模型 ID 变化时自动同步**（用户手填过则不覆盖）                                                                                                                   | —（原版是 textarea，无此字段）                                               |
| Provider ID 唯一             | `c-id`（派生，只读）               | 前端预检 + 后端 `duplicate_provider`                                                                                                                               | —                                                                            |
| 显示名称唯一                 | `c-name` / `b-name`                | 前端 `conflictingDisplayName()`（跨自定义 + 内置目录）                                                                                                             | —                                                                            |
| 服务级富文本（免费引擎）     | `#free-rich`（`role="switch"`）    | `serviceRichTranslate[id]`（**三态对象**，各键缺省 = 不覆盖 ⇒ 出厂 `true`；读取时兼容 v0.0.441 及更早的布尔值，`false` → `{enableRichTranslate:false}`，见 F-366） | `translationServices.<id>.enableRichTranslate` + `dual`/`translation` 专属键 |
| AI 专家                      | `a-assistant`/`cai-assistant`      | 服务级 AI 设置 `assistantId`（v0.0.456 恢复下拉：通用 / 自动 / 已装专家 / 更多 AI 专家）                                                                           | `$f`                                                                         |
| 每秒最大请求数               | `a-rate`/`cai-rate`                | `limit`（`interval` 保留）                                                                                                                                         | `field.limitPerSecond`                                                       |
| 并发数                       | `a-concurrency`/`cai-concurrency`  | `concurrencyLimit`（空⇒null）                                                                                                                                      | `JDe`                                                                        |
| 富文本                       | `a-rich`/`cai-rich`                | `enableRichTranslate`                                                                                                                                              | —                                                                            |
| 批量模式                     | `a-batch-mode`/`cai-batch-mode`    | `aiBatch.mode`                                                                                                                                                     | `E7()`                                                                       |
| 系统提示词（增强）           | `a-system`/`cai-system`            | `aiBatch.taskSystemPrompt`                                                                                                                                         | `l$`                                                                         |
| 用户提示词（增强）           | `a-user`/`cai-user`                | `aiBatch.userPrompt`                                                                                                                                               | `BP`                                                                         |
| 每批最大段落数               | `a-batch-size`/`cai-batch-size`    | `aiBatch.itemsPerRequest` + `maxTextGroupLengthPerRequest`                                                                                                         | `FP`                                                                         |
| 系统/单段/多段提示词（兼容） | `-legacy-system/-prompt/-multiple` | `systemPrompt` / `userPrompt` / `multipleUserPrompt`                                                                                                               | `E7()` custom 分支                                                           |
| 每次请求最大段落数（兼容）   | `-legacy-batch-size` ×2            | `maxTextGroupLengthPerRequest`                                                                                                                                     | `u$` / `c$`                                                                  |

**批量模式统领提示词组**（原版 `E7()`）

- `recommended` ⇒ 显示 `.ai-batch-group[data-batch-group="recommended"]`
  （系统提示词 / 用户提示词 / 每批最大段落数）；
- `custom` ⇒ 显示 `[data-batch-group="custom"]`
  （系统 / 单段 / 多段提示词 + 每次请求最大段落数）；

> **2026-11-30（F-112 用户要求 2）删除全部字幕项**：新插件不实现视频字幕
> （SPEC §3.2），控件无消费方。`aiBatch.itemsPerRequestForSubtitle` 与
> `subtitlePrompt` 在**存储层保留出厂值**，只是不再有界面控件。

- 切换靠 `hidden` ⇒ **必须**有 `.ai-batch-group[hidden] { display: none }`
  （`.row { display:flex }` 会盖掉 UA 规则，本项目同类坑第 4 处）。

**并发数的默认值（易错）**

`concurrencyLimit` 留空 ⇒ 不写该字段 ⇒ 走服务类的默认值：

| 服务类              | 默认    | 证据                                          |
| ------------------- | ------- | --------------------------------------------- |
| 基类 `Re`           | 200     | `background/entry.js:18239`                   |
| AI 基类 `Dg`        | **200** | 未覆写 `getDefaultConcurrencyLimit()` ⇒ 继承  |
| 浏览器翻译服务 `Mg` | 4       | `background/entry.js:21245`（**与 AI 无关**） |

> ⚠️ 2026-11-30 更正（F-112）：F-111 曾把 `:21237` / `content_main/Vde.js:92` 的
> **4** 记为 AI 基类默认值 —— 实为浏览器翻译服务 `Mg` 的覆写。AI 服务继承 200。
> `options_v2/entry.js:125526`（`Jh[type].prototype.getDefaultConcurrencyLimit()`）
> 说明占位符按**服务类**动态取值 ⇒ 设置页占位符为 200。

⇒ `BaseTranslationService.getDefaultConcurrencyLimit()`（子类覆盖）+
`registry.resolveConcurrencyLimit()`；翻译链路（`background/index.ts`
的 `translate:with-service`）用它，**不得**再硬编码 200。

**AI 智能上下文只有一处开关（v0.0.468 起按服务 AI 能力门控）**

设置页不再提供（原版 `:125521-125522` 把它从服务详情 props 里 filter 掉）；
唯一入口是 AI 精翻页 / popup「AI 精翻」，写服务级 AI 设置 `aiSettings.enableAiContext`
（原版存储位置 `translationServices[id].enableAIContext`，`service-ai-settings:get/set` 是唯一读写入口）。
当前默认服务不是 AI 服务（Google / Bing / DeepL 等，`services:list` 的 `isAI === false`）时，
设置页「启用 AI 精翻」与 popup「启用 AI 精翻 / AI 专家」全部置灰禁用且不可写入；
切换服务（含设置页场景分配 / popup 服务下拉）时实时刷新可用态与回显。
⚠️ 历史实现曾误写 `enableAIContext`（无效键）并绕过服务能力判定，v0.0.468 已修正（ALIGNMENT D-228）。

**默认模型**

- UI：模型目录每行「设为默认 / 当前默认」（单选，`aria-pressed`）；
  删除默认行 ⇒ 顺位给第一行。
- 存储：`CustomProvider.model` / `builtinProviderOverrides[id].model`。
- 解析：`resolveService()` 优先用它，不在目录里则回退 `models[0]`。

**服务行删除**

「配置」之后是「删除」：自定义模型 ⇒ `provider:delete`（连凭据）；
内置目录提供商 ⇒ 清覆盖 + 删凭据。**当前默认的模型禁用删除**
（`title`「当前默认的模型不能删除」）。

### 12.4.0t 「导入 / 导出」页（v0.0.445 · F-364）

**结构**

```
section.settings-v2-import-export-section[data-settings-target="import-export.local"]
  ├── header                                   h2「本地备份」+ p「将设置保存到本地文件，或从文件恢复」
  ├── input#ie-import-file[type=file][hidden]  ← ⚠️ 卡片**外面**、**hidden**
  │                                              accept="text/plain,application/json,.json"
  └── div.settings-v2-form-card.settings-v2-import-export-card
        ├── div.settings-v2-form-row[data-settings-target="import-export.export-file"]
        │     ├── span.settings-v2-form-copy   strong「导出设置文件」+ small「导出常规设置、网站规则，可选择包含术语库」
        │     └── button#ie-export             「导出文件」
        ├── div.settings-v2-form-row[data-settings-target="import-export.import-file"]
        │     ├── span.settings-v2-form-copy   strong「导入设置文件」+ small「导入前验证文件，并在确认后覆盖当前配置」
        │     └── button#ie-import             「选择文件」
        └── div.settings-v2-form-row[data-settings-target="import-export.include-terms"]
              ├── span.settings-v2-form-copy   strong「导出时包含术语库」+ small「术语库可能显著增加文件体积」
              └── label.settings-v2-switch-row input#ie-export-terms[role=switch][checked]
```

⚠️ **两条硬约束**（原版证据 `options_v2.js` 旧基线）：

1. **行内只有按钮，0 个 `<input>`** —— 行组件 `Xr`（@4164004）的 `children`
   就是那个按钮本身；文件输入是 `.settings-v2-form-section` 的**兄弟节点**
   （**卡片外面**）且 `hidden:!0`（@4182228），按钮 `onClick` 走 `r.current?.click()`
   （@4182765）。
   ⇒ **不摆可见的原生文件选择器**，也**不摆文件名回填框**
   （原版导出走 `Dy.saveAs(blob, filename)`，文件名体现在**下载**本身）。
2. **「导出时包含术语库」默认勾选** —— 原版 `[a,s]=j(!0)`（`useState` 初值 `true`）
   ⇒ `checked:a`；文案取 `settingsV2.importExport.exportIncludesTerms`
   = 「导出时**包含术语库**」（英文 `Include glossary in exports`）。

**几何**（真机双侧实测，两侧完全相同）

| 元素 | 几何                                                    |
| ---- | ------------------------------------------------------- |
| 卡片 | 732×205，`padding:16`，`gap:24`，`radius:16`            |
| 行   | x17 / w698 / h41（`flex` + `space-between` + `gap:24`） |
| 标题 | x17 / w500 / h21 / 14px / 500                           |
| 按钮 | x633 / w82 / h40                                        |

> **页根布局（D-217）**：modern 外壳给 `.settings-v2-panel[data-section="import_export"]`
> 加 `settings-v2-import-export-page`；legacy `<section id="import_export">` **不得再重复**
> 挂同名类（否则通用 panel > `.card.section{display:block}` 压掉页根 `display:flex; gap:32`），
> 并由外壳通用循环设为 `settings-v2-contents` 让三个子 section 直接参与 panel 的 flex 列布局。
> 真机：panel 732×764（local 266 / history 266 / reset 136，间距 32）；
> 历史抽屉 intro/empty 751×20（13/20px）、预览抽屉 pre 751×1083（原版 `flex:1 1 auto` 铺满）；
> 预览抽屉同时带 `settings-v2-import-export-history-drawer`（原版两抽屉共用该类）。

### 12.4.0v 获取模型改「先选后加」+ 选择框（v0.0.102 F-112 · v0.0.103 F-113 · v0.0.104 F-114）

**「获取可用模型」不再直接写目录**

`#b-fetch` / `#c-fetch` ⇒ `provider:fetch-models` ⇒ **先弹
`<dialog id="model-picker">`**，勾选后点「应用」才写入。

版式（v0.0.104 按目标版式重做，用户对比图左侧那版）：

```
dialog.model-picker                       width min(640px, 100vw-32px)
  ├── .model-picker-head                  h3「选择模型」+ .model-picker-desc 说明小字 + 关闭
  ├── .model-picker-toolbar               左：input#model-picker-search（搜索模型）
  │                                       右：#model-picker-all 全选
  │                                          #model-picker-none 全不选
  │                                          #model-picker-only-selected 只看已选
  ├── #model-picker-list                  每行 32px：复选框 · 名称 · 能力标签 · 来源列
  ├── .error#model-picker-error
  └── .model-picker-foot                  左：#model-picker-count「已选 N/共 M」
                                          右：取消 + 应用
```

行为约定：

- 标题「选择模型」+ 一行说明小字；
- **搜索**：包含式、忽略大小写，过滤只切 `hidden` ⇒ 勾选状态不因输入丢失；
  打开即聚焦搜索框；无匹配时给「没有匹配「xxx」的模型」；
- **全选 / 全不选只作用于当前可见行**（搜完再批量选那几个）；
- **「只看已选」是开关**（`aria-pressed`）：按下后只剩已勾选行，
  方便核对「我到底选了哪些」；无勾选时置灰；
- 每行单行布局：名称（`metas[].name`，缺省用 id）+ 能力标签 +
  **来源列（恒有文字）**：
  - 能力标签：`128K`（1024 进制）/ `推理` / `图片`，以 `·` 分隔；
    只显示接口确实返回的字段（`parseModelMetas()`）；
  - 来源列：`自定义 API` 或 `已在目录`（`ui_8d1f2a63` / `ui_4c7d9e12`）。
    **这一列必须永远有文字** —— 网关只回 `{id}` 时它是整行唯一的额外信息，
    否则整行只剩一个 id，看着像空行（v0.0.103 的实测缺陷）。
- 默认 0 勾；无勾选时「应用」`disabled`；取消 / Esc / 点外部 ⇒ 目录一格不动；
  列表为空 ⇒ 不弹窗，直接提示「已获取 0 个模型」。

**测速（`service:test`）的两条硬约束**（v0.0.104 / F-114）：

1. **非 2xx 必须带出提供商错误正文**：先取响应体前 500 字，抽
   `error.message` / `message`，抽不到用原文。原版同口径
   （`background.js` 的 `h.slice(0,500)` ⇒ `new F("fetchError", y)`）。
   只报 `AI 服务 HTTP 404` 等于把「模型不存在」「Key 无效」等真实原因扔掉。
2. **AI 服务没有模型时，失败消息要可操作**：`models` 为空 ⇒ `model` 缺失 ⇒
   基类兜底 `gpt-4o-mini`（**原版同口径**：`this.model = t.model ||
"gpt-3.5-turbo-1106"`）⇒ 请求必然失败。失败消息必须追加
   「请先点「获取可用模型」勾选并保存，或在模型列表里「设为默认」」，
   否则用户只看到与自己配置无关的「模型不存在」。

**逐服务出厂默认值**

`resolveAiSettings()` 在服务没有自己的 `aiSettings` 时回退全局，但原版每个 AI
服务的 `limit` / `enableRichTranslate` 各不相同（`历史副本/default_config.json`
的 `translationServices.<id>`）。设置页 `withServiceDefaults(serviceId, value)`
在**用户没保存过该服务**时叠加目录项的 `defaultLimit` / `defaultEnableRichTranslate`：

| 服务                                | `limit` | `enableRichTranslate` |
| ----------------------------------- | ------- | --------------------- |
| deepseek / glm / kimi               | 10      | false                 |
| openrouter / opencode-zen / minimax | 5       | true                  |
| mimo                                | 4       | true                  |

切换 `#b-provider` 时**重新加载**该服务的 AI 设置。

**popup 气泡误报「不支持在非 AI 翻译服务中使用」**

AI 专家 tooltip 是原版 `hr` 的 **`clickOnly: true`**（`popup.js:97547`）⇒
`attachTooltip({ clickOnly: true })` 不再注册 hover 监听。配套
`.popup .assistant-tooltip select { pointer-events: none }`：禁用的 `<select>`
会吞掉点击，行级 handler 收不到。

### 12.4.0aa 「不可用」控件不摆空壳（v0.0.107 · ALIGNMENT F-117）

原则：**功能没实现就不要摆一个能点但什么都不发生的控件**，也不要用
「开发中」徽标掩盖。原版自己的做法就是两条：

| 情形                   | 原版做法                            | 证据                                                                                                    |
| ---------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 子系统整体不可用       | 只渲染标题 + 一行说明，**不摆控件** | `U7e()`：`c("p",{children:t("settingsV2.aiAssistant.unavailable")})` = 「当前版本未启用 AI 专家功能。」 |
| 字段只在特定上下文生效 | 控件照常有真实消费者                | —                                                                                                       |

**本项目据此修掉两处**：

1. **语言对 `p-pairs`**：删掉过期的「开发中」徽标 —— F-100 已实现原版 `VGe()`
   语义（`resolveTranslationModeForLanguage()` → `effectiveTranslationMode()`），
   字段**真实生效**。
2. ~~**AI 专家 `a-assistant` / `cai-assistant`**：删除下拉，改为原版那行说明。~~
   **修订（v0.0.456 起）**：已恢复完整下拉（通用 / 自动 / 已安装与自定义专家 / 更多 AI 专家），
   保存到服务级 AI 设置的 `assistantId`；popup 侧同为该字段（v0.0.468 修正为读取/写入服务级设置，
   且非 AI 服务时与「启用 AI 精翻」一起置灰禁用）。见 12.4.0t 与 §16.8。

**仍保留「开发中」的两处**（实测确认运行时零消费，标注正确）：

- 「跳过 AI 译文」`s-ai-translated`：无 AI 译文识别机制；
- 「术语域含自身」`p-terms-self`：glossary 无原版依赖的 domain 元数据。

### 12.4.0y 自定义提供商请求头修正（v0.0.106 · ALIGNMENT F-116③）

扩展内 `fetch()` 到第三方网关会带 `Origin: chrome-extension://<id>`，
不少网关 WAF 直接回 **403**。原版用手写静态 DNR 规则删除/改写这些头
（`~/translator-agent-original-plugin/request_modifier_rule.json` 的
id 3/4/5 `remove`、id 315/316 `set`；⚠️ 该家目录 v1.34.4 副本已于 2026-12-11（F-353）
删除，同名文件在 `recovery-*-unpack/original-*/request_modifier_rule.json`）。

本项目按用户配置**动态生成**等价规则（`src/background/request-headers.ts`）：

| 项              | 值                            | 理由                                                             |
| --------------- | ----------------------------- | ---------------------------------------------------------------- |
| 动作            | `remove` `origin` + `referer` | 通用第三方网关只需「不被识别成扩展」，不加伪造来源               |
| `resourceTypes` | `['xmlhttprequest']`          | 同原版规则                                                       |
| `urlFilter`     | `\|\|<host>:<port><path>*`    | ⚠️ 必须用 `url.host`（含端口），`hostname` 会让本地/自建端口失效 |
| 规则 id         | 从 **1000** 起                | 原版静态段占 1–326；同步时只清理 `>= 1000` 的                    |

**同步时机**：Service Worker 启动（每次唤醒）+ `provider:create` /
`provider:update` / `provider:delete` + `config:set` / `config:reset` /
`config-history:restore` 之后（替换式幂等同步）。**每次真正发请求前**
（AI / Gemini / DeepL / 模型列表）再由服务层 `ensureProviderHeaderRule(url)`
按实际请求 URL 追加缺失规则 —— 2026-12-24 收口：表单未落盘 apiUrl、
内置覆盖、历史恢复、模型列表共用同一条兜底，不再靠调用点手调。

**为什么「获取可用模型」能成功而「测速」失败**（实测捕获，是用户困惑的根源）：

| 请求                        | `Origin`               | 结果 |
| --------------------------- | ---------------------- | ---- |
| `GET /v1/models`            | 不带                   | 200  |
| `POST /v1/chat/completions` | `chrome-extension://…` | 403  |

### 12.4.0z 现代设置行里 `[hidden]` 与 flex basis 的两个陷阱（v0.0.106 · F-116①②）

1. **`display` 盖掉 `[hidden]`**：任何给元素设了 `display` 的类，
   都会让 `el.hidden = true` 失效（UA 规则同特异性但更早）。
   本项目已踩 4 次：`button[hidden]`、`.row[hidden]`、`.drawer-item[hidden]`、
   `.model-picker-item[hidden]`。**新增任何带 `display` 的列表项类，必须同时补
   `[hidden]` 规则。**
2. **`flex: 1` 的 basis 是 0**：`.settings-v2-general-copy` 用 `flex: 1 1 0%`
   时，兄弟控件一旦吃掉整行（如全局 `input { width: 100% }`），文案列就被压成
   **0 宽 ⇒ 每字一行 ⇒ 竖排长条**。必须给非零 basis（本项目取 `260px`），
   并让行在窄屏换行。原版 `options-v2.css` 无全局 `input { width: 100% }`，
   控件宽度都在 `.settings-v2-*` 作用域内显式声明。

### 12.4.0x Popup「更多翻译服务」导航项（v0.0.105 · ALIGNMENT F-115）

Popup「翻译服务」下拉的**最后一项**是导航项（不是服务）：

```
翻译服务  [ B 微软翻译        ▾ ]
          ├ 谷歌翻译     (free)
          ├ 微软翻译     (free)   ← 当前
          └ 更多翻译服务  (导航)  ← 点击 ⇒ options.html#services
```

- **文案** `ui_c3d4e5f6` = 「更多翻译服务」（原版 `moreTranslationServices`）；
- **图标**自绘（`renderMoreServicesIcon()`：虚线圆环 +「+」），
  与真实服务的品牌圆底区分 —— 它是导航，不是服务。
  原版 `Qa("more")` 是内置 PNG，按 SPEC §A.1 不搬运；
- **点击行为**（原版 `popup.js` @1856098）：
  `if (c.value == "more") { openOptionsPage(undefined, "#services"); return }`
  ⇒ **不写配置、不改当前服务、不清空触发器**，只平级打开设置页；
- **位置**：原版追加在最后一个分组（`custom`）末尾；本项目只有
  「免费 / 大模型」两组 ⇒ 追加在整份列表末尾，语义等价。

**组件约束（`src/ui/components/settings-select.ts`）**：

| 机制                                    | 作用                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `SettingsSelectItem.synthetic`          | 合成项（原生 `<select>` 里没有）在 MutationObserver 重建 `items` 后**保留在末尾**                   |
| `SettingsSelectConfig.isNavigationItem` | 导航项点击时**不** `setValue`、不写原生 `<select>` ⇒ 触发器不会显示成导航项名称，也不会退化成第一项 |

### 12.4.0w 工具栏图标 ✅ 角标（v0.0.103 · ALIGNMENT F-113）

翻译开始后，扩展图标右下角出现绿色 ✅；还原原文后消失（用户 2026-11-30 要求）。

```
content  ── badge:set {text:'yes'|''} ──▶  background
                                          └─ chrome.action.setIcon({tabId, path})
                                               非空 ⇒ icons/badge/{16..128}.png
                                               空   ⇒ icons/{16..128}.png
```

- **原版是位图徽标，不是文字徽标**：全仓无 `setBadgeText` 调用；
  `fK(tabId, text)` 在 `background.js` 里按 `text` 是否为空在
  `ef("badge-icons", …)` / `ef("icons", …)` 之间切换。
- **置位时机**：原版 `vb("yes")` 在 `ipt()/gpt()` 启动之后
  （`content_main.js:4229170`）⇒ 本项目放在「扫描出段落、开始翻译」之后，
  空页面 / 被屏蔽 / 无段落时不会误亮。
- **清除时机**：`translate:cancel`（原版 `ku()` 开头的 `vb("")`）、
  单段还原、页面卸载。
- **素材**：原版 `badge-icons/*.png`（第三方品牌位图）按 SPEC §A.1 **不搬运**
  ⇒ 自绘 `public/icons/badge.svg` + `badge/{16,32,48,64,128}.png`
  （图标缩到 80%，右下角叠绿底白勾）。

**回归守卫**：`tests/entry/options-editor-2026-11-29.test.ts`（26 条）、
`tests/background/resolver-default-model.test.ts`（9 条）、
`tests/background/services/base.test.ts` 的 AI 出厂默认断言、
`tests/entry/options-entry-branches.test.ts` 的「选择模型」3 条。

### 12.4.0t popup 功能抽屉 / AI 专家 / 简洁模式确认窗（v0.0.100 · ALIGNMENT F-110）

**① AI 专家行（原版 `$f` `popup.js:97533-97558`）**

原版**没有**「开发中」徽标。无可用专家时：

```js
if (!(u && s?.props?.length && c?.length)) {
  let p = qB(currentTranslationService) // free-model ? …free-model : popup.useAiTranslationService
  return f(hr, {
    width: 300,
    multiple: true,
    text: t_1(p),
    displayType: 'block',
    enableMobile: true,
    clickOnly: true,
    children: f(J6, {
      label: t_1('field.assistant'),
      items: [{ label: t_1('aiAssistant.common'), value: 'common', selected: true }],
      disabled: true,
      ctx,
    }),
  })
}
```

- 启用条件是 `qr(serviceConfig)` = `prompt?.trim().length > 0`（`:14844`）——
  **当前翻译服务配置了自定义提示词**才展示真实专家列表。
- 文案：`free-model` ⇒ 「此功能暂不支持在免费翻译服务中使用」；
  其他 ⇒ 「此功能不支持在非 AI 翻译服务中使用」。
- tooltip 是 `clickOnly: true`（**点击**才弹，不是 hover）。
- **现行行为（自 v0.0.477 引入，D-228/D-229/D-230/D-231/D-232/D-233/D-234/D-235/D-236/D-237）**：未配置自定义提示词但 `services:list.isAI === true` 的 AI 服务
  也展示真实专家列表（通用 / 自动 / 已安装与自定义专家 / 更多 AI 专家），选择后写服务级
  `ai-settings` 的 `assistantId`；非 AI 服务（`isAI === false`，如 Google / Bing / DeepL）
  则保持「仅通用 + 禁用 + tooltip」形态，并与「启用 AI 精翻」一起置灰不可操作。

**② 功能按钮 → 配置抽屉**

原版 `XB()` `:98821-98852` 的 onClick 只做 `l(埋点); d(true)` / `p(true)` ⇒ 开抽屉，
**不执行翻译**。抽屉外壳 `jr()` `:83443`：

```
div.drawer-overlay[.drawer-visible]            position:absolute; inset:0; z-index:100;
                                               rgba(0,0,0,.5); 淡入
  └── div.drawer-panel                         bottom:0; 圆角 12/12/0/0; translateY 滑入; z-index:101
        ├── .drawer-header > .drawer-title + .drawer-close
        ├── .drawer-body.drawer-body-hover | .drawer-body-selection   overflow-y:auto
        └── .drawer-footer > .drawer-footer-text（可选）
```

选择器 `wa()` `:97877`：

```
.popup-drawer-trigger
  ├── .popup-drawer-trigger-label              12px / #999 / padding-left 4
  └── .popup-drawer-trigger-options > .popup-drawer-trigger-option[.…-selected][.…-disabled]
```

两个抽屉的字段与写入点：

| 抽屉 | 控件                                                    | 写入                                                        | 原版     |
| ---- | ------------------------------------------------------- | ----------------------------------------------------------- | -------- |
| 悬停 | 开关                                                    | `generalRule.mouseHoverHoldKey` = 偏好键 / `"Off"`          | `:97964` |
| 悬停 | 触发方式（`ao` − `Off`；修饰键时 − `OtherCustom`）      | `mouseHoverPreferenceKey`（已启用同步 `mouseHoverHoldKey`） | `:97976` |
| 悬停 | 触发效果（`h4`，`Auto` 时全禁用）                       | `mouseHoverEffect`                                          | `:97999` |
| 悬停 | footer「自定义快捷键」                                  | 开设置页 `#shortcuts` + 关抽屉                              | `:98072` |
| 划词 | 开关                                                    | `["selectionTranslation.add"].enable`                       | `:98424` |
| 划词 | 触发方式（`direct`/`icon`/`mini`/`Ctrl`/`Alt`/`Shift`） | `["selectionTranslation.add"].triggerMode`                  | `:98496` |

⚠️ **两个文案函数不要合并**：下拉选项 `x()` 返回 `+ Ctrl`；demo keycap `C()` 返回 `Ctrl`
（`:98040-98071`）。划词 `k()` 对快捷键项返回 `` `+ ${键名}` ``（`:98519-98522`）。

**③ 更多功能抽屉**

- 条件行必须补 `[hidden]` 规则：`.drawer-item { display: flex }` 会盖掉 UA 的
  `[hidden] { display: none }`（与 `.row[hidden]` 同坑）——原版是 React 条件渲染。
- footer 单按钮时挂 `drawer-footer-actions-single`（`justify-content: center`）。
- 「自定义网站设置」已删除（与主区「当前网站翻译设置」重复，用户要求）；
  原版该按钮只是 `openOptionsPage(undefined, "")`。

**④ 简洁模式确认窗（原版 `gP()` `:87710-87905`）**

```
div.simple-mode-overlay                       inset:0; z-index:11000; rgba(0,0,0,.46); align-items:flex-end
  └── div.simple-mode-dialog[role=dialog][aria-modal]
        ├── header.mode-manager-header  → h2#mt-simple-mode-title + button.simple-mode-close
        ├── #mt-simple-mode-details
        │     p.mode-manager-notice（webUnaffected）
        │     p.mode-manager-description（enabledChoices）
        │     .simple-mode-feature-choices > label.simple-mode-feature-choice × N
        └── footer.simple-mode-dialog-actions
              p.simple-mode-error[?] + button.simple-mode-confirm + p.simple-mode-reversible
```

- 开关「关」⇒ 直接 `changeMode("full")`；「开」⇒ 先 `openModeDialog()`；
- 确认 ⇒ `fS()` 一次写 `popupMode: "simple"` + `simpleModeDisabledFeatures`（`:48322`）；
- **本项目可选功能只有 `selection` / `hover`**（其余是 SPEC §3.2 排除项）；
  出厂 `L2` 对应改为两项全禁用。
- **隐藏范围**：只隐藏功能按钮排 `#widgets`（原版 `!b && f(Fs,{children:f(XB,…)})` `:103209`）
  - 会员试用横幅（排除项）；语言对 / 服务 / AI 专家 / AI 精翻 / 主按钮 / 模式键全部保留。

**回归守卫**：`tests/entry/popup-feature-drawers.test.ts`（12 条）、
`tests/entry/popup-simple-mode.test.ts`（5 条）。

### 12.4.0s popup 悬浮 tooltip（v0.0.99 · ALIGNMENT F-109）

原版 `hr`（=`_ce`，`popup.js:96405`）是 popup 唯一自绘提示组件。**DOM 是两层**：

```
div.tooltip-container                       position:relative; pointerEvents:all; display:inline-block
  ├── div                                   触发内容
  └── div[style=H]                          定位层：position:absolute; whiteSpace:nowrap; zIndex:1000;
    │                                       padding:10; bottom:100%; left:50%;
    │                                       transform:translate(calc(-50% + 0px), 0px); marginBottom:0
    └── div[role=tooltip][style=F]          气泡：padding:6px 20px; backgroundColor:#000000;
                                             color:#ffffff; borderRadius:8px; fontSize:12px
          └── span                          dangerouslySetInnerHTML 载体
```

| 规则             | 口径                                                                  | 证据           |
| ---------------- | --------------------------------------------------------------------- | -------------- |
| `multiple: true` | 气泡加 `maxWidth: 200px` + `whiteSpace: normal`；`width` 直接覆盖     | `:96475-96490` |
| `tipStyle`       | 合并到**定位层**（`{...H, ...xe}`），`width` / `maxWidth` 被 `delete` | `:96502-96514` |
| 触发             | `onMouseEnter` 显示 / `onMouseLeave` 隐藏（`clickOnly` 才走点击）     | `:96727`       |
| 气泡出现         | 只在可见时渲染（`ee && f("div", …)`）⇒ 我们用 `hidden` 等价控制       | `:96711`       |

**popup 里只有 3 处用它**（其余一律原生 `title`）：

| 位置                            | 文案                                                                                     | 参数                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| AI 精翻 `?`                     | `popup.aiContextToolTip`                                                                 | `width: 300`, `multiple: true`（`Gce()` `:3575949`）                                                          |
| 双语切换按钮                    | `translationModeDiffTooltip` / `SameTooltip` / `changeToOnlyTemp…` / `changeToDualTemp…` | `multiple: true`, `tipStyle:{left:-20, transform:"unset", fontSize:13, whiteSpace:"pre"}`（`:103265-103291`） |
| 功能按钮（鼠标悬停 / 划词翻译） | —                                                                                        | **不用 tooltip**，只有 `title`（`u0e()` `:98905`）                                                            |

**站点建议模式**：双语切换文案的「当前网站建议使用 X」来自 `ctx.rule.translationMode`
（合并后的站点规则，`:103232`）。出厂 814 条规则里只有 `pdf` / `mfacebook` 设它
（`translation`）⇒ 其余站点走「当前为双语对照 / 仅译文」分支。

**两条实现约束**（实测踩过）：

1. **`tipStyle.fontSize` 不改变气泡字号** —— 它作用在定位层，气泡自身 `fontSize: 12px`
   优先。原版就是这样（双语切换的 13px 实际不生效），不要「顺手修正」。
2. **纯 CSS 绝对定位会把气泡压成 min-content** —— 包含块是触发按钮自身（模式按钮仅
   36px 宽）⇒ 逐字换行（实测 52×282px）。原版靠漂浮库 `Xf({autoAdjust})` 按整个 popup
   的可用宽度摆放；我们用定位层 `width: max-content` 断开收缩，宽度仍受气泡
   `max-width` 约束。⚠️ 不要给触发按钮再设 `title`，会叠加出第二个原生提示框。

**回归守卫**：`tests/entry/popup-tooltip.test.ts`（12 条）。

### 12.4.0 扫描时隐藏的元素：**变可见后重新处理**（2026-11-21 按原版源码补齐）

> 用户主诉：「滚到新视口后，新版不翻译 / 无圈圈；原版正常。」
> 真机现象在真实页面 fixture 上复现：滚动后**原版 +7 段、本项目 +0 段**。

**原版链路**（`~/translator-agent-original-plugin/content_main.js` 逐字取证；
⚠️ 该家目录 v1.34.4 副本已于 2026-12-11（F-353）删除，下面的偏移是**当时的 v1.34.4
坐标**，保留供可追溯；旧基线的等价实现见 ALIGNMENT 对应条目）：

| 原版函数          | 偏移     | 作用                                                                                        |
| ----------------- | -------- | ------------------------------------------------------------------------------------------- |
| `onIgnoreElement` | @2312480 | 扫描命中隐藏 ⇒ 登记 `ignoredElements` + 挂 `ResizeObserver` + 挂 `style`/`class` 属性观察器 |
| `GQe()`           | @2371281 | `ResizeObserver`：尺寸变化 ⇒ 重新检查                                                       |
| `qQe()`           | @2371425 | 属性观察（`style`/`class`，元素 + 最多 2 层祖先 `WQe()` @2371966）                          |
| `bge()`           | @2372000 | 重新检查：**不再隐藏 ⇒ 重新处理**（`jp()` @2313214，以该元素为根重扫并翻译）                |

**本项目实现**：`src/content/ignored-elements.ts`（逐字复刻上述观察器）

- `scanner.ts` 的 `onIgnoreElement` 回调 + `index.ts` 的登记与重新处理。

⚠️ **两个必须遵守的口径**（实测踩过，见 ALIGNMENT F-058）：

1. **「变可见」的判据不能用 `opacity === "0"`**：页面给滚动渐显区块加 `.in` 类的
   **那一刻**，计算样式仍是 `opacity: "0"`（CSS 过渡下一帧才开始）⇒
   严格判据会永远判成「仍隐藏」。
   ⇒ 「**class/style 变化后**」用**宽松判据**（`display !== "none"` 且 rect 非 0×0）；
   「视口 / 尺寸变化」仍用严格判据。
   ⚠️ 宽松判据**不造成多译**：只有**页面自己改过 class/style** 的元素走这条路；
   维基的 `.vector-dropdown-content`（`opacity: 0` 的下拉菜单）页面从不改它。
2. **隐藏元素整棵子树都跳过**（原版 `F(j)` 的 TreeWalker `FILTER_REJECT` 语义）：
   不能改成「只跳过隐藏元素自身、继续走子元素」—— 那会把维基下拉菜单里的
   「Donate / Create account / Log in」也收进来 ⇒ **多译**。

### 12.4.1 段落扫描的四条口径（2026-10-29 按抓包 + 原版代码校正）

> 这四条此前都实现错了，实测让「漏译 / 多译 / 落点差异」三个指标全部超标。
> 证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`、
> `recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js`。

#### (1) 段落门槛是 `F0`，不是「长度 + 词数」

```js
// mK_2.js:11568
export function F0(e, t, n) {
  // e = 文本, t = minTextCount, n = minWordCount
  if (!e) return false
  let r = e.trim()
  return (!Nee(r) && r.length >= n) || r.length >= t
}
```

`Nee` = 全部字符 ≤ 127（纯 ASCII）。即：

- **ASCII 文本只看长度**（`paragraphMinTextCount`）；
- **含非 ASCII 字符**的文本才用 `paragraphMinWordCount` 当长度下限。

⚠️ 不能再额外要求「词数 ≥ minWordCount」—— 维基规则 `paragraphMinWordCount = 2`
会把 "Search" / "Donate" / "Contents" 这类**一个词的 UI 标签**全部误杀
（原版照译，实采 60+ 段）。

**门槛判的是「含占位符 token 的文本」**（2026-10-30 修正）：
原版的门槛在 `s2()`（entry.js:24062）里判，参数是 `t1()` 拼出来的文本 ——
**含 `{0}` 这类 token**（`$d()` mK_2.js:10919 → `F0(text.trim())`）：

| 段落                      | 纯文本                   | 含 token 的文本         | 原版                                                    |
| ------------------------- | ------------------------ | ----------------------- | ------------------------------------------------------- |
| 维基信息框的「PHP」单元格 | `PHP`（3 字符 < 门槛 4） | `PHP  {0}`（8 字符 ✅） | **照译**（抓包实测有 `<span><span>PHP</span></span>…`） |

因此门槛判定**不在扫描器里做**（扫描期还不知道服务的 `placeholderDelimiters`），
改在内容脚本里、**构造完富文本之后**判（`src/content/index.ts`）。

#### (2) 整页翻译时**清空白名单与排除项**

```js
// entry.js:19090
if (e.state.translationArea === 'body') {
  selectors = [] // ← 白名单清空
  o = [] // ← excludeSelectors 清空
  excludeSelectorsRegexes = {}
}
```

原版「整页翻译」时页头 / 页脚 / 导航**都照译**
（`additionalExcludeSelectors` 与 `excludeTags` 仍生效）。
本项目新增 `translationArea` 承载这个口径。

> ✅ **回到原版 1.36.5 扫描口径（2026-12-18 · ALIGNMENT D-229，取代 D-184/D-185 的
> 独立 chrome 通道）**：
>
> - `main` 口径：只应用 `initialSelectorGlobalAttributes`（原版 `DQe` / `GEt`），
>   `header` / `nav:last-of-type` / `footer:last-of-type` 打 `default-translate="no"`
>   ⇒ 顶部菜单栏与动态下拉保持站点原样，**不强制替换成仅译文**（openai.com 实测
>   顶栏导航在双语/仅译文两种模式下布局均正常）；
> - `body` 口径：不额外排除 `header` / `nav`，也不手工打 `default-translate="no"`，
>   页头 / 导航与正文一样走普通主扫描与动态重扫，由当前 `translationMode` 决定
>   双语 wrapper 或仅译文 in-place 渲染；
> - 已**删除**独立通道 `translateSiteChrome()`（旧实现无论模式都替换文本节点，
>   并把 OpenAI 顶栏加宽/替换后触发站点导航折叠）；页脚在整页口径仍照译。

> ✅ **出厂默认值 = `"main"`**（2026-11-24，ALIGNMENT D-019 定案）。
> 原版默认状态：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71`
> → `translationArea: "main"`（出厂 `default_config.content.json` 里没有这个字段，
> 运行时默认值就来自这行覆盖）；popup 的「翻译全部」开关同语义
> （`popup.js:93736-93751` `translationArea: he ? "body" : "main"` ⇒ 默认**不勾选**）。
> **popup More 抽屉联动（v0.0.468 · D-228；v0.0.489 F-370 订正）**：勾选「强制翻译所有内容」时
> 先 `config:set` 把 `translationArea` 持久化为 `"body"`，再补发 `translate:page`（`area: "body"`）
> 让改动即时生效（`popup` `drawerPatch` / 原版 `popup.js:102560-102590`）；
> 主按钮不携带 `area`、也不改写 `translationArea`（F-370）。此时 `preTranslateLimiter` 不参与扫描，
> 「直接翻译网页侧边导航」开关在该口径下无效 ⇒ 该行置灰禁用并加 `aria-disabled`；取消后恢复可用。
> **对比采集不依赖默认值**：`tests/comparison/collect.ts` 两侧都跑**整页**命令 ——
> 原版侧发 SW 指令 `translateTheWholePage`（原版 `yH()` @4229848 显式
> `Kt(Un(),{translationArea:"body"})`），我们侧显式带 `area: 'body'`。

#### (3) 隐藏元素与「又扁又窄」的元素不译

```js
// entry.js:16712 —— display:none / opacity:0 整块跳过
function CN(e) {
  return e.display === 'none' || e.opacity === '0'
}
// entry.js:16687 —— 宽或高 < 4px 且另一维 > 0
function pce(width, height) {
  return (width > 0 && height < 4) || (height > 0 && width < 4)
}
```

维基的 `.mw-jump-link`（"Jump to content"）是 1×1 的绝对定位元素 → 原版不译。

#### (4) 空白文本节点只有两种进段落

```js
// entry.js:17386 —— 普通空白直接 FILTER_REJECT
if (!z) {
  if (/^(&nbsp;)+$/.test(...) || p.isPreWhitespace || /^\u00A0+$/.test(...)) return FILTER_ACCEPT;
  return FILTER_REJECT;
}
```

若把普通空白也算进段落，段落的公共祖先会被撑大
（实测：`<li><a>Donate</a></li>` 的落点会从 `<a>` 变成 `<li>`）。

#### (5) 排除项与「保留原文」的优先关系（2026-10-30 修正 · 2026-11-03 补齐实现）

```js
// entry.js:522454 —— M9()
if (Sr(e, t.excludeSelectors || [])) {
  if (Sr(e, t.selectors || [])) return false // 命中白名单 → 不排除
  return !Sr(e, t.stayOriginalSelectors || []) // 命中「保留原文」→ 不排除
}
return false
```

命中排除项时，**「保留原文」的元素仍然不排除** ——
原版的 `stayOriginalSelectors` = `stayOriginalTags`（当选择器用）

- 站点规则的 `stayOriginalSelectors` + `additionalStayOriginalSelectors`
  （组装点 `entry.js:596039`：`stayOriginalTags ∪ stayOriginalSelectors ∪ additionalStayOriginalSelectors`）。

> ⚠️ **原版把 `excludeTags` 也折进 `excludeSelectors`**（`entry.js:595565`），
> 所以「排除标签」也要走 `M9()` 的判定顺序 —— 命中「保留原文」就**不排除**。
> `<kbd>` 正好两边都有（`excludeTags` 有 `KBD`，
> `generalRule.additionalStayOriginalSelectors` 有 `kbd`）→ 原版把它当**占位符**
> （译后还原），而不是整棵跳过。
> **2026-11-03 之前我们没实现 `additionalStayOriginalSelectors`、排除标签也没让位
> 「保留原文」→ `<kbd>` 的文字被丢掉**（译文里「按住 键的同时按下 键」），
> 见 ALIGNMENT F-011。

实测（python 文档站）：`<code class="docutils literal notranslate">`
同时命中 `additionalExcludeSelectors` 的 `.notranslate`
与 `stayOriginalTags` 的 `code` → 原版把它变成占位符
（抓包：`the operators @0# , @1# …`），我们此前整块丢掉（代码文字也没了）。

#### (6) 仅译文模式 in-place 的源节点口径

原版的 in-place 映射（`ode()`，`entry.js:19768`）用 `nde(root, ctx, true)`
收集源文本节点：**跳过空白文本节点**、剔除尾部噪声节点
（`bqe()`：全空白 / 全 `&nbsp;` / 连续三个以上的省略号类标点）。

扫描器收集的节点集合里**含空白文本节点**（它们决定落点），
但 in-place 配对必须只用**有内容的**那些 ——
否则源节点数比目标多 → `Cqe()`（`entry.js:19673`）判「node count mismatch」
→ in-place 全部退路（按原版 `os()` 摘除原文 rootNodes + 插入译文元素）。

### 12.5 装饰的施加位置

**装饰在 wrapper 层**（`classList` 里的主题类），**不在 inner 层**：

```css
/* 双语模式下块级译文的间距 */
[imt-state='dual'] .immersive-translate-target-translation-block-wrapper {
  margin: var(--immersive-translate-translation-spacing, 8px) 0 8px !important;
  display: inline-block;
}
/* 仅译文模式下块级译文无间距 */
[imt-state='translation'] .immersive-translate-target-translation-block-wrapper {
  margin: 0 !important;
}
/* 行数截断解锁 */
[data-imt-translation-only='1'].immersive-translate-target-inner {
  /* ... */
}
```

**间距变量**：`--immersive-translate-translation-spacing`，
由 `translationThemePatterns[theme].spacingScale` 计算：
`spacing = 8 × clamp(spacingScale, 0.5, 10)`（`chunk_MN.js` 的 `Ice`）。

### 12.6 仅译文模式下原文如何隐藏

**不是 `display: none`**——原版通过 CSS 属性选择器实现：

```css
[imt-state='translation'] .immersive-translate-target-wrapper > br {
  display: none;
}
[imt-state='translation'] .immersive-translate-target-translation-block-wrapper {
  margin: 0 !important;
}
```

**状态属性 `imt-state`** 挂在 **`<html>`** 上（`"dual"` / `"translation"`）。
原文隐藏由主题样式 + `data-imt-translation-only="1"` 组合实现。

> **实现口径**：`<html>` 上设置 `imt-state`；`imt-trans-position` 设 `before`/`after`。
> 原文隐藏的具体 CSS 需在实现阶段从原版 `styles/inject.css` 逐条移植
> （该文件是原版产物，**只作行为参考，不整份搬运**）。

### 12.7 状态与数据属性全表

| 属性                                                | 值                     | 挂载位置 | 含义               |
| --------------------------------------------------- | ---------------------- | -------- | ------------------ |
| `imt-state`                                         | `dual` / `translation` | `<html>` | 翻译模式           |
| `imt-trans-position`                                | `before` / `after`     | `<html>` | 译文位置           |
| `data-imt-translation-only`                         | `1`                    | 元素     | 仅在仅译文模式显示 |
| `data-imt-clamp-unlocked`                           | —                      | 元素     | 行数截断已解锁     |
| `data-imt-clamp-unlocked-backup`                    | —                      | 元素     | 解锁前原值         |
| `data-immersive-translate-paragraph`                | —                      | 段落     | 段落标记           |
| `data-immersive-translate-walked`                   | —                      | 元素     | 已遍历             |
| `data-immersive-translate-translation-element-mark` | `1`                    | 译文容器 | 翻译元素标记       |
| `data-immersive-translate-loading-id`               | —                      | 段落     | 加载中             |
| `data-immersive-translate-error-id`                 | —                      | 段落     | 错误               |
| `data-immersive-translate-atomic-block-mark`        | —                      | 元素     | 原子块             |
| `data-immersive-translate-exclude-mark`             | —                      | 元素     | 排除               |
| `data-immersive-translate-stay-original-mark`       | —                      | 元素     | 保留原文           |
| `data-immersive-translate-pre-whitespace-mark`      | —                      | 元素     | 前导空白           |
| `data-immersive-translate-inline-mark`              | —                      | 元素     | 行内标记           |
| `data-immersive-translate-block-mark`               | —                      | 元素     | 块级标记           |

### 12.8 仅译文模式的 in-place mapping

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`
（`ode()` 19768、`Cqe()` 19673、`Sqe()` 19660、`zN()` 19641、`ide()` 19589、
`nde()` 19590、`Tqe()` 19551、`tde()` 19543、`Z3()` 19890、`wqe()` 19859）

**原版行为**：仅译文模式下**不插入译文元素**，而是把译文**写回原文的文本节点**
（`source.nodeValue = Tqe(原文, 译文)`），随后删掉自己的 wrapper。
原文位置因此直接显示译文 —— 页面上不会出现「原文 + 译文」两份。

**配对算法**（`Cqe()`）：

1. 源文本节点数与译文文本节点数**必须相等**，否则整体放弃 in-place；
2. 先按**结构键**配对：键 = 父元素签名（tag/role/href/type/aria-label/title）
   - 父元素在祖父里的序号 + 该文本节点在父元素里的文本序号
     —— 这样原文的第 2 个 `<b>` 会对上译文的第 2 个 `<b>`；
3. 剩余的目标节点按顺序吃掉剩余的源节点；
4. **长度方向自检**：若「原文长度差」与「译文长度差」符号相反，
   判定配错位，拒绝 in-place。

**合并规则**（`Tqe()`）：原文有换行而译文没有换行时，
译文替换**第一行**，其余行清空（换行符保留）—— 行数结构不变。

**例外**（`tde()` + `ide()`）：链接（`<a href>`）里以 `@` 开头的文本，
若译文不以 `@` 开头，则**保留原文**（社交平台 @提及不应被翻译）。

**失败时的退路**（原版 `rO()` @2316519 / `PWe['original->translation']`
@21992 / `os()` @22883）：`rO()` 返回 `false` 时**不改动 DOM**，
由上层 `o1()` 插入译文 wrapper、`os(rootNodes)` 把原文 rootNodes
**从 DOM 摘除**（`parentNode.removeChild`）；切回双语/原文时由 `nO()`
@21940 插回。**不是**「清空原文文本节点」——留下空壳元素会让采集器
按内容块把空壳计入可见文本。`os()` 成功路径只删自己的 wrapper
（`os(targetNodes)`），两条路径不可混用。

**译文 wrapper 的标签形态**：原版 `Lce()` @2247950 / `LN()` @2256833
把译文包进 `<font>`（行内容器）。翻译引擎会把原文的 `<h2 id=…>` 结构
随译文一起返回，若原样插入 `<font>`，页面上会多出 H1-H6 内容块；
实测原版仅译文模式的 `visible` 里 0 个 FONT 块 ⇒ 这些标题标签在
wrapper 内不应成为独立内容块。本项目在失败退路里用
`unwrapTranslationHeadings()` 把 H1-H6 解包成行内 `<span>`，
译文文本一字不少，DOM 形态与原版一致。

**还原**（`Z3()`）：切回双语/原文模式时还原被改写的文本节点
（仅当节点当前内容仍等于写入的译文时才还原）。

**装饰**（`wqe()`）：in-place 模式下译文没有自己的元素，
主题类与 `data-imt-translation-only="1"` 落在**公共祖先容器**上。

**本项目实现**：`src/content/in-place.ts`（逐条对齐上述函数）、
`src/content/index.ts` 的 `renderParagraph()` / `switchMode()`。

**源节点的收集口径**（原版 `nde()`，2026-10-30 修正；**2026-11-12 续再修 F-033**）：
段落里**所有**有内容的文本节点 —— **含「保留原文」元素内部的** ——
按文档顺序；空白节点跳过，尾部噪声节点剔除。
我们扫描时把「保留原文」元素的文字排除在 `paragraph.nodes` 之外
（它们变成变量部件），因此不能只按 `paragraph.parts` 重建：维基 editsection
那种纯行内包装文本（`[` `]` 括号）根本不在 `parts` 里，只用 `parts` 会让源节点数
系统性偏少 ⇒ `node count mismatch` ⇒ 降级 classic replacement ⇒ 标题被解包成 span。
**现行实现** `collectSourceTextNodes(parts, container)`：先像 `collectRootNodes`
那样从 `parts` 反推 **container 的直接子节点**当 rootNodes，再对每棵 root 子树
递归遍历真实 DOM（`collectTextNodesInto`）收进 `parts` 没列出的行内包装文本，
最后统一做尾部噪声剔除；与摘除路径同源、root 互为同级子节点不会重复计数
（见 §12.4(6)、F-033）。

⚠️ **已知差距**（ALIGNMENT D-018）：译文侧我们还原标签时没有保留
「代码元素前后文字的分段」→ 译文的文本节点数常比原文少 1～2 个
→ in-place 退路率高于原版（实测 python 文档站：我们 113 个译文元素
vs 原版 15 个）。

⚠️ **2026-11-12 更正**：旧结论「可见文本一致，仅 DOM 形态不同」**不成立**。
失败退路的 DOM 形态会直接改变采集口径：旧实现清空原文文本节点后留下
空壳 H2/H3/H4，被采集器按内容块计入可见文本 ⇒ Edge P4-C4 曾稳定多译 31 段，
译文 HTML 自带的 `<h2>` 又在 `<font>` wrapper 里多出 4 个标题块 ⇒ 合计 35 段。
按原版 `os()` / `LN()` 修正（摘除 rootNodes + 标题解包）后，再叠加 F-033
的 `collectSourceTextNodes(parts, container)` 遍历真实 root 子树修复，
**P4-C3 ✅ 全 0、P4-C4 多译 35 → 4**。

🔴 **2026-11-13 最终复核（覆盖上一段尾部定性）**：剩余 4 段**不是**「我方译了、
原版未译」——双语 C2 取证证明这四个标题两侧都译了（仅措辞不同）。真因是
**原版侧采集态波动**（F-034）：原版 Edge 仅译文×Bing 随机进入 classic-replacement
降级态，把 32 个标题元素从 DOM 摘掉（P4 可见块 1110 → 1076~1078、标题 37 → 3~5、
wrapper 140 → 418~436），违反 §8.1「两侧 DOM 不变」⇒ 该组数字不可比。
可比态下 **P4-C4 四维度全 0 ⇒ 32/32 达标**。`run.ts::runCombo()` 已加对称的
「结构可比性重采门」（`structurallyDeviantSide()`，双侧可见块数必须相等，不等则
重采块数少的一侧，最多 2 次），`npm run verify:snapshot` 复核落盘数据；
**阈值 / 归一化 / 比较器均未改（F-029）**。详见 `SPEC.md` §8 / §A.4、
`docs/process/HANDOFF.md` 顶部指针与 `CHANGELOG.md` 补充五。

### 12.9 首屏优先与首字下沉

#### 12.9.1 首屏优先（**2026-10-29 按抓包实测更正**）

**证据**：`recovery-v1.34.4-unpack/original-default-config.json` →
`immediateTranslationScrollLimitScreens` = **1**、`immediateTranslationTextCount` = 4999、
`generalRule.visibleObserverScreens` = **`[0, 0, 2, 0]`**（视口下方 2 屏算「可见」）；
原版 `joe()`（`mK_2.js:20843`）；
抓包实测（`tools/capture-original-network.mjs`，300 段长页面）：
原版首轮只发 **79 段**（视口 + 2 屏），其余随滚动补齐。

**原版行为**：靠 IntersectionObserver（rootMargin = 视口下方 2 屏）
**增量**翻译：初始只译可见段落，滚动进入视口时再译；
每一轮里的段落是 **DOM 顺序**。

**本项目实现**（原为「整页一次性 + 按视口重排」，已撤销）：
`src/content/index.ts` 的 IntersectionObserver 增量翻译
（rootMargin `0px 0px 200% 0px`，同 `visibleObserverScreens`），
每轮按 §2.7.1 切批发送。

> **为什么撤销「按视口重排」**：原版**不重排** —— 抓包显示请求里的段落就是
> DOM 顺序；重排会让双方发给引擎的段落集合不同，措辞指标直接失真。
> 旧的 `src/content/viewport.ts` 已删除。

**观察目标的选择（2026-10-30 修正）**：IntersectionObserver 的目标若是
**零面积**元素（`<option>` 的 rect 是 0×0），永远不参与相交判定 →
那段永远不译。

因此观察目标取「**容器没有面积时向上最多找 3 层第一个有面积的祖先**」
（`observationTarget()`，`src/content/index.ts`）。
修后对比矩阵 P1 的漏译 **18.6% → 0.8%**（ALIGNMENT F-008）。
⚠️ 3 层上限不能放宽：MDN 折叠侧边栏整条链都是 0×0，一路往上会找到
页面主容器 → 几十个链接被一起译（实测多译 94 段）。

**⚠️ 2026-11-06 补正（F-024，据本机 `content_main.js`）**：上面旧写的
「原版按容器分组遍历，`<select>` 有面积 → 其中的 `<option>` 一并译」
**不是原版机制**。原版靠 `generalRule.skipIgnoreSelectors =
["select","option"]` 在**两处**豁免：

```js
// xce() @2235294 —— 隐藏判定豁免
o && CN(o) && !Sr(i, t.skipIgnoreSelectors) ? (r?.(i), !0) : !1

// 段落入队 @2337007 —— 命中就跳过视口观察器，立即翻译
if (Sr(h.commonAncestorContainer, c.skipIgnoreSelectors))
  return t2(e,t,r,o), h;               // 直接渲染
... e.paragraphVisibleObserver?.observe(s)   // 否则进观察器
```

`3 层祖先查找`救不了**隐藏容器里的** `<select>`：
`div.mobile-nav {display:none}` 时 `<select>` 自身 rect 也是 0×0，
向上 3 层全是 0×0 ⇒ 观察器永不触发。python 文档站 9 个 `<select>`
里 3 个属于这一组（取证 `tools/probe-select-options.mjs`）。

⇒ 本项目补齐三处（见 ALIGNMENT F-024）：
① `scanParagraphs()` 在隐藏容器里只放行 `<select>` 子树
（`walkedHiddenSelects` 去重，其它隐藏内容仍整块跳过）；
② `generalRuleSchema` 新增 `skipIgnoreSelectors` 字段，默认值取原版；
③ `src/content/index.ts` 抽出 `enqueueParagraph()`，命中该选择器的
段落**不等 IntersectionObserver、立即入队**。
实采 P1-C1 漏译 **12.8% / 14.6% → 1.9%**、P1-C2 **12.9% → 0%**。

#### 12.9.2 首字下沉

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:17305`

```js
if (
  Y &&
  filterRule.paragraphFirstLetterFontSize > 0 &&
  G.childNodes.length == 1 &&
  G.childNodes[0].nodeType === Node.TEXT_NODE &&
  G.innerText?.length == 1 &&
  G?.immersiveTranslateComputedStyle?.fontSize >= `${filterRule.paragraphFirstLetterFontSize}px`
) {
  Y = false // 首字下沉的大字母不算独立块
}
```

**规则**：字号 ≥ `paragraphFirstLetterFontSize`（默认 **35**）、
且**只有一个单字符文本节点**的块级元素**不算独立块**，
该字母并入父元素的段落范围。

**本项目实现**：`src/content/scanner.ts` 的 `isDropCapLetter()` +
`findBlockScope()`（命中时向上取父元素作为段落范围）。

### 12.10 富文本占位符

**证据**：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`
（`Rce()` 18046、`t1()` 17890、`jre()` mK_2.js:18773）、
`recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js`（`Fre()` 18663、`Ure()` 18683）；
`recovery-v1.34.4-unpack/original-default-config.json` → 各服务的
`placeholderDelimiters` / `richTag` / `richIdName` / `enableRichTranslate`。

**原版行为**：段落里命中「保留原文」的元素（`stayOriginalSelectors`
= `stayOriginalTags`（CODE / IMG / SUP / SUB / math…）+ 用户选择器，
见 `entry.js:19126`）被换成 **token**，随文本发给引擎；
译文回来后 token 被**原地还原**成原元素 —— 于是译文里保留着
行内代码 / 公式 / 图片的位置与内容。

**token 形态**（`Rce()`）：

| 服务            | `placeholderDelimiters`      | token             |
| --------------- | ---------------------------- | ----------------- |
| Google / OpenAI | `["{", "}"]`                 | `{0}`             |
| Bing            | `["<code>", "</code>", "b"]` | `<b0></b0>`       |
| DeepL           | `["{{", "}}", "b"]`          | `<b0></b0>`       |
| Claude          | `["{{", "}}", "code"]`       | `<code0></code0>` |

**本项目实现**：

- `src/content/scanner.ts`：扫描期把「保留原文」的**行内**元素收进
  `Paragraph.parts`（块级的仍整块跳过）；
- `src/content/rich-text.ts`：`buildRichText()` 生成 token 文本 +
  变量表，`restoreRichVariables()` 还原；
- `src/content/index.ts`：翻译批次用 token 文本发给引擎，回来后还原。

**有意缩减**（登记在 `docs/process/ALIGNMENT-ORIGINAL.md`）：
原版有「文本形态」与「HTML 形态」两条通路，
本项目只实现**文本形态**（HTML 形态需要改写各引擎的请求协议）。

### 12.11 不产生译文元素的两种情形

**证据**：

- 段落级过滤：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:23181`
  （`noTranslateRegexp: ctx.rule.noTranslateRegexp`）、
  判定函数 `mK_2.js:10919`（`$d`）
- 「译文与原文相同则丢弃」：本地夹具探针实测
  （`tests/comparison/fixtures/capture.ts` 对原插件 v1.34.4 实采）

| 情形                     | 判定   | 结果                         |
| ------------------------ | ------ | ---------------------------- |
| 命中 `noTranslateRegexp` | 段落级 | **不成段**，不产生译文元素   |
| 引擎返回的译文与原文相同 | 渲染级 | **丢弃译文**，不产生译文元素 |

**命中 `noTranslateRegexp` 的段落**（原版内置 9 条）：
`^\d+.+ago$`、`^\d+\s+MIN\s+READ$`、零宽字符、孤立代理对、
`^[a-zA-Z]{1}$`、`^[ •↓ · ]$`、`<img id=0>`、`<canvas id=0>`、`•••`。

**「译文与原文相同」**（实测：原文 `GitHub` / `Python 3` / `北京` /
`JavaScript` / `ABCD` / `123` / 一个超长单词 → 引擎原样返回 → 原版不产生译文元素）。
这条同时是对比测试「**回声**」指标（我方译文 == 原文）的来源 ——
原版没有回声，我们曾经有。

**本项目实现**：

- `src/content/scanner.ts`：扫描后按 `noTranslateRegexp` 过滤段落；
- `src/content/index.ts`：译文与原文（trim 后）相同则跳过渲染。

---

## 13. 快捷键与命令

**证据**：原版 `manifest.json` → `commands`（21 条，v1.36.5）。

### 13.1 保留的命令（**7 条** · v0.0.434 · F-356）

| 命令 ID                                  | 动作                 | 快捷键          | 原版                                                                  |
| ---------------------------------------- | -------------------- | --------------- | --------------------------------------------------------------------- |
| `toggleTranslatePage`                    | 翻译整页             | `Alt+Shift+A`   | `Alt+A` ⚠️ 同键 → 换键让出（2026-12-18 按用户要求改回 `Alt+Shift+A`） |
| `toggleTranslateTheWholePage`            | 翻译整页（另一入口） | `Alt+Shift+W`   | `Alt+W` ⚠️ 同键 → 让出                                                |
| `toggleOnlyTransation`                   | 切换「仅译文」模式   | —（页面内录制） | 原版未绑定                                                            |
| `toggleTranslateToThePageEndImmediately` | 立即翻译到页尾       | —（页面内录制） | 原版未绑定                                                            |
| `toggleTranslateTheMainPage`             | 翻译主框架内容       | —（页面内录制） | 原版未绑定                                                            |
| `toggleTranslationMask`                  | 切换翻译蒙层         | —（页面内录制） | 原版未绑定                                                            |
| `toggleMouseHoverTranslateDirectly`      | 临时开关悬停直译     | —（页面内录制） | 原版未绑定                                                            |

> **⚠️ 2026-12-12（F-356）：`translateInputBox` 已从本表移除** ——
> 输入框翻译属 SPEC §3.2 明确排除项。v0.0.125 曾把它补进来，理由是
> 「快捷键页按原版渲染 3 组 9 行，每行都要有对应的 command 名」；
> 但 **v0.0.434（F-356）把那一行本身删掉了**（background 分支只
> `console.warn` 后 `return` ⇒ 原先是可聚焦可点击但永不生效的**假控件**，
> 与 F-253 的 `toggleVideoSubtitlePreTranslation` 同型）⇒
> command 名连同 manifest 条目、搜索条目、死映射一并清除。
> ⇒ **保留命令由 8 条降为 7 条**（`audit:ui-controls` 维度 B 实测
> 「HTML 引用 7 个 / manifest 共 7 条 command」）。

### 13.1.0 命令分发的**白名单**语义（v0.0.434 · F-356；v1.36.5 对齐 · D-212/D-214/D-215）

`chrome.commands.onCommand` 的兜底分支**不是**「未处理 ⇒ 翻译整页」，
而是**白名单**：只有 `SHORTCUT_COMMANDS`（与 manifest 的 7 条 command 一致）会被派发，
其余一律拒绝。通过白名单的命令统一转发给内容脚本执行
（原版 `VM(command)` 语义）：

> ⚠️ **2026-12-17（D-212/D-215）**：此前 4 条整页类命令在后台统一走
> `handleMessage({type:'translate:page'})` ⇒ 已翻译页面再按一次只会重译，
> **永远无法「再按一次还原原文」**（原版 `W$e` / `nXe` / `X$e` / `rXe` 都是 toggle）。
> 现改为后台通过白名单后 `ensureContentScript` + `chrome.tabs.sendMessage(tabId, {type:'shortcut:command', payload:{command}})`，
> 由内容脚本 `runShortcutCommand()` 按页面当前状态分发。**不带 `{frameId:0}`**：原版
> `gO()` → `Ee("content", {method,data})` 的 target 没有 `topFrame:true`（`BE()` 得
> `targetTopFrame:false`），`dispatchMessage()` 的 `s = i ? {frameId:0} : void 0` 落到
> `undefined` ⇒ `tabs.sendMessage(tabId, msg, undefined)` **广播所有帧**（与 `translate:start`
> 同口径；D-214 曾误判为只发主帧，D-215 已按源码调用链纠正并改回广播）。页面内录制键的
> keydown 命中同样经 `shortcut:recorded` 广播所有帧：

| 命令                                     | 内容脚本语义（v1.36.5 原版）                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `toggleTranslatePage`                    | 未翻译 ⇒ 翻译当前范围；已翻译 ⇒ 还原原文                                                                |
| `toggleTranslateTheWholePage`            | 未翻译 ⇒ 按 `body` 翻译；已翻译且当前范围不是 `body` ⇒ 切到 `body` 重译；否则还原                       |
| `toggleTranslateTheMainPage`             | 同上，目标范围 `main`                                                                                   |
| `toggleTranslateToThePageEndImmediately` | 未翻译 ⇒ 写入本页 `translationStartMode: immediate` 后整页立即翻译（不登记延迟显示）；已翻译 ⇒ 还原原文 |
| `toggleOnlyTransation`                   | 翻转**本页上下文** `state.translationMode`（不写用户配置）：未译 ⇒ 按新模式翻译；已译 ⇒ 切模式          |
| `toggleTranslationMask`                  | 调 `toggleTranslationMask()`（未译改**本页上下文**主题重译 / 已译只改根属性）                           |
| `toggleMouseHoverTranslateDirectly`      | 调 `toggleDirectOnHover()`                                                                              |

**本页上下文覆盖（D-213，2026-12-17）**：原版快捷键命令走 `dn(br(), overrides)`，
只更新「当前页上下文 `Ze().state`」，**不写回用户配置**（刷新页面即恢复配置值）。
本项目用 `state.pageTranslationAreaOverride` / `pageTranslationMode` /
`pageTranslationTheme` 三个字段表示，`effectiveTranslationArea()` /
`effectiveTranslationMode()` / `effectiveTranslationTheme()` 优先返回它们
（优先级等同原版 `state` 覆盖，高于网址/语言规则）；`state.translationArea`
仍记录**当前翻译会话**实际使用的范围（`translatePage()` 开头写入），作为
`toggleTranslateTheWholePage` / `toggleTranslateTheMainPage` 的「当前范围是否
已是目标范围」判定依据。`mode:changed`（popup 改配置）会清掉本页模式覆盖。
`toggleTranslatePage` 按原版 `W$e` 做 100ms 防抖（`G$e`）。
页面内录制快捷键（`RECORDED_SHORTCUT_COMMANDS` 6 条）的 keydown 命中后发给 background
`shortcut:recorded`，由 background 广播 `shortcut:command` 给所有帧（原版 `Ijt()` 的
`topFrame:true + forwardToSubFrames:true` 净效果，D-215）；可编辑控件判定走
`event.composedPath()`（原版 `kjt`），Shadow DOM 内的输入框同样会让位给快捷键（D-213）。
「立即翻译到页尾」按原版 `ise()` 写入本页上下文 `translationStartMode: "immediate"`
（`state.pageTranslationStartMode`，popup 页尾动作经 background 透传 `persistStartMode`
同样持久化，D-216）；`effectiveTranslationStartMode()` 依次取页内覆盖 → 配置顶层
`translationStartMode` → `immediateTranslationPattern` → `dynamic`，`immediate` 时
按原版 `SC()` 关闭延迟渲染登记（译文 wrapper 与 loading）并跳过视口入队，段落一次性全量入队。
内容脚本 keydown 只按 `config.shortcuts` 非空显式条目建映射，**不按 manifest 默认键跳过**
（原版 `YKe()/KKe()` 无此过滤，D-215）；命中后只 `preventDefault()` 不阻断冒泡，且不检查
`event.defaultPrevented`（原版 `Ajt()/kjt()` 只判 `isComposing`/`repeat`/可编辑路径）。

**⚠️ 为什么必须白名单**：

- 兜底分支此前是「未显式处理 ⇒ `translate:page`」
  ⇒ **任何我们没实现的命令按下去都会翻译整页**；
- F-330 只补了显式分支表，**没改兜底语义** ⇒ 删掉任一分支，
  该命令就会掉进兜底 ⇒ 真去翻译整页
  （本轮删 `translateInputBox` 分支时被单测当场抓住）；
- ⇒ 凡「默认落到某个副作用」的兜底分支都应改成**白名单**，
  否则每删一个分支就漏出一个新的「按了会做别的事」。

**⚠️ 白名单与 `public/manifest.json` 的 `commands` 必须一致** ——
由 `tests/entry/background-entry.test.ts` 的
「manifest 的每条 command 都被正确派发（白名单不与 manifest 漂移）」一例钉死
（读 manifest 的 `commands` 逐条派发并断言收到对应 `shortcut:command`）：
少一条 ⇒ 该命令按下去没反应；多一条 ⇒ 某个未实现的命令会落到未知分支。

**验证**：`tools/verify-shortcuts-page.mjs`（真机加载 `dist/` 到 Edge）——
读出 3 个分组的标题 / 说明 / 行清单，断言输入框行已删、两条说明已收窄、
卡标题仍是原版字面、可见面板只有 `shortcuts`。

### 13.1.1 `toggleTranslationMask`（切换译文蒙层）—— 两条路径（v0.0.432 · F-354）

原版实现：`eI()`（`content_main.js` @4539567），由 content 暴露给 background
（`v4e({... toggleTranslationMask: eI ...})` @4562894）⇒ **页面上下文才有 DOM**，
故本项目也由 background **转发**给 content 执行。

**按页面状态分两条路径**（缺一条 = 行为只对一半）：

| 页面状态             | 原版（v1.36.5）                                                    | 副作用           | 本项目                                                                         |
| :------------------- | :----------------------------------------------------------------- | :--------------- | :----------------------------------------------------------------------------- |
| `Original`（未译）   | 改**本页上下文** `state.translationTheme` ⇒ **重译整页**（不落盘） | 仅重新请求翻译   | 写 `state.pageTranslationTheme`（本页覆盖）⇒ `translatePageSafe()`（不写配置） |
| `Translated`（已译） | **不动配置**，直接改根元素 dataset                                 | 仅 DOM，立即生效 | 写 `body.dataset[immersiveTranslateRootTranslationTheme]`                      |

- **目标主题 `n`**：`opacity` ⇒ `opacity`；否则 ⇒ `mask`。
- **写入值**：当前开着就写 `none`、当前关着就写 `n`（每次写前重读该 frame 的当前值）。
- **dataset 键** = `immersiveTranslateRootTranslationTheme`（原版 `Lp = \`${Ue}RootTranslationTheme\``）
⇒ 浏览器映射成属性名 **`data-immersive-translate-root-translation-theme`** ⇒
命中 `inject.css`里那 6 条根属性规则（F-309 已搬齐，此前是死规则）。
⚠️ **不能只写`RootTranslationTheme`** ⇒ 会映射成 `data--root-translation-theme`
  （多一个连字符）⇒ 一条规则都命中不了。
- **同源 iframe**：原版 `ls()` + `d1()`（同源 + 有 `contentDocument.body`）逐 frame 写。
- **状态判据**：原版 `eI()` 直接读 `getPageStatus()`；本项目读
  `state.sessionActive`（`v0.0.450` / F-369，**不是**「已译段数」，见 §11.3.2）。
- 触摸手势 `touchShortcutsToggleTranslationMask`（原版 `Pdt`）与快捷键
  **调用同一个函数**（原版 `Pdt = () => { eI() }`）⇒ 本项目两条入口共用实现。
- ⚠️ 原版 `eI()` 里**没有任何会员判定** —— 此前写「属会员功能」是错的，已更正。

**验证**：

- `tools/verify-mask-toggle.mjs`（真机 computed style）——
  `mask` ⇒ `blur(5px)`、`opacity` ⇒ `opacity(0.1)`、`none` ⇒ `filter: none`。
- `tools/verify-mask-e2e.mjs`（真实扩展 + 真实浏览器 + 本地 mock 引擎，端到端）——
  未译标签页 ⇒ 改配置；已译标签页 ⇒ 写根属性。

**语义要点**：配置主题是 `mask` 时，原版的第一次按键是「**关掉**」（写 `none`）——
因为 class 规则本身已经在模糊了，根属性 `none` 正是把那条 class 规则压掉的「关」开关。

> **保留 7 条**（2026-12-12 F-356 由 8 条降为 7 条；此前 2026-12-02 由 5 条补到 8 条）：
> 「快捷键」页按原版渲染 3 组命令（D-218 起另补原版「指定翻译服务」段：配置
> `translationServiceShortcutItems` 驱动的服务直选快捷键，不新增 manifest commands，
> 页面 keydown → background `shortcut:service` 广播 → 内容脚本 `runServiceShortcut()`
> 按原版 `$$e()` 用指定服务翻译 / 同服务还原 / 换服务重译；该段标题/说明/按钮/卡片
> 来自原版 `shortcuts.services`，options 侧录制复用现有校验/冲突/尝试值链路），每行都要有对应的 command 名才能在浏览器快捷键页绑定/生效。
> **2026-12-12 的变化**：§3.2 排除项的 `translateInputBox` 行**从页面删除**
> ⇒ 它原先占位的 command 名也一并删除（保留 8 → 7）。
> 其余 15 条全部移除（属排除项），`toggleSidePanel` 不保留（本项目无 sidePanel 权限）。
>
> ⚠️ **与原版同键的两个命令要「换键」，不能同键共存**（2026-11-02 改）：
> 全局快捷键**一个键只能绑一个扩展**，同 profile 里同键会互相顶掉 ——
> 原版与我们的扩展都声明 `Alt+W` 时，原版的整页翻译快捷键失效，
> 对比矩阵采不到原版侧（按 Alt+W 是我们的响应）。
> ⇒ 我们的 `Alt+A` / `Alt+W` 改成 **`Alt+Shift+A` / `Alt+Shift+W`**
> —— 功能保留，且**两个插件可以同时装、同时用**。
> （2026-11-17 曾改为 `Alt+Shift+T`；2026-12-18 按用户要求改回 `Alt+Shift+A`；`toggleTranslateTheWholePage` 仍为 `Alt+Shift+W`。）
>
> ⚠️ **只改 `suggested_key` 不够**：Chrome 的绑定表里我们仍占着旧键，
> 必须把**命令定义本身**改名或改键后**重启 Chrome**，
> Chrome 才会重算分配（`ExtensionKeybindingRegistry` 不随扩展重载刷新）。

> ⚠️ **与原版同键的两个命令要「换键」，不能同键共存**（2026-11-02 改）：
> 全局快捷键**一个键只能绑一个扩展**，同 profile 里同键会互相顶掉 ——
> 原版与我们的扩展都声明 `Alt+W` 时，原版的整页翻译快捷键失效，
> 对比矩阵采不到原版侧（按 Alt+W 是我们的响应）。
> ⇒ 我们的 `Alt+A` / `Alt+W` 改成 **`Alt+Shift+A` / `Alt+Shift+W`**
> —— 功能保留，且**两个插件可以同时装、同时用**。
> （2026-11-17 曾改为 `Alt+Shift+T`；2026-12-18 按用户要求改回 `Alt+Shift+A`；`toggleTranslateTheWholePage` 仍为 `Alt+Shift+W`。）
>
> ⚠️ **只改 `suggested_key` 不够**：Chrome 的绑定表里我们仍占着旧键，
> 必须把**命令定义本身**改名或改键后**重启 Chrome**，
> Chrome 才会重算分配（`ExtensionKeybindingRegistry` 不随扩展重载刷新）。

### 13.2 移除的命令（逐条对照）

| 命令 ID                                                                                                                                                                                                                                          | 原版快捷键 | 移除原因                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `toggleSidePanel`                                                                                                                                                                                                                                | `Alt+S`    | Side Panel（SPEC §3.2）                                                                                                               |
| `translateInputBox`                                                                                                                                                                                                                              | `Alt+I`    | 输入框翻译（SPEC §3.2）—— ⚠️ **2026-12-12 F-356 实做移除**：manifest 条目、快捷键页的行、搜索条目、死映射一并清除（原先那行是假控件） |
| `openAiWritingModal`                                                                                                                                                                                                                             | —          | AI Write（SPEC §3.2）                                                                                                                 |
| `toggleVideoSubtitlePreTranslation`                                                                                                                                                                                                              | —          | 视频字幕（SPEC §3.2）—— ⚠️ 2026-12-12 F-356 清理残留死映射 `k-video-sub`（HTML 行早在 v0.0.274 / F-253 删除）                         |
| `translateWithBing` / `translateWithGoogle` / `translateWithClaude` / `translateWithDeepL` / `translateWithGemini` / `translateWithOpenAI` / `translateWithTransmart` / `translateWithCustom1` / `translateWithCustom2` / `translateWithCustom3` | —          | **引擎直选快捷键**：本项目由 popup 选引擎，不占快捷键（避免与浏览器冲突）                                                             |

> **⚠️ 本表此前有两处失实（2026-12-12 F-356 一并更正）**：
>
> 1. `toggleMouseHoverTranslateDirectly` **不在移除表里** —— 它**已实现**
>    （background 转发 `interactive:action` / `toggle-mouse-hover`），
>    且在 §13.1 保留表内。此前误列，属文档漂移。
> 2. `toggleTranslationMask` **不在移除表里** —— 它**已实现**
>    （v0.0.432 / F-354，两条路径：未译 ⇒ 改配置重译；已译 ⇒ 写根属性）。
>    此前本行写「我方未实现该运行时切换命令」，与 §13.1.1 的实现说明矛盾。

> **移除「引擎直选」快捷键的理由**：原版 10 条引擎快捷键会占满常用组合，
> 且引擎列表会随用户配置变化（103 个服务），静态 `commands` 无法覆盖。
> SPEC §3.1 允许「复刻时再确认保留哪些」——此处定为**不保留**。

### 13.3 快捷键分配

| 命令                                     | 快捷键        | 冲突检查                                     |
| ---------------------------------------- | ------------- | -------------------------------------------- |
| `toggleTranslatePage`                    | `Alt+Shift+A` | ⚠️ 原版同键（`Alt+A`）→ **换键让出**         |
| `toggleTranslateTheWholePage`            | `Alt+Shift+W` | ⚠️ 原版同键（`Alt+W`）→ **换键让出**         |
| `toggleOnlyTransation`                   | —             | 原版未绑定；页面内录制（`config.shortcuts`） |
| `toggleTranslateToThePageEndImmediately` | —             | 原版未绑定；页面内录制（`config.shortcuts`） |
| `toggleTranslateTheMainPage`             | —             | 无快捷键                                     |

> **改 manifest 后必须重启 Chrome**：浏览器进程的快捷键绑定表
> （`ExtensionKeybindingRegistry`）不随扩展重载刷新 —— 改了
> `suggested_key` 也要重启 Chrome 才生效。

**行为一致性**：快捷键触发的动作与 popup 按钮结果**必须等价**——
popup 的翻译走 `translate:page`、还原走 `translate:cancel`；快捷键按
`shortcut:command` 交给内容脚本 `runShortcutCommand()`，由页面状态决定翻译或还原
（原版语义，见 §13.1.0）。

**页面内录制快捷键（v1.36.5 对齐 · D-208/D-209/D-210/D-211/D-212/D-214/D-215）**：
`toggleTranslatePage` 之外的 6 条命令可在「快捷键」页点击录制器输入框直接录制/清空
（`Enter`/`Space` 未录制态也可进入录制；`Escape`/失焦取消；校验按原版 v1.36.5 `q3()`：
空串合法、仅修饰键提示「快捷键需要包含一个普通按键」、至少含一个修饰键（`Shift` 亦合法）
并要求恰好一个白名单普通按键（`A-Z`/`0-9`/`F1-F12`/符号/`Up`/`Esc`/`Space` 等功能键）、
重复修饰键/多普通键/非法键提示「请输入有效的快捷键，例如 Alt+A」；冲突检测覆盖其余命令与
manifest/浏览器实际绑定，提示「该快捷键已被其他功能使用」；校验/冲突失败时输入框保留尝试值且
状态行错误文案保留到下一次保存成功；切离/回到本页（原版 React 卸载重挂载）清空临时状态、
重读配置与浏览器实际快捷键），值保存到用户配置顶层 `shortcuts`
（规范化串，空串=清空）。内容脚本监听 document keydown 按 `config.shortcuts` 派发，
统一交给 `runShortcutCommand()`（按页面状态翻译 / 切换范围 / 还原 / 切模式），
并通过 `chrome.storage.onChanged` 热更新；background `onCommand` 按原版
`wN()/Xue()/$ue()` 判定归属：用 `chrome.commands.getAll()` 拿**浏览器实际绑定**键，再到
生效 shortcuts（配置显式覆盖优先，否则取浏览器绑定）里找同键的录制命令，命中则派发该命令；
未命中且该命令在 raw 配置里有显式 `shortcuts` 条目则忽略（交给内容 keydown）；否则按浏览器
命令本身派发；`toggleTranslatePage` 属于原版 `ho()` 浏览器托管命令，直接派发。manifest
`suggested_key` 不参与判定（D-215）。通过白名单的命令统一发 `shortcut:command` 给内容脚本
（广播所有帧，不再在后台统一 `translate:page`）。
浏览器实际快捷键读取按原版 `Ry()` 口径：`chrome.commands.getAll()` 返回的条目（含空串）
在「原生托管」或「配置无显式覆盖」时都会写回生效值 —— 用户在浏览器快捷键页清空某命令后，
输入框显示空/`—`，不再回退 manifest 出厂键（D-214）；此时录制值即使等于 manifest 默认键
也由内容脚本 keydown 响应（D-215）。内容脚本 keydown 命中后只 `preventDefault()`，不
`stopPropagation()`（原版 `Ajt()`，页面自己的 keydown 监听仍可见）。

**快捷键排查矩阵（D-215 方法更新）**：不再按单点函数/happy path 抽查，每个结论必须沿
「产出→过滤→消费」调用链串联核对（`manifest suggested_key` ≠ `getAll()` 实际绑定；
`dispatchMessage` 的 `i` 是 `targetTopFrame` 而非 `forwardToSubFrames`），并用组合矩阵覆盖：
触发源 `onCommand / content keydown` × 7 条命令 × 浏览器绑定 `manifest 默认 / 改绑 / 清空`
× 配置覆盖 `无 / 等于默认 / 自定义 / 空串` × 页面状态 `Original / Translated / Error /
范围 body-main / 模式 dual-translation / 主题` × 帧 `top / iframe` × 事件 `repeat /
composing / 可编辑（含 Shadow DOM）/ 修饰键规范化 / 100ms 防抖`；每格先落单测
（`tests/entry/content-shortcut-commands.test.ts`、`tests/entry/background-entry.test.ts`）
再上真机探针，headless 不能触发的浏览器命令路径以原版源码调用链裁决。
「按住按键翻译」下拉按原版 v1.36.5 固定 6 项（`Ctrl`/`Shift`/`Alt`/`长按鼠标左键`/`直接翻译该段`/
`不做任何事情`），仅当前 `mouseHoverHoldKey` 是自定义键时在末尾追加
「`{key}` 翻译/还原该段」模板项（`ui_b4b28974`，映射原版 `mouseHover.holdKeyCustom`）；
自绘下拉键盘交互对齐原版 `Vf()/qa()/T3e()/U3()`：触发按钮 `ArrowDown/Up` 展开、
键盘展开焦点进已选项（搜索框优先）、鼠标展开焦点留在触发按钮、方向键移动焦点不直接改值、
`Home/End` 首尾、`Enter/Space` 才选中并触发保存/回焦、`Escape` 关闭回焦、列表内 `Tab`
关闭且不拦截默认焦点流转；面板位置紧贴触发器 `calc(100% + 0px)`、外层盒模型
`padding:12px 8px`、选项 `min-height:40px`/`padding:8px 12px`/`margin:2px 0`/`border-radius:8px`
（与真机 dump 的 160×278 面板、144×40 选项逐像素一致）。

---

## 14. 对齐与差异登记

**文件**：`docs/process/ALIGNMENT-ORIGINAL.md`

**登记规则**（SPEC §3.3）：

| 阶段               | 允许的差异                                                |
| ------------------ | --------------------------------------------------------- |
| **复刻期**（当前） | 仅限 SPEC §3.2 的排除项 + 本文件登记的「原插件 BUG 修复」 |
| 改造期             | 任意优化，但仍须登记                                      |

**每条登记包含**：原行为 / 问题 / 改进点 / 证据指针 / 影响范围。

### 14.1 已确认的「有意差异」（复刻期）

| 编号  | 差异                                                      | 原版行为                                     | 本项目                                                                                                                                | 理由                                                                                                                     |
| ----- | --------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| D-001 | `advanceMergeConfig` 不实现                               | AB 灰度动态合并配置                          | 整节忽略                                                                                                                              | 属运营灰度，非翻译逻辑（DELTA §3）                                                                                       |
| D-002 | AI 批量模式默认 `custom`                                  | 出厂 `custom`，AB 组注入 `recommended`       | 默认 `custom`，UI 提供两档                                                                                                            | 不复刻 AB 注入                                                                                                           |
| D-003 | 消息协议形态                                              | 两段式寻址（target + payload）               | 单对象 discriminated union                                                                                                            | 本项目只需三档寻址，zod 校验更简单（§11.2）                                                                              |
| D-004 | 存储键精简（4 → 7 个）                                    | 原版约 30 个 `immersiveTranslate*` 键        | `chrome.storage` 保留 7 个（配置/凭据/段落缓存/诊断/自定义提供商/AI 通用设置/测速状态）+ `configHistory`；另有 4 个 `localStorage` 键 | 其余属排除项功能；逐键见 §11.4                                                                                           |
| D-005 | 站点规则以 JSON 打包                                      | 原版打包进 JS 字符串                         | 独立 JSON 数据文件                                                                                                                    | 500KB+ bundle 不可接受                                                                                                   |
| D-006 | ~~不含 `declarativeNetRequest`~~ **已于 2026-12-03 撤销** | 原版用 `request_modifier_rule.json` 改写请求 | **申请** `declarativeNetRequest`，动态生成移除 `Origin`/`Referer` 规则                                                                | 扩展内 `fetch()` 带 `Origin: chrome-extension://…` 被网关 WAF 判 403（用户 2026-12-01 实测，见 §6.1 与 ALIGNMENT D-006） |
| D-007 | 不含 `offscreen`                                          | 原版申请 `offscreen`                         | 不申请                                                                                                                                | 本项目译文渲染在 content 侧完成                                                                                          |
| D-008 | 不含引擎直选快捷键                                        | 原版 10 条                                   | 不保留                                                                                                                                | 引擎可配置，静态 commands 无法覆盖（§13.2）                                                                              |

### 14.2 原插件 BUG 修复登记

**当前状态**：_*已登记 298 条 F-* 项_*，全部在 `docs/process/ALIGNMENT-ORIGINAL.md`（按编号 `## F-nnn` 一节）；
本节仅保留登记格式模板（B-001 仅为示例）。复刻期发现可复现 BUG 时按此格式写入 ALIGNMENT。格式示例：

```md
### B-001 <一句话标题>

- **原行为**：<原版实际行为>
- **问题**：<可复现的缺陷描述>
- **改进点**：<本项目的处理>
- **证据指针**：<recovery-v1.34.4-unpack/ 下的文件与行号>
- **影响范围**：<受影响的模块与测试>
- **对比测试标注**：<在 §8 的对比脚本中如何标记为「有意差异」>
```

---

## 15. 实现顺序建议

按依赖关系与风险排序，每步完成后跑对应测试：

| 阶段 | 内容                                | 对应节        | 验收                                       |
| ---- | ----------------------------------- | ------------- | ------------------------------------------ |
| 1    | 脚手架 + 构建脚本 + zod schema 骨架 | §1 / §10      | `npm run build` / `npm run typecheck` 通过 |
| 2    | 配置读写 + 默认配置对齐             | §10           | `npm run verify:config` 通过（对齐路径）   |
| 3    | 服务基类 + Google / Bing 协议       | §2 / §4       | 单元测试：协议编解码                       |
| 4    | 站点规则 + 段落切分                 | §5 / §12.3    | 单元测试：切分与判定                       |
| 5    | DOM 构造与渲染                      | §12.1 / §12.2 | 单元测试：落点结构（jsdom）                |
| 6    | 消息协议 + popup                    | §11           | 单元测试 + E2E                             |
| 7    | options 页 + AI 引擎配置界面        | §7 / §10      | E2E（options 页）                          |
| 8    | 降级链 + 缓存                       | §4.6          | 单元测试：降级逻辑                         |
| 9    | 对比测试脚本 + 对比测试规范（§8.6） | §8            | 4 个网址跑通，阈值达标                     |
| 10   | Edge + Chrome 双浏览器最终验证      | §8 / §9       | SPEC §8 DoD 全绿                           |

---

## 16. UI 文案与错误定位（2026-11-13 遗留项收尾）

> 本节只管 popup / options，**不涉及内容脚本**，因此 §8 快照矩阵的 32/32 判定不变。

### 16.1 UI 文案走 Chrome 扩展 i18n

原插件的 `locales.json`（4.18 MB、22 语言）是第三方素材，按 SPEC §A.1 / §A.5
**不搬运**；本项目自有的 **717 个文案键**（中 / 英两套 = 1434 条文案）集中在
`tools/i18n-source.json`。其中 **471 键已与原版 key 精确对上**
（`data/i18n-key-mapping.json`），其余为我方自有文案。`scripts/sync-locales.mjs --write` 派生 22 份
`public/_locales/<locale>/messages.json`：

- `zh_CN` / `zh_TW` / `zh_HK` → 中文（共用同一套中文源）；其余 19 个非中文 locale → 英文
  （含 `en` 自身，其中 18 个非中英语言为英文回退）。等价于
  `default_locale="en"` 的缺键回退，但不依赖浏览器实现差异，行为确定。
- 每份文件保留 **19 个非 `ui_*` / manifest 级键**（扩展名 / 描述 / 快捷键 / 右键菜单），
  脚本只管理 `ui_*` 前缀的键；`description` 字段记中文原文，便于 hash 键可读。
- 键名 `ui_<sha1(中文原文)[:8]>`：新增文案不影响既有键，避免全文重排。

运行时：`src/ui/i18n.ts` 复用 `src/shared/i18n.ts::getMessage(key, fallback)`。
静态文案在 HTML 上标 `data-i18n` / `-html` / `-title` / `-placeholder` /
`-aria-label`，`applyI18n()` 在入口顶层替换；**原中文文本保留作 fallback**，
getMessage 返回空串时跳过替换。动态文案用 `t(key, ...args)`，`$1..$9` 占位符
由本脚本替换（与 Chrome substitutions 语义一致，但参数走 `String()`，
`undefined` 仍渲染成 `"undefined"`，与原模板串行为一致）。

`npm run verify:i18n`（`--check`，已进 `npm run check`）校验：22 语言键集合 /
值 / description 与文案源一致、中英占位符一致、HTML 与 TS 的引用 0 死键 /
0 残留。`tests/entry/mock-env.ts` 的 i18n 桩默认读 zh_CN，保证既有中文断言不变。

### 16.2 模型校验错误定位到具体行（SPEC §4.1）

`collectModels(tbody)` 增量返回 `invalidRows: HTMLTableRowElement[]`
（DOM 引用而非下标，不受 `.empty` 占位行错位影响）。
`markModelRowErrors(tbody, rows, errorId)` 给对应 `.m-id` 设
`aria-invalid="true"` + `aria-describedby` 指向 `#b-error` / `#c-error`
（`role="status" aria-live="polite"`），读屏用户聚焦输入框即可听到具体错误；
`saveBuiltin()` / `submitCustom()` 开头传空数组全量清除，避免残留上一次标记。

### 16.3 动态服务解析：配置 → 执行链路（2026-11-13 用户实测反馈轮）

> **这是本轮修掉的唯一「核心断链」**：此前 options 里配置的服务**只存不用** ——
> `services:list` 只返回免费引擎，`translate:with-service` 对未知服务
> **静默降级**到 bing/google，AI 服务类**从不注入 API 密钥**。
> 用户视角 = 「配了 DeepSeek，翻译引擎还是只有 Bing 和谷歌」。

新增 `src/background/services/resolver.ts` 作为**唯一**的
「服务 id → 可执行配置」解析入口：

| 服务 id 来源                                                                         | 工厂键                         | 端点 / 模型                              | 凭据注入                      |
| ------------------------------------------------------------------------------------ | ------------------------------ | ---------------------------------------- | ----------------------------- |
| `google` / `bing`                                                                    | 同 id                          | 内置免费引擎                             | 不需要                        |
| `deepl` / `openai` / `claude` / `gemini`                                             | 同 id                          | 内置服务定义                             | `Authorization` / `x-api-key` |
| 内置目录提供商（deepseek / minimax / glm / kimi / mimo / openrouter / opencode-zen） | `openai` 或 `claude`（按协议） | 目录 `baseUrl` + 用户覆盖 + 模型目录首项 | 同上（协议决定头）            |
| 自定义提供商（`providerId`）                                                         | `openai` 或 `claude`           | 自定义 `apiUrl` + 模型目录首项           | 同上                          |

- **凭据**：从 `immersiveTranslateCredentials` 读取，注入 `ServiceConfig.apiKey`；
  三个 AI 服务类在 `buildHeaders()` 里转成协议对应的头
  （OpenAI 兼容 `Authorization: Bearer`、Anthropic `x-api-key`、Gemini `x-goog-api-key`）。
  **凭据只存在于内存中的请求配置**，不落进服务定义持久层。
- **解析不到 ⇒ 显式报错**（`unsupported_service`），**不再静默降级**。
- 三条链路共用同一解析结果：`services:list`（popup 下拉）、`config:get`
  （富文本 / 批次配置）、`translate:with-service`（实际执行）。
- `translateWithFallback` 的 chain 用**工厂键**（`openai` / `claude`），
  返回的 `serviceId` 再映射回用户服务 id（`SERVICE_ID_BACK`）。

`service:test`（新增消息）走**与整页翻译完全相同**的链路，发一条最小请求
（`Hello, world` → `zh-CN`）验证连通性，返回译文示例或明确错误。

### 16.4 UI 对齐原插件（**旧基线**；v1.34.4 变更见本表 modern 行与 F-085~F-088）

> **2026-11-14 更正**：本表原按「右键菜单单条、popup 主按钮恒为翻译此页 +
> 独立显示原文按钮」描述，那是**上一轮的自创口径**，不是原版 `popup.js` 的 `oie()` /
> `nie()` 结构，也不是用户验收截图口径。现按源码取证与用户截图更正如下；
> 右键菜单的条数冲突见 §16.7 与 `ALIGNMENT-ORIGINAL.md` §2。

| 项目             | 原插件口径                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 本项目落地                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 右键菜单         | 页面右键项随状态翻转标题；原版 `qm` page context **1 条**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **1 条**（见 §16.7）；`config:get`/`config:set` 的 `isShowContextMenu` 控制显隐（2026-11-17 推翻旧「4 条」）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| popup 主按钮     | `oie()`：纯文本「翻译 / 显示原文」**双态** + 快捷键标注                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 主按钮 `dataset.state` 双态；`focus` / `visibilitychange` 立即刷新页面状态；**无独立显示原文按钮**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| popup 模式按钮   | `nie()`：主按钮左侧独立 `[A]` 模式切换                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `#toggle-mode` `[A]` 按钮，与主按钮并排                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| popup 服务选择   | 下拉含免费服务 + 已配置服务（分组）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `services:list` 合并免费引擎 + 已配置服务，显示友好名（微软翻译 / 谷歌翻译 / 服务显示名）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| popup 功能按钮   | `WR()` 4 项：文档翻译 / 文本翻译 / 鼠标悬停 / 划词翻译                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | **仅 2 项**（鼠标悬停 / 划词翻译）；前两项点开 PDF/文档工作台，SPEC §3.2 排除                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| popup footer     | `ZR()`：左设置 / 中「隐私持续保护中」+ 版本 / 右更多功能                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 三栏保留；**中栏只留版本号**（隐私保护属 SPEC §3.2 排除）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| popup 其它       | `always-translate-this-site` / AI 精翻开关 / More 抽屉                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | AI 精翻开关（原版 pro 门控 ⇒ 本项目**不设门槛**；**v0.0.468 起按服务 AI 能力门控**：非 AI 服务置灰禁用、AI 服务可操作）；「翻译服务设置」深链；More 抽屉 4 开关已全量接线（F-055，**无**「开发中」徽标）；AI 专家下拉 v0.0.456 恢复可选（**v0.0.468 起**写服务级 `assistantId`、非 AI 服务置灰禁用；上文「标注开发中」为历史）；**抽屉首行补上原版「当前网站翻译设置」三态**（跟随全局/自动翻译/不自动翻译，F-064）+ 「AI 术语库设置」动作行                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| popup 页级 gate  | 打开 popup 即按 `zF()` 分类当前页（local-file / extension-page / restricted-page / extension-disabled / site-disabled / reload-page），不能翻则显示**橙黄色 `#D0931D`** 提示 + 禁用主按钮，且不渲染操作按钮排（`lge()` popup.js:105580）                                                                                                                                                                                                                                                                                                                                                                                                                                     | **v0.0.97 对齐**（D-034）：`applyPageGate()` 在 `init()` 里调用，文案「此页面为浏览器内置页面，暂不支持翻译」（v1.36.5 原版）逐字与原版一致                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| popup 品牌行     | 原版**没有** AI 标记（本项目自有，标识 AI 能力）；`?`（ⓘ）= `img.ml-2` 左边距 8px；简洁模式开关在 brand row 右侧、不参与 flex 收缩（`pP()` popup.js:87913-87934）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **v0.0.98 对齐**（F-108）：AI 标记并入 `.brand-name-row` 与「象译」同排；`.info-dot { margin-inline-start: 8px }`；开关 `flex: 0 0 auto` + 圆点 `flex: 0 0 14px`；AI 开关滑块 12.25×12.25 正圆（修前 `calc(100% - 4px)` 双层扣减成 12.25×8.25 椭圆）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 配置模型弹窗     | 两个 Tab 同构：主字段 + 「自定义设置」/「翻译通用设置」两个 details（默认收起）+ 底部单套取消/保存                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | **v0.0.102 对齐**（F-112）：标题「配置模型」；删全部字幕项；第三方加「显示名称」；自定义 Tab 顺序 ID/名称/密钥/地址/协议；出厂默认对齐 AI 基类 10/1300/富文本开/并发 200；「获取可用模型」改为先弹选择框再「确定」                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | ；**v0.0.441**（F-363）：改回原版的**右侧抽屉**（`e7e()` @4282900 的 `Kn()` @2379374）—— `dialog.settings-v2-drawer` > mask / content-wrapper / panel > header（`h2`「翻译服务配置」+ close）+ body（服务名 `<h3>` + 描述 + 「点此测试服务」+「恢复为默认设置」+ 字段区）；抽屉宽度 `min(800px, 100vw)`、`translateX(100%)` → `.is-open` 时 `translateX(0)`；**v0.0.442**（F-363 续）：抽屉**可拖拽调宽**（`Kn()` @2379374 的 `resizable:!0`，钳制 `[480, 视口宽-48]`，宽度存 `localStorage["settings-v2-service-editor-width"]`）；富文本开关**按翻译模式分叉**（三态存储：基础键 + `dual`/`translation` 专属键）；**v0.0.459**（D-198）：按用户裁决移除所有服务抽屉的「恢复为默认设置」按钮，原「点此测试服务」改名「测速」 |
| 服务列表行       | 设为默认 / 配置 / 测速 / 可见开关                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **v0.0.101**（F-111）：「配置」后新增「删除」，**当前默认的模型禁用删除**（用户要求 9）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ；**v0.0.440**（F-362）：「删除」**先弹两键确认框**（文案「确定要删除该翻译服务吗？」/ 按钮「取消 / 删除」）—— 原版 `lK()` @4253644 的 `zo()` 框；取消 ⇒ 什么都不做                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ；**v0.0.441**（F-363）：**免费组只有 2 行**（谷歌 / 微软）——「免费翻译服务」聚合行**已删除**（原版 `Fa()` 的 `Qv()` 把 `free-model` 过滤出列表；我方那行的 id 本就重复 bing/google） |
| 内置目录协议     | 逐家 `supportedProtocols`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **v0.0.101**：统一为 `API_PROTOCOLS` 三个值（用户裁决，原逐家声明有错配）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| popup 功能抽屉   | 功能按钮（悬停 / 划词）点击**开配置抽屉**，不是执行翻译；抽屉外壳 `jr()`、选择器 `wa()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | **v0.0.100 对齐**（F-110）：`src/ui/popup/feature-drawers.ts` 复刻 `QB()`（悬停：开关+触发方式+触发效果+footer）/ `r1()`（划词：开关+触发方式）；⚠️ 下拉 `+ Ctrl` vs keycap `Ctrl` 是两个函数                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| popup AI 专家    | 无专家数据时 `disabled` + 单项「通用」+ `clickOnly` tooltip（`qr()` = `prompt.trim().length > 0`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | **v0.0.100 对齐**（F-110）：禁用行 + 单项 + 点击弹「此功能不支持在非 AI 翻译服务中使用」；v0.0.107（F-117）再删过期「开发中」徽标；**自 v0.0.468 起**：AI 服务可选已安装/自定义专家（写服务级 `assistantId`）、非 AI 服务保持禁用 + tooltip（与 AI 精翻同步门控）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| popup 简洁模式   | 开 ⇒ 先弹确认窗（选保留功能）⇒ 写 `popupMode`+`simpleModeDisabledFeatures`；只隐藏功能按钮排                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | **v0.0.100 对齐**（F-110）：`src/ui/popup/simple-mode-dialog.ts`；可选功能按 SPEC 裁到 2 项；`body.popup-simple-mode #widgets { display:none }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| popup tooltip    | `hr`（=`_ce` `popup.js:96405`）自绘气泡：黑底白字 / 8px 圆角 / 12px 字；**只有 3 处**用它（AI `?` / 双语切换按钮 / 主按钮的禁用提示 `M1`），功能按钮一律原生 `title`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **v0.0.99 对齐**（F-109）：`src/ui/popup/tooltip.ts` 复刻两层 DOM；AI `?` 宽 300 + `multiple`；双语切换 4 种动态文案 + `tipStyle{left:-20,transform:unset,fontSize:13,whiteSpace:pre}`；⚠️ 模式按钮**不设 `title`**（原版没有）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| popup 语言下拉   | 原版是**可搜索的自定义下拉**，128 码，按服务支持语言过滤（`kP()` popup.js:77652），带最近使用                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | **v0.0.64 起控件形态已对齐**（自绘可搜索面板 + 抽屉 + 键盘导航，§12.4.0i）；语言**集合/标签/排序/按服务过滤/最近使用**也已对齐（F-066 / D-028）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| options 服务页   | 旧基线 **表格**形态：`翻译服务 / 响应时间 / 操作` 三列 + 分组折叠；场景分配面板（`settingsV2.services.sceneAssignment`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | **场景服务分配**（网页翻译 / 划词翻译 / 鼠标悬停 × 服务下拉，写 `translationService` / `selectionTranslationService` / `mouseHoverTranslationService`，出厂 `inherit`）+ **服务列表表格**（响应时间列测速显示 `N ms` + 服务名后绿/红状态点 / 操作列：设为默认 · 配置 · 测速 · 可见性开关，默认服务不可关闭）；证据见 ALIGNMENT F-089                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| options 主题     | 24 个译文主题 + 实时预览 + 字体 + loading 主题                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 主题全集 24 项（按原版 `vAe` 枚举）+ 预览 + `selectTranslationFont` + `loadingTheme`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| options 视觉     | 旧基线现代页：**纯白背景** + 无卡片分区（只有底部分隔线）+ **粉色主色 `#ec4c8c`** + `.settings-v2-action` 按钮体系                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | v0.0.83 起逐条对齐（ALIGNMENT F-091）：分区去卡片化、主色改原版粉色、legacy 蓝灰 token 映射到 `--settings-*`、按钮改 `--compact` 变体（服务行 4 个控件一行放得下）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| options 导航     | 旧基线默认 **modern** 布局（`options_v2.js` 的 `Xae`，21 项导航分组）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | **只保留 modern**（legacy 已删除，v0.0.80）；侧栏 5 组共 **11 项**（基本设置 / 鼠标悬停 / 划词翻译 / 翻译服务 / AI 专家 / AI 术语库 / AI 精翻 / 翻译规则 / 快捷键 / 导入导出 / 关于）；只列本项目真正实现的分区；未实现功能（账户/字幕/漫画/悬浮球/圈选/输入框/AI Write）不出现空壳菜单；搜索对话框（⌘K）+ hash 路由                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| options 搜索     | 旧基线 `_Pe(e)` @4547104 构建索引（导航页 + 设置项两条来源），**两道过滤**：`itemAvailability[id] === false` ⇒ 跳过、导航页不存在 ⇒ 跳过；排序 `$xt` + `NPe`（截断 20）；定位 `En()`（展开 `<details>` + 滚动 + 聚焦 + 高亮 1.6s）                                                                                                                                                                                                                                                                                                                                                                                                                                           | **同结构复刻**（v0.0.435 · F-357）：`search-registry.ts`（147 条设置项）+ `search-index.ts`（打分/排序逐字照抄）；**补齐第一道过滤**（`item-availability.ts`，12 条 `false` ⇒ 功能未实现的**不进搜索**，不摆空壳）；panel 根 target 补 `ai-assistant.catalog` / `terms.catalog`（原版 `:4033113` / `:4128294`）；门禁 `audit:ui-controls` A 维守住「搜得到就能点到」                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| options 快捷键   | **v1.36.5 复验（D-209/D-210/D-211）**：结构与旧基线一致（5 个 section：常用操作 / 悬停翻译 / 圈选翻译 / 页面与字幕 / 指定翻译服务）；行形态 `.settings-v2-shortcut-row`（copy = **裸 `<div>`**，内含 `h3` + `p`）；「按住按键翻译」行是 `div.settings-v2-shortcut-setting`（copy = `<span class="settings-v2-shortcut-copy">`，`strong` + `small`），下拉 `108×40` **非 compact**；「翻译当前网页」行的 `<p>` 带「此快捷键必须在**浏览器扩展快捷键**页面中更改。」+ `button.settings-v2-shortcut-browser-link`（旧基线坐标仅历史）；**该下拉的值 = `generalRule.mouseHoverHoldKey` 原值** ⇒ 禁用时显示「不做任何事情」，**与「鼠标悬停」页的 `k8e().displayedKey` 口径不同** | **同结构复刻**（v0.0.436 · F-358 + 2026-12-17 D-208/D-209/D-210/D-211）：copy 形态按行类分别给出；`<p>` 摘掉 `data-i18n`（否则 `applyI18n()` 会把追加的 button 整段替换掉），尾巴三段各自带 i18n 键；「按住按键翻译」行改用**内部标记** `data-v2-hold-setting`（原版该行**无** `data-settings-target`、**无** `tabindex`）；下拉补原版两条 CSS（`options-v2.css:1418-1419`）并按原版用 `mouseHoverHoldKey` 原值；下拉选项固定 6 项 + 自定义当前键追加项；自绘下拉面板盒模型/定位/选项圆角与键盘交互对齐原版；录制器补齐 `.shortcut-recorder` 输入框 + 清空按钮/录制态/校验/冲突保存 `config.shortcuts`、内容脚本 keydown 生效；记录校验/格式化/事件 token 逐项对齐原版 `q3()/qo()/lAe()`（Shift+字母合法、方向键 `Up/Down/Left/Right`、`Esc`、失败保留尝试值、状态行 14px/21px 且不清错直到保存成功、清空按钮 computed 还原）；切离/回页清临时状态、浏览器 `commands.getAll` 实际绑定刷新；状态行常驻；容器 flex 间距/底部留白特异性修复。真机 3 轮 76/76 通过 + 下拉/导航/自定义键探针一致 |
| options 基本设置 | 旧基线 v2 的 `route: "general"` 由 **8 张 `<section>` 卡片**组成（`options_v2/entry.js:134474-135000`）：通用偏好 / 阅读方式 / 译文样式 / 段落与加载 / 翻译范围 / 连续翻译 / 规则与例外 / 高级选项；「阅读方式」「翻译范围」用**卡片单选**（`IK()`，`:134274-134299`）                                                                                                                                                                                                                                                                                                                                                                                                       | **同结构复刻**（v0.0.87 · ALIGNMENT F-095）：`src/ui/options-modern/general-layout.ts` 按 `data-v2-card` 标记把 legacy 的 `general` + `advanced` 两 section 的行**原地重组**成 8 张卡片（控件只移动不重建）；翻译范围**三态**（`main` / `main-side` / `body`）已实现（v0.0.147 · F-154）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 深链             | `openOptionsPage(false, "#services" / "#terms")`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `options.html#services` 等 hash 路由（滚动定位 + 侧栏高亮）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**设置页搜索**（v0.0.435 · F-357 起按原版 `options_v2/entry.js` 的 `_Pe` / `NPe` 复刻）：

⚠️ **2026-12-12 更正**：本节原描述「配置全盘搜索」（侧栏 `<search>` +
`<input type="search">`，遍历 `.card .row`、命中行加 `.config-hit` / 未命中加
`.config-hidden`）—— 那是 **legacy options 页**的实现。**legacy 页已删除**
（v0.0.80 起只保留 modern），那段 HTML（`#config-search-input`）在现代页
**运行时不存在**（真机实测 `document.querySelector('#config-search-input') === null`）
⇒ **该描述已过时**，只作历史保留。

**现代页的真实形态**（原版旧基线对齐）：

| 维度       | 原版                                                                           | 本项目                                      |
| :--------- | :----------------------------------------------------------------------------- | :------------------------------------------ |
| 入口       | 侧栏顶部搜索框（⌘K）                                                           | 同（`settings-v2-search`）                  |
| 索引构建   | `_Pe(e)` @4547104：导航页（`kind:"page"`）+ 设置项（`kind:"setting"`）两条来源 | 同（`buildSearchEntries()`）                |
| 设置项来源 | 静态注册表 `l3`（154 条）                                                      | 同（`search-registry.ts` 的 147 条）        |
| 过滤 ①     | `itemAvailability[id] === false` ⇒ 跳过                                        | **v0.0.435 补齐**（`item-availability.ts`） |
| 过滤 ②     | 导航页不存在 ⇒ 跳过                                                            | 同（`pageLabels.get(route)`）               |
| 排序       | `$xt` 打分 + `NPe` 截断 20                                                     | 同（`search-index.ts`，逐字照抄）           |
| 定位       | `En()` 展开 `<details>` + 滚动 + 聚焦 + 高亮 1.6s                              | 同（`applyRouteTarget`）                    |

**⚠️ 「搜得到但点了没反应」是不允许的**（F-357 的核心约束）：

- 设置项条目若**功能未实现**（SPEC §3.2 排除项）⇒ 由 `ITEM_AVAILABILITY`
  登记为 `false` ⇒ **不进搜索**（不摆空壳）；
- 设置项条目若**功能已实现** ⇒ 其 `data-settings-target` 必须**存在于运行时 DOM**
  （含运行时生成的 section / panel 根 / 场景行）⇒ 由门禁
  `audit:ui-controls` 的 **A 维**守住（**真机运行时**复核见
  `tools/audit-search-registry-runtime.mjs`）。

**panel 根 target**（原版结构，F-357 补齐）：原版 AI 专家页
（`options_v2/entry.js:4033113`）与术语库页（`:4128294`）的 **panel 根**
自带 `data-settings-target`（`ai-assistant.catalog` / `terms.catalog`），
搜索注册表 `l3` 里有同名条目 ⇒ 点搜索要能定位到**整页**。

### 16.5 AI 上下文（精翻）

原版 `enableAIContext`（pro 门控）会在翻译前分析文章主题与写作风格，把结果
注入提示词的 `{{title_prompt}}` / `{{summary_prompt}}`。本项目无远端提示词
子系统（SPEC §3.2），故用**本地等价实现**：content 侧用页面标题 + 首段摘要
生成上下文，随 `translate:with-service` 上送；background 在 `enableAiContext`
开启时把它追加到 AI 服务的系统提示词末尾（语义等价：模型能看到标题与摘要）。

**服务能力门控（v0.0.468 · D-228）**：只有 AI 服务（`isAI === true`）会消费该上下文与
`assistantId`；Google / Bing / DeepL 等非 AI 服务下，popup 与设置页的「启用 AI 精翻」
及 popup「AI 专家」均置灰禁用、不能打开，切换翻译服务后立即刷新状态与回显。

### 16.6 站点翻译偏好（原版「始终翻译本站 / 从不翻译本站」）

原版 popup 有一个「本站翻译」下拉 + 一个开关（`popup.js` 的
`always-translate-this-site-select`）：下拉两项 `alwaysTranslateThisSite`
（始终翻译）/ `neverTranslateThisSite`（从不翻译），开关控制是否启用；
选择后调用 `handleTranslationUrlPatternSelected(pattern, hostname)` 写 URL 规则。

本项目实现（2026-11-14）：

- **存储**：`immersiveTranslateSitePreferences` ⇒ `{ [hostname]: 'always' | 'never' }`
  （`STORAGE_KEYS.sitePreferences`）。原版用 URL 规则表达，本项目用独立存储，
  语义等价但更可读、可清。
- **协议**：`site-preference:get` / `site-preference:set`（`mode` =
  `always` | `never` | `default`；`default` = 清除该域名的偏好）。
- **popup**：三态下拉（默认 / 始终 / 从不）；选「始终」时**立即翻译当前页**。
- **content**：
  - 页面加载时读偏好；`always` ⇒ 自动翻译整页（`toPageEnd: true`）；
  - `never` ⇒ `translatePage()` 开头直接返回（用户手动点也不翻译）。
- **边界**：`never` 优先于一切触发（含快捷键与右键菜单）——
  这与原版 `isNeverTranslateDomain` 的语义一致。

### 16.7 右键菜单（2026-11-17 按原版源码 + 用户三张验收图最终定案）

> ⚠️ **本节推翻 2026-11-14 的「4 条」旧定案**。旧版把两个扩展的菜单拼在一张图里，
> 未读源码就误判成 4 条。用户随后给出三张**分开的**验收图（图1 原版未翻译、
> 图2 原版翻译中、图3 我们的 2 级菜单），并用 `qm` 数组 + 真浏览器
> `contextMenus.create` 探针交叉验证：**原版页面右键只有 1 条**。以本节为准，
> 勿再回退到 4 条。

原版 `background/entry.js:16045-16066` 的 `const qm = [...]` 共 4 项，但**页面右键
（contexts 含 page/frame/selection）只有 `toggleTranslatePage` 一项**；另 3 项是
`image`（漫画，SPEC §3.2 排除）与 2 个 `action` 上下文项，不出现在网页右键。

| 项                  | 定案                                                                                             | 依据                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 页面右键条目数      | **1 条**                                                                                         | 原版 `qm` page context 仅 `toggleTranslatePage`                                                                                                                                       |
| 未翻译态标题        | **翻译当前网页 (⌥+⇧+A)**                                                                         | 用户图1；`Q("browser.toggleTranslatePage")`（服务端下发文案）                                                                                                                         |
| 已翻译 / 在途态标题 | **显示原文 (⌥+⇧+A)**                                                                             | 用户图2；`Q("show-original")`（`jc()` entry.js:16265）                                                                                                                                |
| 选中文字时标题      | **翻译文本："选区文本"**（无快捷键后缀；en `Translate "…"`）                                     | 原版 v1.36.5 `yp`（content `selectionchange` → `updateToggleTranslateContextMenu`）→ background `Jm` / `Qm` / `browser.translateText`；`contextmenu` 后 100ms 内抑制选区上报（`Vae`） |
| 选中文字点击行为    | **`right_menu` 划词翻译**（不受划词开关限制）；`editable` 输入框选区忽略；无选区时按状态翻转整页 | 原版 `J5` / `dXe` / `runSelectionTranslation`（`trigger === 'right_menu'` 旁路）；SPEC §3.2 排除输入框翻译                                                                            |
| 状态翻转            | `updateMenuTitle()` 按 `sessions.get(tabId).status`；有选区时不让状态上报覆盖选区标题            | 原版 `Jm` / `updateMenuTitle()`                                                                                                                                                       |
| 切标签页            | `tabs.onActivated` 清空选区态并按新标签页状态重算标题                                            | 原版 `DB()`                                                                                                                                                                           |
| 重复点击去重        | 相同键 500ms 内只执行一次                                                                        | 原版 `Bce(e,t)`（键含 menuItemId/srcUrl/selectionText/editable/tabId）                                                                                                                |
| 菜单 ID             | `imt-agent-toggle-page`                                                                          | ⚠️ 工程例外：带前缀避免与原插件注册冲突                                                                                                                                               |
| 快捷键              | manifest `toggleTranslatePage = Alt+Shift+A` ⇒ `⌥+⇧+A`                                           | ⚠️ 工程例外：原版 `Alt+A` 与本机原版扩展**全局冲突**，改用 `Alt+Shift+A`                                                                                                              |
| 显隐控制            | 每次标题更新同时同步 `isShowContextMenu` → `contextMenus.update({ title, visible })`             | 原版 `isShowContextMenu` / `Jm` 的 `visible: n.isShowContextMenu`                                                                                                                     |

- **模型**：`src/shared/protocol/index.ts` 的 `context-menu:selection` 消息承载选区文本；
  content `mountContextMenuSelectionSync()` 在页面初始化时挂载，与划词功能开关无关；
  background `updateContextMenuSelection()` 维护全局 `contextMenuSelectionText`（原版 `Qm`）；
  点击 `imt-agent-toggle-page` 时优先判断 `editable` → 再判断选区 → 否则整页翻译/还原。

- 「立即翻译到页面底部」「切换双语仅译文」「打开设置页」**不再进页面右键**
  ——仍保留在 popup More 抽屉（动作按钮 / 快捷键 command）两种入口。
- 快捷键标注从 manifest `commands` 读 `suggested_key`，按 `Hn()` 符号映射格式化
  （Alt→⌥、Shift→⇧...），不是硬编码。
- 原版另有 `toggleTranslateTheWholePage` 等命令，与「翻译网页」语义重合 ⇒ 不单列菜单项。
- 验证：单测 `tests/entry/background-entry*.test.ts` + 真浏览器 E2E
  `tests/e2e/selection.test.ts` ⑦（真实 `contextMenus.update` 标题同步 + 划词关闭时
  `right_menu` 旁路弹窗）+ 真浏览器探针（见 `docs/process/archive/UI-REPLICA-PLAN.md` §7）。

### 16.8 AI 专家（v0.0.427 · ALIGNMENT F-349；抽屉外壳与可编辑态 v0.0.428 · F-350；提示词编辑器 `E7` v0.0.429 · F-351）

> **历史定性更正**：此前把「安装 / 卸载」归为「远端提示词子系统，SPEC §3.2 不实现」
> 是**误判** —— 原版 `aiAssistants` 是**本地配置**（`localConfig`），由 content /
> background 真实消费；远端依赖只有**目录列表**（早已实现）。

**存储**（原版 `options_v2.js` `P7e()` @4325921）：

| 字段                 | 原版位置    | 本项目                            | 说明                                                                   |
| :------------------- | :---------- | :-------------------------------- | :--------------------------------------------------------------------- |
| `aiAssistants`       | localConfig | `userSettings.aiAssistants`       | 已安装专家的**完整对象**（安装源 `api/plugins/<id>.json`，非目录摘要） |
| `aiAssistantIds`     | userConfig  | `userSettings.aiAssistantIds`     | id 清单；**出厂 22 条预装 id**（`default_config.json` 逐字）           |
| `customAiAssistants` | userConfig  | `userSettings.customAiAssistants` | 自定义专家；与已安装列表按 id 合并（`mWe()`）                          |

本项目是**单一 `userSettings`**（无原版 local / user 双层）⇒ 三者同放一处。

**写入**（`P7e()` 逐字）：安装 = 去同 id → push → 按 `priority` 升序；
卸载 = 按 id 移除；`aiAssistantIds` 由 `KM()` 维护（并入已安装 id / 卸载删 id）。

**启动对账**（`content_main.js` `cqe()` @1407138 + `uqe()`）：把 `aiAssistantIds`
里**声明但未安装**的 id 逐个拉取补齐（`Promise.allSettled`，失败静默跳过）。

**解析**（`qk()` / `rO()` / `au()`）：

| 步骤 | 判定                                                                            |
| :--- | :------------------------------------------------------------------------------ |
| 1    | `assistantId` 为 `common` / 空 ⇒ **不启用**                                     |
| 2    | id 精确命中优先（`find`）                                                       |
| 3    | 站点过滤：`matches` 命中 **且** `excludeMatches` 不命中                         |
| 4    | 语言对过滤：`languageMatches` 的 `<源>2<目标>`（`auto` 匹配任意）命中；缺省不滤 |
| 5    | 取**第一个**命中                                                                |
| 兜底 | `fallbackAssistantId` 只在 `assistantId == "auto"` 且规则未命中时生效           |

**投影**（`Vk()` @994631）：只覆盖 **16 个键**（`env` / `prompt` / `systemPrompt` /
`multipleSystemPrompt` / `multiplePrompt` / `subtitlePrompt` / `langOverrides` /
`temperature` / `maxTextGroupLengthPerRequest` / `maxTextLengthPerRequest` /
`maxTokensRatio` / `minTokensRatio` / `maxTextGroupLengthPerRequestForSubtitle` /
`strictPrompt` + `aiBatch`）；`null` / `undefined` 的键删除；`env` 是**合并**
（服务级打底、专家级覆盖），其余是覆盖。

**`aiBatch` 合并**（`Jf()` / `gb()`）：`{...服务级, ...专家级, mode}`；模式优先级 =
专家显式 `mode` >（服务级 `disabled` ⇒ `recommended`）>（专家带
`multiplePrompt` / `multipleSystemPrompt` / `translationTextSeparator` ⇒ `custom`）

> 服务级 `mode` > `recommended`；`recommended` 时删 `maxEstimatedTokensPerRequest`。

**接线顺序**（`B6()` @1457044，**逐字**）：

```
① 专家投影（Vk）→ ② 服务级 langOverrides（db/F3）→ ③ aiBatch 归一（gb）
```

⇒ **服务级分语言覆盖在专家之后** ⇒ 命中 `auto2zh-CN` 时「翻译为简体中文：」
**覆盖**专家的 `prompt` / `systemPrompt`（原版行为，不是专家赢）。

**提示词优先级**（`_translate()` @1470287）：协议生效（原版 `T`；我方标记 /
纯文本两条路径都对应 `T`）时**无条件用 `aiBatch.taskSystemPrompt`，包括
`custom` 模式**。⇒ 专家改**批量**提示词的路径是**专家的
`aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`**（`Jf()` 专家级覆盖），
**不是** `systemPrompt`（批量路径不读它，原版如此）。

**UI**（`F7e()` + `F7()` + `tw()` + `_7e()`）：行 identity 是
`<a href="#ai/<id>">`（页内深链，**不开新窗口**）；内置行两个按钮
（详情 + 安装/卸载，已安装 ⇒ danger）；详情是页内抽屉（头像 / 名称 / 简介 /
`details` / 安装按钮），CSS 照 `options-v2.css:648-680`。
`details` 本项目用**纯文本**（原版 `sanitize` + `dangerouslySetInnerHTML`）。

**抽屉外壳**（v0.0.428 · F-350）：外壳 = `Kn`（`options_v2.js` @2379101-2384400）

- `options-v2.css:455-472`。打开 = `showModal()` 后**下一帧**加 `is-open`
  （面板 `translateX(100%) → 0` + 遮罩 30% 淡入）并锁页面滚动（原版 `ult()`）；
  关闭 = 去 `is-open` → 加 `is-closing` → 等面板 `transform` 过渡结束
  （`350ms` 兜底 / `prefers-reduced-motion` 立即）→ 放锁、焦点还原 → `onClose`。
  三种态：创建（`is-create`，`W` 里只有**一个**「保存」）、自定义可编辑
  （字段 + 站点规则表 + 两个开关 + `O7` 仅「删除」，自动保存队列）、
  内置只读（`W` 由 `o.editable` 门控 ⇒ **无底栏**）。导入/导出的「本地配置历史」
  「当前配置预览」两个抽屉共用同一套外壳。

**已知差异**：不实现 `gqe()`（版本不兼容重装）、`JM()` / `AVe()`（安装时兼容性判定）；
关闭图标用 `×` 文本（不搬运原插件图标）；不做 `Kn` 的拖拽调宽。

> **提示词编辑器 `E7` 已实现（v0.0.429 · F-351）**：字段集合 / 默认值 / 范围钳制 /
> 只读门控照原版 `E7()`（`options_v2.js` @4234430）逐条复刻；字幕相关字段
> （`itemsPerRequestForSubtitle` / `subtitlePrompt` /
> `maxTextGroupLengthPerRequestForSubtitle`）按 SPEC §3.2 既有口径**不复刻**。
> ⚠️ 原版 `options-modern.html` **不加载** `tailwind-compat.css` ⇒ 原版页面上的
> `.flex` / `.mt-5` / `.text-16` 等工具类**同样不生效**；我方同样不引入 tailwind
> ⇒ 保持一致（详见 ALIGNMENT F-351 §4）。

### 导入/导出、本地历史与快捷键运行时补充（v1.36.5，D-219）

- **导入/导出**：导出文件是扁平完整配置（移除内部字段 `deletedAlwaysTranslatedUrls`），
  可选 `terms: {version:1, exportedAt, data}`；项目自有 `customProviders` / `aiCommonSettings`
  作为顶层扩展键随备份保存。文件名沿用原版结构与 `YYYY-M-D_H-M-S` 时间格式，品牌前缀为
  `translator-agent`（不搬运原版品牌名）。导入先做根普通对象 / 深度 32 / 危险字段 /
  `terms` 结构校验，经确认后以 `config:set {replace:true}` 全量覆盖（`replaceSettings`
  先校验、失败不写入，并把旧配置压入 `import` 历史）；`terms` 按原版 `glossaryOrder:
override` 合并。成功/失败反馈走原版 toast 与 `导入失败: 原因` 状态行。
- **本地历史**：条目按原版渲染（时间链接按钮 + 恢复/删除 + 可展开脱敏 JSON `<pre>`），
  删除按钮按 `updatedAt` 门控（缺省显示「未知时间」并禁用）；恢复/删除成功分别 toast
  「成功导入配置」/「本地历史记录已删除」。
- **指定翻译服务快捷键**：保存中（`serviceShortcutSaving`）禁用全部服务行与添加按钮，
  失败回滚；服务下拉支持 `badge`（Pro/Max 徽标，自绘 SVG），选中态与选项列表都显示。
- **运行时**：蒙层快捷键在 Error 状态（全部失败无译文）不动作；自动翻译恢复配置/页内/规则
  决定的 `translationStartMode`（默认 `dynamic`）；keydown 录制快捷键按 `config.shortcuts`
  插入顺序匹配；`immediateTranslationPattern` schema 默认与原版 `default_config.json` 一致；
  content toast 标记为自有节点不参与翻译扫描。
- **有意差异**：固定引擎 manifest commands 维持 D-008 / §13.2 不加入；`unknownKeys` 原版
  代码未使用故不实现。

### 划词翻译与鼠标悬停翻译按 v1.36.5 完整复刻（D-220）

- **划词翻译**：`content/selection/` 拆分为 `capture.ts`（`wKe/Xoe/nR`：选区、上下文、跳过规则、
  ShadowRoot、textarea、忽略折叠）、`prompt.ts`（四级提示词、发音契约、`phoneticNotation`）、
  `styles.ts`（原版浮标 CSS `EUt` / 弹窗 CSS `zWe` 全量）、`ui.ts`（open ShadowRoot 浮标
  `jYe/MUt` + 弹窗 `UYe/SUt`：历史分页、服务下拉、原文卡、菜单、单词词典/句子卡、错误重试、
  固定/拖拽/resize、`Esc`/外部点击）、`index.ts`（`selectionchange`/`mouseup` 300ms 防抖、
  `direct/icon/mini/Ctrl/Alt/Shift`、浮标 hover/click、mini 引导、同语言跳过、服务回退链、
  AI 词典 vs 句子分支、自动朗读原文单词、禁用本次/本站/永久、配置 `.add` 合并与热更新）。
- **悬停翻译**：`content/mouse-hover/index.ts` 按原版 `MB` 重建状态机（Auto/修饰键 keyup
  400ms 窗口/自定义组合键/左键长按/`blur`/设备门槛/简单模式/配置重挂），效果按 `CWe`
  分支（mousemove `t=false` 与动作 `t=true`），`[data-imt-p]` 组 + `same_text` 跳过 +
  `mouseHoverExcludeSelectors`；`locate.ts` 按 `RWe/uFt/Q1e/_We/PWe` 实现 caret 定位、
  Shadow 递归、块提升与 `vft` 排除；`translateHoverContainer()` 复用整页翻译引擎
  （扫描/loading/请求/渲染/还原/错误），无专用浮层与提示词。
- **有意差异**：见 ALIGNMENT D-220 §3（非流式背景通道、无原版账户/配额/统计/远端音标与
  TTS、选区原文 AI 恢复未实现、截图/图片悬停/长句试用按 §3.2 不做、`iconStyle` 不消费）。

### 划词/悬停复刻整改与文案 i18n（v0.0.461 · D-221）

- **划词 i18n**：`src/content/selection/ui.ts` 新增 `loadSelectionLocale()`（`loadContentLocale`
  加载 22 语言 `_locales`，语言码归一化，缺失回退中文）；`tools/i18n-source.json` 增 20 个
  自有 `ui_*` 键（共 **713**，中英 1426 条），`sync-locales.mjs` 扫描 `selection/{ui,index}.ts`、
  `article-terminology/manual-card.ts` 与 `content/index.ts`；弹窗/浮标/菜单/引导/错误重试/
  复制提示/文章术语手动卡片均走该表。
- **UI 细节**：复制按钮 2s「已复制」tooltip；原文折叠按钮按 `scrollHeight > lineHeight*2+0.5`
  overflow 测量；快捷键 keyup 无 keydown 不兜底触发。
- **悬停定位**：`vft(...,true)` 忽略 `stayOriginalTags` 且不排除译文元素；`boe` 仅判自身；
  `Dl` 补齐 `mft`/atomic；`PWe` 精确提升；快捷键过滤 INPUT/TEXTAREA/SELECT 与
  contenteditable；Off 早退置 `mounted`；失败重试仅重试悬停组。
- **当时仍存非有意差异（v0.0.461 历史状态，已收口）**：弹窗文本/pointer anchor 定位与固定态跨弹窗持久、
  翻译中再次划词/外部点击语义、服务下拉 free 分组描述、并发历史 loading、文章术语面板、悬停重试注册
  时机、快捷键作用域极端组合；ALIGNMENT D-224 §2 已逐项整改（D-225/D-227 订正 id 与死参数），
  当前无遗留（详见 ALIGNMENT D-221 §2 / D-224 §2）。

### 页头菜单 / 悬停主题样式 / 划词弹窗 / 重复译文对齐（v0.0.469 · D-229）

- **页头菜单与动态下拉**：移除 D-184/D-185 的独立 chrome 强译通道 `translateSiteChrome()`；
  `main` 口径按原版 `initialSelectorGlobalAttributes` 排除 `header/nav/footer`（顶部菜单与
  动态下拉保持站点原样，不再强制成仅译文）；`body` 口径不再手工打
  `default-translate="no"`，页头/导航与正文同走普通主扫描 + 动态重扫，由当前模式决定
  双语 wrapper / 仅译文 in-place（详情见 §「翻译范围」及 ALIGNMENT D-229）。
- **悬停主题样式**：`translateHoverContainer()` 渲染前调用
  `injectRuleStylesForSettings(settings)`，并在根 `imt-state` 与悬停模式不同时补齐
  `html[imt-state]`、同步 `imt-translation-dir`（对齐原版 `xDe(e,a)` 的
  `y_(ownerDocument,e)` + `_I(documentElement) !== mode && vd(...)`）。
  ⇒ 未整页翻译时悬停 blockquote 等主题的 `border-left:4px` / `padding-left:12px` 立即生效。
- **划词弹窗结构与样式**：按原版 v1.36.5 `KQe` + `LB` 重建 Shadow DOM 层级：
  `modal > [modal-title, .selection-translation-content > [source-card, .immersive-translate-modal-body > (.selection-translation-result-scroll-region > .translation-result-container > 结果), .selection-translation-footer], resize-handle]`；
  恢复 `.translation-result-container`、`.selection-translation-result-scroll-region.has-sentence-result`、
  仅译文时 `.selection-translation-sentence-result-container` 与 `.selection-translation-card-layout`，
  补齐 footer 三段栏 + `feedback-action` 三个反馈按钮（report / 赞 / 踩，带 active 状态）；
  修复旧 DOM 把 content/footer 塞进 modal-body 导致大量 CSS 层级选择器失配的问题。
- **重复译文根治**：`renderParagraph()` 渲染前按「`container` + `paragraph.text`」淘汰同一
  源段落的旧 `state.renders` 记录并还原旧 wrapper（不再只依赖 `insertTranslation()` 的
  「译文文本完全相同」去重）；`translatePage()` 在 `resolvePageLevelLanguage` await 后校验
  `controller.signal.aborted || state.controller !== controller`，防止重复触发/服务切换时旧
  调用继续请求渲染。⇒ 并发悬停 + 整页翻译 / 双击翻译 / 服务切换不再出现同一段落两份译文。

### 划词弹窗服务下拉与标题栏外观（v0.0.470 · D-230）

- **服务图标加载**：`public/manifest.json` 增加 `web_accessible_resources`（`icons/services/*`，
  `matches: ["<all_urls>", "file:///*"]`），页面 Shadow DOM 中的 `<img src=chrome-extension://...>`
  服务图标不再被浏览器拦截成破图。
- **下拉选择与几何保持**：`renderSelectionModal()` 重渲染前保存现有 `left/top/width/height`，
  样式重置后恢复（菜单/服务下拉开合不再把弹窗打回静态位置）；服务菜单内联 `left:auto; right:0`
  定位在按钮下方且不越出弹窗；点击服务项后切换并收起菜单。
- **标题栏外观**：自绘粉色圆角方块+白色翻译符号 logo、16px SVG 下拉箭头（inline-flex 容器）、
  16px 横向三点菜单图标、弹窗根/标题栏补 `imt-notranslate`；外部文本翻译工作台图标仍按
  D-223 §3 不实现。

### 划词弹窗结构/词典/菜单与免费划词服务（v0.0.471 · D-231）

- **Logo**：弹窗标题栏与划词浮标统一用项目自有 `public/icons/icon.svg`（`renderLogo()` /
  `getExtensionIconUrl()`）；`public/manifest.json` 的 `web_accessible_resources` 增加
  `icons/icon.svg`，保证 Shadow DOM 中加载成功。
- **原文卡显隐**：对齐原版 `Foe`/`Io`：`isSelectionSentenceRecord()` 为假（英文单词）不渲染
  `.selection-translation-source-card`；句子仅在 `sentenceDisplayMode==='dual'` 显示
  （源恢复 `sourceRecovery` 例外仍显示）。
- **结果区层级**：
  - 有释义：`.word-dictionary`（抬头+释义/例句）与 `.word-translation`（译文/操作/说明）同级，
    footer 紧跟在 `.word-translation` 后（均在 `.translation-result-container` 下）；
  - 无释义：若有音标仍先渲染 `.word-dictionary` 抬头，再走 `.sentences-translation` 结果卡；
  - footer：双语句子/单词模式在 `.sentences-translation` 内紧跟结果卡；仅「句子 + 仅译文 +
    无释义」时（原版 `k`）才包 `.selection-translation-result-scroll-region` 并把 footer 放在
    滚动区之后；`selection-translation-sentence-result-container` 与
    `selection-translation-card-layout` 仍按仅译文且无释义条件加类。
- **菜单交互**：禁用划词子菜单改回原版 CSS hover 展开（移除 `banMenuOpen` 点击态）；
  `updateMenuPlacement()` 按触发按钮右侧剩余空间做原版三档翻转（`<200px` 菜单/子菜单均向左；
  `200~400px` 菜单向右、子菜单向左；`≥400px` 均向右）；「可在设置中重新开启」移入子菜单
  `.immersive-translate-dropdown-group` 分隔线之后。
- **免费划词翻译服务**：
  - 常量 `FREE_SELECTION_SERVICE_ID = 'free-selection'`（`src/shared/constants.ts`）；
    `services:list` 仅在 `payload.scene === 'selection'` 时把它插到免费服务首位，名称为
    「免费划词翻译服务」，不进入网页翻译/popup 通用下拉；
  - `pickSelectionService()` 在配置为 `inherit`/空/`auto` 且该服务可用时默认选它；
    弹窗切换服务后通过 `updateSelectionRule({ service }, 'add')` 写回
    `selectionTranslation.add.service`；
  - `translate:selection` 对 `free-selection` 解析到免费引擎（跟随 `translationService`，
    否则 `bing`），单词且 `payload.isWord === true` 时并行调用
    `lookupYoudaoDictionary()`（`src/background/services/free-dictionary.ts`，有道公开词典
    `jsonapi`）提取音标 `US /.../`、词性释义、双语例句、并把 `aiDefinition` 首段纯文本作为
    `.word-contextual-meaning` 简明说明；接口失败静默返回 null，结果退回纯译文；
  - 内容脚本 `translateRecord()` 合并后台 `dictionary` 字段，仅 AI 解析路径才给音标加 `AI` 角标。
- **用户裁决**：划词标题栏「与文本翻译对比」按钮本轮仍不补（用户明确选择「先不补这个按钮」）。

### 划词默认服务统一/谷歌微软版式/去设置/反馈按钮（v0.0.472 · D-232）

- **默认划词服务唯一口径**：`src/shared/selection-service.ts` 的
  `resolveSelectionServiceSetting()` 统一读取顶层 `selectionTranslationService` 与
  `generalRule.selectionTranslation(.add).service`；schema 出厂默认改为
  `selectionTranslationService = 'free-selection'`（原版默认免费划词服务）。
  - 设置页两个入口联动：`翻译服务 › 划词翻译` 场景卡与 `划词翻译 › 当前翻译服务`
    均读写同一份值；`setSceneService()` / `saveSelectionSettings()` 同步写顶层字段 +
    `generalRule.selectionTranslation.service` + `generalRule["selectionTranslation.add"].service`，
    并互相刷新另一处下拉与其自绘触发器；
  - 划词弹窗切服务经 `updateSelectionRule` 同时写顶层字段和规则 `.service`；
  - `pickSelectionService()`：显式 `inherit` 跟随网页翻译（不可用回退 free-selection），
    显式服务 id 用它，出厂/缺省用 free-selection；实际请求按此值发给后台。
- **谷歌/微软单词版式统一**：`renderResultArea()` 对非句子的单词划词即使没有音标/释义，
  也统一走原版词典版式——`.word-dictionary`（`.word-original` 抬头 + 可选音标）+
  `.word-translation`（`.word-translation-text` 内译文与操作图标同一行）；
  句子结果补回 `.selection-translation-result-text > .sentences-translation-text` 包裹
  （原版 `oUt`），修复译文裸文本没有粗体 16px 排版的问题；仅译文语境说明按原版 `k`
  条件放在结果文本内/卡片操作后。
- **去设置跳转修正**：内容脚本 `window.open(chrome-extension://…/options.html#…)` 会被
  浏览器拦截（实测 chrome-error），改为发送 `ui:open-options` 给后台，
  后台用 `chrome.tabs.create` 打开**本扩展** `options.html#selection-translation`；
  划词服务下拉底部「设置划词默认模型」与菜单「可在设置中重新开启」共用该 hook。
  全仓外链复核：仅保留 AI 专家/术语库允许的原版站点链接（`public/options.html`
  AI 专家「了解用法」、`catalog-source.ts` 的专家/术语目录），其余跳转均指向本扩展页面。
- **反馈按钮**：v0.0.472 曾实现纯本地高亮的赞/踩与本地复制反馈面板；**v0.0.473 已按用户决定
  全部去除（见 D-233）**，当前结果区不渲染 `.selection-translation-footer` / `.feedback-action`。

### 去除划词赞/踩/反馈按钮及功能（v0.0.473 · D-233）

- **用户裁决**：当前没有实现服务端，把划词结果末尾的「反馈 / 赞 / 踩」三个按钮与相关功能全部去除。
- **代码清理**：
  - `src/content/selection/ui.ts`：移除 `renderResultFooter()`、`buildSelectionReportText()`、
    `ICON_FEEDBACK/ICON_THUMB_UP/ICON_THUMB_DOWN`、`SelectionUiHooks.onFeedback`、
    `SelectionUiState.feedback/reportOpen/reportText/reportCopied`、输入监听与
    `feedback-*` / `report-*` 点击分支；`renderSentenceResult()` / `renderResultArea()` /
    `renderSelectionModal()` 不再输出 footer；句子译文、单词词典区和操作图标保持不变。
  - `src/content/selection/styles.ts`：移除 `.selection-translation-footer*`、
    `.feedback-action*` 及对应 RTL / sentence-modal 样式规则。
- **测试同步**：单测与真浏览器 E2E 改为断言结果区不存在 footer、反馈图标、`feedback-*` action
  与 report 面板；保留谷歌/微软无词典时的词典版式、两处设置联动、去设置跳转覆盖。
- **历史说明**：D-229/D-231 中关于 footer 三段栏与 `feedback-action` 的描述是历史实现记录，
  自 v0.0.473 起不再适用。

### 配置联动收口：悬停服务 / Option ⇄ Popup 即时同步 / 配置单一事实源（v0.0.474 · D-234）

- **悬停服务双入口联动**：
  - `翻译服务 › 鼠标悬停` 场景行与 `鼠标悬停 › 当前翻译服务` 读写同一个
    `mouseHoverTranslationService` 顶层字段；
  - 场景行变更后 `setSceneService()` 同步 `#mh-service` 原生值与自绘触发器；悬停页保存后
    `saveMouseHoverSettings()` 写回 `sceneServiceValues` 并重建场景行；
  - 页面回填时 `fillMouseHoverSettings()` / `fillSelectionSettings()` 对自绘服务下拉显式
    `setValue()`，避免原生值已变但触发器文案停在旧值。
- **Option ⇄ Popup 即时同步（无需 F5）**：
  - 单一事实源仍是 `chrome.storage.local[immersiveTranslateConfig]`（后台 `ConfigStore`），
    Popup 与 Options 都通过 `config:get` / `config:set` 读写同一份字段；
  - Options 新增 `installOptionsConfigSync()`：监听 `chrome.storage.onChanged` 的 config 键并
    debounce 调 `loadGeneral()` 重新回填（popup/其它页写入后即时刷新）；切换设置页
    （`settings-v2-section-change`，快捷键页除外）也重新读取，避免常驻面板显示旧值；
  - Popup 新增 `installPopupConfigSync()` 与 `refreshPopupFromConfig()`：监听 storage 变化、
    `focus` / `visibilitychange` 重新应用界面语言、重拉服务列表、`loadFromConfig()`、AI 上下文，
    并重建打开中的悬停/划词抽屉、刷新更多抽屉的缓存与站点偏好；
  - `loadGeneral()` 增加请求序号 `loadGeneralSeq`：并发刷新时旧快照晚返回不会覆盖新配置。
  - 后台 `ConfigStore` 写配置前先更新内存缓存（失败回滚），避免 `storage.onChanged`
    订阅方并发 `config:get` 读到旧缓存。
- **自检修复的其它同义不同源/不同步点**：
  - 划词规则原版写 `generalRule["selectionTranslation.add"]`，部分 UI 只读 base ⇒
    新增 `getEffectiveSelectionRuleSetting()` 统一合并 base + add（urlPattern 深合并、prompts 覆盖），
    Options 划词页与 Popup 划词抽屉状态读取均走它；
  - `#p-theme`（译文主题）与 `#s-learning-mode`（学习模式）是同一字段 `translationTheme` 的
    两个入口 ⇒ 下拉切到 `mask` / 离开 `mask` 时同步勾选态；
  - Popup 更多抽屉的 `forceAll`/`navTranslate`/`cache`/缓存开关与 Options 基本设置的
    `translationArea` + `preTranslateLimiter["side.enableTranslate"]`、关于页 `cache.enabled`、
    规则页站点/语言规则、AI 精翻开关均通过上述 storage 订阅与 `imt-refresh-conditional-rows`
    联动刷新；
  - 运行期读取确认：网页翻译/划词/悬停 Content Script 均在启动与 `storage.onChanged` 时更新
    `state.settings`（同一份 canonical config），不存在独立第二套后台配置。
- **教训/经验**：
  1. 同一业务配置只能有一个 canonical 字段与合并口径；界面入口可以多，但必须读写同一字段并
     在写入后同步其它入口（服务场景、主题/学习模式、划词 base/add 都是反例）；
  2. 多入口 UI 不能只在初始化读一次：跨上下文要用 `storage.onChanged` 订阅，路由切换/重新聚焦
     都要重读；Popup 不是一次性快照；
  3. 异步回填必须有请求序号/版本保护，否则旧请求晚返回会覆盖新配置（并发 refresh 必踩）；
  4. 缓存更新顺序要与事件订阅顺序一致（先写内存缓存再落 storage，或监听 storage 更新缓存）；
  5. 测试不能只测「本页保存成功」：必须测另一入口/另一个上下文无需刷新即同步、切换页面后仍
     一致，以及运行期真正使用所选服务。

### 16.8 v1.36.5 新特性实现（v0.0.477–v0.0.479 · D-237/D-238/D-239）

用户裁决「4 个 v1.36.5 功能差异全部实现」。证据均来自 `recovery-v1.36.5-unpack/original-1365/`（仅作本机取证）：

1. **混合模式 `generalRule.mixedMode`**（`src/content/mixed-mode.ts`）
   - 归一化对齐原版 `q6t`：`enabled`（`false` 关闭）、`translationOnlySelectors`、
     `translationOnlyDetect`（默认 `triggerTypes` 六类：lineClamp / maxHeight / nowrap /
     webkitBox / fixedPosition / heightOverflow）、`dualUnlock`、`autoDualUnlock`（默认 `true`）、
     `dualUnlockStyle`（默认解除 `-webkit-line-clamp` / `max-height`）、`dualUnlockMaxDepth`（5）；
   - 按段仅译文（原版 `YP()`/`V6t`/`G6t`/`W6t`/`K6t`）：双语模式下段落容器命中
     `translationOnlySelectors`，或祖先链（≤12 层）命中截断类型且 `translationOnlyDetect.enabled`
     且类型在 `triggerTypes` 且不可解锁（可解锁 = `dualUnlock && (lineClamp|nowrap) && 解锁样式非空`）
     ⇒ 该段改为仅译文渲染；
   - 自动解锁（原版 `LX()`/`n5t()`/`r5t()`/`N$`）：双语段落渲染后对容器及祖先（≤`dualUnlockMaxDepth` 层）
     应用解锁声明（原版边界：应用后计算样式命中 absolute/fixed、非 auto grid、overflow auto/hidden/scroll、
     ARTICLE/MAIN/SECTION/ASIDE/NAV、flow-root/flex/grid 则停止；absolute/fixed 额外加 `overflow:auto!important`），
     用 `data-imt-clamp-unlocked-backup` 备份原内联样式、`data-imt-clamp-unlocked` 标记；
     多段共享容器用引用计数，还原段落时全部释放后恢复原样式；
   - 站点规则 `mixedMode` 裸键对象按浅合并保留出厂默认子字段（如 polymarket 只写
     `translationOnlySelectors` 不会丢掉 `dualUnlockStyle` 等默认值）；`accepted` 字段进入
     `CONSUMED_RULE_FIELDS`；
   - **范围说明**：原版 `VEt()` 的完整站点布局自适应启发式（视口采样节流、IntersectionObserver 延迟解锁、
     多译文折叠/冲突检测、grid 行高重算、长源文折叠预览动画）未逐行复刻；核心可观察行为已落地并单测覆盖。
2. **站点精翻预设 `accurateConfigs` + `accurateConfigs.add`**（`src/shared/accurate-config.ts`）
   - 出厂含 AO3（`translationService:"deepseek-pro"`、`serviceConfig:{assistantId:"ao3",enableAIContext:true}`、
     `glossaryId:"ao3"`、`enable:false`）；
   - `config:get` 与 `translate:with-service` 按页面 URL 解析（原版 popup `zI()`）：
     命中且启用时覆盖 `translationService` 并套用 `serviceConfig` 到 AI 通用设置
     （`enableAIContext` → `enableAiContext`、`assistantId`、`aiBatch.mode`）；
   - popup 在站点命中预设时显示「{site} 精翻」label + 开关（原版 `tpe()` @2027099，仅
     `accurateConfigs.label`，该行**无 `?` 图标**；`accurateConfigs.tooltip` 是服务选择行
     `applyAccurateKey` 用的 @2025075；D-241 已按原版移除多余 `?`/tooltip 文案键 `ui_9a76fbf6`），
     开启时锁定翻译服务下拉；切换写 `accurateConfigs.add[key].enable`，
     页面已翻译时触发 `translate:page` 重翻；用户改选翻译服务时写回 `enable:false`（原版 `v7()`）；
     未命中 `matches` 时行必须真正隐藏（`common.css` 的 `.service-line[hidden]{display:none}` 兜底）；
   - `glossaryId` 仅解析记录：原版依赖远端安装内置术语库，本项目无远端目录（§3.2）。
3. **站点段落缓存回退层 `generalRule.siteParagraphCacheFallback`**（`src/content/site-paragraph-cache.ts`、
   `src/content/paragraph-cache.ts`、协议 `paragraph-cache:query` / `paragraph-cache:set`）
   - 主段落缓存（background 翻译内存缓存）查询未命中时，若 `enable !== false` 则查按站点隔离的
     IndexedDB 回退缓存（DB `immersive-translate-siteParagraphCache-${host}`，store `cache`/`meta`）；
     写入主缓存失败（超时/报错/返回非 ok）时写回退缓存；
   - 与原版 `Qxe`/`Xxe`/`TY` 对齐：`createdAt` 过期（`cacheMaxAgeDay`，默认 30 天）、`maxEntries`（3000）、
     字节上限 `max(256KB, maxKB*1024)`（16384KB）、LRU `order` / `accessAt` 刷新、配额失败淘汰最旧重试；
   - 开启回退的站点上，内容脚本在 `requestTranslation` 前按批查缓存、译后写缓存（回退关闭的普通页面不做内容侧预查，主缓存仍由后台既有 translation-cache 负责），缓存 key =
     `${service}@${from}->${to}:${hash(originalText)}`（与后台有效服务对齐，含精翻预设覆盖）；
   - 出厂 `enable:false`；7 条站点规则以 `.add {enable:true}` 覆盖；规则字段进入
     `CONSUMED_RULE_FIELDS`。
4. **首屏 DOM 快照预热 `enablePageTranslationWarmup`**（`src/content/page-warmup.ts`）
   - 内容脚本在正文页（`bodyRule.enable` 且无 `bodySelector`/`articleSelector`）、未翻译态、
     开关 `!== false` 时启动：延迟 75ms → `requestIdleCallback(timeout 500)` → 原版 `BJ` 算法
     快照首屏叶段落根（二分定位、≤32 根 / ≤256 次测量、叶段落判定 `oMt` / 块级子元素 `aMt`）；
   - 滚动/缩放/可见性变化/DOMContentLoaded 使快照失效并重排；翻译启动时 `consume` 校验
     root/URL/`[scrollX,scrollY,innerWidth,innerHeight]` 未变才使用，命中段落立即入队，
     否则退回 IntersectionObserver 实时判定；`pagehide` 清理。
5. **验证**：`tests/content/mixed-mode.test.ts`、`tests/content/page-warmup.test.ts`、
   `tests/content/site-paragraph-cache.test.ts`、`tests/shared/accurate-config.test.ts` 共 24 条新单测；
   `verify:config` 209 项已声明比对 + 31 显式 + 97 前缀豁免；`verify:parity` A 段 18 候选、B 真缺口 0。
6. **D-238 补全（v0.0.478 · 2026-12-19）**：站点规则 `skipTrailTextRegex`（scanner 段落闭合剔除尾部
   空/命中正则节点）、`forceFormatPre`（`pre-newline` 未压缩也保存 `imtRawHtml` / `data-imt-pre`）、
   `richMoreWordPercent`（`rich-text` 部件/词数比超阈值退回纯文本）接入；`.replace.[1.24.5]`
   7 处按原版 `Si()`/`u1()` 默认分支无条件替换；`repeatTranslateNum` 补入白名单，
   `CONSUMED_RULE_FIELDS` **60**、schema 声明 **176**；`containerMinTextCount` 为 v1.36.5 死配置；
   `buildContainerSelectors` / `skipBuildContainerSelectors` 保留 `allBlockTags` 含 `TD` 等价豁免；
   新增 8 条单测（当时累计 3227 条；D-239 后 **3255/3255**），全量 E2E **75/75**（历史口径）。
7. **D-239 AI 批量策略 `generalRule.aiBatchPolicy`（v0.0.479 · 2026-12-19）**：
   - schema 补齐四项原版默认（`sameTextFallback:false` / `sameTextMinCharacters:4` /
     `sameTextIgnoredLanguagePairs:['en2auto','zh-CN2zh-TW','zh-TW2zh-CN']` /
     `enableArticleTerminology:false`），站点规则白名单与浅合并接入；
   - `src/shared/ai-batch-policy.ts` 对齐原版 `Vw()`/`yj()`/`Bfe()`/`Ofe()`/`Nfe()`/`Pie()`/`Die()`：
     同语言与 `from2to` 豁免、原文长度阈值、trim + 小写同文判定；
   - AI / Gemini 服务在 `sameTextFallback=true` 且非豁免语言对时把同文译文视为未译并进入缺失恢复重试，
     仍同文则返回空串（失败）；划词 `promptOverride` 不套用；
   - `enableArticleTerminology=true` 时填入原版 `ai_batch_terminology_enabled_prompt`，解析 `[[terms]]`
     （原版 `cie()`）并按 `Rie()`/`ah()`/`er()` 做证据校验；`translate:with-service` 返回 `newTerms`，
     内容脚本合并到 `state.articleTerms`；
   - **映射边界**：原版该开关仅作用于 `pdf_pro`/`pdf_free`/`html`/`epub` 文档会话，本项目无文档场景，
     映射为批量内联术语协议（默认 `false`，D-181 智能提取与快照不变）；
   - 门禁：`verify:config` 213 项声明 + 30 显式 + 97 前缀豁免；`verify:parity` A 段 17 候选、
     B 声明 177 / 零消费 23 / 真缺口 0、D 白名单 61；新增 28 条单测，总 3255/3255（历史口径）。
8. **D-240 边界处置（2026-12-19 用户裁决：维持现状，纯文档，ALIGNMENT D-240）**：
   以上及既有已登记边界**不进一步实现**，不作为待办——`aiBatchPolicy` 映射边界（术语协议默认
   `false`、不加 UI 开关、不引入跨服务 fallback 链）、`mixedMode` 的 `VEt()` 启发式（视口采样节流 /
   IntersectionObserver 延迟解锁 / 多译文折叠冲突 / grid 行高重算 / 长源文折叠预览动画，仅在真实
   站点反馈时按站点补）、`accurateConfigs.glossaryId`（只解析记录，不自动下载/激活远端术语库）、
   `siteParagraphCacheFallback` 元数据与主缓存（缓存值保持译文串、主缓存不迁 IndexedDB，
   `glossaryHash` 入 key 仅列可选低优先）、`buildContainerSelectors` / `skipBuildContainerSelectors`
   等价豁免、以及 F-385 的有道公开词典 / 语音接入（background 代理绕过 CORS，美音默认、英音点播、本地 `speechSynthesis` 回退）。
9. **D-241（v0.0.480 · 2026-12-19）：popup 站点精翻预设行按原版 `tpe()` 对齐 + 空行修复**：
   - 根因：`#accurate-preset-row` 带 `hidden`，但 `common.css` 的 `.service-line{display:flex}`
     盖掉 UA `[hidden]{display:none}` ⇒ 未命中站点时渲染出「空 label + ? + 开关」44px 空行
     （用户截图）；修复为补 `.service-line[hidden]{display:none}` 并在隐藏分支清空 label；
   - 保真：移除该行多余的 `?` 图标 / tooltip 与文案键 `ui_9a76fbf6`（原版 `tpe()` 只有
     label + switch；`accurateConfigs.tooltip` 属于服务选择行 `applyAccurateKey`）；
     文案键 711 → **710**、中英 1422 → **1420**；
   - 测试：新增 `popup-accurate-preset.test.ts`（命中站点显示「AO3 精翻」、无 `?`、点击开关注入
     `accurateConfigs.add.AO3.enable=true` 并锁定服务）+ `popup-entry.test.ts` 未命中站点隐藏断言
     - `config-ui` 真浏览器 computed style `display:none` 断言；单测 **3258/3258**（历史口径）。
10. **D-242（v0.0.481 · 2026-12-19）：popup `启用 AI 精翻` 行视觉按原版对齐**：
    - 开关 `:checked` 轨道/边框取 `var(--primary)`（亮 `#ea4c89` / 暗 `#e23c7c`，
      原版 `tailwind-compat.css:164-167`）；复位 `flex: 0 0 auto`，13px 字号下 `29.25×16.25`；
    - `#ai-context-row` / `#accurate-preset-row` 底色用 `--popup-trial-pro-bg`
      （亮 `#f9fbfc` / 暗 `#222222`，原版 `npe()`/`tpe()` 内联 `--popup-trial-pro-background-color`）；
    - 标签文字色 `--popup-label-color`（亮 `#666666` / 暗 `#9ca3af`，原版 `.text-label` 覆盖 `.text-gray-6`）；
    - 未命中预设时隐藏行仍占 `:last-child` ⇒ `#ai-context-row:has(+ #accurate-preset-row[hidden])`
      补 10px 下圆角（模拟原版不渲染该节点）；
    - `config-ui` 真浏览器亮/暗 computed style 回归断言；单测 3258/3258、E2E 75/75（历史口径）。
11. **D-243（v0.0.482 · 2026-12-19）：`mixedMode` 解锁门禁对齐原版 `Q6t()`（修 gpe.wikipedia 排版错乱）**：
    - 原版 `YP()` → `G6t()` → `Q6t()`：仅 `mixedMode.dualUnlock === true`（出厂 `false`）
      且截断类型为 `lineClamp` / `nowrap` 时才调用 `n5t()`，起点为段落公共祖先容器 `container`；
    - **不得**用 `autoDualUnlock` 作段落解锁门禁（它属 `VEt()` 布局引擎、出厂默认 `true`，
      D-240 未复刻）；旧实现误用导致默认配置对 `section#mwAQ` 写入 `overflow:auto`，
      右浮动信息框变 BFC、References 被下推 ~3400px；
    - 新增 `maybeApplyDualUnlock(container, config)` 承载 `Q6t()` 门禁，`index.ts` 改用该入口；
    - 单测新增 1 条（`dualUnlock:false + autoDualUnlock:true` 不解锁、`heightOverflow` 不解锁、
      `dualUnlock:true + lineClamp` 解锁并还原）⇒ **3259/3259**（历史口径）；真浏览器复测引用行宽/行数/右边界
      与原版一致（372.3125 / 4 行 / 687.5）；E2E 75/75（历史口径）。
12. **D-244（v0.0.483 · 2026-12-20）：悬停翻译单修饰键 `keyup` 不残留 `modifierHeld`**：
    - 原版 `MB()` 同时在 `document` 注册修饰键状态机 `d`（keyup 时先 `Hh = !0`）与 hotkeys `LWe`
      （挂在 `window`，keyup 时 `Hh = !1`）；事件冒泡顺序使 `Hh` 立即被清回 `false`，单修饰键只在
      `mouseModifierKeyPressTimeout` 延迟后触发一次 `c(m)`，后续 `mousemove` 的 `Hh && !$c` 恒假；
    - 我方旧实现模拟了开头的 `LWe` 清理，但随后单修饰键分支又置 `modifierHeld = true` ⇒ 残留
      `true` ⇒ 后续任何悬停都走 `isAuto || (modifierHeld && !comboTimer)` 直连翻译（「配置 + ⇧
      实际却是直接翻译该段」）；
    - 修复：单修饰键 keyup 不再置 `modifierHeld = true`，仅延迟后单次调用 `onHotkeyAction()`；
    - 单测更新 1 条并新增 Shift 用例（`3259/3259` 历史口径 → **3260/3260**）；`mouse-hover` E2E
      新增用例 ⑤（Shift 抬起翻译当前段、随后无 Shift 悬停不翻译）⇒ **17 套件 / 76 用例**。

---

## 17. 整改定案附录（2026-12-24 文档规整：过程方案并入）

> 本节由原 `docs/process/` 下 16 份一次性方案（状态均已为 ✅已实现 / 已定案 / 不实现）
> 整合而来；原文整体归档在 `docs/process/archive/`，仅供取证追溯，**不再作为现行对齐依据**。
> 行号证据均属当时取证轮次，仍以 `ALIGNMENT-ORIGINAL.md` 的 F-/D- 登记与本节结论为准。
> 各小节只保留「定案 / 取舍 / 量证 / 验收结论」，实施流水见归档原文与 `CHANGELOG.md`。

| 小节  | 主题                     | 归档原文                                  | 对应 ALIGNMENT |
| ----- | ------------------------ | ----------------------------------------- | -------------- |
| 17.1  | 配置缺口总方案           | `archive/F-043-CONFIG-GAP-MASTER-PLAN.md` | F-043          |
| 17.2  | 侧栏阈值豁免             | `archive/ASIDE-THRESHOLD-REPLICA-PLAN.md` | F-047          |
| 17.3  | 注入 CSS 与全局属性      | `archive/CSS-GLOBAL-ATTR-REPLICA-PLAN.md` | F-048          |
| 17.4  | 落点接线与形态输入       | `archive/PLACEMENT-GC-REPLICA-PLAN.md`    | F-049 / F-050  |
| 17.5  | 按行分片                 | `archive/LINE-SPLIT-REPLICA-PLAN.md`      | F-052          |
| 17.6  | 动态重扫队列             | `archive/DYNAMIC-QUEUE-REPLICA-PLAN.md`   | F-041 / F-091  |
| 17.7  | More 抽屉 4 开关         | `archive/MORE-DRAWER-REPLICA-PLAN.md`     | F-055          |
| 17.8  | 第二优先级（划词/悬停）  | `archive/SECOND-PRIORITY-REPLICA-PLAN.md` | F-090 / F-097  |
| 17.9  | toast 与错误提示         | `archive/TOAST-PLAN.md`                   | F-196 / F-197  |
| 17.10 | 渲染提交延迟             | `archive/RENDER-COMMIT-PLAN.md`           | 定案「不实现」 |
| 17.11 | 12 页逐段对比            | `archive/TWELVE-PAGE-DIFF.md`             | F-185 / F-190  |
| 17.12 | UI 覆盖差距清单          | `archive/UI-COVERAGE-GAP.md`              | F-111 等       |
| 17.13 | Options UI 精修          | `archive/OPTIONS-UI-REFINE-PLAN.md`       | 2026-11-17     |
| 17.14 | Popup UI 精修            | `archive/POPUP-UI-REFINE-PLAN.md`         | 2026-11-17     |
| 17.15 | UI 复刻 v3 定案          | `archive/UI-REPLICA-PLAN.md`              | §16.4 / §16.7  |
| 17.16 | 旧基线对齐计划           | `archive/LEGACY-ALIGNMENT-PLAN.md`        | F-084~F-088    |
| 17.17 | 代码保真度门禁与字段对账 | `archive/CODE-PARITY.md` §7/§8            | F-043 / F-195  |

### 17.1 配置缺口总方案（F-043 · 2026-11-16 · 批 1～6 全落地）

**计数口径更正**：`scripts/verify-code-parity.mjs` 旧正则只认单行 schema 声明
（`^\s{2}(name)\s*:\s*z\.`）⇒ 26 个多行字段漏统计，声明数虚报 85、实际 110；
修后 B 类真实基线 **37**（原版也读取的真缺口 **20**；批 2 后 32）。
**不得**在 `src/` 注释里写原版函数/字段名（会让 `verify:parity` A 类产生虚假改善）。

| 分类                            | 字段                                                                                                                                                                                                                                                                                                                              | 定案                              |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 出厂非空 · 影响默认行为（9 组） | `injectedCss`（9 条 CSS）、`globalAttributes`（`{x-p:{translate:"unset;"}}`）、`mainFrameMinTextCount`/`WordCount`（50/5）、`urlChangeDelay`（50）、`domCheckTimeout`（500）、`enableServerDetectLanguage`（true）、`asideMaxTextCount`/`WordCount`（1000/200）、`asideMaxTextCountPerParagraph`/`WordCountPerParagraph`（67/12） | 全部落地                          |
| 出厂默认无影响                  | `additionalInjectedCss`、`globalStyles`、`initialGlobalAttributes`、`detectTextBufferLength`、`lineBreakMaxTextCount`、`skipEditableCheck`                                                                                                                                                                                        | 随批 2/后续补齐或登记             |
| 出厂非空但影响面窄              | `likePreSelectors`（仅 `isTransformPreTagNewLine` 真时）、`longHtmlTextLength`（500000）、`longBuildPageLength`（50）、`toastErrorMinTimes`（20）、`initTranslationServiceAsSoonAsPossible`（仅 deepl）、`pageLangDetectWeight`（仅 monkey/safari 改顺序）、`sameLangTranslationTheme`（仅 `translationTheme==="none"`）          | 可缓 / 按需                       |
| 门禁修复后新暴露                | `excludeRegexps`（3 条正则，`mee()`）；`defaultTranslationServicesOrder`（`MG.js`）                                                                                                                                                                                                                                               | 真缺口，单列                      |
| 已有等价                        | `initialSelectorGlobalAttributes` → `applyInitialGlobalAttributes()`；`mutationChangeDelay` → `urlChangeDebounceMs()`                                                                                                                                                                                                             | 登记                              |
| 真死配置 12 个                  | `additionalSelectors`、`atomicBlockTags`、`cacheCleanIntervalDay`、`cleanIntervalDay`、`enableDynamicIgnore`、`floatEffectParagraphNum`、`languageDetectMinTextCount`、`lineBreakRegexStr`、`longBuildDomLength`、`preWhitespaceDetectedTags`、`shadowRootSelectors`、`visibleDelay`                                              | **不接**，schema 保留仅为配置保真 |
| 接了成空壳                      | `waitForSelectorsTimeout`、`cacheMaxAgeDay`、`maxAgeDay`                                                                                                                                                                                                                                                                          | **不接**                          |

批次映射：批 1 = F-047（17.2）· 批 2+6 = F-048（17.3）· 落点 = F-049+F-050（17.4）·
按行分片 = F-052（17.5）· 批 3 = F-054（`src/content/page-language.ts` 页面级语言投票）·
批 4+5 = F-053（`src/content/page-init-gate.ts`：`domCheckTimeout` / `mainFrameMin*` /
`urlChangeDelay` 三道时序门，并顺带修站点规则 `mutationConfig.add` 覆盖被整个丢弃）。
验收口径：每批 `npm run check` + `verify:snapshot` + `test:e2e` + `test:ui`；改可观察行为后
`FORCE=1` 全量重采 16 组；**禁止**改归一化 / 比较器 / 阈值刷矩阵（F-029），采集期间禁止 build。

### 17.2 侧栏阈值豁免（F-047 · 批 1 · `Cce()` 缺两道豁免）

原版 `Cce()` 在 `translate==="no"` 判定里缺 `Ree()`（整体文本量）与 `bce()`（树内文本节点）
两道豁免；`F0()` = `meetsParagraphThreshold`、`Nee()` = `isAscii`。
`Cce()` 调用在 `translationArea === "main"` 块内 ⇒ **不拆调用点**；`body` 口径采集不受影响。
落地：`src/shared/text.ts`（`isAscii` / `meetsParagraphThreshold`）、
`src/content/exclude-regexps.ts`（`textWithinAsideLimit` / `elementExceedsAsideLimit` /
`isExcludedByM9` / `buildAsideFilterRule`、`applyInitialGlobalAttributes()` 第三参
`AsideExemptOptions` 四阈值 1000/200/67/12）；`translate==="no"` 顺序 `!y.trim() || bce || !Ree`。
注意：出厂 `initialSelectorGlobalAttributes` 用 `default-translate` 不触发，仅站点规则字面
`translate:"no"` 生效。`verify:parity` B 35→31。

### 17.3 注入 CSS 与全局属性（F-048 · 批 2+6 · 5 项出厂非空字段全部补齐）

原版三层注入：①内置 `inject.css`（`${brandId}-default-injected-css`）②主题 CSS
（`${brandId}-user-custom-style`）③动态 `${brandId}-dynamic-injected-css`；`globalStyles` 前置
追加 cssText；`globalAttributes` null 移除 / 同值跳过；初始化批处理 + `imt-translation-dir`。
**取舍 (a) 全量运行时注入**（页面只留一份 CSS，静态 `src/styles/inject.css` 仅作层①文本来源，
原版 18458 字符不入库）。
落地：新增 `src/content/style-inject.ts`（`injectCss` / `injectTranslationCss` /
`injectRuleStyles` / `buildDynamicInjectedCss` / `buildThemeCss` / `buildThemeParts` /
`THEME_OPTIONS`（17 主题 20 属性）/ `ensureContrast`（假定 `#222`、二分 24 次、回退 `#ffffff`）/
`applyGlobalStyles` / `applyGlobalAttributes` / `applyBatchGlobalAttributes` /
`applyTranslationDir` / `DEFAULT_RTL_LANGUAGES`）；`src/styles/inject.css` 重写为行为等价
（`:root` 23 条变量与原版逐条一致）；`scripts/build.mjs` 注入 `__DEFAULT_INJECT_CSS__`。
未覆盖：`root-translation-theme` 仅写不补；`immediatelyInjectedCss` 无对应 schema 字段。
`verify:parity` B 37→32。

### 17.4 落点接线与形态输入（F-049 / F-050）

**根因**：`paragraph.container` 用 `commonAncestor(Text[])` 而非原版 `GC(flatNodes)`
（`flatNodes` 含文本节点与 `stayOriginal` 元素节点）。
**修复**：`flatNodesOf(paragraph)` 取代 `elementNodesOf()`；上界 = 段落创建时的 block scope
（定案等价于 `S()` 上界覆盖式语义）；`paragraph.container = resolveCommonAncestorContainer(...)`，
`commonAncestorContainer = container`；`commonAncestor(Text[])` 保留但不再作落点。
**F-050 形态输入**：`originalShapeText(parts, delimiters)`（`e.text` 保留 `<cN>` 占位符、去其它标签）、
`isInlineByOriginalText(text, blockMinWordCount=4, blockMinTextCount=24)`、`resolveInlineShape()`。
**量证**：公式实证 342/343 = 99.7%；重采 P2-C1 落点偏移 0.5% → **0.0%**（五维全绿），
目标样本落点路径逐字一致。
**探针效力**：`tools/probe-f049-placement-sample.mjs` 可作判据；
`tools/probe-gc-bound-calibration.mjs` 仅排除性（4 候选命中率 80.4~80.5%）；
`tools/probe-gc-placement-calibration.mjs` 不可作判据（jsdom 无布局）。
**拒绝**以「登记为有意差异」替代（0.5% 也是真实偏差）。
未覆盖：D-025 不销账（缺 `Ore()` 分组等价物）；`isPreWhitespace` 参与的 `t1()` 分支未接；
BR 分支出厂 0 不触发；rootFrame 无对应对象。

### 17.5 按行分片（F-052 · F-041）

原版 `_Ne()` 在每个请求项进入批次前按 `text.split(/\r?\n/)` 拆 item：非空行一项、空行并入
suffix/prefix、超长行调句法切分器并带 `index` / `partIndex` / `sentenceTotalParts`；末尾
`suffix += "\n"`；阈值 `maxTextLength`（1800）与 `lineBreakMaxTextCount` 无关。
**关键约束**：按行拆分必须在 `t1()` 折叠换行之后（F-046 抓包实证）。
落地：`src/shared/batching.ts`（`splitSentenceParts` / `splitLongLine` / `mergeTranslatedParts` /
`assembleTranslatedSentence` / `createPartAccumulator`）；`src/content/index.ts` 先分片 → 分组 → 分批

- 跨批次累加器（对应原版跨批存活状态表）。
  **取舍 b**：长行切分器用「按空白切」替身（实测 2322 个请求项无一超 1800、最长 667）⇒ 登记已知差异。
  实施两缺陷：`forEach → for...of` 后两处 `return` 未改 `continue`（回声段落整页停译）；
  按批合并漏整句——均已有单测锁住（`tests/shared/line-split.test.ts`）。
  余项（16 组重采 / D-023 销账）已由 F-049/F-050 合并重采完成。

### 17.6 动态重扫队列（F-041 · 阶段 0～4 全完成）

**定案**：用原版 `vge()` 整条队列替换简化重扫（此前 `paragraphStableWindow` 未接线）。
8 状态 `r/i/o/a/s/l/u/shouldContinue` + 12 子函数（`g/m/p/f/h/b/y/v/x/S/C/w/A/cancel`）；
常量 `mWe=12`、`Dde=3/pWe=3`、`Bde=1000/Lde=3`、`Vp` 1100ms、tick 50ms、`dn=100`、深度上限 200；
`paragraphStableWindow===false` 时队列照常运行只短路 `hQe`；`enableObserver===false` 只清理。
**三条禁止项**：不得把 `decideParagraphParsing` 套全页容器；不得去抖换 50ms tick 仍全页重扫；
不得改归一化比较器阈值。
**六条易抄错语义**：`Y9` 不读 shouldDelay / 不写 `Vp`；`commonAncestorContainer` 来自 `VGe`
而非 scanner paragraph 容器；`g()` 末尾按折算集合大小 `A()`（全拦也空转一次 tick）；
`w()` 用 `Array.from` 快照；`Vp` 分支只删 `i/r` 不删 `Vp` 且 `continue`；
`r.clear()` 在 `await v(U)` 之前；`cancel` 不清 `Vp`。
落地：`src/content/dynamic-queue.ts`、`src/content/dynamic-rescan.ts`
（`foldRecord` / `findDirtyRoot` / `splitRoot` / `cleanRoot` / `cleanTranslatedParagraph` /
`setSkipMark` / `clearSkipMark`）、`src/content/common-ancestor.ts`（`GC()` 逐字 +
`resolveCommonAncestorContainer`）、`src/content/scanner.ts`（只读 `Paragraph.commonAncestorContainer`

- `elementNodesOf` + `ScanOptions.shouldParseParagraph/onParsed/shouldContinue`，不传则行为不变）、
  `src/shared/constants.ts`（`TRANSLATED_PARA_ATTR` = `data-imt-p`、`OWN_MUTATION_ATTR`）。
  **真机 5 坑**：清理只删 DOM 不清 `state.renders`；`splitRoot` 父级判定多「译文 wrapper」条件
  致每段 3–10 份译文；无原版 mark 管理器致整页重翻；译文 mutation 需 `OWN_MUTATION_ATTR`；
  `findDirtyRoot` body 是兜底不跳过。
  **P2 回归定案**（只在 `FORCE=1` 重采暴露）：已译段落判据 → 采用 `state.renders` 按
  「容器 + 源文本」精确匹配 + `insertTranslation` 幂等插入；三种淘汰判据：容器级（被
  `restoreParagraph` 清 `data-imt-p` 绕过、同容器多段不可区分）、`WeakSet<Text>`（in-place
  装饰重建文本节点、scan 产出非同一批对象）、最终 `state.renders`。
  时点表 P2-C1：197 → 221 → 224 → 214 → 196（漏译 0.5%、多译 0%、落点 0.5%、回声 6.1% / 6.1%）。
  重采两陷阱：`--report` 只比对不采集；采集期间禁止 build。
  验收：`tests/e2e/dynamic-rescan.test.ts`（3）+ `tests/e2e/dynamic-diff.test.ts`（3）。

### 17.7 More 抽屉 4 开关（F-055）

popup More 抽屉 4 个自造键全部换成原版键：
B3 `forceAll` → `translationArea`（`"body"` / `"main"`；选 body 清空 selectors / exclude*）；
B4 `enableNavTranslate` → `generalRule.preTranslateLimiter["side.enableTranslate"]`
（键表 `keys` / `[key].enableTranslate` / `[key].selectors`，仅 `main` 口径消费：true 并入翻译范围、
false 推入排除）；
B5 `cacheTranslate` → `config.cache` + `cacheMaxAgeDay`（内存 500 FIFO，key = 文本+语向+服务；
查询 200ms 超时；术语会话禁读缓存）；
B6 `editTranslation` → `config.enableEditTranslation`（消息 `edit:toggle`，给 `[data-imt-p]`
与译文容器设 `contenteditable="true"`）。
落地：`src/content/pre-translate-limiter.ts`、`src/background/translation-cache.ts`、popup 开关读回。
**已知差异**：B5 只做内存缓存、不做持久化 IndexedDB；`FORCE=1` 每组合新浏览器天然隔离缓存；
`preTranslateLimiter` 仅 main 口径不影响 body 采集矩阵。`verify:parity` B 27→25。
§1 的更多抽屉历史证据见归档原文。

### 17.8 第二优先级：划词 / 鼠标悬停（F-090 · F-097）

**A 口径三选定案**：(a) 完整复刻；(b) 只复刻触发链、译文走现有引擎并登记有意差异；
(c) 判不实现须同步删按钮 —— 划词/悬停取 (a)。
**原版取证要点**：`selectionchange` / `mouseup` / `mousedown` + 防抖 300ms；`triggerMode`
`direct` / `icon` / `mini`（图标 hover 200ms）；浮层类 `selection-translation-*`；
AI 流式 `sendMessageStream`、词典 `responseMode:"dictionary_or_translation"`；
悬停 `Qw()`：`mouseHoverHoldKey="Off"` / 700ms / 300ms、`mouseHoverExcludeSelectors` 19 条、
`mousePressHoldTranslateDelay` 800（非 number 兜底 1000）、`mouseHoverEffect` 默认
`translateRestore`。More 抽屉原版 2 分区 7 开关（B7 三开关：`alwaysTranslateSomeLanguage`
保留；`autoEnableSubtitle` / `enableFloatBall` 属 §3.2 不补）。
落地：F-055（17.7）、F-090（v0.0.82）`src/content/mouse-hover/index.ts`、
`src/content/mouse-hover/locate.ts`、`src/content/selection/capture.ts`、
`src/content/selection/index.ts`、`src/content/selection/prompt.ts`、
`src/content/selection/ui.ts`、`src/content/selection/word-detect.ts`、
F-097（v0.0.87）划词 v2 分区。
F-055 曾定「暂不实现」后被 F-090 推翻。

### 17.9 toast / 错误提示子系统（F-196 · F-197）

| 步骤    | 内容                     | 定案                                                                                                                                                                |
| ------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 第 1 步 | 泛化 toast 容器          | ✅ F-196：`src/content/toast.ts`（`showToast(kind, {message})`），`same-lang-toast.ts` 改薄封装                                                                     |
| 第 2 步 | 接通 `aiTranslatedCheck` | ❌ **不可复刻**（F-179 / F-180）：原版 `aiTranslated` toast 是大陆渠道专属提示，本项目无地区渠道分发 ⇒ 记录为不可复刻，不是功能缺口                                 |
| 第 3 步 | 错误出口 + 频控          | ✅ F-196：`src/content/error-report.ts`（频控逐字等价）+ `src/content/error-modal.ts`（Shadow DOM 弹窗，`action` 分支表只有 `retry` / `setting` / `changeService`） |
| 第 4 步 | 内联错误元素 + 重试协议  | ✅ F-197（v0.0.192）：`src/content/error-inline.ts`（`mountInlineError()`，挂载于 `src/content/index.ts`）                                                          |

**品牌前缀定案**：用 `imt-`（与既有约定一致），不逐字搬 `immersive-translate-` 品牌名。
**不做**：`runtimePressureToast`（出厂 false 零行为）、`enableServerDetectLanguage`（无远端）、
`settingsPageVariant`（本项目只有 modern）、`longHtmlTextLength`（效果极低）、
`waitForSelectorsTimeout`（无对应机制）。

### 17.10 渲染提交延迟（定案：**不实现** · v0.0.314）

原版存在 `shouldDeferTranslationCommit`（条件：adaptiveRenderPressureState normal/moderate/high、
`paragraphs.some(isHoverTranslate)`、`Pbe()>=8`、超长 HTML 且 `translationStartMode==="immediate"`、
`allTextLength>longHtmlTextLength`；commitBudgetMs=12；三优先级队列 ~300 行）。
**量证**（真实 Chromium 空白页构建 wrapper + `getBoundingClientRect`）：N=50 强制布局 619ms
（样式表首次计算固定开销）、100→2ms、200→2ms、**300→3ms**、500→5ms；落位循环不读布局
⇒ 无 layout thrashing。
**判定方案 C：不实现**，登记 ALIGNMENT 附量证表；理由：300 段 3ms ≪ 50ms 长任务阈值、
我方批量 flush（250/1500ms 窗口）无多优先级竞争、方案 B 解不存在的问题。

### 17.11 12 页逐段对比（F-198 终局复核 · 无未决项）

结论：3 页全等（鼠标悬停 3/3、划词 5/5、AI 专家 / AI 术语库 / AI 精翻 / 翻译规则 9/13 无尺寸差、
基本设置 7/9、快捷键 2/5、导入导出 4/5、关于 2/4）；剩余 9 项差异 = 7 项 §3.2 排除
（悬浮球 / 输入翻译 / AI Write / 禁用图片按钮 / 圈选 / 帮助与反馈 / 联系与社区 / Google Drive）

- 2 项用户裁决不复刻（基本设置「高级选项」−155 D-170；开发者「开发与调试」整页移除；
  快捷键「指定翻译服务」——原版动态命令 `service:<serviceId>` + 冲突检测，用户 2026-12-05
  「按服务绑快捷键机制不需要复刻」）+ 1 项测量不可比（翻译服务页结构不同，不适用）。
  已修：F-185 补 `defaultAlwaysTranslatedUrls`（7 条）+ `enableDefaultAlwaysTranslatedUrls`；
  三处 +24 定位；F-190 行改 `div.settings-v2-table-row` 65px；F-349~F-351 设置页 10/10 复刻完毕。
  **测量方法教训**：长序列逐页点击会中途失效 ⇒ 每页单独起浏览器；段选择器不止
  `.settings-v2-section`（还有 `-selection-block` / `-hover-block`）；必须固定视口 1400。
  最终复核：8 个可逐段对齐的页**全部对齐**（3 页全等 + 4 页仅差 §3.2 项 + 翻译服务结构不同）。

### 17.12 UI 覆盖差距清单（2026-11-18 → 2026-12-11 已收口）

判定原则：规格排除 / 改造的不算差距（登录 / 会员 / 促销 banner、文档与文本翻译、界面语言、
导航 10 项、通览模式、无品牌顶栏、服务列表用户改造形态）；真差距 = 无规格依据、原版有而本项目无。
v0.0.17～v0.0.26 已修 4 大阻塞点（服务配置未列 + 名称空、新增模型改原生 `<dialog>`、
popup 设置入口带 `#general`、主题中文名 + 预览生效）；v0.0.26 修假阳性（hash 残留、主题预览类名）。
主动覆盖测试新增 `tools/ui-probe.mjs` / `ui-interaction-probe.mjs` / `ui-field-diff.mjs`。
**收口**：本表建立于 v1.34.4 时代；此后设置页 10/10 页已全量复刻（F-349~F-351），第 5 项「观感」
类非缺陷 ⇒ 仅保留可追溯，**不再当活跃待办读**。

### 17.13 Options 设置页精修（2026-11-17 · 已完成 P0 + P1）

P0 真 bug：`cai-save` / `cai-restore` 从 `pane-catalog` 移回 `pane-custom`；
`renderAssistantOptions()` 同时填充 `a-assistant` 与 `cai-assistant`；
`saveGeneral()` 一并写 `generalRule.translationTheme` / `selectTranslationFont`。
（「站点区域」下拉已于 v0.0.101 起整体删除，见 F-111。）
P1 观感：`.section .row` 布局（label+hint 同列、控件靠右、去逐行分隔线）；
14 个 checkbox 加 `role="switch"` 复刻圆角 switch；清 11 处开发文案；`themeLabel()` 友好名；
`#panel-title` 随导航联动。
P2 **本轮不做**（登记，非 UI bug）：服务列表状态点、基本设置加翻译服务下拉、重试策略下拉、
站点规则增删、深色模式手动覆盖、搜索隐藏面板过滤、死 CSS 清理。

### 17.14 Popup UI 精修（2026-11-17 · 三轮）

第一轮：用户三张截图标注；精致圆角 switch（Chrome/Edge 不支持原生 `<input switch>` ⇒
保留 `checkbox + role=switch`）；品牌行、ⓘ 点击区 18px + focus-visible、`forced-colors` 兜底。
第二轮：下拉箭头改用 `background-color` 修通病；服务 / AI 专家补 `label + "："`；
ⓘ 移入 label 紧贴文字；删独立状态条改 footer 精简「已译 N 段」。
第三轮：**去掉「本站翻译」**（`hB()` 仅 legacy 布局调用，现代布局无；站点偏好仍由站点规则）；
抽屉改**底部抽屉**（`bottom:0` + `max-height:100%`）去留白；label 全角冒号；
清 10 个失效 i18n 键 + `TEST_FIXTURE_KEYS` 白名单。

### 17.15 UI 复刻 v3 定案（2026-11-14 收口 · 旧基线存档）

v2 方案（§0～§5）已被用户验收截图复核轮推翻；现行口径 = **§16.4 / §16.7**：
popup 主按钮双态「翻译 (⌥+⇧+A)」/「显示原文 (⌥+⇧+A)」+ 左侧 `[A]` 模式按钮；
功能按钮 2 项（鼠标悬停 / 划词翻译）；More 抽屉 4 开关全量接线（F-055）+ 3 动作按钮；
右键菜单 1 条（§16.7 定案）；设置页导航 10 项（原版 16 项按 §3.2 过滤）；
清除无运行时消费点的假开关；新增 `config:reset` + `ConfigStore.resetSettings()`。
右键菜单探针结论与 §16.7 一致（1 条、`imt-agent-toggle-page`、`Alt+Shift+A`）。

### 17.16 旧基线对齐计划（历史存档 · 已失效）

基于旧基线的对齐计划，顶部已标历史存档；现行基线统一为 v1.36.5。
摘要：`sameLangCheck` true→false、`google.retry` 1→2、`defaultTranslationServicesOrder` 22→23、
`settingsPageVariant=legacy`、`paragraphGroupingRules`、modern 布局（F-088 复刻外壳、删除 legacy）、
popup 简洁模式、快捷键 ⌥+A vs 我方 ⌥+⇧+A（有意差异）。实现记录 ALIGNMENT F-084~F-088。

### 17.17 代码保真度门禁与站点规则字段对账（原 CODE-PARITY §7/§8）

> 原 `docs/process/archive/CODE-PARITY.md` 的规范部分（2026-12-25 规整并入）；原文整体归档在
> `docs/process/archive/CODE-PARITY.md`。其 §1/§3/§4/§6/§9 是 2026-11-07～11-09 的走读流水与
> 已关闭待办，仅作追溯；现行判定以本节与 `ALIGNMENT-ORIGINAL.md`、`process/HANDOFF.md` 为准。

**保真度门禁**：`npm run verify:parity`（`scripts/verify-code-parity.mjs`）产出
`docs/process/reports/PARITY-WIRING-REPORT.md`，检测四类「有没有真参考原版」的证据：

| 段  | 检测内容                                           | 现行口径（v1.36.5）                                                                                           |
| --- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| A   | 原版 bundle 明确读取、本项目源码完全没出现的字段名 | 候选 **17**，逐条定性见 `data/parity/PARITY-A-TRIAGE.md`（全部属 §3.2 排除 / 隐私埋点 / 请求参数 / 缺子系统） |
| B   | schema 声明但源码零消费的字段                      | 声明 **177**，零消费 **23**，真缺口 **0**；逐条判定见 `data/parity/PARITY-B-TRIAGE.md`                        |
| C   | 导出函数定义了但生产零调用                         | 生产零调用 **0**（29 个仅测试引用，不算死代码）                                                               |
| D   | `CONSUMED_RULE_FIELDS` 站点规则可覆盖字段白名单    | **61** 个                                                                                                     |

门禁测试 `tests/tools/verify-code-parity.test.ts` 把口径钉死：A/B 段必须各有一份逐条定性
（`data/parity/PARITY-A-TRIAGE.md` / `PARITY-B-TRIAGE.md`，新增候选或字段必须同步定性）；
B 段表格必须给出判定列且判定值有实质理由；原版读取必须带配置前缀；取证目录缺失时抛错
不静默降级；同版本基线（v1.36.5）。**不得**在 `src/` 注释里写原版函数/字段名（会让 A 类产生虚假改善）。

**站点规则字段覆盖对账**（`CONSUMED_RULE_FIELDS`，v1.36.5 基线 814 条规则）：

- 站点规则可覆盖字段由白名单 `CONSUMED_RULE_FIELDS` 决定，未入白名单的键在 `mergeRule` 会被
  静默丢弃 ⇒ 7 个「schema 有、代码已消费、规则会覆盖」字段（`atomicBlockSelectors` /
  `additionalStayOriginalSelectors` / `initialSelectorGlobalAttributes` / `additionalInlineSelectors` /
  `targetWrapperTag` / `translationClasses` / `mutationChangeDelay`）补入白名单，
  另有 `mutationExcludeSelectors`（最高频字段）与 `mutationExcludeContainsSelectors` 实现消费后纳入；
- `.remove` 指令与 D-238 的 `.replace.[版本]` 指令已支持（`parseMergeDirective` / `mergeRule`）；
- 其余未消费键分三类：SPEC §3.2 排除子系统（`subtitleRule`/`imageRule`/`aiWriting` 等，不实现）、
  出厂死配置（v1.36.5 零引用，仅配置保真）、按「无证据不硬改」保留登记（默认配置下不生效或窄影响）；
- 当前按规则字段对账由 `npm run verify:config`（对齐路径）校验，`buildContainerSelectors` /
  `skipBuildContainerSelectors` 保留等价豁免（本项目 `allBlockTags` 已含 `TD`）。

### 17.18 展示分行标题合并与自定义 AI 专家配置同步（F-383 · 2026-12-29）

- `src/content/scanner.ts` 新增 `findDisplayLineHeadings(root, isBlock)`：
  扫描 `h1–h6` / `[role=heading]`，当其直接子元素恰好是 2～4 个 `display:block`、
  纯文本（无子元素、无换行、无 `<a>/<code>/<br>/<img>` 等）、单行 ≤80 字符且总长
  ≤160 字符时，把这些行容器登记为 `displayLineHeadingLines`。
  `scanParagraphs` 的 `walk` 在 `Q3()` 全局属性之后对这些行容器只递归子节点、
  不触发块级切分；`findBlockScope` 改用 `isScanBlock`（对这些行返回 `false`），
  于是两行文本并入同一个标题段落，容器为标题元素（如 `H1`），
  富文本部件保留两行原排版，整句一次送翻。
  单测：`tests/content/scanner.test.ts`「展示分行标题合并（F-383）」3 例；
  真机探针（TradingView `free-charting-libraries` H1「Pulse of the / financial web」）
  由 2 个请求 `["Pulse of the"]`+`["financial web"]` 合并为 1 个请求
  `["<c0> Pulse of the </c0><c1> financial web </c1>"]`。
- `src/ui/options/index.ts` `refreshOptionsFromConfig()` 在 `loadGeneral()` 之后追加
  `await loadInstalledAssistants(); renderAiCustomExperts()`：
  修复 `config:set` 触发 `storage.onChanged` 时只重读 general 配置、用旧内存
  `aiCustomAssistants` 把刚新建的专家卡片擦回空（F-383 现象 2 根因）。
  `mountAssistantDrawer()` 的 `createSaveButton` 由
  `settings-v2-action--neutral` 改为 `settings-v2-action--primary ... is-primary`，
  与同抽屉编辑态 `footerSaveButton` 一致（背景 `#ec4c8c`、白字）。
  真机探针：创建态保存按钮计算样式 `rgb(236, 76, 140)` / `rgb(255, 255, 255)`，
  保存后 `#ai-custom-list` 立即出现新建卡片。

### 17.20 AI 富文本标签保留提示 + 模式切换重翻（F-384 · 2026-12-29）

**根因**：两类 AI 服务的出厂富文本口径不同：

- 内置 `openai` / `claude` / 目录提供商（`deepseek` 等）出厂
  `dualEnableRichTranslate: false`、`translationEnableRichTranslate: true`
  （对齐原版 `default_config.json`）：双语模式 `htmlForm = false`，段落按纯文本发送
  （不含 `<a id=N>`），内容脚本渲染时无标签可还原 ⇒ 译文丢超链接。
- **自定义 AI 提供商（TokenFree，对齐原版 `custom-ai`）**：原版 `custom-ai` 的
  `default_config.json` 条目**没有任何模式专属富文本键**，只继承 `enableRichTranslate`；
  我方 `resolver.ts` 曾写死 `dualEnableRichTranslate: false` / `translationEnableRichTranslate: true`，
  导致 TokenFree 双语模式恒按纯文本发送，且 UI「启用富文本翻译」开关在双语模式失效
  ⇒ 2026-12-30 删除这两项写死值，恢复「双语 / 仅译文都按 `enableRichTranslate`」。
- Google / Microsoft 出厂 `enableRichTranslate: true` 且无模式专属键，两种模式都走
  HTML 形态，因此正常。此外大模型收到带占位标签的文本时可能把 `<a id=N>` 当噪声删掉。

**修法**：

- `src/background/services/ai.ts` `buildBody()`：检测到请求文本里含
  `/<(?:[a-zA-Z][a-zA-Z0-9-]*)\s+id=/i`（段落以 HTML 形态发送）时，在 user 消息末尾
  追加一条提示：`Keep all inline HTML tags and their id attributes unchanged (e.g.
<a id=0>...</a>), translating only the text inside them.`；纯文本段落请求体逐字不变。
- `src/background/index.ts` `config:get`：在返回 `rich` 之外同时计算并下发**另一模式**的
  `richOtherMode`（同一 `computeRichConfig` / `getServiceRichConfig` 口径）。
- `src/background/services/resolver.ts` 自定义提供商分支：删除写死的
  `dualEnableRichTranslate: false` / `translationEnableRichTranslate: true`，
  保留 `enableRichTranslate: true` 与三态覆盖 ⇒ 用户「启用富文本翻译」开关对
  TokenFree 等自定义 AI 的双语 / 仅译文两种模式都生效。
- `src/content/index.ts`：`PageState.altHtmlForm` 保存 `richOtherMode.htmlForm`；
  `switchMode(mode)` 当 `state.altHtmlForm === true && state.rich?.htmlForm === false`
  时调用 `translatePageSafe({})` 按新模式重翻并 `return`（旧译文从未含 `<a>` 标签，
  仅重渲染缓存译文无法恢复）；其余方向保持原「重渲染缓存译文、不重新请求」语义。

**验证**：

- `tests/background/ai-batch-size-8.test.ts` 新增 2 例：含 `<a id=0>` 的请求追加提示、
  纯文本段落请求体不变；
- `tests/content/mode-switch-rich-upgrade.test.ts` 锁定「双语(htmlForm=false) →
  仅译文(htmlForm=true) 必须重读 `config:get` 并重翻」：先 `translate:start` 出双语
  wrapper，background 翻转 `configMode` 后派发 `mode:changed`，断言 `config:get`
  次数增加、`translate:with-service` 次数增加且双语 wrapper 清零；去掉 `switchMode`
  重翻分支或去掉 `richOtherMode` 下发均变异必红；
- `tests/background/service-rich-translate.test.ts` 新增 3 例（F-384 续）：
  自定义提供商出厂双语/仅译文都走 HTML 形态、用户关闭富文本则两模式都关、
  目录提供商 deepseek 保持双语关/仅译文开。
- `npm run check` 3317/3317 全通过。
