# 象译 · 翻页通事 - AI 双语网页翻译（translator-agent）

开源的（原文 / 译文）双语对照网页翻译扩展，支持 Chromium / Edge，无需 API Key 即可使用。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green.svg)](public/manifest.json)
[![Node.js ≥ 22.18](https://img.shields.io/badge/Node.js-%E2%89%A522.18-339933.svg)](package.json)
[![Version](https://img.shields.io/badge/version-0.0.485-orange.svg)](CHANGELOG.md)

## 目录

- [快速开始](#快速开始)
- [为什么用象译](#为什么用象译)
- [主要特性](#主要特性)
- [配置](#配置)
- [使用](#使用)
- [开发](#开发)
- [架构](#架构)
- [文档](#文档)
- [项目状态](#项目状态)
- [品牌与图标](#品牌与图标)
- [贡献](#贡献)
- [许可](#许可)

## 快速开始

**环境要求**：Node.js ≥ 22.18（项目基线 24.21）、npm、Edge ≥ 120 或 Chrome ≥ 120。
`package.json` 的 `engines.node` 声明为 `>=22.18`，仓库不提供 `.nvmrc`。

### 1. 构建

扩展尚未上架 Chrome Web Store / Edge Add-ons，需要从源码构建。在仓库根目录执行：

```sh
npm install          # 国内网络可加 --registry=https://registry.npmmirror.com
npm run build
```

构建产物在 `dist/`（共 85 个文件：`manifest.json`、2 个 HTML、5 个 JS、3 份 CSS、
22 种语言文案、`site-rules.json`，以及 50 个图标文件与 1 份第三方服务图标说明）。

构建只读取仓库内的基线数据（`data/`：814 条站点规则等），**不依赖本机原版取证副本**，
在干净的仓库副本上即可直接构建。

> **macOS 提示**：若 `node_modules/@esbuild/` 只带 `linux-x64` 包，`npm run build` 会报平台错误。
> 补齐：`npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12`。
> 构建脚本会先清空 `dist/` 再打包，失败后请重跑一次成功构建恢复产物。

### 2. 加载到浏览器

1. 打开 `edge://extensions`（Chrome 为 `chrome://extensions`）
2. 开启「开发人员模式」
3. 点击「加载解压缩的扩展」，选择仓库里的 `dist/` 目录
4. 固定到工具栏

### 3. 最小可跑示例

1. 打开任意英文网页。
2. 点击工具栏的「象译」图标，保持默认配置：Bing 免密钥服务、双语对照、源语言自动检测、目标语言简体中文。
3. 点击「翻译」，原文旁边会出现译文；按钮变为「显示原文」，再次点击即可还原。

需要 Google、DeepL、OpenAI、Claude、Gemini 等引擎时，在设置页「翻译服务」中填写 API 密钥、API 地址与模型目录即可。

## 为什么用象译

- **保留原文的双语对照**：不同于整页替换式翻译会丢掉原文，象译按段落识别原文结构，在原文旁边就近插入译文，保留页面原有的 DOM 结构、链接与样式，并可一键切换「仅译文」。
- **为真实站点做适配**：内置 814 条站点规则（v1.36.5 出厂基线），覆盖正文容器、忽略选择器、站点级行为等；纯划词工具则难以覆盖整页长文阅读。
- **开箱即用，也能接入 AI**：默认 Bing 免密钥即可翻译；需要更高翻译质量时，可切换 Google、DeepL 或配置 OpenAI / Claude / Gemini 等 AI 服务，并使用 AI 精翻、提示词、术语库与站点精翻预设。
- **隐私优先**：不采集遥测、无后台上报，API Key 只保存在浏览器本地。

行为规格、参数口径与验收标准见 [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md) 与
[`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md)；实现依据与开发期取证资产的说明见 SPEC 附录 A。

## 主要特性

- **双语对照 / 仅译文一键切换**：按段落就近插入译文，保留页面原有 DOM 结构、链接与样式
- **多种翻译范围**：整页 / 仅正文 / 翻译到页尾，支持 iframe 与滚动延迟渲染
- **开箱即用**：默认 Bing 免密钥；也支持 Google、DeepL、OpenAI、Claude、Gemini 及自定义兼容服务与模型目录
- **AI 阅读辅助**：AI 精翻、AI 专家提示词、AI 术语库与站点精翻预设
- **划词 / 悬停翻译**：选中文字或按住触发键悬停即可翻译，单词提供词典式释义；触发方式与快捷键可配置
- **站点适配**：内置 814 条站点规则（v1.36.5 出厂基线），提供翻译规则管理页
- **完整界面**：22 种界面语言、右键菜单与 7 条网页翻译快捷键（2 条带默认键位）
- **隐私优先**：无遥测、无后台上报，凭据只存 `chrome.storage.local`
- **配置可迁移**：设置页支持导入 / 导出配置

## 配置

| 项                | 默认值 / 位置                       | 说明                                                                            |
| ----------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| 翻译服务          | `bing`（免密钥）                    | 在设置页「翻译服务」切换 Google、DeepL、OpenAI、Claude、Gemini 或自定义兼容服务 |
| 显示模式          | 双语对照                            | 在工具栏弹窗切换；可切换为「仅译文」                                            |
| 源语言 / 目标语言 | 自动检测 → 简体中文                 | 在工具栏弹窗切换                                                                |
| 界面语言          | 中文（共 22 种）                    | 在设置页「基本设置」切换                                                        |
| API 密钥          | `chrome.storage.local`              | 只保存在浏览器本地，不写入日志、不上报                                          |
| 站点规则          | 814 条，`data/site-rules.json`      | 构建时写入 `dist/site-rules.json`；在设置页「翻译规则」管理                     |
| 配置导入 / 导出   | 设置页「导入 / 导出」               | 支持跨设备迁移配置，可选择是否包含术语库                                        |
| 快捷键            | 浏览器扩展快捷键 + 设置页「快捷键」 | 默认绑定见[快捷键](#快捷键)，其余命令可按需录制                                 |

## 使用

除上面的最小示例外，常用操作入口如下：

- **划词 / 悬停翻译**：在设置页「划词翻译」「鼠标悬停」中启用并配置触发方式；选中文字弹出浮标 / 译文，或按住触发键悬停段落获取译文。
- **翻译范围与样式**：翻译范围、译文样式、AI 精翻、术语库、站点规则与快捷键都在设置页中管理。
- **工具栏弹窗**：切换翻译服务、源语言 / 目标语言、显示模式；触发翻译、翻译到页尾、只翻译正文、切换模式、取消在途翻译、划词翻译、鼠标悬停翻译、打开设置页。
- **设置页**：基本设置、鼠标悬停、划词翻译、翻译服务、AI 专家、AI 术语库、AI 精翻、翻译规则、快捷键、导入 / 导出、关于。
- **右键菜单**：翻译当前网页 / 显示原文（随页面翻译状态翻转）、打开设置页。

### 快捷键

浏览器级默认快捷键（可在浏览器扩展快捷键页或设置页「快捷键」页调整）：

| 快捷键        | 功能                      |
| ------------- | ------------------------- |
| `Alt+Shift+A` | 翻译当前网页 / 取消       |
| `Alt+Shift+W` | 翻译整个页面（含 iframe） |

其余网页翻译命令（仅译文切换、翻译到页尾、翻译主框架、蒙层主题、悬停直接翻译）默认未绑定，
可在设置页「快捷键」页录制或修改。

## 开发

完整开发流程、代码规范与 PR 要求见 [`CONTRIBUTING.md`](CONTRIBUTING.md)；
AI 协作约定见 [`CLAUDE.md`](CLAUDE.md)。

### 常用命令

| 命令                                             | 作用                                                                                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `npm run build` / `npm run watch`                | esbuild 打包到 `dist/`（watch 模式自动重建）                                                                                 |
| `npm run typecheck` / `npm run typecheck:worker` | DOM / Service Worker 两套上下文的 `tsc --noEmit`                                                                             |
| `npm test`                                       | `node --test "tests/**/*.test.ts"`，3261 个单测                                                                              |
| `npm run check`                                  | **十一步**日常门禁（lint / format / 两套 tsc / test / 配置 / 清单 / 文案 / 文案保真 / UI 控件 / 文档事实），不依赖取证副本   |
| `npm run sync:original`                          | 从本机取证副本同步原版基线数据到 `data/` 并打印变更摘要（`-- --check` 只比较不写盘）                                         |
| `npm run check:align`                            | **对齐门禁**（需本机取证副本与采集结果）：`sync:original --check` + live 配置/文案校验 + `verify:parity` + `verify:snapshot` |
| `npm run verify:config`                          | 配置字段与默认值校验（213 项声明 + 30 显式豁免 + 96 前缀豁免；默认读 `data/`，`-- --source=live` 读取证副本）                |
| `npm run verify:parity`                          | 代码接线诊断（零出现 / 死配置 / 未接线 / 白名单分母审计；需要原版源码，属对齐门禁）                                          |
| `npm run lint` / `npm run lint:fix`              | ESLint 静态检查 / 自动修复                                                                                                   |
| `npm run format` / `npm run format:check`        | Prettier 全量格式化 / 只检查                                                                                                 |
| `npm run security:scan`                          | semgrep 安全扫描                                                                                                             |
| `npm run coverage`                               | 带覆盖率的单测（口径见 CLAUDE.md「覆盖率口径」）                                                                             |
| `npm run coverage:src`                           | 只统计 `src/**/*.ts` 的 Node 原生覆盖率（同名模块不合并，数值偏低，不作达标依据）                                            |
| `npm run test:comparison`                        | 行为对比采集 / 报告，`--repeat=N` 多次采样取中位数                                                                           |
| `npm run test:comparison:fixtures`               | 夹具页精确断言                                                                                                               |
| `npm run test:performance`                       | 三项性能门槛 + loading 回归                                                                                                  |
| `npm run test:ui`                                | popup / options 截图冒烟                                                                                                     |
| `npm run test:e2e`                               | 真浏览器交互回归（配置闭环 / 扩展 / 翻译链路，需先 `npm run build`）                                                         |
| `npm run capture:network`                        | 采集网络请求（离线请求体比对的前置步骤）                                                                                     |
| `npm run clean`                                  | 清理 `dist/`                                                                                                                 |

真浏览器 e2e 默认不进 `npm test`，需显式开启：

```sh
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
# 等价于 npm run test:e2e；Linux 无显示环境加 xvfb-run -a 前缀
# 浏览器可用 BROWSER_PATH / CHROME_PATH / EDGE_PATH 覆盖
```

品牌版 Chrome 禁止命令行 `--load-extension`，Chrome 侧需人工加载扩展后由采集器 `--attach` 接管，
步骤见 `docs/process/HANDOFF.md` §5.1。

单文件与单用例：

```sh
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" tests/content/scanner.test.ts
```

### 与原版同步

日常构建与 `npm run check` **不依赖**原版取证资产；基线数据存放在 `data/`（见 [`data/README.md`](data/README.md)）。
原版发布新版本、决定对齐时再执行同步流程（取证副本 `recovery-*/` 仍不入库）：

1. 把新版解包副本放到本机取证目录（`tools/prepare-original-plugin.mjs` 可从本机浏览器已安装的扩展复制；
   macOS 若提示无权读取浏览器目录，请为终端开启「完全磁盘访问」，或用 `--source=<扩展目录>` 指定路径），
   并按需更新 `tools/lib/original-plugin.mjs` 的 `BASELINE_VERSION` 与路径。
2. 运行 `npm run sync:original`：重新生成 `data/` 基线数据，并打印站点规则 / 出厂配置顶层键 /
   语言表 / 映射文案的增删改摘要。
3. 逐项评估变更，把有价值的更新纳入实现、测试与文档。
4. 运行 `npm run check:align`：校验 `data/` 与取证副本一致，并用原版源码、中文语言包与对比采集结果
   跑对齐审计（`verify:parity`、`verify:snapshot` 等）。

### 代码与测试约定（摘要）

- **双 tsconfig**：DOM 上下文与 Service Worker 上下文必须分开，两套 lib 放进同一 program 会重复声明。
- **MV3 硬约束**：content script 与 service worker 产出为单文件、无 import 的 esbuild bundle；
  `tsc` 只做类型门禁，不产出运行代码。
- **相对导入带 `.ts` 后缀**；`erasableSyntaxOnly` 禁用 enum / namespace / 参数属性 / 装饰器；
  配置 schema 一律用 `zod` 放在 `src/shared/schema/`。
- **测试命名**：`*.test.ts` 进默认门禁；唯一的 `*.spec.ts` 是刻意避开门禁 glob 的浏览器性能测试，
  由 `npm run test:performance` 显式运行，**不要改名**。

## 架构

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

工具与产出：`scripts/` 构建与门禁、`tools/` 取证与采集、`tests/` 单测 / e2e / 对比、
`docs/process/reports/` 脚本自动生成报告、`dist/` 可加载的扩展产物。

## 文档

根目录 README 是项目入口；文档分类与旧路径映射见 **[`docs/INDEX.md`](docs/INDEX.md)**。

| 位置                                                 | 内容                                                                                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)     | **要求与验收**（做什么 / 不做什么 / 怎么算完成），唯一判定依据；附录 A 记录实现依据资产                                          |
| [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md) | **具体规格**：模块、数据流、协议、参数、算法、阈值                                                                               |
| [`docs/process/`](docs/process/)                     | 差异账本、逐函数对照、对比规范、交接文件、版本基线沿革                                                                           |
| [`docs/process/reports/`](docs/process/reports/)     | 脚本生成报告（达标依据为 [`COMPARISON-REPORT-SNAPSHOT.md`](docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md)，**勿手工编辑**） |
| [`CHANGELOG.md`](CHANGELOG.md)                       | 按轮次记录的实现流水                                                                                                             |

## 项目状态

截至 **2026-12-20（v0.0.485：构建与日常门禁解耦取证资产，原版基线数据入库 `data/`）**：

| 项              | 结果                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run check` | 3261 / 3261 单测通过；11 步日常门禁：lint / format / 两套 tsc / test / 配置 / 清单合法性 / 文案 / 文案保真 / UI 控件 / 文档事实（不依赖取证资产）      |
| 性能门槛        | 4 / 4（3 项场景门槛 + 报告核对；中位数 153 / 267 / 281 ms，2026-12-06 实测，见 [`PERFORMANCE-REPORT.md`](docs/process/reports/PERFORMANCE-REPORT.md)） |
| UI 冒烟         | options 25/25 + popup 12/12（2026-12-20 复核，含 11 个路由的重复渲染扫描）                                                                             |
| 真浏览器 e2e    | 18 套件 / 85 用例全绿（`tests/e2e/*.test.ts`，2026-12-20 · v0.0.484；含真实站点用户路径 9/9）                                                          |
| 配置校验        | 213 项声明、814 条站点规则、未登记 0（30 项显式豁免 + 96 项前缀豁免；默认读 `data/` 基线数据）                                                         |
| 行为一致性矩阵  | Chrome 16/16 + Edge 16/16 = 32/32 达标（快照口径；以 `COMPARISON-REPORT-SNAPSHOT.md` 中 2026-12-18 的 chrome / edge 两节为准，各维度均满足阈值）       |
| 对齐门禁        | `npm run check:align`（需本机取证副本）：`data/` 与 v1.36.5 一致；`verify:snapshot` 16 组仅译文快照双侧可见块数全部一致，缺组/残缺/空结果直接 exit 1   |
| UI 国际化       | `npm run verify:i18n`：22 语言 × 710 个文案键，0 死键 / 0 残留                                                                                         |
| 单测覆盖率      | c8 跨进程合并口径；覆盖率口径与最近实测见 [`CLAUDE.md`](CLAUDE.md)「覆盖率口径」                                                                       |

指标口径见 `docs/delivery/DESIGN.md` §8.4 / §8.5；历史修复流水见 [`CHANGELOG.md`](CHANGELOG.md)，
流程与当前待办见 [`docs/process/HANDOFF.md`](docs/process/HANDOFF.md)。

## 品牌与图标

> **翻页有通事，四方皆可读。**

**象译**取**象胥**（古代译官）之义，亦承《象形文字》；**通事**同为古代译官之称，**翻页**点出这个扩展的动作。
`translator-agent` 为历史仓库 / 包名。

| 项          | 值                                              |
| ----------- | ----------------------------------------------- |
| 主名        | **象译**                                        |
| 副标题      | **翻页通事**                                    |
| 全称        | **象译 · 翻页通事 - AI 双语网页翻译**           |
| Slogan      | **翻页有通事，四方皆可读。**                    |
| 仓库 / 包名 | `translator-agent`（沿用历史名，不改 npm 包名） |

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

- **实际输出件**（manifest 引用，打包进扩展）：`public/icons/` 下的
  [16.png](public/icons/16.png)、[32.png](public/icons/32.png)、[48.png](public/icons/48.png)、
  [64.png](public/icons/64.png)、[128.png](public/icons/128.png)，以及翻译后角标
  `public/icons/badge/` 下的 [16.png](public/icons/badge/16.png)、
  [32.png](public/icons/badge/32.png)、[48.png](public/icons/badge/48.png)、
  [64.png](public/icons/badge/64.png)、[128.png](public/icons/badge/128.png)；
- **源文件**：[`public/icons/icon.svg`](public/icons/icon.svg) 是 512 视框矢量母版
  （渐变 / 阴影 / 包浆 / 纸纤维，渲染 32–128 PNG）；
  [`public/icons/icon-16.svg`](public/icons/icon-16.svg) 与 `icon.svg` **内容完全一致**
  （同源副本，避免两处预览不一致；16px PNG 同样由这套矢量渲染），单测锁定二者相等；
  popup / 设置页侧栏 22–30px 内联图形使用同几何、同主色的扁平简化版（避免 22px 下渐变糊掉）；
  [`public/icons/badge.svg`](public/icons/badge.svg) 为角标源（图标内缩 + 绿勾）。

</details>

## 贡献

欢迎 Issue 与 Pull Request。提交前请运行：

```sh
npm run check && npm run build
```

`npm run check` 已包含 `lint` 与 `format:check`。详细流程（开发环境、代码与测试约定、PR 规范、行为准则）
见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 许可

[**MIT**](LICENSE) © 2026 translator-agent contributors.

MIT 适用于本项目的代码与文档。以下内容不属于本项目代码，不在 MIT 覆盖范围内：

- `public/icons/services/` 下的第三方服务品牌图标，归各自商标权人所有，仅用于指代对应服务。
- 原插件解包副本与对比采集产物等取证资产（`recovery-*/`、`.cache/`、`tests/comparison/results/`）
  均不入库、不再分发，仅供维护者本机同步与对齐校验使用（见 `docs/delivery/SPEC.md` §A.5）。
- `data/` 下的基线数据（站点规则、出厂默认值快照、语言表与映射文案）提取自原版 v1.36.5，
  随仓库分发供构建与校验使用；原始解包副本不在分发范围内。

需要商用再分发第三方数据或商标图形时，请自行确认上游权利。
