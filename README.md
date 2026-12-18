# 象译 · 翻页通事 - AI 双语网页翻译（translator-agent）

> **翻页有通事，四方皆可读。**
>
> 免费的（原文/译文）双语对照网页翻译插件。支持谷歌翻译、微软翻译以及大模型翻译。

开源的 AI 双语网页翻译扩展，支持 Chromium / Edge（Manifest V3），无需 API Key 即可使用。

在原文旁边插入译文，保留页面原有的 DOM 结构、链接与样式；支持双语对照 / 仅译文切换、
整页 / 正文 / 到页尾翻译、视口延迟渲染与取消在途请求。默认走免密钥翻译端点，
也可以接入 OpenAI / Claude / Gemini / DeepL 等自定义引擎。**不采集遥测**，
API Key 只存浏览器本地。

| 项          | 值                                              |
| ----------- | ----------------------------------------------- |
| 主名        | **象译**                                        |
| 副标题      | **翻页通事**                                    |
| 全称        | **象译 · 翻页通事 - AI 双语网页翻译**           |
| Slogan      | **翻页有通事，四方皆可读。**                    |
| 仓库 / 包名 | `translator-agent`（沿用历史名，不改 npm 包名） |

「象」取**象胥**（古代译官）之义，亦承《象形文字》——把异文译成可读之文；
「通事」亦是古代译官之称，而「翻页」点出这个扩展的动作。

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

## 目录

- [背景](#背景)
- [安装](#安装)
- [使用](#使用)
- [开发](#开发)
- [架构](#架构)
- [文档](#文档)
- [项目状态](#项目状态)
- [贡献](#贡献)
- [许可](#许可)

## 背景

常见的网页翻译要么整页替换、要么只能划词，很难同时兼顾双语对照、段落级落点、
富文本保真和不同站点的 DOM 差异。象译选择**段落级沉浸式翻译**：
逐段识别、按原文结构就近插入译文，链接、图片、脚注与样式都不被打断。

主要特性：

- **双语对照 / 仅译文** 一键切换，译文与原文的对应关系清晰可见
- **免密钥开箱即用**（默认 Bing / Google），也可配置自定义 AI 引擎与模型目录
- **整页 / 仅正文 / 翻译到页尾** 三种范围，支持 iframe 与滚动时的延迟渲染
- **划词翻译 / 鼠标悬停翻译**：选中文字或按住触发键悬停即可翻译，单词给出词典式释义
- **站点适配规则** 内置 814 条（v1.36.5 出厂基线），处理维基、论坛、文档站等特殊结构
- **22 种界面语言**，右键菜单与 4 组快捷键
- **隐私优先**：无遥测、无后台上报，凭据只存 `chrome.storage.local`

行为规格、参数口径与验收标准固定在 [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)
与 [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md)；实现依据与开发期取证资产的说明见
SPEC 附录 A。

## 安装

### 依赖

| 项       | 要求                                                                                  |
| -------- | ------------------------------------------------------------------------------------- |
| Node.js  | **≥ 22.18**（项目基线 24.21；依赖 Node 原生类型剥离，`.ts` 测试可直接 `node --test`） |
| 浏览器   | Edge ≥ 120 / Chrome ≥ 120                                                             |
| 包管理器 | npm（运行时依赖仅 `zod`）                                                             |

`package.json` 的 `engines.node` 声明的是**兼容范围**（`>=22.18`），
因此仓库不提供 `.nvmrc`：后者用于把 `nvm use` 锁定到某个**单一版本**，
与范围声明是两种不同口径。任选 22.18 以上的 Node 即可。

本扩展尚未上架 Chrome Web Store / Edge Add-ons，需要从源码构建后以「加载解压缩的扩展」方式安装：

```sh
git clone <仓库地址>
cd translator-agent
npm install          # 国内网络可加 --registry=https://registry.npmmirror.com
npm run build
```

构建产物在 `dist/`（**47 个文件**，含 manifest、4 个 JS bundle、22 语言 i18n、814 条站点规则）。

> ⚠️ **构建依赖一份只读的第三方事实数据**：
> `recovery-v1.36.5-unpack/original-1365/default_config.json`（573K，原版 v1.36.5 的 814 条站点规则表）。
> 它**随仓库分发**（SPEC §A.5 明确例外），`git clone` 即得，无需额外准备。
>
> 若该文件缺失，`npm run build` 会**直接失败并打印缺失路径**（不静默产出没有站点规则的残缺扩展）。
>
> ⚠️ **`npm run check` 还依赖本机取证资产**（`recovery-*-unpack/wakaru-unpack/`，
> 83M 解包层，**不随仓库分发**，见 SPEC §A.5）。这些文件是复刻期的逆向证据，
> 受第三方许可约束无法再分发 ⇒ **干净 clone 上 `npm run check` 会在
> `verify:config` / `verify:parity` 处失败，这是预期行为**，不是构建坏了。
> 仅想构建并安装扩展的话，`npm run build` 足够。

> ⚠️ 在 macOS 上，若 `node_modules/@esbuild/` 只带 `linux-x64` 包，`npm run build` 会失败。
> 补齐：`npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12`。
> 构建脚本是**先清空 `dist/` 再打包**，失败后请立即重跑成功构建恢复产物。

### 加载到浏览器

1. 打开 `edge://extensions`（Chrome 为 `chrome://extensions`）
2. 开启「开发人员模式」
3. 点「加载解压缩的扩展」，选择仓库里的 **`dist/`** 目录
4. 固定到工具栏后即可使用

> 品牌版 Chrome 不允许加载未打包扩展，Chrome 侧需人工加载后再由采集器接管，
> 步骤见 `docs/process/HANDOFF.md` §5.1。

## 使用

默认翻译服务为 **Bing**，无需 API Key，安装后即可使用。需要 OpenAI / Claude / Gemini / DeepL
等引擎时，在设置页「AI 引擎」中填写 API 密钥与模型目录。

### 快捷键

```text
Alt+Shift+A   翻译当前页 / 取消
Alt+Shift+W   翻译整个页面（含 iframe）
Alt+D         切换「双语对照」与「仅译文」
Alt+E         立即翻译到页尾
```

### 界面入口

- **工具栏弹窗**：切换翻译服务、源语言 / 目标语言、显示模式；触发翻译、翻译到页尾、
  只翻译正文、切换模式、取消在途翻译、划词翻译、鼠标悬停翻译、打开设置页。
- **设置页**：通用项（目标 / 源语言、显示模式、译文位置、翻译范围、同语言检查、跳过 AI 译文）
  与 AI 引擎配置（提供商、API 密钥、API 地址、协议、站点区域、模型目录、自定义 Provider）。
- **右键菜单**：翻译页面、翻译正文、翻译到页尾、切换模式、打开设置、取消翻译。

### 命令行

```sh
npm run check                 # 提交前门禁：类型检查 + 单测 + 配置校验 + 代码校验
npm run test:performance      # 三项性能门槛
npm run coverage              # 带覆盖率的单测
```

## 开发

### 常用命令

| 命令                                             | 作用                                                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `npm run build` / `npm run watch`                | esbuild 打包到 `dist/`（watch 模式自动重建）                                                                             |
| `npm run typecheck` / `npm run typecheck:worker` | DOM / Service Worker 两套上下文的 `tsc --noEmit`                                                                         |
| `npm test`                                       | `node --test "tests/**/*.test.ts"`，3195 个单测                                                                          |
| `npm run check`                                  | **十三步**门禁（lint / format / 两套 tsc / test / 配置 / 清单 / 文案 / 文案保真 / 代码保真 / UI 控件 / 快照 / 文档事实） |
| `npm run verify:config`                          | 配置字段与默认值校验（181 项声明）                                                                                       |
| `npm run verify:parity`                          | 代码接线诊断（零出现 / 死配置 / 未接线 / 白名单分母审计）                                                                |
| `npm run lint` / `npm run lint:fix`              | ESLint 静态检查 / 自动修复                                                                                               |
| `npm run format` / `npm run format:check`        | Prettier 全量格式化 / 只检查                                                                                             |
| `npm run security:scan`                          | semgrep 安全扫描                                                                                                         |
| `npm run coverage`                               | 带覆盖率的单测                                                                                                           |
| `npm run coverage:src`                           | 只统计 `src/**/*.ts`（过滤测试与运行时 shim），口径最干净                                                                |
| `npm run test:comparison`                        | 行为对比采集 / 报告，`--repeat=N` 多次采样取中位数                                                                       |
| `npm run test:comparison:fixtures`               | 夹具页精确断言                                                                                                           |
| `npm run test:performance`                       | 三项性能门槛 + loading 回归                                                                                              |
| `npm run test:ui`                                | popup / options 截图冒烟                                                                                                 |
| `npm run test:e2e`                               | 真浏览器交互回归（配置闭环 / 扩展 / 翻译链路，需先 `npm run build`）                                                     |
| `npm run capture:network`                        | 采集网络请求（离线请求体比对的前置步骤）                                                                                 |
| `npm run clean`                                  | 清理 `dist/`                                                                                                             |

真浏览器 e2e 默认不进 `npm test`，需显式开启：

```sh
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
# Linux 需换成 xvfb-run -a ...；可执行文件也可由 BROWSER_PATH / CHROME_PATH / EDGE_PATH 覆盖
```

单文件与单用例：

```sh
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"
```

### 代码与测试约定（摘要）

- **双 tsconfig**：DOM 上下文与 Service Worker 上下文必须分开，两套 lib 放进同一 program 会重复声明。
- **MV3 硬约束**：content script 与 service worker 产出为单文件、无 import 的 esbuild bundle；
  `tsc` 只做类型门禁，不产出运行代码。
- **相对导入带 `.ts` 后缀**；`erasableSyntaxOnly` 禁用 enum / namespace / 参数属性 / 装饰器；
  配置 schema 一律用 `zod` 放在 `src/shared/schema/`。
- **测试命名**：`*.test.ts` 进默认门禁；唯一的 `*.spec.ts` 是刻意避开门禁 glob 的浏览器性能测试，
  由 `npm run test:performance` 显式运行，**不要改名**。

完整的贡献流程、代码规范、门禁与 PR 要求见 [`CONTRIBUTING.md`](CONTRIBUTING.md)，
AI 协作约定见 [`CLAUDE.md`](CLAUDE.md)。

## 架构

```text
src/
  shared/       跨上下文共享
    schema/     zod schema（配置的单一事实来源）
    protocol/   消息协议
    providers/  提供商目录数据
    constants.ts / lang.ts / text.ts / url.ts / safe-regex.ts
  background/   Service Worker：翻译请求、调度、限流、降级、配置持久化
    services/   服务基类 + Google / Bing / DeepL / OpenAI / Claude / Gemini
  content/      内容脚本：DOM 扫描、段落切分、译文 DOM 构造、视口延迟渲染
  ui/popup/     工具栏弹窗
  ui/options/   设置页（含 AI 引擎配置界面）
  styles/       注入样式
```

工具与产出：`scripts/` 构建与门禁、`tools/` 取证与采集、`tests/` 单测 / e2e / 对比、
`docs/process/reports/` 脚本自动生成报告、`dist/` 可加载的扩展产物。

## 文档

根目录 README 是项目入口；文档分类与旧路径映射见 **[`docs/INDEX.md`](docs/INDEX.md)**。

| 位置                                                 | 内容                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)     | **要求与验收**（做什么 / 不做什么 / 怎么算完成），唯一判定依据；附录 A 记录实现依据资产 |
| [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md) | **具体规格**：模块、数据流、协议、参数、算法、阈值                                      |
| `docs/process/`                                      | 差异账本、逐函数对照、对比规范、交接文件、版本基线沿革                                  |
| `docs/process/reports/`                              | 脚本生成报告（现存 4 份 + 1 份按需重建，**勿手工编辑**）                                |
| [`CHANGELOG.md`](CHANGELOG.md)                       | 按轮次记录的实现流水                                                                    |

## 项目状态

截至 **2026-12-18（v0.0.475：依赖/门禁/E2E 可信度整改 + v1.36.5 站点规则 814 条 + 页面语言缓存修复）**：

| 项              | 结果                                                                                                                                                                                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check` | ✅ **3195 / 3195** 单测（13 步门禁：lint / format / 两套 tsc / test / 配置 / **清单合法性** / 文案 / 文案保真 / 代码保真 / UI 控件 / 快照 / 文档事实）                                                                                                                                 |
| 性能门槛        | ✅ 4 / 4（**210 / 382 / 271 ms**，见 `docs/process/reports/PERFORMANCE-REPORT.md`）                                                                                                                                                                                                    |
| UI 冒烟         | ✅ options **25/25** + popup **12/12**（含 11 个路由的重复渲染扫描）                                                                                                                                                                                                                   |
| 真浏览器 e2e    | ✅ Chrome for Testing 131：划词 3/3 + 悬停 4/4（v0.0.460）；本机品牌版浏览器仍禁止 `--load-extension`（ALIGNMENT F-267）                                                                                                                                                               |
| 配置校验        | ✅ **191** 项声明、814 条规则、未登记 0                                                                                                                                                                                                                                                |
| 行为一致性矩阵  | ✅ **16 / 16**（快照口径 · Chrome for Testing 131），漏译 / 多译 / 落点全 0；**旧基线原版重采（历史记录，v1.36.5 复证待做）**见 ALIGNMENT F-353 与 `COMPARISON-REPORT-SNAPSHOT.md` 的 `## 2026-12-11 · chrome` 节；现行 UI 基线与快捷键复验均为 v1.36.5（实测 1.36.5，见 D-192/D-209） |
| 结构可比性      | ✅ `npm run verify:snapshot`：16 组仅译文快照双侧可见块数全部一致                                                                                                                                                                                                                      |
| UI 国际化       | ✅ `npm run verify:i18n`：22 语言 × **709** 个文案键、0 死键 / 0 残留（原版第三方文案不搬运，见 SPEC §A.1）                                                                                                                                                                            |
| 单测覆盖率      | ✅ c8 跨进程合并口径 **94.28 / 83.60 / 89.05**（行 / 分支 / 函数，128 个 `src` 文件进分母，见 CLAUDE.md「覆盖率口径」）                                                                                                                                                                |

指标口径见 `docs/delivery/DESIGN.md` §8.4 / §8.5，明细依据只看
`docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`。本轮修复了仅译文源节点收集口径
（F-033），P4-C3 由 ❌ 转 ✅、Chrome 侧 8 组仅译文重采全 ✅；Edge P4-C4 旧 ❌ 复核为
**原版侧采集态波动**（F-034 降级态摘掉 32 个标题元素，违反 §8.1「两侧 DOM 不变」），
按既有「不可比即重采」口径处理，采集器加了对称的结构可比性重采门。
**阈值 / 归一化 / 比较器均未改（F-029）**。覆盖率的口径差异与
`--test-coverage-include` 的语义陷阱见 `docs/INDEX.md` §6。

2026-11-13 晚另完成两项遗留：SPEC §4.1 要求的**行级 `aria-invalid`**（模型 ID 校验错误定位到具体表格行），
以及 **UI 全量 i18n**（popup/options/划词弹窗的 **709 个**文案键抽成自有中/英文案源、22 语言派生，
`chrome.i18n` 驱动、HTML 保留中文 fallback）。这两项只改 popup / options，内容脚本未变，
32/32 快照结论不变。仍需人做：`git remote -v` 为空、用户计划的全面手工测试；
22 语言中 19 种为英文回退文案（逐语言本地化属后续独立工作）。详见 `docs/process/HANDOFF.md`。

**2026-12-11（v0.0.429）**：设置页 **10/10 页**全量复刻完毕 ——「AI 专家」页收口
（F-349 界面+功能 → F-350 抽屉外壳 → F-351 提示词编辑器 `E7` + 文案/样式缺口归零）。
本轮同时把两处**账本失实**更正进 `docs/process/ALIGNMENT-ORIGINAL.md`：
「学习模式模糊效果未实现」**早已实现**（F-309）、「`toggleTranslationMask` 属会员功能」
**是错的**（原版 `eI()` 无任何会员门控）。详见 `docs/process/HANDOFF.md` 顶部状态块。

## 贡献

欢迎 Issue 与 Pull Request。提交前请跑：

```sh
npm run lint && npm run format:check && npm run check && npm run build
```

详细流程（开发环境、代码与测试约定、PR 规范、行为准则）见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

## 许可

[**MIT**](LICENSE) © 2026 translator-agent contributors.

`历史取证目录（已归档）`、`recovery-v1.34.4-*/`、`.cache/` 与
`tests/comparison/results/` 下的第三方解包 / 反混淆副本、原版安装副本与采集产物
**全部不入库**（见 `docs/delivery/SPEC.md` §A.5 与 [`docs/INDEX.md` §6](docs/INDEX.md)）；
它们不在 MIT 授权范围，也随仓库不分发。其余源码与文档均可按 MIT 使用。
