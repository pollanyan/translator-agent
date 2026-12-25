# CLAUDE.md

AI 编码助手的**项目入口**。目标：完整复刻 Immersive Translate **v1.36.5** 的可观察行为、逻辑与配置；除 SPEC 明确删减外，新插件效果不得低于原版。

本文件只放每会话都需要的事实、硬规则和按需读取的指针。历史流水放 `CHANGELOG.md` / `docs/process/HANDOFF.md` / `docs/process/ALIGNMENT-ORIGINAL.md`；当前版本以 `package.json` 为准。

## 开工前必读

- 人读入口：`README.md`；文档索引：`docs/INDEX.md`。
- 要求与验收：`docs/delivery/SPEC.md`（顶部三条不可协商前提）。
- 具体规格：`docs/delivery/DESIGN.md`。
- 当前状态、下一步、历史轮次结论：`docs/process/HANDOFF.md` 顶部。
- 原版取证与差异登记：`docs/process/ALIGNMENT-ORIGINAL.md`。
- 贡献流程、原版基线与同步：`CONTRIBUTING.md`。

按需指针：

| 场景                     | 先读                                                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 改 UI / 交互 / 文案      | `docs/delivery/SPEC.md`、`DESIGN.md`，再用 `frontend-design` / `ui-ux-pro-max` / `web-design-guidelines` 审 |
| 改翻译行为 / 服务 / 配置 | `DESIGN.md`、`src/shared/schema/`、`src/background/services/`，用 `code-quality` / `code-review` 审         |
| 对齐原版                 | 本机 `recovery-v1.36.5-unpack/original-1365/` + `tools/walk-original-source.mjs` + `ALIGNMENT-ORIGINAL.md`  |
| 文档同步                 | `doc-drift-audit` skill + `npm run audit:doc-facts -- --strict`                                             |
| 验证是否真生效           | 真浏览器证据 + 变异测试；不要只看源码正则                                                                   |

## 硬规则

1. **原版优先**：改任何问题前先读原版对应函数/配置完整调用链，记下文件与行号证据，再改代码。规格与代码冲突时，以原版实际效果为准并同步改规格；有意的差异登记到 `ALIGNMENT-ORIGINAL.md`。
2. **一次一件**：取证 → 给用户看证据 → 改 → 完整验证 → 下一件。能从源码/规格读出答案就直接做；只有规格与源码互相矛盾或都未覆盖时才问，且一次问清。
3. **三测齐全**：每轮交付单测 + 集成（UI 与翻译联动）+ 用户场景实测（真浏览器）。门禁全绿只是底线；自己截图自己看，不把截图任务推给用户。
4. **用户反馈锁成会红的用例**：补断言后做变异测试：改坏 → build → 确认红；恢复 → build → 确认绿。变异与验证必须作用于同一构建产物。
5. **文档同步是交付的一部分**：改代码后同步 `ALIGNMENT-ORIGINAL.md`（D-* 有意差异 / F-* 修复）、`DESIGN.md`（行为变更）、`HANDOFF.md` 顶部（当前状态）、`CHANGELOG.md`（版本流水）。主动修掉被本轮淘汰的旧描述、过期数字和漂移行号。验证每一条，不凭印象写。
6. **版本号常规只递增 patch**（里程碑可经用户确认升 minor）：代码改动后同步 `package.json`、`public/manifest.json`、`package-lock.json`、`dist/manifest.json` 四处，再 `npm run build` 更新产物；`dist/` 由 build 生成，不手改。
7. **效果不得低于原版**：效率、质量、可用性若因照搬规格而变差，说明规格错了，按原版实际行为修正并同步文档；只有明确更优的差异才保留并说明理由。
8. **持续推进**：有遗留问题不要停在“已完成/需要我继续吗”；限流、网络错误、后台任务失败恢复后自动续同一主线。
9. **资产边界**：原插件运营方的品牌名、logo、图标、会员文案不搬运；第三方服务方公开商标图标可放 `public/icons/services/` 并保留来源说明；配置复刻是字段逐项对齐，不是整体搬运 `default_config.json`。
10. **取证资产不入库**：`recovery-*/`、`.cache/`、`tests/comparison/results/` 被忽略；构建与 `npm run check` 只读仓库内 `data/site-rules.json`，不读取证副本。对齐命令缺副本时直接失败，这是刻意设计。

## 命令

以 `package.json` 为脚本真源；常用命令：

```sh
npm run build                 # esbuild 打包到 dist/
npm run check                 # 9 步日常门禁
npm test                      # 日常单测（e2e 默认 guard skip）
npm run test:align            # 原版对齐测试；自动生成 .cache/align/
npm run check:align           # 对齐门禁；需本机取证副本/采集结果
npm run test:e2e              # 真浏览器 E2E；需先 build、真网络
npm run test:ui               # popup/options 截图冒烟
npm run lint / npm run format:check
npm run sync:original         # 从本机 v1.36.5 副本重建运行时数据与对齐快照
```

单文件/单用例：

```sh
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 tests/e2e/real-site-user-flow.test.ts
node tools/walk-original-source.mjs --fn=NAME   # 原版函数走读
```

真浏览器 e2e 默认跳过；Linux 用 `xvfb-run -a`，浏览器路径可用 `BROWSER_PATH` / `CHROME_PATH` / `EDGE_PATH` 覆盖。品牌版 Chrome 禁止加载未打包扩展，Chrome 侧需人工加载 + 采集器 `--attach`；Edge 是主要自动化浏览器。

## 架构

`src/shared/` 放 zod schema、消息协议、提供商目录和语言/URL 工具；`src/background/` 是 Service Worker，负责请求、调度、限流、降级、配置持久化；`src/content/` 负责 DOM 扫描、段落切分、译文渲染；`src/ui/popup/` 与 `src/ui/options/` 是扩展界面。依赖单向：background 只依赖 shared，UI 不反向 import background。

MV3 硬约束：content script 与 service worker 必须打包成单文件、无 import；`tsc` 只做类型门禁。双 tsconfig 分开 DOM 与 WebWorker lib；相对导入带 `.ts` 后缀；配置 schema 一律 zod。不能引入 enum / namespace / 参数属性 / 装饰器（`erasableSyntaxOnly`）。

Node 基线 24.21（原生类型剥离，不用 ts-node / ts-jest）；本机 22.22.2 实测可用。macOS 需本地 `@esbuild/darwin-arm64`；缺包时 build 会失败并留下空 `dist/`，补包后重跑成功 build。

## 已知陷阱

- `body + dual + OpenAI` 顶栏有专用守卫：先读 `src/content/chrome-guard-css.ts` 与 `ALIGNMENT-ORIGINAL.md` F-370～F-375；不要只调 z-index 或 overflow 单点。
- popup 主按钮只发 `toggleTranslatePage`，不持久化 `translationArea`；显式整页口径由 More 抽屉写入配置。
- 配置保真度依赖 `.cache/align/`，由本机取证副本动态生成；缺失时命令必须报错，不静默降级。
- 真网络 e2e 偶发超时：先定点复跑并用证据定位，不把不同用例的偶发超时混成同一个回归。
- 覆盖率以 c8 跨进程合并为准；`npm run coverage:src` 的 node 原生口径只作参考，不拿单文件百分比宣称全覆盖。
- E2E 断言用户可见行为；源码正则只用于“单一实现/结构约束”，不能代替真机几何与样式。

## 技能

项目沉淀的 skill 在 `~/work/translator-agent-skills/skills/<分类>/<name>/SKILL.md`，`~/.omp/agent/managed-skills/` 与 `~/.trae-cn/skills/` 是同名软链。常用：`lessons-learned-loop`（取证→修复→用户用例→变异→文档）、`doc-drift-audit`（文档同步）、`frontend-design` / `ui-ux-pro-max` / `web-design-guidelines`（UI 评审）、`code-quality` / `code-review`（代码评审）、`writing-for-agents`（agent 文档）。新增/改名时三处一起改。

## 文档约定

- `README.md` 是人读入口；`docs/INDEX.md` 是分类索引，不恢复 `docs/README.md`。
- `docs/delivery/` 只有交付件 `SPEC.md` 与 `DESIGN.md`（唯一判定依据）；整改方案与旧规范（对比测试规范 §8.6、保真度门禁 §17.17）并入 `DESIGN.md`，方案原文放 `docs/process/archive/`。
- `data/` 是机器契约数据（`site-rules.json`、`i18n-key-mapping.json`、`parity/PARITY-A/B-TRIAGE.md`），被构建/脚本/测试直接读取，不要当过程文档；`docs/process/` 只留活跃账本（`ALIGNMENT-ORIGINAL.md` / `HANDOFF.md` / `BASELINE-HISTORY.md`）+ `archive/` + `reports/`；`docs/process/reports/` 由脚本生成，不手改正文。
- `CHANGELOG.md` 按版本流水记录，历史写法不回改；旧路径按 `docs/INDEX.md` §4 解读。
- 个人偏好放 `CLAUDE.local.md` 并加入 `.gitignore`，不写进共享的 `CLAUDE.md`；更新指令时定期清理冲突和过期内容。
- 历史文档里出现的 `CLAUDE.md` 旧编号、旧状态块或旧测试数字指当时的文件版本；以本文件「硬规则」和 `docs/process/HANDOFF.md` 顶部为准。

## 交付前检查表

- [ ] 原版证据已读，改动有源码/行号依据；有意差异已登记。
- [ ] 单测 + 集成 + 用户场景实测齐全；用户反馈已锁成会红的用例并做变异测试。
- [ ] 真浏览器截图自审完成；UI/交互经相关技能评审。
- [ ] 四处版本一致，`npm run build` 与 `npm run check` 通过；相关 e2e 已跑。
- [ ] 文档同步完成：ALIGNMENT / DESIGN / HANDOFF / CHANGELOG / 数字与行号引用。
- [ ] 汇报包含：做了什么、验证结果、方法论（思考 / 方法 / 技能）。
