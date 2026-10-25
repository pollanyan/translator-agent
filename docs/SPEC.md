# 网页翻译插件重建（translator-agent）

> 本文档为项目规格说明（Spec）。**详细设计方案另见 `docs/DESIGN.md`**，两者分离：
> 本文档只定义「做什么 / 不做什么 / 怎么算完成」，设计文档定义「怎么做」。

---

## 0. 目标与定位

基于原插件 **Immersive Translate v1.34.3** 的**行为**，做一个**干净重实现**的浏览器翻译扩展。

- 目标：**行为等价 + 拥有可维护源码**，以便后续优化与修复。
- 不是逐字节复制原产物；原插件仅作行为参考与逆向来源。
- 产出物可独立迭代、可扩展、可回归验证。

---

## 1. 输入材料

| 材料                               | 路径                                                                                                    | 用途                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 原插件（逆向来源，**不作再分发**） | `/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.3_0` | 行为对拍目标                                   |
| 逆向证据                           | `translator-agent/recovery/`                                                                            | wakaru 解包 / 反混淆 / 语义映射 / 原版默认配置 |
| 历史版本                           | `translator-agent-backup2/`                                                                             | **仅作反例与结论参考**                         |
| 上一版逆向产物（1.33.3 基线）      | `translator-agent/recovery/`（现存）                                                                    | 用于 1.33.3 → 1.34.3 差异比对                  |

**backup2 复用口径（默认）**

- ✅ 可复用：`recovery/` 逆向证据、`docs/` 中的结论与对齐报告
- ❌ 不复用：`src/` 实现代码（避免继承已知 BUG），仅作反例阅读

---

## 2. 逆向基线口径（已确认：重跑）

- **重跑一次 v1.34.3 的解包**，产出新的 `recovery/`（wakaru 1.14.0，已全局安装）。

- 解包目标（按体积/重要性排序）：

  | 文件               | 体积    | 说明                     |
  | ------------------ | ------- | ------------------------ |
  | `content_main.js`  | 4.27 MB | 内容脚本主逻辑（核心）   |
  | `options.js`       | 4.04 MB | 设置页                   |
  | `side-panel.js`    | 3.39 MB | 侧边栏                   |
  | `popup.js`         | 1.98 MB | 工具栏弹窗               |
  | `background.js`    | 1.67 MB | Service Worker（服务层） |
  | `offscreen.js`     | 1.18 MB | Offscreen document       |
  | `content_guard.js` | 33 KB   | 内容脚本注入守卫         |

- 同步重取：`default_config.json` / `default_config.content.json`（原版完整配置）、
  `request_modifier_rule.json`、`semantic-notes/`（语义映射表）。

- **差异分析**：与现存 1.33.3 基线做对比（REA `compare_bundles` / `compare_application_versions`），
  产出 `docs/DELTA-1.33.3-to-1.34.3.md`，明确哪些规则/协议/端点在 1.34.3 有变化。
  **不允许基于推测填补差异**，无证据的改动一律不实现。

---

## 3. 功能范围

### 3.1 要实现

- **整页翻译**：双语对照 / 仅译文 两种模式
- **段落切分与判定**（与原插件一致）：段落门槛、inline/block 判定、富文本标记与还原、
  站点规则（800 条规则中影响翻译的部分）、正文区域发现
- **翻译引擎层**（已确认口径）：
  - Google / Bing **免费引擎**为默认
  - 自定义 AI 引擎：配置界面与字段定义见 **§3.4**
  - **失败降级**：`fallbackToFreeEngines`（默认开启）
  - **不做**任何官方服务对接（与「排除登录与会员」一致）
- **配置页**：包括基本配置、翻译服务(配置界面与字段定义见 **§3.4**)、AI 专家、AI 术语库、划词翻译、鼠标悬停、快捷键、进阶设置、导入导出与关于，各个配置页中的具体配置项以及默认值请参考原插件，未实现的功能相应的配置项也去除
- **UI**：需要实现popup、options与右键菜单，不需要实现side panel
- **快捷键**：仅保留网页翻译相关；其余随被排除功能一并移除
- **内容脚本**：主内容注入 + 动态 DOM 监听（MutationObserver）

### 3.2 明确不实现

登录与会员、AI Write、视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格、
使用教程、更新日志、隐私持续保护中、问题反馈/咨询客服、PDF 翻译。

### 3.3 允许改进（受控）

原插件存在明确 BUG 或有更优实现时允许改进，但必须：

- (a) 在代码注释与 `docs/ALIGNMENT-ORIGINAL.md` 中记录：**原行为 / 问题 / 改进点 / 证据指针**；
- (b) 不得改变已定义的对外契约（配置字段名、消息协议、DOM 落点结构）；
- (c) 涉及行为差异时，必须在对比测试中显式标注为「有意差异」。

---

## 3.4 AI 引擎配置界面

配置界面参照 **DeepSeek Harness（DSH）** 的模型配置界面结构，分为两个 Tab：
「第三方模型提供商」与「自定义模型 API」；
在 DSH 的通用字段之外，**补充原插件翻译服务的配置项**。

### 3.4.1 Tab 一：第三方模型提供商

用途：从内置目录中选择提供商，填入其 API 密钥即可使用。

| 字段           | 控件          | 必填 | 说明                                                                                                        |
| -------------- | ------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| 提供商         | 下拉选择      | 是   | 首批内置目录见 §3.4.3                                                                                       |
| API 密钥       | 密码框        | 否   | 留空则使用环境变量；未检测到环境变量时提示：`未检测到环境变量。请填写 API 密钥，或设置环境变量 <ENV_VAR>。` |
| **自定义设置** | 折叠组        | —    | 展开后显示下列字段                                                                                          |
| └ API 地址     | 输入框        | 否   | 默认由提供商配置；框下提示该提供商的地址相关环境变量，如 `提供商地址配置: AWS_REGION, AWS_DEFAULT_REGION`   |
| └ 模型目录     | 列表 + 操作条 | 否   | 操作：`恢复默认模型`（还原内置清单）、`获取可用模型`（调用提供商接口拉取）                                  |
| └ 模型条目     | 行内编辑      | —    | 每行含：模型 ID（必填）、显示名称、展开查看详情、删除按钮                                                   |
| └ 添加模型     | 按钮          | —    | 新增一条模型目录项                                                                                          |

- **校验**：模型 ID 不能为空，错误定位到具体条目，格式 `模型 N: 模型 ID 不能为空。`
- **操作**：取消（丢弃改动）/ 保存

### 3.4.2 Tab 二：自定义模型 API

用途：连接中转站、自部署服务或其他兼容 OpenAI / Anthropic 协议的接口，
需填写 API 地址、协议和模型。

| 字段        | 控件                  | 必填 | 说明                                                                                      |
| ----------- | --------------------- | ---- | ----------------------------------------------------------------------------------------- |
| Provider ID | 输入框                | 是   | **以小写字母开头**的标识；在请求中唯一标识该提供商，并用于派生凭据名（如 `acme-gateway`） |
| 显示名称    | 输入框                | 否   | UI 中展示用名称                                                                           |
| API 地址    | 输入框                | 是   | 如 `https://gateway.example/v1`                                                           |
| API 协议    | 下拉选择              | 是   | 三选一，见 §3.4.4                                                                         |
| API 密钥    | 密码框                | 否   |                                                                                           |
| 模型目录    | 列表 + `获取可用模型` | 否   | 目录为空时，模型选择器不显示任何模型，但**目录外的模型 ID 仍可直接发送**                  |
| 添加模型    | 按钮                  | —    | 同上                                                                                      |

- **操作**：取消 / **创建提供商**

### 3.4.3 内置提供商目录（首批）

`OpenRouter`、`OpenCode`、`DeepSeek`、`MiniMax`、`GLM`、`Kimi`、`MiMo`

每个内置提供商至少需定义：默认 API 地址、密钥环境变量名、默认模型清单
（供「恢复默认模型」使用）、是否支持「获取可用模型」、所支持的 API 协议。

> 目录以**数据驱动**方式定义（单一 provider 目录 + zod schema），
> 新增提供商只需追加数据，不改代码路径。

### 3.4.4 API 协议

| 协议                    | 端点形态                       | 说明                              |
| ----------------------- | ------------------------------ | --------------------------------- |
| OpenAI Chat Completions | `POST {base}/chat/completions` | OpenAI 兼容格式，主流中转站均支持 |
| OpenAI Responses        | `POST {base}/responses`        | OpenAI 新一代格式                 |
| Anthropic Messages      | `POST {base}/messages`         | Anthropic 原生格式                |

- 批次分隔：原插件 AI 服务以 `%%` 分隔同一请求内的多个段落，**须保持一致**
- Anthropic 侧需补 `anthropic-dangerous-direct-browser-access` 头
- 拒答过滤：原插件用 `ignoreResRegexs` 过滤「抱歉…」类拒答响应，须保留该能力

### 3.4.5 AI 翻译通用字段（原插件翻译服务补充项）

以下字段来自原插件翻译服务设置，字段名以原版服务注册表
（`recovery/original-services-index.json`）与原版默认配置为准。

| UI 字段            | 控件             | 默认                               | 原插件对应                     | 说明                                                                                                                           |
| ------------------ | ---------------- | ---------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| 启用 AI 智能上下文 | 开关             | 关                                 | AI 上下文分析                  | 翻译前分析文章主题与写作风格，为后续翻译提供上下文参考。原插件标注「仅会员可用」；本项目不实现会员（§3.2），故**不设会员门槛** |
| AI 专家            | 下拉选择         | 通用                               | prompts 集合                   | 指定 AI 专家提供翻译策略；对应原插件的提示词预设                                                                               |
| 每秒最大请求数     | 数字输入         | 5                                  | `limit`                        | 超过限额的请求进入排队，等待下一秒开始                                                                                         |
| 启用富文本翻译     | 开关             | 关                                 | `enableRichTranslate`          | 开启后保留原文的链接与样式效果（对应原插件的 inline 标签标记与还原机制）                                                       |
| AI 批量翻译模式    | 下拉选择         | 增强模式                           | AI 批量模式                    | 增强模式：自动校验段落完整性、局部重试缺失内容、依文本与模型能力动态调整批次                                                   |
| 系统提示词         | 多行文本         | 原插件默认值                       | `systemPrompt`                 | **逐字保留原插件默认提示词原文**，不重写、不「优化」                                                                           |
| 用户提示词         | 多行文本         | `Translate to {{to}}:\n\n{{text}}` | `userPrompt`                   | 发送给模型的指令部分                                                                                                           |
| 每批最大段落数     | 数字输入（1–32） | 8                                  | `maxTextGroupLengthPerRequest` | 每批段落上限；可处理内容较少时实际数量可能低于上限，剩余段落进入后续批次                                                       |

**提示词占位符**（原版配置中实际出现，按用途归类）

| 占位符                                                                         | 用途                    | 出现次数（原版） |
| ------------------------------------------------------------------------------ | ----------------------- | ---------------- |
| `{{text}}`                                                                     | 待翻译正文              | 66               |
| `{{to}}`                                                                       | 目标语言                | 47               |
| `{{from}}`                                                                     | 源语言                  | 20               |
| `{{terms_prompt}}`                                                             | 术语库提示              | 48               |
| `{{title_prompt}}` / `{{summary_prompt}}`                                      | 标题 / 摘要提示         | 47 / 47          |
| `{{imt_style_guide}}`                                                          | 风格指南                | 25               |
| `{{imt_terms}}` / `{{imt_terms_with_domain}}` / `{{imt_terms_without_domain}}` | 术语（总/带域/不带域）  | 2 / 2 / 2        |
| `{{context_text}}` / `{{summary_context}}`                                     | 上下文（AI 智能上下文） | 6 / 1            |
| `{{target_language}}`                                                          | 目标语言（另一写法）    | 7                |

> 实现时以原版 `default_config.json` / `default_config.content.json` 为准，
> 上表是首次扫描的结果，可能还有未覆盖的占位符。

### 3.4.6 与原插件的对齐要求

- 上述字段的**名称、占位符、默认值、取值范围**必须与原插件一致
- 原插件的**默认系统提示词逐字保留**；任何改动必须按 §3.3 记为「有意差异」
- 每批最大段落数 UI 上限 1–32、默认 8；原插件各服务的
  `maxTextGroupLengthPerRequest` 实际值不同（如 `gemini` 为 4），
  **服务级配置可覆盖 UI 默认值**
- 所有字段通过 zod schema 校验（§4.3）：
  内置提供商目录、自定义提供商记录、AI 通用设置各一个 schema

### 3.4.7 凭据与环境变量

- API 密钥留空时，读取该提供商的密钥环境变量
- 未检测到对应环境变量时，给出明确的提示文案（见 §3.4.1）
- 自定义提供商的 Provider ID 用于**派生凭据名**，
  凭据统一存放在 `chrome.storage.local`（不写进 `default_config.json`）

---

## 4. 技术约束

### 4.1 运行环境

- **Manifest V3**，Chromium 内核；目标 Edge 桌面版（当前 `Microsoft Edge 155.0.4283.62`）
- 仅开发模式加载，本阶段不做商店发布
- 零外部 UI 框架依赖；CSP 严守 MV3（禁 eval / 内联脚本）
- 遵循 `chrome-extensions` skill 的 MV3 规范、`modern-web-guidance` 的前端规范
- 生成代码前用 `semgrep_scan` 扫描安全性
- 新代码保存至 `/home/yanbaoliang/work/translator-agent`
- **版本号自 `0.0.1` 起，只递增修订号（patch），不跳大版本**

### 4.2 语言与构建：TypeScript

**源码一律用 TypeScript**，理由是本项目的主要风险是「把原插件 102 个服务定义、
多个私有翻译协议、DOM 落点契约 1:1 搬错字段」——这类错误在运行时是静默的，
类型系统能在编译期拦住。

| 项         | 选型                               | 说明                                           |
| ---------- | ---------------------------------- | ---------------------------------------------- |
| 源码语言   | TypeScript 5.9.3（`strict: true`） | 目标 ES2022                                    |
| 类型检查   | `tsc --noEmit`                     | **只做类型门禁，不产出运行代码**               |
| 打包       | esbuild 0.25.12 `--bundle`         | MV3 要求 content script / SW 为单文件无 import |
| 浏览器类型 | `@types/chrome` 0.3.6              | 完整 chrome API 声明                           |
| Node 类型  | `@types/node` 24.19.2              | 与 Node 24.21.0 运行时对齐                     |
| 测试运行   | `node --test "tests/**/*.test.ts"` | Node 24 原生类型剥离，**无需 ts-node**         |

**工程约束**

- `erasableSyntaxOnly: true` —— 禁止 enum / namespace / 参数属性 / 装饰器，
  保证 TS 全部可被 Node 类型剥离、esbuild 与 node 行为一致
- `verbatimModuleSyntax: true` + `isolatedModules: true` —— 类型导入必须写 `import type`
- `noUncheckedIndexedAccess: false` —— 段落切分大量依赖数组下标，先不开启，
  待对照测试稳定后按模块逐步放开
- **两个 tsconfig，lib 不得混用**（DOM 与 WebWorker 同 program 会重复声明）：
  - `tsconfig.json` → lib `ES2022 + DOM + DOM.Iterable`，types `chrome + node`，
    include `src`（排除 `src/background`）与 `tests`
  - `tsconfig.worker.json` → lib `ES2022 + WebWorker`，types `chrome`，
    include `src/background`（Service Worker 无 DOM，`URL`/`fetch` 来自 WebWorker lib）
- 单元测试中 `chrome` 全局不存在，**需在测试侧打桩**（storage 用 `fake-indexeddb`，
  其余 API 按需 mock）

### 4.3 配置校验：zod

**为什么引入 zod**：本项目有三类「外部且易腐」的数据——原版 `default_config.json`
（102 个服务定义）、用户写入 `chrome.storage.local` 的设置、翻译服务的 API 响应。
这些数据的错误在运行时是**静默的**（表现为「翻译不工作，但没有任何报错」）。

zod 提供运行时校验，并用 `z.infer` **反推 TypeScript 类型**，使 schema 成为唯一事实来源，
避免「手写 interface + zod schema」双份维护导致的漂移。

**三层校验职责**

| 层     | 手段                             | 出错处理                              |
| ------ | -------------------------------- | ------------------------------------- |
| 编译期 | TS 类型（由 `z.infer` 派生）     | 编译失败                              |
| 入口   | zod parse：用户配置、导入的 JSON | **回退默认值 + 记录诊断**，不抛错中断 |
| 出口   | zod parse：翻译服务响应          | 判定该引擎失败 → 触发降级             |

**校验对象**

1. **用户设置**（`chrome.storage.local`）：语言对、开关、主题、站点规则开关
2. **服务定义**（来自 `default_config.json`）：按 provider 分类的必填字段
   （endpoint / headers / model / auth / 限流参数），用 discriminated union 区分
   Google / Bing / DeepL / OpenAI 兼容 / Claude / Gemini；
   另含 §3.4 的**内置提供商目录**、**自定义提供商记录**、**AI 通用设置**三个 schema
3. **站点规则**：原版规则结构（裸键 = 替换 / `.add` = 追加 / `.remove` = 移除）
4. **翻译服务响应**：数组/分页结构与字段类型

**约定**

- schema 统一放在 `src/shared/schema/`
- **任何外部数据进入系统前必须过一次 schema**；解析失败一律「回退 + 诊断」，不静默吞错
- 诊断信息必须带**字段路径**，便于定位「原版配置的哪一项不兼容」
- **向前兼容**：原版 102 个服务中我们只实现 6 类，其余必须**跳过而非报错**——
  未识别项用 loose object（zod v4 的 `z.looseObject()`）承载，
  只对**已支持的 provider** 施加 discriminated union 严格校验
- 原版 `default_config.json` 体积较大，**只解析一次并缓存**解析结果，不在热路径重复 parse

**zod 版本**：`^4.6.7`（v4 的 `z.infer` 与 `z.discriminatedUnion` 满足需求）

### 4.4 依赖

已装齐（`package-lock.json` 已生成，npm registry 使用 `https://registry.npmmirror.com`）：

```
dependencies:                    （运行时依赖，会被打进 bundle）
  zod ^4.6.7

devDependencies:                 （仅构建/测试期使用）
  @types/chrome ^0.3.6      esbuild ^0.25.12        fake-indexeddb ^6.2.6
  jsdom ^30.1.3             puppeteer-core ^25.14.0  simple-icons ^16.35.0
  @types/node ^24.19.2      typescript ^5.9.3
```

> `zod` 放在 `dependencies` 而非 `devDependencies`：配置校验是运行时行为，
> zod 会被 esbuild 打进 bundle，属于真实运行时依赖。
>
> `package.json` 中的 `scripts`（build / watch / typecheck / test / clean）
> 目前指向尚未创建的 `scripts/build.mjs`，将在实现阶段补齐。

---

## 5. 开发流程（遵循 feature-dev）

1. **探索**：`code-explorer` 摸清 `recovery/` 与 backup2 结论，产出结论摘要
   → 本步包含第 2 节的 1.34.3 重解包与版本差异分析

2. **设计**：先写

   - `docs/SPEC.md` —— 需求边界与验收标准（**本文件**），开发启动后可以继续更新该文档
   - `docs/DESIGN.md` —— 详细设计方案（模块划分、数据流、消息协议、DOM 落点结构、配置 schema（zod）、错误处理），开发启动后可以继续更新该文档
   - `docs/DELTA-1.33.3-to-1.34.3.md` —— 版本差异与证据

   **经审阅确认后才写代码**

3. **实现**：按设计分模块实现；涉及原插件具体行为时先取 REA 证据，并把证据指针写入代码注释

4. **评审**：功能完成后走 `requesting-code-review`；收到意见按 `receiving-code-review` 的要求**先核实再处理**

5. **迭代**：每轮升 patch 版本号并记录 CHANGELOG

---

## 6. 测试与验证

### 6.1 测试层级

- **单元测试**：段落切分规则、判定门槛、服务协议编解码、配置合并、DOM 落点渲染、降级逻辑
- **E2E 测试**：`puppeteer-core` 驱动浏览器，无头运行用 `xvfb-run`
- **对比测试**：同一页面、同一引擎、同一模式下采集双方 DOM，输出五维指标
  —— 漏译 / 回声 / 多译 / 落点差异 / 措辞差异

### 6.2 验证浏览器（已确认）

- **开发过程中：以 Edge 为主**进行全部验证
- **最终收尾：Edge + Chrome 一起跑一遍**完整对比

> 本机可用：`/usr/bin/microsoft-edge` (155.0.4283.62)、`/usr/bin/google-chrome` (153.0.8010.36)、`xvfb-run`

### 6.3 对比网址（至少覆盖这 4 个）

```
https://code.claude.com/docs/en/desktop-linux
https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2
https://github.com/deepseek-ai/deepseek-harness/blob/master/README.md
https://developer.chrome.google.cn/docs/modern-web-guidance/get-started
```

---

## 7. 验收标准（DoD）

- [ ] 扩展可在 Edge 开发模式加载，无 manifest / 权限报错
- [ ] 上述 4 个网址在 `双语 × Google`、`双语 × Bing`、`仅译文 × Google`、`仅译文 × Bing` 四种组合下均完成整页翻译
- [ ] 对比测试：**仅译文模式漏译 = 0、落点差异 = 0、措辞差异 ≤ 15%**；双语模式回声记为已解释的有意差异
- [ ] 单元测试与 E2E 测试全部通过，测试命令写入 README
- [ ] Edge 与 Chrome 双浏览器最终验证通过
- [ ] 文档齐备：`SPEC.md`、`DESIGN.md`、`ALIGNMENT-ORIGINAL.md`、`DELTA-1.33.3-to-1.34.3.md`、`COMPARISON.md`

---

## 8. 交付物

可加载的 `dist/` 构建产物 + 完整源码 + 单元测试 + E2E 测试 + 对比测试脚本 + 上述文档。

---

## 9. 决策记录

| 日期       | 议题             | 决策                                                                                                                                                               |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-10-25 | 翻译引擎来源     | Google/Bing 免费引擎 + 自定义 AI 引擎 + 降级；不做官方服务对接                                                                                                     |
| 2026-10-25 | backup2 复用口径 | 只复用 `recovery/` 逆向证据与 `docs/` 结论，不复用 `src/` 代码                                                                                                     |
| 2026-10-25 | 逆向基线         | 重跑 v1.34.3 解包，替换现有 1.33.3 基线并产出差异文档                                                                                                              |
| 2026-10-25 | 验证浏览器       | 开发期以 Edge 为主，最终 Edge + Chrome 一起验证                                                                                                                    |
| 2026-10-25 | 源码语言         | **TypeScript**（strict）+ esbuild 打包 + tsc 类型门禁；双 tsconfig（DOM / WebWorker）                                                                              |
| 2026-10-25 | 配置校验         | **zod v4** —— schema 单一事实来源，`z.infer` 反推 TS 类型；入口失败回退、出口失败降级                                                                              |
| 2026-10-25 | AI 引擎配置界面  | 参照 DSH 双 Tab 结构（第三方模型提供商 / 自定义模型 API）+ 原插件补充字段；首批内置 7 家：OpenRouter、OpenCode、DeepSeek、MiniMax、GLM、Kimi、MiMo；API 协议三选一 |
