# 象译 · 翻页通事 - AI 双语网页翻译｜网页翻译 划词翻译 双语对照（translator-agent）

双语对照（原文 / 译文）网页翻译扩展，支持 Chromium / Edge 等浏览器。
内置谷歌翻译、微软翻译与大模型翻译，默认免 API Key 即可使用；相比整页替换式翻译，保留原文对照，大模型译文可达人工翻译水平。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green.svg)](public/manifest.json)
[![Node.js ≥ 22.18](https://img.shields.io/badge/Node.js-%E2%89%A522.18-339933.svg)](package.json)
[![Version](https://img.shields.io/badge/version-0.1.2-orange.svg)](CHANGELOG.md)

## 目录

- [快速开始](#快速开始)
- [为什么用象译](#为什么用象译)
- [主要特性](#主要特性)
- [配置](#配置)
- [使用](#使用)
- [开发](#开发)
- [文档](#文档)
- [项目状态](#项目状态)
- [品牌与图标](#品牌与图标)
- [贡献](#贡献)
- [许可](#许可)

## 快速开始

**环境要求**：Node.js 22.18 及以上（项目使用 24.21 验证）、npm，以及 Edge 或 Chrome 120 及以上。

### 1. 安装到浏览器

**Edge（推荐，应用商店一键安装）**：打开 Microsoft Edge Add-ons 商店页面 [象译 · 翻页通事](https://microsoftedge.microsoft.com/addons/detail/%E8%B1%A1%E8%AF%91-%C2%B7-%E7%BF%BB%E9%A1%B5%E9%80%9A%E4%BA%8B-ai-%E5%8F%8C%E8%AF%AD%E7%BD%91%E9%A1%B5%E7%BF%BB%E8%AF%91/gpepjhnpicojfaflcjjklepcklbdecll)，点击「获取」→「添加扩展」。

**Chrome（暂未上架 Chrome Web Store，手工加载）**：从 [Releases](https://github.com/pollanyan/translator-agent/releases) 下载 `extension.zip`，解压到一个独立文件夹（确保该文件夹直接包含 `manifest.json`），然后：

1. 打开 `chrome://extensions`
2. 开启右上角「开发者模式」
3. 点击「加载已解压的扩展程序」，选择解压后的文件夹
4. 点击工具栏的拼图图标，把「象译」固定到工具栏

> 说明：Chrome 启动时可能提示「请停用开发者模式扩展」，这是未上架扩展的正常提示，选择保留即可；请不要删除解压后的文件夹。

### 2. 从源码构建（开发者）

**环境要求**：Node.js 22.18 及以上（项目使用 24.21 验证）、npm，以及 Edge 或 Chrome 120 及以上。在仓库根目录执行：

```sh
npm install          # 国内网络可加 --registry=https://registry.npmmirror.com
npm run build
```

构建产物在 `dist/`（共 85 个文件：扩展清单、页面与脚本、样式、22 种语言文案、814 条站点规则，以及图标与图标说明）。

> **macOS 提示**：若 `node_modules/@esbuild/` 只带 `linux-x64` 包，`npm run build` 会报平台错误。
> 补齐：`npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12`。
> 构建脚本会先清空 `dist/` 再打包，失败后请重跑一次成功构建恢复产物。

然后打开 `edge://extensions`（Chrome 为 `chrome://extensions`），开启开发者模式，点击「加载解压缩的扩展」，选择仓库里的 `dist/` 目录即可。

### 3. 基本使用

1. 打开任意英文网页。
2. 点击工具栏的「象译」图标，保持默认配置：微软翻译（Bing）免密钥服务、双语对照、源语言自动检测、目标语言简体中文。
3. 点击「翻译」，原文旁边会出现译文；按钮变为「显示原文」，再次点击即可还原。

需要谷歌翻译、DeepL、OpenAI、Claude、Gemini 等服务时，在设置页「翻译服务」中选择并填写相应密钥、地址与模型即可。

## 为什么用象译

- **双语对照，保留原文**：与谷歌翻译、微软翻译等整页替换式网页翻译不同，象译按段落把译文就地插在原文旁边，保留原文、链接与页面样式，并可一键切换「仅译文」。
- **大模型翻译，达到人工翻译水平**：支持 OpenAI、Claude、Gemini 等大模型，可结合上下文、术语库与自定义提示词翻译，译文质量可达到人工翻译水平。
- **常用引擎开箱即用**：内置谷歌翻译、微软翻译（默认免密钥）等服务，无需注册即可翻译；需要更强质量时再切换大模型或自定义服务。
- **为长文与真实站点优化**：内置 814 条站点适配规则，支持整页 / 仅正文 / 翻译到页尾、划词翻译、悬停翻译与词典式释义。
- **隐私优先**：不采集遥测、无后台上报，密钥只保存在浏览器本地。

## 主要特性

- **双语对照 / 仅译文一键切换**：按段落就近插入译文，保留页面原有结构、链接与样式
- **多种翻译范围**：整页 / 仅正文 / 翻译到页尾，支持内嵌页面与滚动加载内容
- **多种翻译服务**：谷歌翻译、微软翻译（默认免密钥）、DeepL，以及 OpenAI、Claude、Gemini 等大模型与自定义兼容服务
- **AI 阅读辅助**：AI 精翻、AI 专家提示词、AI 术语库与站点精翻预设
- **划词 / 悬停翻译**：选中文字或按住触发键悬停即可翻译，单词提供词典式释义；触发方式与快捷键可配置
- **站点适配**：内置 814 条站点规则，在设置页「翻译规则」中管理
- **完整界面**：22 种界面语言、右键菜单与 7 条网页翻译快捷键（2 条默认键位）
- **隐私优先**：无遥测、无后台上报，密钥只保存在浏览器本地
- **配置可迁移**：设置页支持导入 / 导出配置

## 配置

| 项                | 默认值 / 位置                       | 说明                                                                         |
| ----------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| 翻译服务          | 微软翻译（Bing，免密钥）            | 在设置页「翻译服务」切换谷歌翻译、DeepL、OpenAI、Claude、Gemini 或自定义服务 |
| 显示模式          | 双语对照                            | 点击工具栏图标切换；可切换为「仅译文」                                       |
| 源语言 / 目标语言 | 自动检测 → 简体中文                 | 点击工具栏图标切换                                                           |
| 界面语言          | 中文（共 22 种）                    | 在设置页「基本设置」切换                                                     |
| API 密钥          | 仅保存在浏览器本地                  | 不写入日志、不上报                                                           |
| 站点规则          | 814 条                              | 在设置页「翻译规则」管理                                                     |
| 配置导入 / 导出   | 设置页「导入 / 导出」               | 支持跨设备迁移配置，可选择是否包含术语库                                     |
| 快捷键            | 浏览器扩展快捷键 + 设置页「快捷键」 | 默认键位见[快捷键](#快捷键)，其余命令可按需录制                              |

## 使用

除上面的基本使用外，常用操作入口如下：

- **划词 / 悬停翻译**：在设置页「划词翻译」「鼠标悬停」中启用并配置触发方式；选中文字弹出浮标 / 译文，或按住触发键悬停段落获取译文。
- **翻译范围与样式**：翻译范围、译文样式、AI 精翻、术语库、站点规则与快捷键都在设置页中管理。
- **工具栏面板**：切换翻译服务、源语言 / 目标语言、显示模式；触发翻译、翻译到页尾、只翻译正文、切换模式、取消正在进行的翻译、划词翻译、鼠标悬停翻译、打开设置页。
- **设置页**：基本设置、鼠标悬停、划词翻译、翻译服务、AI 专家、AI 术语库、AI 精翻、翻译规则、快捷键、导入 / 导出、关于。
- **右键菜单**：翻译当前网页 / 显示原文（随页面翻译状态翻转）、打开设置页。

### 快捷键

浏览器级默认快捷键（可在浏览器扩展快捷键页或设置页「快捷键」页调整）：

| 快捷键        | 功能                       |
| ------------- | -------------------------- |
| `Alt+Shift+A` | 翻译当前网页 / 取消        |
| `Alt+Shift+W` | 翻译整个页面（含内嵌页面） |

其余网页翻译命令（仅译文切换、翻译到页尾、翻译主框架、蒙层主题、悬停直接翻译）默认未绑定，
可在设置页「快捷键」页录制或修改。

## 开发

### 常用命令

| 命令                                             | 作用                                                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `npm run build` / `npm run watch`                | esbuild 打包到 `dist/`（watch 模式自动重建）                                                                     |
| `npm run typecheck` / `npm run typecheck:worker` | DOM / Service Worker 两套上下文的 `tsc --noEmit`                                                                 |
| `npm test`                                       | `node --test` 日常单测（290 个测试文件、3267 个用例，不含 `tests/align/`）                                       |
| `npm run test:align`                             | 原版对齐测试（`tests/align/*.test.ts`，17 个用例；仅修 BUG / 补复刻遗漏 / 同步原版时运行）                       |
| `npm run check`                                  | **九步**日常门禁（lint / format / 两套 tsc / test / 清单 / 文案 / UI 控件 / 文档事实；不依赖取证副本或对齐快照） |
| `npm run check:align`                            | 对齐门禁（需本机取证副本；含 `sync:original --check`、live 校验、`test:align`、保真度诊断与快照检查）            |
| `npm run sync:original`                          | 从本机原版 v1.36.5 解包副本重建 `data/site-rules.json` 与 `.cache/align/`（对齐快照不入库），并打印变更摘要      |
| `npm run lint` / `npm run lint:fix`              | ESLint 静态检查 / 自动修复                                                                                       |
| `npm run format` / `npm run format:check`        | Prettier 全量格式化 / 只检查                                                                                     |
| `npm run security:scan`                          | semgrep 安全扫描                                                                                                 |
| `npm run coverage`                               | 带覆盖率的日常单测                                                                                               |
| `npm run coverage:src`                           | 只统计 `src/**/*.ts` 的 Node 原生覆盖率（同名模块不合并，数值偏低，不作达标依据）                                |
| `npm run test:performance`                       | 三项性能门槛 + loading 回归                                                                                      |
| `npm run test:ui`                                | popup / options 截图冒烟                                                                                         |
| `npm run test:e2e`                               | 真浏览器交互回归（配置闭环 / 扩展 / 翻译链路，需先 `npm run build`）                                             |
| `npm run clean`                                  | 清理 `dist/`                                                                                                     |

真浏览器 e2e 默认不进 `npm test`，需显式开启：

```sh
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
# 等价于 npm run test:e2e；Linux 无显示环境加 xvfb-run -a 前缀
# 浏览器可用 BROWSER_PATH / CHROME_PATH / EDGE_PATH 覆盖
```

品牌版 Chrome 禁止命令行 `--load-extension`，Chrome 侧需人工加载扩展后由采集器 `--attach` 接管。

单文件与单用例：

```sh
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" tests/content/scanner.test.ts
```

### 代码与测试约定（摘要）

- **双 tsconfig**：DOM 上下文与 Service Worker 上下文必须分开，两套 lib 放进同一 program 会重复声明。
- **MV3 硬约束**：content script 与 service worker 产出为单文件、无 import 的 esbuild bundle；
  `tsc` 只做类型门禁，不产出运行代码。
- **相对导入带 `.ts` 后缀**；`erasableSyntaxOnly` 禁用 enum / namespace / 参数属性 / 装饰器；
  配置 schema 一律用 `zod` 放在 `src/shared/schema/`。
- **测试命名**：`*.test.ts` 进默认门禁；唯一的 `*.spec.ts` 是刻意避开门禁 glob 的浏览器性能测试，
  由 `npm run test:performance` 显式运行，**不要改名**。

### 架构

```text
src/
  shared/            跨上下文共享
    schema/          zod schema（配置的单一事实来源）
    protocol/        消息协议
    providers/       提供商目录数据
    constants.ts / lang.ts / text.ts / url.ts / safe-regex.ts
  background/        Service Worker：翻译请求、调度、限流、降级、配置持久化
    services/        服务基类 + Google / Bing / DeepL / OpenAI / Claude / Gemini
  content/           内容脚本：DOM 扫描、段落切分、译文 DOM 构造、视口延迟渲染
  ui/popup/          工具栏弹窗
  ui/options/        设置页（含 AI 引擎配置界面）
  ui/options-modern/ 设置页现代布局外壳
  ui/components/     公共 UI 组件
  styles/            注入样式
```

工具与产出：`scripts/` 构建与门禁、`tools/` 辅助脚本与验证、`tests/` 单测 / e2e / 对齐 / 对比、
`docs/process/reports/` 脚本自动生成报告、`dist/` 可加载的扩展产物。

数据分层：[`data/site-rules.json`](data/site-rules.json)（814 条站点规则）是扩展运行时数据，
`npm run build` 直接读取并生成 `dist/site-rules.json`。原版对齐快照（出厂配置 / 语言表 / 映射文案 / 溯源）
**不入库**，仅在执行对齐操作（`npm run check:align` / `npm run test:align` / `npm run sync:align`）时
从本机取证副本动态生成到 `.cache/align/`；正常构建、日常 `npm run check` 与 `npm test`
不读取对齐快照，也不依赖本机取证副本（`recovery-*/` 不入库，准备与同步步骤见
[`CONTRIBUTING.md`](CONTRIBUTING.md)「原版基线与同步」）。

## 文档

根目录 README 是项目入口；文档分类与旧路径映射见 **[`docs/INDEX.md`](docs/INDEX.md)**。

| 位置                                                 | 内容                                                                                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)     | **要求与验收**（做什么 / 不做什么 / 怎么算完成），唯一判定依据                                                                   |
| [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md) | **具体设计与技术规格**                                                                                                           |
| [`CLAUDE.md`](CLAUDE.md)                             | AI 协作约定、硬规则与交付前检查表                                                                                                |
| [`docs/process/`](docs/process/)                     | 维护过程记录：差异登记、对照规范、交接文件与版本沿革                                                                             |
| [`docs/process/reports/`](docs/process/reports/)     | 脚本生成报告（达标依据为 [`COMPARISON-REPORT-SNAPSHOT.md`](docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md)，**勿手工编辑**） |
| [`CHANGELOG.md`](CHANGELOG.md)                       | 按轮次记录的版本流水                                                                                                             |

## 项目状态

截至 **2026-12-23（v0.0.497）**：

| 项             | 结果                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 自动检查       | 3267 / 3267 日常单元测试通过（另有 17 / 17 对齐测试）；代码风格、类型、清单、文案、UI 控件、文档事实等 9 项日常检查全部通过 |
| 真实浏览器测试 | 真实站点用户路径 13/13；全量 19 组（v0.0.496 新增上下文失效 1 组；最近全量 88/89，2026-12-21）                              |
| 界面检查       | 设置页 25/25 + 工具栏面板 12/12 通过                                                                                        |
| 翻译效果对比   | Chrome 16/16 + Edge 16/16 = 32/32 达标                                                                                      |
| 性能检查       | 4 / 4 通过（中位耗时 153 / 267 / 281 毫秒）                                                                                 |
| 界面多语言     | 22 种界面语言 × 713 条界面文案，无缺失                                                                                      |
| 站点规则       | 814 条内置规则                                                                                                              |

## 品牌与图标

> **翻页有通事，四方皆可读。**

**象译**取**象胥**（古代译官）之义，亦承《象形文字》；**通事**同为古代译官之称，**翻页**点出这个扩展的动作。
`translator-agent` 为历史仓库 / 包名。

| 项          | 值                                                                |
| ----------- | ----------------------------------------------------------------- |
| 主名        | **象译**                                                          |
| 副标题      | **翻页通事**                                                      |
| 全称        | **象译 · 翻页通事 - AI 双语网页翻译｜网页翻译 划词翻译 双语对照** |
| Slogan      | **翻页有通事，四方皆可读。**                                      |
| 仓库 / 包名 | `translator-agent`（沿用历史名，不改 npm 包名）                   |

<details>
<summary>图标设计与源文件（折叠纸张 / A 与 文 / 双重四角星 / 竹简）</summary>

图标参考 Google Translate 的**折叠纸张**轮廓，融合**翻译（A 与 文）、AI（双重四角星）与中华传统（竹简）**：

- **左页（前）**：古旧竹简（5 条竖向简牍 + 2 道麻绳编连，带包浆暗斑与磨损端头），
  色板取样自 Wikimedia 出土竹简实物照片（褪旧竹黄 / 暖褐 / 深褐），压白色「A」；
- **右页（后）**：宣纸卡片（纯白微暖 + 帘纹 / 云片 / 纤维纹），
  「文」直接使用 Google Translate 官方 SVG 的字形路径（等比缩放），颜色 `#52606e`；
- **文上方**：双重四角星 —— 大星偏红空心（太阳）、小星偏蓝实心（地球），代表 AI；
- **折叠方式**：左页右缘外斜、右下角向下翻折成三角折角，右页圆角卡向右下错位。

**源文件与输出件**：

- **实际输出件**（打包进扩展）：`public/icons/` 下的
  [16.png](public/icons/16.png)、[32.png](public/icons/32.png)、[48.png](public/icons/48.png)、
  [64.png](public/icons/64.png)、[128.png](public/icons/128.png)，以及翻译后角标
  `public/icons/badge/` 下的 [16.png](public/icons/badge/16.png)、
  [32.png](public/icons/badge/32.png)、[48.png](public/icons/badge/48.png)、
  [64.png](public/icons/badge/64.png)、[128.png](public/icons/badge/128.png)；
- **源文件**：[`public/icons/icon.svg`](public/icons/icon.svg) 是 512 视框矢量母版
  （渐变 / 阴影 / 包浆 / 纸纤维，渲染 32–128 PNG）；
  [`public/icons/icon-16.svg`](public/icons/icon-16.svg) 与 `icon.svg` **内容完全一致**
  （同源副本，避免两处预览不一致；16px PNG 同样由这套矢量渲染），自动检查确保二者一致；
  弹窗与设置页侧栏的小尺寸图标使用同几何、同主色的简化版（避免 22px 下渐变糊掉）；
  [`public/icons/badge.svg`](public/icons/badge.svg) 为角标源（图标内缩 + 绿勾）。

</details>

## 贡献

欢迎 Issue 与 Pull Request。完整的贡献指南见 **[`CONTRIBUTING.md`](CONTRIBUTING.md)**，
其中包含开发环境、代码约定、测试、提交前门禁、原版基线与同步步骤以及 PR 要求。

提交前请运行：

```sh
npm run check && npm run build
```

## 许可

[**MIT**](LICENSE) © 2026 translator-agent contributors.

MIT 适用于本项目的代码与文档。以下内容不在 MIT 覆盖范围内：

- `public/icons/services/` 下的第三方服务品牌图标，归各自商标权人所有，仅用于指代对应服务。

需要商用再分发第三方商标图形时，请自行确认上游权利。
