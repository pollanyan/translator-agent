# 贡献指南

感谢你愿意为 translator-agent 投入时间。这是一个以 **MIT 许可**开源的双语网页翻译扩展，
欢迎任何形式的贡献：报告问题、补充语言、改进文档，或提交代码。

## 从哪里开始

| 想做的事                | 建议入口                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 报告问题 / 提出功能建议 | 先开一个 Issue，附上复现步骤、浏览器与版本、控制台报错                                                                                 |
| 改代码                  | 先读 [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)（要求与验收）和 [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md)（具体规格） |
| 改文档                  | 文档分类与旧路径映射见 [`docs/INDEX.md`](docs/INDEX.md)                                                                                |
| 了解项目约定            | [`CLAUDE.md`](CLAUDE.md)（AI 协作约定）与 [`docs/process/HANDOFF.md`](docs/process/HANDOFF.md)（交接与遗留）                           |

**行为规格以交付件为准。** 如果你的改动会带来有意的行为偏差，请先在 Issue 里说明动机，
并登记到 `docs/process/ALIGNMENT-ORIGINAL.md`；不要直接改核心翻译链路而不留记录。

对比测试是衡量行为一致性的手段：**不得为了让矩阵通过而调整归一化规则、比较器或阈值**。
口径本身的变更需要单独论证与记录。

## 开发环境

| 项       | 要求                                                                                 |
| -------- | ------------------------------------------------------------------------------------ |
| Node.js  | `>= 22.18`（项目基线 24.21；依赖 Node 原生类型剥离，`.ts` 测试可直接 `node --test`） |
| 浏览器   | Edge ≥ 120 / Chrome ≥ 120                                                            |
| 包管理器 | npm（**不要**引入 `ts-node` / `ts-jest`）                                            |

```sh
git clone <仓库地址>
cd translator-agent
npm install          # 国内网络可加 --registry=https://registry.npmmirror.com
npm run build        # 产物写入 dist/
```

然后在 `edge://extensions`（或 `chrome://extensions`）开启「开发人员模式」，
点「加载解压缩的扩展」并选择 **`dist/`** 目录。

> **macOS 提示**：若 `node_modules/@esbuild/` 只有 `linux-x64`，构建会报平台二进制错误，
> 补装 `npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12` 即可。
> 构建脚本会**先清空 `dist/` 再打包**，失败后请立即重跑一次成功构建恢复产物。

> **仓库里没有任何取证资产**：`recovery-*/`、`.cache/` 全部由 `.gitignore` 屏蔽
> （第三方解包 / 反混淆副本不入库，见 `SPEC.md` §A.5 与 `docs/INDEX.md` §6）。
> 构建与保真度门禁**直接读原版安装副本里的文件本身**，因此维护者本机必须先有：
> `recovery-*-unpack/`（含 `original-*/` 安装副本与 `wakaru-unpack/` 解包树）与 `recovery-*-functions/`
> （历史构建输入；现行 UI/行为对齐基线为 **v1.36.5**，用商店 CRX 临时解包取证）。缺失时 `npm run build` / `npm run check`
> **会抛错并打印恢复路径**（`~/translator-agent-recovery-archive/`）——
> 这是有意设计：静默降级会产出没有 808 条站点规则的残缺扩展。
> 请勿把新增取证文件提交进仓库。

> ⚠️ **原版副本只有一个**（F-353，2026-12-11）：仓库内
> `recovery-*-unpack/original-*/`（历史存档；构建仍读其 808 条规则快照，非 v1.36.5 出厂配置）。
> 家目录那份 `~/translator-agent-original-plugin/` 实为 **v1.34.4**，
> 已删除 —— 多个工具各读各的版本会让对比结论不可比。
> 现在所有工具都经 `tools/lib/original-plugin.mjs` 解析它：
> **版本不符直接抛错**，显式指定 `ORIGINAL_PLUGIN_PATH` 时**不静默回退**。
> 需要 v1.34.4 对照时用 `~/translator-agent-recovery-archive/recovery-v1.34.4-unpack.tar.gz`
> 解到**临时目录**，不要放家目录。

## 代码约定

- **双 tsconfig**：`tsconfig.json`（DOM 上下文）与 `tsconfig.worker.json`（Service Worker）
  必须分开，两套 lib 放进同一 program 会重复声明。`tsc` 只做类型门禁，不产出运行代码。
- **MV3 硬约束**：content script 与 service worker 的产出是**单文件、无 import** 的 esbuild bundle。
- **相对导入带 `.ts` 后缀**（`import { x } from './base.ts'`），配合 `allowImportingTsExtensions`。
- **`erasableSyntaxOnly`**：禁用 `enum` / `namespace` / 参数属性 / 装饰器。
- **配置单一事实来源**：schema 一律用 `zod` 写在 `src/shared/schema/`，用 `z.infer` 反推类型。
- **依赖单向、禁止环**：`src/background` 只允许依赖 `src/shared`。
- **不采集遥测**：翻译文本只发往用户所选服务商；API Key 只存 `chrome.storage.local`，不落文件、不回显。
- **样式**：共用 `src/styles/common.css` 的 design token；新增样式优先用 CSS 自定义属性，
  并兼顾 `prefers-color-scheme` / `prefers-reduced-motion` 与键盘焦点可见性。

代码格式与静态检查由 ESLint 9（flat config）+ Prettier 3 负责：

```sh
npm run lint             # 静态检查
npm run lint:fix         # 自动修复可修复项
npm run format           # 全量格式化
npm run format:check     # 只检查不写入
```

`.prettierignore` 与 `eslint.config.js` 里的 `ignores` 排除了逆向取证副本、测试夹具、
采集结果与脚本生成报告 —— 这些是逐字节比对的资产，不要格式化它们。

## 测试

| 后缀        | 是否进 `npm test` | 说明                                                        |
| ----------- | ----------------- | ----------------------------------------------------------- |
| `*.test.ts` | ✅                | 单测与带环境变量 guard 的 e2e；未设环境变量时 e2e 自动 skip |
| `*.spec.ts` | ❌                | 唯一的 `tests/e2e/performance.spec.ts`：真浏览器性能测量    |

`.spec.ts` 是**刻意保留的例外**，靠后缀避开默认门禁的 glob，由 `npm run test:performance`
（设 `MT_PERF=1`）显式运行。**不要为了命名统一而把它改成 `.test.ts`** —— 那会让
`npm test` 真起浏览器并改变测试统计口径。

```sh
npm test                                    # 全部单测
node --test tests/content/renderer.test.ts  # 单文件
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"   # 单用例
npm run coverage                             # 带覆盖率的单测
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
npm run test:performance                    # 性能门槛
npm run test:comparison:fixtures             # 夹具精确断言
```

新增行为请同时补单测；涉及 DOM 落点或译文渲染的改动，建议再跑一次
`npm run test:comparison -- --snapshot --browser=edge --report` 做前后对照。

## 提交前门禁

```sh
npm run lint && npm run format:check && npm run check && npm run build
```

`npm run check` 是**十三步**串联：`lint` → `format:check` → `typecheck` →
`typecheck:worker` → `test` → `verify:config` → `audit:manifest --strict` →
`verify:i18n` → `audit:text --strict` → `verify:parity` →
`audit:ui-controls --strict` → `verify:snapshot` → `audit:doc-facts --strict`。

其中**后几步依赖本机取证资产**（`recovery-*-unpack/` 历史存档）：

- 干净 clone 上没有这些文件时，`verify:config` / `verify:parity` 会**按设计失败**
  （它们校验的是「我们的实现是否与原版逐字对齐」，没有原版就没法校验）；
- `audit:text --strict` 在原版 locale 缺失时**跳过**；
- `verify:snapshot` 在采集数据缺失时**跳过**（`tests/comparison/results/` 不入库）；
- `audit:doc-facts --strict` 只读仓库内文件（`package.json` / `default_config.json`），
  **干净 clone 也能跑**；
- 只想确认代码没坏，跑前五步即可：
  `npm run lint && npm run format:check && npm run typecheck && npm run typecheck:worker && npm test`。

请确认构建后 `dist/site-rules.json` 是 **808 条**站点规则。
`docs/process/reports/` 下的报告是脚本生成的，重跑会整份覆盖，**不要手工编辑**；
若门禁自动刷新了报告时间戳，提交前把时间戳差异还原，避免混入无关 diff。

## Pull Request

1. 从 `main` 建分支，一个 PR 只解决一件事。
2. 提交信息建议用 Conventional Commits（`feat:` / `fix:` / `docs:` / `test:` / `chore:`）。
3. 描述里写清：**改了什么、为什么、怎么验证**（贴上门禁输出与必要的对比结果）。
4. 确保上面的门禁全绿；若某项失败，说明原因，不要用跳过或白名单绕过。
5. 涉及界面改动请附**数值证据**，不要只附截图：用面板尺寸 / 计算样式 /
   `innerText` 这类可复核的量（本项目判定 UI 从不看「像不像」，只看是否与原版一致）。
   设置页改动请先跑逐页对比：

   ```sh
   npm run build
   node tools/audit-options-vs-original.mjs original > /tmp/o.json   # 需本机持有该历史取证副本（非现行 v1.36.5 对齐）
   node tools/audit-options-vs-original.mjs ours     > /tmp/u.json
   ```

   它按「卡片 → 行(标题/target/值)」自动 diff 出卡缺失 / 卡顺序 / 行缺失 /
   行顺序 / 控件值五类差异。差异要么归零，要么在
   `docs/process/ALIGNMENT-ORIGINAL.md` 里定性（写清原版依据）。

> 本仓库当前尚未配置 git 远程与 CI。配置远程后本节会补充 CI 检查与模板；
> 在此之前，问题与建议请记入 `docs/process/HANDOFF.md` 或项目 Issue。
> **CI 落地时**：`npm run check` + `npm run build` 需要先恢复取证目录
> （`recovery-*-*` 历史取证目录，见 `docs/INDEX.md` §6.2），或改用只跑
> `npm run typecheck && npm test && npm run lint` 的子集。详见 `HANDOFF.md` 待办表。

## 行为准则

保持友善、就事论事，尊重不同意见。不接受人身攻击、骚扰或任何形式的歧视。
维护者有权关闭偏离主题的讨论。

## 许可

本项目采用 [MIT License](LICENSE)。提交贡献即表示你同意你的贡献以同一许可发布，
并确认你有权提交这些内容。逆向取证产生的第三方资产不在本许可范围内，详见
`docs/process/BASELINE-HISTORY.md` 与 `CLAUDE.md`「逆向资产」节。
