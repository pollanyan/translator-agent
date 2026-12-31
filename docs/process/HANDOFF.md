# 交接（2026-12-18 · 复刻收尾阶段 · 继续对齐原版 v1.36.5）

> 新会话先读本文件，再读 `docs/delivery/SPEC.md`（要求与验收）与 `docs/delivery/DESIGN.md`（具体规格）。
> 本文件只讲：**现在到哪了、怎么验证、还差什么、下一步做什么**。

> ## ⚑ 当前状态（2026-12-31 · 以本节为准，下面旧段落是历史记录）
>
> - **版本（2026-12-31）**：升 **`0.1.4`**（F-385 有道美/英音标与读音 + 中文声线分组修复；F-386 大模型测速/保存按钮加载态与固定底栏）。打 `v0.1.4` 标签触发 CI 打包、GitHub Release 与 Edge 商店更新。
>
> - **F-386（2026-12-31）**：大模型测速 / 保存（内含测速）按钮统一加载态。
>   慢上游响应时按钮显示转圈 + 「测试中…」+ `aria-busy` + `progress` 光标并禁用重复点击；
>   就近状态区即时显示「测试中…」，覆盖保存、单行测速、批量测速、抽屉测速、场景测速全部入口；
   「保存」提示与失败原因统一在「取消」按钮左侧的 `#b-save-status` / `#c-save-status`（不是测速按钮旁）；
   抽屉改为 `.svc-editor-scroll` 独立滚动 + 固定底栏，滚动时配置内容不再从保存行下方穿过或被遮盖；
>   异常/失败均恢复按钮。`npm run check` **3317/3317**；真 Edge `getComputedStyle` 取证通过。
>
> - **F-385（2026-12-30）**：划词英文读音对齐原版有道公开语音 + 本地 TTS 保留。
>   英文单词默认美音自动朗读；单词卡「美 /…/ 🔊 英 /…/ 🔊」由用户点播；
>   background 代理 `youdao:fetch` 绕过 CORS，非英文 / 失败回退本地 `SpeechSynthesis`
>   （并修复 `auto` 语言回退与声线优先级）。`npm run check` **3317/3317**。
>
> - **F-384（2026-12-29）**：AI 服务（TokenFree 等）双语/仅译文切换丢超链接修复——
>   `ai.ts` 富文本请求追加保留 `<a id=N>` 提示；`config:get` 下发 `richOtherMode`；
>   `switchMode()` 在「新模式开 HTML、旧模式关」时重翻；2026-12-30 续修
>   `resolver.ts` 自定义提供商删除写死的 `dualEnableRichTranslate:false`（对齐原版
>   `custom-ai` 无模式专属键），使 TokenFree 双语也走 HTML 形态。`npm run check` **3317/3317**。
>   已提交推送 `main`；**升 `0.1.3` 并发版**（真机复核译文超链接完整还原）。
>
> - **版本（2026-12-30）**：升 **`0.1.3`**（F-384：AI 服务双语 / 仅译文切换不丢超链接；提交 `c52f567`、`8e19bab` + 版本同步）。打 `v0.1.3` 标签触发 CI 打包、GitHub Release 与 Edge 商店更新。`npm run check` **3317/3317** 全绿。
>
> - **版本（2026-12-29）**：升 **`0.1.2`**（F-383：展示分行标题合并 + 自定义 AI 专家保存后可见 / 保存按钮风格；
>   同时带上 `9aa2239` 商店标题/描述关键词优化）。`npm run check` **3317/3317** 全绿。
>   提交并推送 `main` 后打 `v0.1.2` 标签触发 CI 打包、GitHub Release 与 Edge 商店更新。
>   注：Partner Center 的 Description / Search terms 草稿已保存但未点 Publish；
>   `Extension name` / `Short description` 只读，需随本版本包重新提交生效。
>
> - **最新（2026-12-28 · 商店搜索文案优化，未提交/未推送）**：用户反馈 Edge 商店按关键词搜不到本扩展
>   （实测搜索接口只在完整标题命中）。标题/描述加高频词（中文名 36 字符、英文名 45 字符、
>   描述 75/128 字符均 ≤132 门禁），同步 22 份 `_locales`、`tools/i18n-source.json`、
>   popup/options `<title>`、`branding.test.ts`、README/PRIVACY/CHROMEWEBSTORE（含搜索关键词清单）。
>   `npm run check` **3317/3317** 全绿。**Publish API 不能改元数据**，Edge 商店的标题/描述/搜索词
>   需在 Partner Center 商品页手动更新并重新提交；本次改动暂不提交、不推送，版本号仍 `0.1.1`。
>
> - **最新（2026-12-26 · 0.1.0 同版本修订，用户反馈两个 BUG + 双语 release notes）**：
>   ① **BUG1 Popup 主按钮不翻转「显示原文」**：`src/background/index.ts` 的
>   `status:query` 广播 `page:status` 未带 `{frameId:0}`，正文前的隐藏 iframe
>   （`shouldSkipInvisibleFrame` 跳过、`sessionActive` 恒 false）抢答 `translated:false`。
>   修复为只问顶层帧；`tests/entry/mock-env.ts` 桩传 `sendOptions`，
>   `background-status-live.test.ts` 新增抢答用例（变异必红），真机验收 ⑦
>   （`display:none` iframe 夹具，变异必红）。
>   ② **BUG2 WordPress 表格块脚本被误翻**（linux.com）：`src/content/scanner.ts`
>   新增 `looksLikeCodeBlockText` / `isWordPressCodeTable`（`figure.wp-block-table`
>   单格且像代码 ⇒ 整块跳过，全站生效，不改 814 条规则）；`scanner.test.ts` 4 例 +
>   真机验收 ⑧。
>   ③ **Release notes 双语**：`.github/release-notes.md` 模板 +
>   `scripts/release/render-release-notes.mjs`；CI `publish` job 改用
>   `gh release create --notes-file`；已发布 `v0.1.0` 正文已回填（Edge 商店链接 +
>   Chrome 手工安装）。
>   ④ README 安装节更新为「Edge 商店 / Chrome 手工 / 源码构建」三条路径；
>   CHROMEWEBSTORE 版本历史补 0.1.0 并清重复行。版本号维持 `0.1.0`
>   （用户确认：同版本修订，Partner Center 手动 Unpublish 后重新上传）。
>   `npm run check` **3317/3317** 全绿（9 步）；真机 e2e 用户验收 **11/11**。
>
> - **版本（2026-12-26）**：`0.1.0` → **`0.1.1`**（Edge Publish API 拒绝同版本重传：
>   `SubmissionValidationError: The Zip version number needs to be higher than previous version: 0.1.0`，
>   即使手工 Unpublish 后重跑 CI 仍被拒）。`v0.1.1` 作为 GitHub Release 首次全量版本
>   （正文由 `.github/release-notes.md` 渲染，中英双语）；Edge 商店更新提交由 `v0.1.1` 标签触发。
>
> - **版本（2026-12-25）**：升 **0.1.0**（首个 0.1 里程碑，relabel 自 0.0.500，无功能改动）；
>   四处版本一致并打标签 `v0.1.0` 触发 CI 打包与商店发布。
>
> - **文档规整（2026-12-24，无版本号变更，仅文档/脚本）**：
>   ① `docs/delivery/` 只留 `SPEC.md` 与 `DESIGN.md`；`UI-REPLICA-PLAN.md`（旧基线存档）移入
>   `docs/process/archive/`。② 原 `docs/process/` 下 15 份已完成/已定案的一次性方案
>   （PLAN / DIFF / GAP）的定案、取舍、量证与验收结论按主题并入 `docs/delivery/DESIGN.md`
>   **§17 整改定案附录**（§0 文档地图同步列出 §15/§16/§17），原文全部归档到
>   `docs/process/archive/`；代码、测试、工具及账本里的路径引用改为「`DESIGN.md` §17.x（原文 archive 路径）」。
>   ③ `docs/INDEX.md` 重写：§1 交付件、§2 活跃账本、§2.1 历史方案存档、§3 报告、§4 旧路径（含 archive 映射）、
>   §6 根级文档、§7 忽略清单（修掉重复的 `## 6`）。④ `tools/audit-doc-claims.mjs` 的 `MOVED_TO`
>   增补 16 条旧路径 → `docs/process/archive/`。`audit:doc-facts --strict` 与 `audit:doc-claims`
>   均无待修项。未归档保留原位：`PARITY-A/B-TRIAGE.md`（`scripts/verify-code-parity.mjs` 引用）、
>   `i18n-key-mapping.json`（对齐脚本读取）。
> - **最新（v0.0.500 · 2026-12-24，内置 AI 端点修复 + 服务行布局修复 + 用户验收用例）**：
>   ① **内置 openai / claude 默认端点**：`src/background/services/registry.ts`
>   `OTHER_SERVICE_CONFIGS.openai.apiUrl` 去掉 `/chat/completions`（原先与
>   `baseUrlApiPath` 重复拼接成 `/chat/completions/chat/completions`）；
>   `claude` 补 `apiUrl: 'https://api.anthropic.com/v1'`（原缺省回退到
>   `api.openai.com`），`ClaudeTranslationService` 覆写 `getBaseUrl()` 缺省
>   `https://api.anthropic.com/v1`。单测 `resolver.test.ts` / `ai-translate.test.ts` 覆盖。
>   ② **服务行测速结果与操作按钮遮盖**（用户 2026-12-24 反馈，截图「你好世界 3242 ms」
>   压住「当前默认」）：根因是操作列 `minmax(250px, 45%)` 装不下 4 控件 + 开关
>   （中文需 ~328px）且 `flex-wrap: nowrap` 向左溢出。改为三处列宽
>   `minmax(336px, 45%)` + 操作区 `flex-wrap: wrap` + `≤960px` 操作区独占一行；
>   真机 1440/1280/1024/960/820 视口量测无重叠（间隔 24px / 堆叠行高 92px）。
>   ③ **用户验收用例补齐**：`tests/e2e/user-acceptance.test.ts` 新增
>   ②b（多视口几何不重叠）、②c（网关拒 Origin 时表单测速仍成功，DNR 规则链）、
>   ②d（翻译服务页不出现「更多翻译服务」、离开恢复）；`provider-mock-server.ts`
>   支持 `rejectOrigin`。变异测试 ②b（回退 CSS）必红、端点回归（回退 registry）必红。
>   `npm run check` **3293/3293** 全绿；真机 e2e 用户验收 **9/9**。版本 **0.0.500**。
> - **上一轮（v0.0.499 · 2026-12-24，两个用户反馈修复 + code-review 收口）**：
>   ① **「更多翻译服务」不在翻译服务页重复出现**（用户要求）：`src/ui/components/service-select.ts`
>   新增 `isOnServicesSection()`（`services` 面板可见 ⇒ 不追加导航项，其他页面保留）；
>   `src/ui/options-modern/index.ts` 的 `activate()` 进入/离开 services 时派发
>   `imt-refresh-service-selects`，`src/ui/options/index.ts` 监听并重刷
>   `mh-service` / `sel-service` / `scene-service-*`；单测 + 真机探针验证
>   （services 页仅 `谷歌翻译/微软翻译`，其他页含 `更多翻译服务`）。
>   ② **发布版大模型测速必失败**：根因是保存流程「先测速 → 测通才落盘」而 DNR
>   请求头规则只覆盖已落盘 apiUrl ⇒ 未落盘地址的测速请求带
>   `Origin: chrome-extension://…` 被网关 403。修复：`refreshProviderHeaderRules(extraUrls)`
>   支持把本次 `service:test` 的 apiUrl 纳入规则；`config:set` /
>   `config-history:restore` 后也重算（内置目录提供商 apiUrl 覆盖存在 settings 里）。
>   本地 403 桩真机验证：service:test 成功，未覆盖路径 fetch 仍 403。
>   另核对发布 ZIP 与本地 dist/ 的 JS/manifest sha256 完全一致（发布时未改代码）；
>   新增 `tools/verify-published-zip.mjs` 供后续比对。
>   `npm run check` 9 步全绿（当轮单测数见 `docs/process/ALIGNMENT-ORIGINAL.md` F-380）。版本 **0.0.499**。
> - **上一轮（2026-12-23 · CWS 上架准备）**：按 `chrome-extensions` skill 的
>   pre-publish checklist 核查并补齐上架材料：① 新增 `CHROMEWEBSTORE.md`（商店文案、
>   权限逐项理由、数据使用披露、版本历史）；② 英文 `extensionDescription` 由 182 字符
>   缩到 97 字符（Chrome manifest 描述上限 132），中文描述保持原样，并在
>   `tools/audit-manifest.mjs` 加 132 字符门禁；③ 待用户补全：商店截图（1280×800）、
>   可访问的隐私政策 URL、联系邮箱与商店凭据，详见 `CHROMEWEBSTORE.md`；
>   `npm run check` 3290/3290 全绿。
> - **上一轮（2026-12-23 · 工程基建）**：**远端 / CI / Husky hooks / 商店自动发布落地**——
>   ① 创建公开远端 `pollanyan/translator-agent` 并推送 `main`；
>   ② 新增 `.github/workflows/ci.yml`（push/PR/标签 CI、标签 `v<version>` 校验后打包 ZIP、
>   创建 GitHub Release 并自动发布 Chrome Web Store / Edge Add-ons）与
>   `scripts/release/package-extension.mjs`、`scripts/release/publish-chrome.mjs`、
>   `scripts/release/publish-edge.mjs`；
>   ③ Husky 9 hooks：`pre-commit` = `lint + format:check`，`pre-push` = `npm run check`；
>   ④ 凭据变量与步骤见 `CONTRIBUTING.md`「远程仓库、CI、Hooks 与商店发布」；旧的「有远端仓库后必须做」CI/hooks 待办已结清。
> - **上一轮（v0.0.498 · 2026-12-23，ALIGNMENT F-379）**：**E2E 顶层钩子随 `MT_E2E` 门控，修复 `npm run check` 挂死**——
>   ① 排查「还有哪些遗留工作」时发现全量门禁卡死：`tests/e2e/config-effect.test.ts:55`
>   与 `tests/e2e/user-translation-regression.test.ts:68` 的顶层 `before()` 不受 `MT_E2E` 门控，
>   `npm test` 时仍启动 Edge 等 30s service worker 超时且资源未释放，后续 169 个测试文件不执行；
>   ② 两处改 `beforeE2E` / `afterE2E`（+ regression 用例改 `describeE2E`），
>   新增 `tests/tools/e2e-hook-gate.test.ts` 静态守卫（19 条）；
>   ③ 变异（改回 `before`）必红、恢复转绿；`npm run check` 9 步全绿（约 1 分钟）；
>   真浏览器 `npm run test:e2e` **91/91**；版本 **0.0.498**。
> - **上一轮（v0.0.497 · 2026-12-23，ALIGNMENT F-378）**：**duplicate wrapper 诊断不再污染扩展错误页**——
>   ① 用户截图 `chrome://extensions/?errors=` 仍有
>   `[imt-insert-skip] duplicate wrapper detected [object Object]`；F-365 虽已修正载荷字段，
>   `insertAtAnchor()` 仍用 `console.warn`，Chrome 扩展错误页会收集 warn/error；
>   ② 改为 `console.debug` 单字符串实参（JSON 载荷保留在 DevTools），命中重复时也标记
>   `servedParagraphs` 避免下一轮重复探测；顺带给 F-377 的
>   `handleExtensionContextInvalidated()` / `teardownContentInstance()` 补无 `document`
>   守卫，消除 entry 单测中 init 延时收尾的 `ReferenceError: document is not defined`；
>   ③ 单测 `F-378` 用例 + 无 document 收尾用例；变异（改回 `console.warn`）必红、恢复转绿；
>   真机 Edge headless 翻译 `openai.com/business/learn/` 0 条 `imt-insert-skip` / 扩展 warning；
>   `npm test` **3267/3267**；版本 **0.0.497**。
> - **上一轮（v0.0.496 · 2026-12-23，ALIGNMENT F-377）**：**扩展上下文失效处理 + content 自愈**——
>   ① 用户反馈网页翻译后出现 `[content] 消息发送失败 Error: Extension context invalidated.`
>   与 OpenAI 批次失败 `console.error`；根因是扩展 reload 后旧 content 仍存活但
>   `chrome.runtime` 已失效，旧 `selectionDeps.send` 只打错误日志且旧 loaded 标记阻塞新实例；
>   ② 新增 `src/content/extension-context.ts` 统一识别 / 幂等弹「插件上下文失效请刷新页面重试」
>   （按钮「刷新页面」）；`content:ping` 同步回 `{ok:true}` / 失效回 `{ok:false,stale:true}`；
>   新实例通过 `__imtAgentContentCleanup` 清理旧监听并移除旧提示；后台 `ensureContentScript`
>   探活→探测旧版残留→注入→重试，批次全失败日志降为 `console.warn`；
>   ③ 真浏览器 E2E `tests/e2e/context-invalidated.test.ts`：reload 后旧页面划词必弹刷新提示、
>   无失效 console.error，新 background 注入新 content 接管后移除提示并翻译成功；变异测试
>   （改坏失效分支 + 恢复 `console.error`）必红、恢复转绿；单测 **3264/3264**（历史口径）；版本 **0.0.496**。
> - **上一轮（v0.0.495 · 2026-12-22，ALIGNMENT F-376）**：**补完右键菜单选区同步 + CLAUDE.md 治理**——
>   ① 半成品三项单测失败：选区同步挂在交互挂载期、right_menu deps 未就绪；
>   ② 内容脚本初始化期注册选区同步并提前挂载划词 deps，右键有选区时绕过开关进入
>   `right_menu` 划词；后台更新菜单标题、切页清空、500ms 去重；
>   ③ `CLAUDE.md` 797→约 100 行，按官方最佳实践改为短、具体、单一真源的入口；
>   ④ 真浏览器 E2E（`tests/e2e/selection.test.ts` ⑦）记录真实 `contextMenus.update` 验证
>   选区标题同步，并在划词关闭时验证 `right_menu` 旁路弹窗；选区上报/right_menu 放行
>   两处变异均必红、恢复转绿；划词 E2E **7/7**；`npm run check` 9 步全绿，单测
>   **3259/3259**（历史口径），文案键 **711/1422**（历史口径）；版本 **0.0.495**。
> - **上一轮（v0.0.494 · 2026-12-22，ALIGNMENT F-375）**：**下拉菜单不再盖浮层 + inline 阈值降到 1536**——
>   ① 根因：`#header-nav-dropdown-panel` 是 fixed z-51 的 header-bar 兄弟节点且更晚绘制，
>   打开时盖住浮层底部；抬高 header-bar 到 z 2147483647 后浮层盖过面板；
>   ② inline 阈值 1680→1536（96rem），菜单项 padding 左右 16→6px，总宽 781/880→681/756px；
>   浮层模式 padding 左右 16→12px，1280 下 Foundation 不再压 Log in；
>   ③ 真机截图 + E2E 断言 `panelAbove=false/tipOnTop=true`、1536 零重叠；变异测试均必红/
>   转绿；单测 **3259/3259**；版本 **0.0.494**。
> - **上一轮（v0.0.493 · 2026-12-22，ALIGNMENT F-374）**：**宽屏 inline 撑宽 + 窄屏逐项无裁剪浮层**——
>   ① 用户指出 `Developers` 仍遮挡并给 Claude 撑宽截图；复测 1280 逐项 hover 当前
>   所有项 `clippingBlockers=[]`，残留需重载扩展/刷新旧页，同时 E2E 纳入中间项；
>   ② 实测 OpenAI 1280/1440 inline 会撞右侧按钮（差 290–315px），放开 1440px 容器后
>   1600 起可放下；`>=1680px`（105rem）切 Claude 同款 inline 自动撑宽，`<1680px`
>   保留 F-373 浮层；③ 1760 两页真实 dist 截图菜单撑到 805/880px 且零重叠；
>   变异测试移除容器放开规则必红、恢复转绿；单测 **3259/3259**；版本 **0.0.493**。
> - **更早轮（v0.0.492 · 2026-12-21，ALIGNMENT F-373）**：**修复顶栏悬浮译文被站点裁剪遮挡**——
>   ① 现象：用户截图 `Research → 研究` 浮层只剩上半截，右侧菜单项还被渐隐；
>   ② 根因：`header nav` 带水平 `mask-image`，`header nav > ul` 是 `overflow-x-hidden`
>   （纵轴变 `auto`）；浮层 `y=46..77` 越过菜单行底边 `64`，超出部分被裁，mask 又渐隐右侧；
>   ③ 修法：沿用 `body + 双语 + OpenAI + 桌面断点` 边界，补 `nav {mask-image:none}` 与
>   `nav > ul {overflow:visible}`；
>   ④ 验证：两页真机截图浮层完整；E2E 增加祖先链 `clippingBlockers=[]` 断言；变异测试
>   移除 `ul` 释放规则必红、恢复转绿；单测 **3259/3259**；版本 **0.0.492**。
> - **更早轮（v0.0.491 · 2026-12-21，ALIGNMENT F-372）**：**顶栏译文改为悬浮显示，解决中文过小**——
>   ① 现象：F-371 的 `0.55em` 虽保住菜单，但中文只有 7.15px；两页放大字号均失败，
>   1280 宽下原文+译文并排放不下；首页还会撤掉桌面导航开关，使 `nav` 父容器变
>   `display:none`，只修 `nav` 自身会读到 0×0；
>   ② 修法：沿用 `body + 双语 + OpenAI + 桌面断点` 的注入边界，把译文 wrapper 改为
>   `position:absolute`、`1em` 的 hover/focus 浮层，默认隐藏且 `pointer-events:none`，
>   并用 `header div:has(> nav)` 保住父容器；
>   ③ 验证：`openai.com/` 与 `openai.com/business/learn/` × `main`/`body` 四路径
>   真机 action popup E2E 13/13 通过；变异测试（移除接线）必红、恢复转绿；单测
>   **3259/3259**；版本 **0.0.491**。
> - **更早轮（v0.0.490 · 2026-12-21，ALIGNMENT F-371）**：**修复整页口径 + 双语对照下 OpenAI 顶栏菜单被撑折叠**——
>   ① 现象：开启 More 抽屉「强制翻译所有内容」（`translationArea: body`）+ 双语对照翻译后，
>   `openai.com/business/learn/` 顶部菜单整排 `display:none` 或被挤出裁切；F-370 只修了
>   「popup 误写 body 配置」，用户显式开整页口径仍复现；
>   ② 根因：`body` 口径顶栏失去 `default-translate="no"` ⇒ 插入双语 wrapper 撑宽菜单项 ⇒
>   站点 React 重渲染时移除 `<nav>` 的 `nav-desktop:block` ⇒ `.hidden` 生效折叠；
>   ③ 修复：新增 `src/content/chrome-guard-css.ts`，仅 `body + 双语 + OpenAI 域名` 注入
>   顶栏紧凑 CSS（`nav {display:block!important}` + 译文 `inline`/`0.55em`），窄屏仍走原生折叠；
>   ④ 验证：真机 3 次连跑 6 项菜单原文+译文完整可见；用户 E2E 参数化覆盖 `main`/`body`
>   两口径 11/11 通过；变异测试（移除接线）必红、恢复转绿；`npm run check` 9 步（单测
>   **3259/3259**）；版本 **0.0.490**。
> - **更早轮（v0.0.488 · 2026-12-21，ALIGNMENT D-248）**：**对齐快照完全移出仓库、按需动态生成**——
>   ① 删除已入库的 `data/align/` 四份快照与 `data/README.md`，说明整合进 `CONTRIBUTING.md`「原版基线与同步」；
>   ② 新增 `npm run sync:align`（`scripts/sync-original-baseline.mjs --align-only`）从本机取证副本生成
>   `.cache/align/`（`.cache/` 已整目录忽略，不入库）；`npm run test:align` 自动先运行 `sync:align`；
>   ③ `verify:config` / `audit:text` 默认读 `.cache/align/`（缺失时提示运行 `sync:align`），
>   `check:align` 仍用 `--source=live`；`sync:original -- --check` 只比较 `data/site-rules.json`；
>   `data/site-rules.json` 仍是唯一入库的运行时数据；单测 **3259/3259**、对齐测试 17 用例、`npm run check` 9 步；
>   版本 **0.0.488**。
>
> - **上一轮（v0.0.487 · 2026-12-21，工具修复，历史口径）**：**反混淆解包脚本补 `options_v2.js` + 兼容 bash 3.2**——
>   `tools/reverse/unpack.sh` / `unpack-one.sh` 的 bundle 映射补 `options_v2 → options_v2.js`，
>   原 `declare -A`（macOS `/bin/bash` 3.2 报 `unbound variable`）改为 `case` 函数；
>   已用修好的脚本本机生成 `recovery-v1.36.5-unpack/wakaru-unpack/`（strict + auto，8 bundle，
>   约 33s / 110MB，`recovery-*/` 忽略不入库）；`CONTRIBUTING.md` 同步输出位置说明；
>   单测 **3259/3259**、`npm run check` 9 步、版本 **0.0.487**。
>
> - **上一轮（v0.0.486 · 2026-12-21，ALIGNMENT D-247，历史口径）**：**数据分层收口 + 对齐路径独立**（其中 `data/align/` 已于 v0.0.488 移出仓库，改为 `.cache/align/` 动态生成）——
>   ① `data/site-rules.json`（814 条站点规则）明确为**扩展运行时数据**；原版对齐快照
>   `original-config.json` / `original-languages.json` / `original-zh-cn.json` / `baseline.json`
>   迁到 `data/align/`；`scripts/sync-original-baseline.mjs` 生成两者（`site-rules.json` 留在 `data/` 根）；
>   `scripts/verify-config-parity.mjs` / `tools/audit-text-parity.mjs` 改读 `data/align/`；
>   ② `npm run check` 收敛为 **9 步**（`verify:config` / `audit:text` 移出日常门禁），
>   对齐检查与对齐测试集中到 `npm run check:align`（新增 `npm run test:align`）；
>   ③ 只依赖 `data/align/` 或本机取证的 6 个测试文件拆到 `tests/align/`（17 用例），
>   日常 `npm test` 为 285 文件；单测 **3246/3246**；验证：临时移走 `data/align/` 与 `recovery-*` 后
>   `npm run build` / `npm run check` 通过，恢复后 `npm run check:align` 通过；
>   版本 **0.0.486**。
>
> - **上一轮（v0.0.485 · 2026-12-20，ALIGNMENT D-246，历史口径）**：**构建与日常门禁解耦取证资产，
>   原版基线数据入库 `data/`**——`data/site-rules.json`(814) 与四份对齐快照（v0.0.486 起迁 `data/align/`）
>   由 `npm run sync:original` 从本机取证副本重建；`verify:config` / `audit:text` 支持 `--source=live`；
>   当时 `check` 11 步；单测 **3261/3261**（历史口径）；版本 **0.0.485**。
>
> - **上一轮（v0.0.484 · 2026-12-20，ALIGNMENT D-245，历史口径）**：**取证资产全部不入库 + content 语言包
>   WAR 修复 + 真实站点用户路径 E2E**——
>   ① `.gitignore` 整目录屏蔽 `recovery-*/`，两份误入库 `default_config.json` 已从 git 索引移除；
>   ② `public/manifest.json` 的 `web_accessible_resources` 补 `_locales/*/messages.json`；
>   ③ 新增 `tests/e2e/real-site-user-flow.test.ts` 三站点 × 三条路径 **9/9 全绿**；
>   单测 **3261/3261**（历史口径）、全量 E2E **18 套件 / 85 用例**；`npm run check` 当时 13 步、`npm run build` 通过；
>   版本 **0.0.484**。
>
> - **上一轮（v0.0.483 · 2026-12-20，ALIGNMENT D-244）**：**悬停翻译单修饰键 keyup 不残留
>   `modifierHeld`**——配置「+ ⇧ 翻译/还原该段」（`mouseHoverHoldKey=Shift`）时，首次按放 Shift
>   能翻译当前段，但之后鼠标单独悬停也会直接翻译（表现为「直接翻译该段」）。原版 `MB()` 中
>   `document` 的 `d` 先把 `Hh=true`，随后 `window` 的 `LWe` 同步清成 `false`，单修饰键只触发一次
>   延迟动作；我方 `onKeyUp` 单修饰键分支却保留 `modifierHeld=true` ⇒ 后续 `mousemove` 恒走直连
>   翻译。修复：单修饰键 keyup 不再置 `modifierHeld=true`；单测更新 1 条 + 新增 Shift 用例
>   ⇒ **3260/3260**；`mouse-hover` E2E 新增用例 ⑤（Shift 抬起翻译当前段、随后无 Shift 悬停不翻译）
>   ⇒ **17 套件 / 76 用例**；更新 DESIGN §16.8 第 12 项、ALIGNMENT D-244、SPEC/README/CHANGELOG；
>   版本 **0.0.483**。
>
> - **上一轮（v0.0.482 · 2026-12-19，ALIGNMENT D-243）**：**`mixedMode` 解锁门禁对齐原版 `Q6t()`，
>   修 gpe.wikipedia 双语排版错乱**——旧实现误用 `autoDualUnlock`（出厂 `true`）当门禁且不限截断类型，
>   默认配置下给 `section#mwAQ` 写 `overflow:auto`，右浮动 `.infobox` 变 BFC、References 被下推 ~3400px
>   （绝对 y 813 → 4218）、引用行宽 372 → 680；新增 `maybeApplyDualUnlock()` 按原版
>   `dualUnlock && (lineClamp|nowrap)` 门禁并从 `container` 起点应用，`index.ts` 改用该入口；
>   新增 1 条单测（3258 → **3259/3259**，历史口径）；真浏览器复测 `section` overflow `visible`、引用翻译行
>   372.3125 / 4 行 / 右边界 687.5 与原版完全一致；E2E **75/75**（历史口径）；更新 DESIGN §16.8 第 11 项、
>   ALIGNMENT D-243、SPEC/README/CHANGELOG；版本 **0.0.482**。
>
> - **上一轮（v0.0.481 · 2026-12-19，ALIGNMENT D-242）**：**popup `启用 AI 精翻` 行视觉按原版对齐**——
>   开关开启态轨道/边框补 `var(--primary)`（亮 `#ea4c89` / 暗 `#e23c7c`，修用户截图「开关在 ON 位
>   但轨道灰」）；行底色改用 `--popup-trial-pro-bg`（亮 `#f9fbfc` / 暗 `#222222`）；标签文字色改用
>   `--popup-label-color`（亮 `#666666` / 暗 `#9ca3af`，替换蓝灰 `--text-3`）；未命中预设时补
>   `#ai-context-row:has(+ #accurate-preset-row[hidden])` 的 10px 下圆角；开关复位 `flex:0 0 auto`
>   得 `29.25×16.25`；`config-ui` 真浏览器亮/暗 computed style 断言；单测 **3258/3258**（历史口径）、E2E **75/75**；
>   更新 DESIGN §16.8 第 10 项、ALIGNMENT D-242、SPEC/README/CHANGELOG；版本 **0.0.481**。
>
> - **上一轮（v0.0.480 · 2026-12-19，ALIGNMENT D-241）**：**popup 站点精翻预设行按原版 `tpe()` 对齐 + 空行修复**——
>   未命中站点时 `#accurate-preset-row` 补 `.service-line[hidden]{display:none}` 兜底（修用户截图里
>   「空 label + ? + 开关」的 44px 空行），隐藏时清空 label；按原版移除该行多余的 `?` 图标 / tooltip
>   与文案键 `ui_9a76fbf6`（文案键 711 → **710**、中英 1422 → **1420**）；新增 popup 单测
>   （命中/未命中/开关写 `accurateConfigs.add.AO3.enable=true` 并锁定服务）与 `config-ui` 真浏览器
>   computed style 断言；单测 **3258/3258**（历史口径）、`npm run check` 13 步、`npm run build`、全量 E2E 见验证；
>   更新 DESIGN §16.8 第 2/9 项、ALIGNMENT D-241、README/SPEC/INDEX/CHANGELOG；版本 **0.0.480**。
>
> - **裁决（2026-12-19 · 纯文档，ALIGNMENT D-240）**：**已登记边界维持现状（用户裁决）**——
>   `aiBatchPolicy` 映射边界（术语协议默认 `false`、不加 UI 开关；同文回退不引入跨服务 fallback 链）、
>   `mixedMode` 的 `VEt()` 启发式（5 项布局自适应未复刻，仅真实站点反馈时再补）、
>   `accurateConfigs.glossaryId`（只解析记录，不自动下载/激活远端术语库）、
>   `siteParagraphCacheFallback` 元数据与主缓存（缓存值保持译文串、主缓存不迁 IndexedDB）、
>   `buildContainerSelectors` / `skipBuildContainerSelectors` 等价豁免、有道词典 / 远端 TTS 有意差异
>   （免费划词公开有道补全 + 本地 `speechSynthesis`）均**不作为待办、不进一步实现**；
>   已同步 DESIGN §16.8 第 8 项与 SPEC §3.2 注记；无代码改动、版本保持 **0.0.479**。
>
> - **最新实现（v0.0.479 · 2026-12-19）**：**AI 批量策略 `generalRule.aiBatchPolicy` 实现（D-239）**
>   （CHANGELOG 0.0.479、ALIGNMENT D-239、DESIGN §4.5.1/§16.8）：
>   1. **schema + 站点规则 + 门禁**：四项出厂默认（`sameTextFallback:false`、`sameTextMinCharacters:4`、
>      `sameTextIgnoredLanguagePairs:['en2auto','zh-CN2zh-TW','zh-TW2zh-CN']`、`enableArticleTerminology:false`）；
>      `aiBatchPolicy` 入 `CONSUMED_RULE_FIELDS` 并裸键浅合并；`verify:config` 移出豁免并纳入声明比对
>      ⇒ **213 项已声明 + 30 显式 + 97 前缀豁免，未登记 0**；`CONSUMED_RULE_FIELDS` **61**；
>   2. **同文回退**：新增 `src/shared/ai-batch-policy.ts`（对齐 `Vw()`/`yj()`/`Bfe()`/`Ofe()`/`Nfe()`/`Pie()`/`Die()`）；
>      background 按合并站点规则注入 AI 配置；AI/Gemini 在 `sameTextFallback=true` 且非豁免语言对时
>      把同文译文视为未译并走缺失恢复重试，仍同文返回空串失败；划词 `promptOverride` 不套用；
>   3. **批量内联术语协议**：`enableArticleTerminology=true` 填入原版 `ai_batch_terminology_enabled_prompt`，
>      解析 `[[terms]]` 并按 `Rie()`/`ah()`/`er()` 做证据校验；`translate:with-service` 返回 `newTerms`，
>      内容脚本并入 `state.articleTerms`；默认 `false` 保持 D-181 智能提取与快照零变化；
>   4. **映射边界**：原版该开关仅用于 `pdf_pro`/`pdf_free`/`html`/`epub` 文档场景，本项目无该场景
>      （SPEC §3.2），映射为批量内联术语协议；原版同文 fallback 是换服务，本项目沿用缺失项同服务重发恢复；
>   5. **门禁/测试/文档**：`verify:parity` A 段 18 → **17** 候选、B 声明 **177** / 零消费 23 / 真缺口 0、
>      D 白名单 61；新增 28 条单测，总 **3255/3255**（历史口径）；更新 DESIGN/SPEC/PARITY-A/PARITY-B/README/INDEX/CHANGELOG；
>      版本 **0.0.479**。
>
> - **上一轮（v0.0.478 · 2026-12-19）**：**站点规则低优先字段与 `.replace.[版本]` 指令收口（D-238）+ 文档漂移修正**
>   （CHANGELOG 0.0.478、ALIGNMENT D-238、DESIGN §16.8）：
>   1. **`skipTrailTextRegex`**（3 条规则）：`scanner.ts` 段落闭合时从尾部剔除空文本 / 命中正则节点
>      （原版 `A()` @2589700，初始节点数 > 1 才执行），新增 2 条单测；
>   2. **`forceFormatPre`**（10 条规则）：`pre-newline.ts` 对齐原版 `k9e()`，内容未变也保存
>      `imtRawHtml` / 打 `data-imt-pre`，新增 1 条单测；
>   3. **`richMoreWordPercent`**（6 条规则）：`rich-text.ts` 部件数 / 纯文本词数超阈值（且 >4 部件）
>      退回纯文本，新增 1 条单测；
>   4. **`.replace.[1.24.5]` 7 处**（medium / amazon / ft / nytimes / queenslibrary.org）：
>      原版 `Si()`/`u1()` 默认分支无条件替换（不按版本跳过），`parseMergeDirective` + `mergeRule` 对齐，
>      `repeatTranslateNum` 补入白名单（56 → 60），新增 4 条单测（含真实规则）；
>   5. 其余评估：`containerMinTextCount`（3 条）在 v1.36.5 bundle 零引用 ⇒ 死配置；
>      `buildContainerSelectors` / `skipBuildContainerSelectors` 保留 `allBlockTags` 含 `TD` 等价豁免；
>   6. 文档漂移修正：v0.0.477/476/475 提交状态更新；`site-paragraph-cache.test.ts` 单测数 10 → 9；
>      `config-effect` E2E 清空 `__captured` 时点修正（消除并发下 page1 收尾请求误入）；
>      单测 **3227/3227**；`npm run check` 13 步、`npm run build` 通过；最终构建上全量真浏览器 E2E **75/75**；
>      `verify:config` 209 + 31 + 97 不变；`verify:parity` B 声明 176 / D 白名单 60；版本 **0.0.478**。
>
> - **上一轮（v0.0.477 · 2026-12-19）**：**v1.36.5 剩余 4 个新特性全量实现（D-237）**
>   （CHANGELOG 0.0.477、ALIGNMENT D-237、DESIGN §16.8）：
>   1. **`mixedMode`**：按段仅译文（选择器 / 截断检测）+ 双语段落自动解锁行数截断
>      （备份属性 + 引用计数还原），新增 `src/content/mixed-mode.ts` 与 6 条单测；
>   2. **`accurateConfigs`**：站点精翻预设（AO3 出厂 enable:false），config:get / translate:with-service
>      按 URL 解析覆盖服务与 AI 配置；popup 命中站点显示「{site} 精翻」开关并锁定服务下拉，
>      改选服务自动解除；新增 zh/en 文案并同步 22 语言；
>   3. **`siteParagraphCacheFallback`**：按站点 IndexedDB 回退层（过期/条目/字节/LRU/配额淘汰）
>      + 主缓存查询/写入降级接线（协议 `paragraph-cache:query/set`），新增 9 条单测；
>   4. **`enablePageTranslationWarmup`**：首屏叶段落快照预热（75ms + idle、失效重排、
>      启动校验后优先入队），新增 4 条单测 + 5 条预设单测；
>   5. `verify:config` 209 项已声明 + 31 显式 + 97 前缀豁免；`verify:parity` A 段 18 候选、
>      B 真缺口 0、C 零调用 0；上一轮历史单测 **3219/3219**；`npm run check` 13 步、`npm run build` 通过；
>      全量真浏览器 E2E **75/75** 通过；文档 DESIGN §16.8 / SPEC §3.1 / PARITY-A / README / INDEX 同步；
>      并清理 README / DESIGN / INDEX / BASELINE-HISTORY / CODE-PARITY 中的过期计数与历史状态声明（以最新 SPEC/ALIGNMENT 为准）；
>      版本 **0.0.477**；已提交 `fbd2601`。
>
> - **上一轮（v0.0.476 · 2026-12-19）**：**v1.36.5 基线全面收口（D-236）**
>   （CHANGELOG 0.0.476、ALIGNMENT D-236）：
>   1. **配置字段基线统一 v1.36.5**：schema 3 项默认值对齐（`noTranslateRegexp` 货币金额正则、
>      `defaultTranslationServicesOrder` qwen-max 顺序、`settingsPageVariant=modern`）；
>      `verify-config-parity.mjs` 切到单文件真值 `recovery-v1.36.5-unpack/original-1365/default_config.json`，
>      **191 项已声明比对 + 31 项显式豁免 + 100 项前缀豁免，未登记 0，全部通过**；
>      `original-plugin.mjs` / `verify-code-parity.mjs` / `walk-original-source.mjs` 等活跃工具全部切到 v1.36.5，
>      函数地图重建为 **8185** 个函数；`audit:text` 发现并修正 `noPermissionForThisPage` 文案到
>      v1.36.5 原版「此页面为浏览器内置页面，暂不支持翻译」。
>   2. **保真度定性收口**：A 段 22 候选（重写 `PARITY-A-TRIAGE.md`）、B 段 23 字段
>      **真缺口 0**（`isEnableGuideTips`/`telemetry`/`termsDomainWithSelf` 已裁决写入 `TRIAGED_VERDICTS`）。
>   3. **v1.36.5 行为对齐**：隐藏容器 `<select><option>` 不再翻译（原版 P1 option 63→21），
>      移除 v1.35.4 的 F-024 放行；scanner 单测同步 3 条。
>   4. **对比矩阵 v1.36.5 复证**：Chrome (CFT 131) + Edge 各 16 组快照，**32/32** 达标，报告见
>      `COMPARISON-REPORT-SNAPSHOT.md` 的 `## 2026-12-18 · chrome/edge` 节；`verify-snapshot-structure.mjs`
>      缺组/空结果改为 **exit 1**（此前只采 Chrome 8 组也假绿）。
>   5. **全量真浏览器 E2E 75/75**（17 套件）：修复 popup 模式切换自关、user-acceptance 现行 UI 流程、
>      config-ui 初始配置回填竞态（F-338）、config-linkage 切页/存储联动等待、AI 速率回读等待。
>   6. 全量单测 **3195/3195**、`npm run build`、`npm run check` 13 步通过；版本 **0.0.476**；
>      后续已随 `fbd2601` 合并提交（v0.0.476–v0.0.477）。
>
> - **上一轮（v0.0.475 · 2026-12-18）**：**遗留项收口（D-235）**
>   （CHANGELOG 0.0.475、ALIGNMENT D-235）：
>   1. `config-ui.test.ts` 修复旧 `#general` 等选择器、抽屉动画点击、F-360 保存测速 mock、
>      术语库 DOM 与删除确认框，`rule:match` 断言 **814**；`mouse-hover` / `toast` 旧存储键
>      `'config'` 改为 `'immersiveTranslateConfig'`，toast 错误 DOM 选择器同步真实类名，
>      并修内容脚本 5 处旧 `.imt-error` 选择器（`[data-imt-inline-error="1"]`）；
>      真浏览器 `config-ui` **13/13**、`mouse-hover` **5/5**、`toast` **6/6**；
>   2. 站点规则构建真值迁至 v1.36.5 `recovery-v1.36.5-unpack/original-1365/default_config.json`
>      （**814 条**，`.gitignore` 白名单放行该文件）；`build` / `verify:config` / `site-rules-*`
>      测试（19/19）同步；配置字段默认值对账基线暂留历史快照；
>   3. 修复 `resolvePageLevelLanguage()` 缓存键（URL + ruleIds + 服务 + 语言权重 + bodySelector），
>      新增 `tests/entry/content-page-level-language-cache.test.ts` 覆盖路由切换/权重变更重算；
>   4. 对比报告口径统一：`COMPARISON-REPORT-SNAPSHOT.md` 为唯一达标依据（32/32），
>      `COMPARISON-REPORT.md` 不用于达标判定；报告生成模板与 SPEC/DESIGN/README/INDEX 同步；
>   5. 全量单测 **3195/3195**，`npm run check` 13 步、`npm run build` 通过；后续已提交 `700a15e`（v0.0.475 · D-235）。
>
> - **上一轮（v0.0.474 · 2026-12-18）**：**配置联动补全 + 单一事实源收口**
>   （CHANGELOG 0.0.474、ALIGNMENT D-234）：
>   1. 悬停服务双入口（翻译服务场景行 ⇄ 鼠标悬停页）读写同一 `mouseHoverTranslationService`，
>      双向同步原生值与自绘触发器；
>   2. Options 监听 storage config 变化 + 分区切换重读配置；Popup 监听 storage/焦点/可见性
>      重读并重建打开抽屉；`loadGeneral()` 请求序号防并发旧快照覆盖；ConfigStore 先更新缓存；
>   3. 新增 `getEffectiveSelectionRuleSetting()` 合并划词 base/.add；主题下拉与学习模式勾选同步；
>   4. 新增 `tests/e2e/config-linkage.test.ts` 2/2 真浏览器覆盖；全量单测通过（当时 3194 项；现行 3195/3195）；
>      `selection` 6/6；`npm run check` 13 步通过。
>
> - **上一轮（v0.0.473 · 2026-12-18）**：**去除划词赞/踩/反馈三个按钮与功能**
>   （CHANGELOG 0.0.473、ALIGNMENT D-233）：
>   1. 用户确认当前未实现服务端，要求移除三个按钮与对应功能；
>   2. `ui.ts` 删除 footer、赞/踩本地状态与点击分支、反馈面板/复制逻辑、反馈图标、`onFeedback`；
>      `styles.ts` 删除 footer / feedback-action 及 RTL、sentence-modal 样式；
>   3. 单测/真浏览器 E2E 改为断言不存在 footer、反馈按钮、`feedback-*` action 与报告面板；
>   4. 当时全量单测全部通过，`selection` 真浏览器 E2E 6/6；当前统计见最新条目。
>
> - **上一轮（v0.0.472 · 2026-12-18）**：**划词默认服务双入口联动 + 谷歌/微软版式 + 去设置修正**
>   （CHANGELOG 0.0.472、ALIGNMENT D-232）：
>   1. `resolveSelectionServiceSetting()` 统一读取口径，schema 出厂默认 `free-selection`；
>      设置页两处划词服务下拉双向联动并写顶层+规则两处；弹窗切服务同步写两处；实际翻译用所选服务；
>   2. 单词无词典数据时也走词典版式（`.word-dictionary` + `.word-translation` 内联操作）；句子译文补 `.sentences-translation-text` 包裹；
>   3. 「去设置/设置划词默认模型」改为后台 `chrome.tabs.create` 打开本扩展
>      `options.html#selection-translation`；复核外链仅剩 AI 专家/术语库例外；
>   4. 反馈按钮当时做成纯本地行为（赞/踩本地高亮，报告本地面板），已于 v0.0.473 按用户要求全部去除；
>   5. 真浏览器 `selection` E2E 6/6；当前全量单测统计见最新条目。
>
> - **上一轮（v0.0.471 · 2026-12-18）**：**划词弹窗结构/词典/菜单再对齐 + 免费划词翻译服务**
>   （CHANGELOG 0.0.471、ALIGNMENT D-231）：
>   1. 弹窗标题栏/划词浮标改用项目自有 `public/icons/icon.svg`（manifest WAR 补资源）；
>   2. 单字划词隐藏原文卡（对齐原版 `Foe/Io`）；`.word-dictionary` 与 `.word-translation`
>      同级、footer 位置/仅译文滚动区/句子 footer 位置按原版 `KQe` 修正；
>   3. 禁用子菜单改 hover 展开 + 按右侧空间自动左右翻转，「可在设置中重新开启」移入子菜单；
>   4. 新增仅划词场景出现的「免费划词翻译服务」：免费引擎 + 公开词典接口补音标/词性/释义/
>      例句/简明说明；默认选中、切换持久化、接口失败静默退回纯译文；
>   5. 按用户选择**不补**「与文本翻译对比」按钮；`selection` 真浏览器 E2E 4/4
>      （新增单词划词/自有 Logo/真实悬停子菜单在视口内断言）；当前全量单测统计见最新条目。
>
> - **上一轮（v0.0.470 · 2026-12-18）**：**划词弹窗服务下拉可用性 + 标题栏/图标外观再对齐**
>   （CHANGELOG 0.0.470、ALIGNMENT D-230）：
>   1. manifest 增加 `web_accessible_resources`（`icons/services/*`），修复页面 Shadow DOM 服务图标破图；
>   2. `renderSelectionModal()` 重渲染保留 `left/top/width/height`，修复点击服务下拉后弹窗跳到静态位置、
>      菜单错位导致「翻译服务不能下拉选择」；菜单改为 `left:auto; right:0` 对齐按钮下方；真机
>      `微软翻译 → 谷歌翻译` 切换成功且菜单关闭；
>   3. 标题栏 logo 改为粉色圆角方块+白色翻译符号、下拉箭头改 16px SVG、更多菜单改横向三点、
>      弹窗根/标题栏补 `imt-notranslate`；外部文本翻译工作台图标按 D-223 §3 仍不实现；
>   4. 单测新增「重渲染保留弹窗几何」；真浏览器 `selection` E2E 真实鼠标点击服务下拉并切换，
>      断言图标加载、菜单定位与弹窗不跳动。
>
> - **上一轮（v0.0.469 · 2026-12-18）**：**页头菜单/动态下拉、悬停主题样式、划词弹窗、重复译文深度对齐**
>   （CHANGELOG 0.0.469、ALIGNMENT D-229）：
>   1. 删除 D-184/D-185 的独立 chrome 强译通道 `translateSiteChrome()`；`main` 口径按原版
>      `initialSelectorGlobalAttributes` 排除 header/nav/footer（顶部菜单与动态下拉保持站点原样，
>      不再强制仅译文、OpenAI 顶栏不再被折叠）；`body` 口径页头/导航走普通主扫描 + 动态重扫；
>   2. 悬停渲染前 `injectRuleStylesForSettings(settings)` + 同步 `html[imt-state]` / 翻译方向
>      ⇒ 未整页翻译时 blockquote 等主题样式立即生效（真机 borderLeft 4px / paddingLeft 12px）；
>   3. 划词弹窗按原版 `KQe/LB` 重建 DOM 层级（content 直接子节点 / modal-body / scroll-region /
>      translation-result-container / result-card / 三段 footer + 3 个反馈按钮 / 仅译文条件类）；
>   4. 重复译文：`renderParagraph()` 按「容器 + 源文本」淘汰旧记录并还原；`translatePage()`
>      await 后校验 controller 防止旧调用继续渲染；真机并发悬停+整页 / 双击翻译均只保留 1 份；
>   5. 更新/新增单测与 E2E（site-chrome、mode-switch、selection-ui/selection e2e、
>      content-entry、mouse-hover ④）；真机 headed Edge 探针验证 openai 页头布局、真实鼠标划词、
>      悬停主题与并发去重；全量单测 **3184/3184**，`npm run check` 13 步、`npm run build` 与
>      `selection` 3/3 / `mouse-hover` ④ 见验证记录。
>
> - **上一轮（v0.0.468 · 2026-12-18）**：**AI 精翻 / AI 专家按服务 AI 能力门控 + 同类问题整改**
>   （CHANGELOG 0.0.468、ALIGNMENT D-228）：
>   1. popup / 设置页「启用 AI 精翻」与 popup「AI 专家」按 `services:list.isAI` 门控：非 AI 服务
>      （谷歌 / 微软 / DeepL）置灰禁用且不可写入，AI 服务可用并回显；切换服务实时刷新；
>   2. 修复 popup AI 专家恒禁用 / 写顶层死字段 `assistantId` / 从 `data.value.assistantId` 回显；
>      修复设置页误写 `enableAIContext`、读回直读 raw config、失败状态恒 `hidden`；
>   3. popup「强制翻译所有内容」勾选立即重翻；`body` 口径下「直接翻译网页侧边导航」置灰禁用；
>      设置页新建/删除/装卸 AI 专家后同步刷新服务配置抽屉的专家下拉；
>   4. 新增/更新 `options-ai-refined.test.ts`、`popup-new-features.test.ts`、
>      `popup-drawer-toggles.test.ts`；验证：单测 **3184/3184**、`npm run check` 13 步全绿、
>      `npm run build` 成功；真 Edge E2E：`tests/e2e/user-flow.test.ts` 4/4、
>      新增 `tests/e2e/ai-service-gating.test.ts` 1/1（设置页真实点击 + 真实 action popup）。
>
> - **上一轮（v0.0.467 · 2026-12-18）**：**code-review 深度检视问题全部收口**
>   （CHANGELOG 0.0.467、ALIGNMENT D-227）：
>   1. 配置导入/导出改走后台协议（新增 `provider:replace`，extras 走 `ai-settings:set`）；
>   2. `extractArticleTerms` 失败清缓存键 + in-flight 去重，同页可重试；
>   3. 手动术语卡片/内容脚本提示全部接入 i18n（709 键 / 中英 1418 条），保存持久化到术语库、
>      撤销恢复、详情深链 `#terms`、取消翻译清理卡片；
>   4. 修复悬停死参数、`phoneticNotation`、F13+ 录制、观察器泄漏、重复 helper 与过时文档声明；
>   5. 验证：单测 **3184/3184**、`npm run check` 13 步全绿、`npm run build` 成功；Edge 真机
>      `tests/e2e/user-flow.test.ts` 4/4。
>
> - **上一轮（v0.0.466 · 2026-12-18）**：**`toggleTranslatePage` 默认快捷键改回 `Alt+Shift+A`**
>   （CHANGELOG 0.0.466、ALIGNMENT D-226）：
>   1. `public/manifest.json` 的 `toggleTranslatePage.suggested_key.default` 改为 `Alt+Shift+A`
>      （macOS 显示 `⌥+⇧+A`）；
>   2. 同步测试桩/断言、右键菜单/popup 快捷键标注、探针与文档；
>   3. 验证：单测、`npm run check`、`npm run build` 全绿。
>
> - **上一轮（v0.0.465 · 2026-12-17）**：**与原版同名 DOM id 统一加 `mt-` 前缀（避免命名冲突）**
>   （ALIGNMENT D-225、CHANGELOG 0.0.465）：
>   1. popup/划词弹窗：`#mt-translate-button`、`#mt-open-options`、`#mt-simple-mode-title`、
>      `#mt-simple-mode-details`；options：`#mt-settings-v2-navigation`、
>      `#mt-settings-v2-search-title`、`#mt-settings-v2-search-results`、`#mt-settings-v2-search-result-N`、
>      `#mt-settings-v2-confirm-dialog-title` 及分区锚点 `#mt-general` 等；
>   2. 仅改 id 与对应选择器/ARIA 引用，样式、hash 路由、翻译逻辑保持一致；新增
>      `tests/entry/dom-id-prefix.test.ts` 回归守卫；
>   3. 验证：单测 **3176/3176**、`npm run check` 13 步全绿、`npm run build` 成功。
>
> - **上一轮（v0.0.464 · 2026-12-17）**：**按用户当前配置真机复测 + 补齐划词/悬停全部本地差异**
>   （ALIGNMENT D-224、CHANGELOG 0.0.464）：
>   1. 真机根因：用户简洁模式 `simpleModeDisabledFeatures` 含 `selection/hover` + 原版扩展共存
>      干扰；经用户选择已切回完整模式并禁用原版扩展，真 Chrome 实测划词浮标/悬停译文/弹窗译文通过；
>   2. 整改：`#mt-translate-button`（v0.0.465 起加 mt- 前缀）；划词弹窗定位/固定态/响应式宽度；请求中 `JS()/dl(true)` 语义 +
>      服务切换追加历史；服务下拉 free/pro/custom 分组 + 图标 + 默认模型入口（按用户选择中性文案、
>      视为 Pro 省略远端项）；hotkeys 输入区过滤；悬停重试 `serviceSwitchRetry`；选区已译文本
>      AI 源恢复；文章术语手动选区卡片 + `showArticleTerminologyHighlights` 绑定修正；
>   3. 验证：单测 **3176/3176**、`npm run check` 13 步全绿、`npm run build` 成功；真 Edge
>      `user-flow` 4/4、CFT 131 `selection` 3/3 + `mouse-hover` 4/4；保留差异仅远端项与 SPEC §3.2。
>
> - **上一轮（v0.0.463 · 2026-12-17）**：**新增真实用户行为 E2E + 原版差异对照 + 规则/技能沉淀**
>   （ALIGNMENT D-223、CHANGELOG 0.0.463）：
>   1. `tests/e2e/user-flow.test.ts` 4/4：设置页真实点击保存/刷新；真实 action popup 点 `#translate` 网页翻译；
>      真实鼠标拖选 + 点浮标弹窗划词；真实悬停 + Ctrl 插入译文并再次 Ctrl 还原；
>   2. 项目记忆新增强制规则：未自己真实浏览器实测不得宣称完成；新增技能 `user-flow-e2e-before-done` 三处软链同步；
>   3. 全量单测 **3176/3176**、`npm run check` 13 步全绿、`npm run build` 成功。
>
> - **上一轮（v0.0.462 · 2026-12-17）**：**修复设置页开关不落盘 / 划词与悬停保存互相覆盖**
>   （ALIGNMENT D-222、CHANGELOG 0.0.462）：
>   1. `#sel-enable`（以及 `#sel-icon-mode` / `#sel-icon-style`）补上 `saveSelectionSettings()`
>      自动保存绑定 —— 此前设置页勾选启用划词不会写入配置；
>   2. `saveSelectionSettings` / `saveMouseHoverSettings` 保存前先乐观更新
>      `currentGeneralRule`，成功后用 `config:set` 返回的 `value.generalRule` 刷新，
>      避免连续开启划词+悬停时后一次用旧快照覆盖前一次；
>   3. 新增回归测试 `tests/entry/options-selection-hover-save.test.ts`；全量单测
>      **3176/3176**、`npm run check` 13 步全绿、`npm run build` 成功。
>   4. 真 Edge 加载 `dist` 走设置页勾选 → 页面实测：划词浮标出现、悬停译文正常插入。
>
> - **上一轮（v0.0.461 · 2026-12-17）**：**划词/悬停复刻整改 + 划词弹窗/浮标文案 i18n**
>   （详见 ALIGNMENT D-221 与 CHANGELOG 0.0.461）：
>   1. 划词弹窗/浮标/菜单/引导/错误重试/复制提示 20 个新自有 `ui_*` 键接入
>      `loadSelectionLocale(interfaceLanguage || chrome.i18n.getUILanguage())`，共 692 键；
>      复制按钮 2s「已复制」反馈；原文折叠按钮改为按 overflow（`scrollHeight > lineHeight*2+0.5`）。
>   2. 定位/状态机细节对齐原版：`vft(...,true)` 忽略 `stayOriginalTags` 且不排除译文元素、
>      `boe` 只判自身、`Dl` display/atomic 与 `PWe` 提升；悬停快捷键过滤输入框/可编辑区；
>      Off 早退也置 `mounted`；悬停失败重试只重试悬停组（不再触发整页翻译）。
>   3. 全量单测 **3155/3155**、`npm run check` 13 步全绿；文案键 692（中英 1384 条）。
>
> - **上一轮（v0.0.460 · 2026-12-17）**：**划词翻译与鼠标悬停翻译按原版 v1.36.5 完整复刻**
>   （详见 ALIGNMENT D-220 与 CHANGELOG 0.0.460）：
>   1. **划词**：`selection/` 拆分为 `capture`（选区/上下文/跳过规则/ShadowRoot/textarea）、
>      `prompt`（四级覆盖 + 原版发音契约）、`styles`（原版 CSS 全量）、`ui`（open ShadowRoot
>      浮标 + 弹窗：历史分页/服务下拉/原文卡/菜单/单词词典/句子卡/错误重试/拖拽 resize）、
>      `index`（`selectionchange`+`mouseup` 300ms 防抖、六种 triggerMode、浮标 hover 200ms/click、
>      mini 引导、同语言跳过、服务回退链、AI 词典 vs 句子、自动朗读原文单词、禁用本次/本站/
>      永久、`.add` 合并与配置热更新）。
>   2. **悬停**：`mouse-hover/` 按 `MB` 重建状态机（3px 阈值 + throttle 700/300、Auto/
>      修饰键 keyup 400ms/自定义组合键/左键长按/blur/设备门槛/简单模式/配置重挂），`CWe`
>      三效果精确分支、`[data-imt-p]` 组、`same_text` 跳过、`mouseHoverExcludeSelectors`；
>      `locate.ts` 按 `RWe/uFt/Q1e/_We/PWe` 重写 caret 定位/Shadow 递归/块提升/`vft` 排除；
>      `translateHoverContainer()` 复用整页引擎 loading/请求/渲染/还原，无专用浮层。
>   3. 有意差异：background 非流式 `translate:selection`（F-090）、无原版账户/会员配额/统计/
>      远端音标词典与 TTS（本地 WebSpeech）、已译选区的 AI 原文恢复未实现、截图/图片悬停/
>      长句试用按 §3.2 不做、`iconStyle` 不消费（原版 content 亦不消费）。
>   - 全量单测 **3155/3155**、`npm run check` 13 步全绿、`npm run build` 成功；
>     Chrome for Testing 131 真浏览器 e2e 划词 3/3 + 悬停 4/4；文案键 692（v0.0.461 整改后）。
>
> - **上一轮（v0.0.459 · 2026-12-16）**：**基本设置对齐原版 v1.36.5（实测商店最新 v1.36.5）**
>   （详见 ALIGNMENT D-192 与 CHANGELOG 0.0.459）：
>   1. 重置确认文案去掉「已登录并启用同步时还会覆盖账户配置」，同步移除重置说明/警告的
>      账户云端表述（`INTENTIONAL_DIFFS` 白名单 3 条）；
>   2. 通用偏好「默认目标语言 / 界面语言」改用 `variant: 'settings-v2'` 语言面板
>      （compact trigger + `.imt-dropdown.settings-v2-select-options.is-desktop` + 搜索框），
>      目标 343 / 界面 360 / 外观 160 宽与原版一致；
>   3. 阅读方式新增「译文换行设置」（`advanced.translation-line-break`，smart/always
>      读写 `blockMinTextCount`/`blockMinWordCount` 24/4 与 0/0，仅译文时禁用）；
>   4. 新增 `dropdown-position.ts`：设置页全部自绘下拉按视口自动上下翻并监听 resize/scroll；
>   5. 修复 `options.html#general` 直达时 locale 重建把阅读方式/译文样式等 7 张卡隐藏。
>   - 单测按当轮门禁通过（`npm run check` 13 步全绿）；文案键 660→661。
>
> - **上一轮（v0.0.458 · 2026-12-15）**：**站点 chrome / 模式切换 / popup 连通性三组对齐**
>   （详见 ALIGNMENT D-185 / D-186 / D-187 与 CHANGELOG 0.0.458）：
>   1. **菜单既保留又翻译**：主扫描继续排除 `header` / `nav`（双语 wrapper 会撑爆
>      固定宽度顶栏），新增独立通道 `translateSiteChrome()` —— 收集 chrome 内的
>      **叶子文本节点**、按文本去重后走 `translate:with-service`，译文**直接写回
>      文本节点**（不插 wrapper）；`data-imt-chrome` 标记 + `MutationObserver`
>      补译按需挂载的下拉菜单；取消翻译后已发出的批次不再写回。
>   2. **模式切换对齐原版 `switchTranslationMode()`**：遍历 `state.renders` 时跳过
>      chrome 的合成段落记录（负数 id、无 `parts`，否则整轮切换抛错中断）；
>      未翻译切模式 ⇒ 直接开翻；已翻译 ⇒ 用缓存译文重渲染（真机 4～8ms、零请求）；
>      **popup 秒关**：不再 `await toggle:mode`，content 侧 `scheduleModeSwitch()`
>      把整页重渲染延后到下一任务（220 段页面消息往返 8.9～25.7ms；此前要等
>      重渲染结束才返回 ⇒ 用户看到「卡顿半天才关」）。
>      主按钮状态改由 content `page:status` 实时回答（`status:query` 以它为
>      唯一真源并回写会话）⇒ 切模式后已翻译页面显示「显示原文」。
>   3. **「未能连接当前页面」假死**：background 新增 `ensureContentScript()`
>      （探活 → 按需注入 `content.js` → 3×100ms 重试），`status:query` /
>      `translate:page` / `toggle:mode` 共用 ⇒ 扩展 reload 后无需刷新页面；
>      内容脚本的消息监听器提前到模块顶部注册。
>   4. **popup 模式图标**：从抽屉切模式时同步 `renderModeIcon()`（与原版
>      `nie()` 的两个不同图标一致）。
>   5. **所有「翻译服务」下拉统一成 popup 风格**（D-189）：悬停 / 划词 /
>      场景分配三处都走 `enhanceServiceSelect()`（compact 自绘 trigger + 服务图标
>      + 免费服务/大模型分组，原生 select 隐藏为同步载体）；修掉「包两层」
>      （`modernizeRow` 的 `createSelectReplacement` 与 enhance 叠加）与
>      「跨 bundle 注册表不共享」两个根因。第二轮按原版真机取证补齐：
>      触发器只显示服务名（列表才是 `{服务名} （跟随网页翻译）`）、
>      末尾加「自定义 → 更多翻译服务」导航项（点击只跳 `#services`）。
>      第三轮修「跟随网页翻译」不随网页翻译服务更新（重建场景行 +
>      `refreshFollowedServiceLabels()`，含「当前实际使用」同步）。
>   6. **悬停「触发按键」/ 划词「使用方式」对齐原版**（D-190）：触发按键选项
>      按原版顺序与文案重排（Ctrl/Shift/Alt/长按左键/直接翻译/不做任何事情/
>      自定义）；划词三模式的子行显隐照原版（图标模式两行、快捷键一行、
>      直接显示无子行），下拉文案改「快捷键 / 按 Ctrl 触发 / 划词图标」；
>      修掉 F-320 清空 option 文本导致三个下拉整体空白的问题；
>      第四轮修「显示划词图标」卡片点了不高亮（`sync()` 误传存储值 `mini`）。
>   7. **关于页品牌 logo**（D-191）：占位 `<svg>`（无 fill ⇒ 黑方块）换成
>      扩展图标同源的 `icons/64.png`（`<img>` 24×24）。
>
>   验证：单测 **3039/3039**、`npm run check` 13 步全绿；真机探针
>   （Edge + dist）见 `/tmp/probe-mode/probe2.mjs`、`/tmp/probe-reconnect/probe.mjs`、
>   `/tmp/probe-hover/probe4.mjs`（三处服务下拉）、`probe8.mjs`（跟随项同步）、
>   `probe9.mjs`/`probe11.mjs`（触发按键 / 使用方式）、`probe12.mjs`（卡片选中态）、
>   `probe13.mjs`（关于页 logo）、
>   `/tmp/probe-orig/probe6.mjs`、`probe7.mjs`、`probe8.mjs`（原版对照 dump）。
>
> - **上一轮（v0.0.450）**：**翻译完成后 popup 主按钮 / 右键菜单保持「显示原文」**（F-369）。
>   用户 2026-12-13 报告 workbuddy 三语分享页翻译后按钮先显示「显示原文」再回退「翻译」。
>   根因：`status:changed` 的 `translated` 用 **`state.translated.size > 0`（已译段数）**判定，
>   该页顶层 body 为空（文章在跨域子帧）⇒ 0 段 ⇒ 报 `translated: false`。
>   原版 `getPageStatus()` 是**页面状态机**：`Xv()`
>   （`content_main/entry.js:25876-25890`）启动时**无条件** `Mo("Translated")`，
>   还原 `$d()`（`@26230`）才 `Mo("Original")`。
>   修法：content 新增 `state.sessionActive`（`translatePage()` 启动置 true、
>   `resetSessionState()` 置 false），`reportStatus()` 的 `translated` 读它；
>   蒙层切换的分叉同改（原版 `toggleTranslationMask()` @115932 直接读 `getPageStatus()`）。
>   新增 `tests/entry/content-empty-page-status.test.ts` **3 例**；
>   真机（Edge）workbuddy 页主按钮与原生右键菜单均稳定「显示原文」，
>   `en.wikipedia.org` 单帧页无回归。详见 ALIGNMENT §14（F-369）。
>
> - **上一轮（v0.0.449）**：**子帧状态不再覆盖顶层 ⇒ popup 源语言保持「自动检测」**（F-368）。
>   workbuddy 三语分享页顶层 body 为空、文章在跨域子帧（阿拉伯字母 3996 / 汉字 1235）；
>   `translate:start` 广播到所有帧，子帧的 `status:changed` 原先把它的页面语言 `ar`
>   写进 background 的 tab session ⇒ popup 从「自动检测」变成「阿拉伯语 (العربية) (自动检测)」。
>   原版 popup 的 `getPageStatus` / `getCurrentPageLanguage` 只问顶层 frame
>   （`popup.js:106446-106459` 的 `Jt()` + `:106095/:106149`；内容脚本
>   `popup_res` 只在顶层注册，`content_main/entry.js:28275-28281`）⇒
>   `status:changed` 只接受 `sender.frameId === 0`（`src/background/index.ts:596-613`）。
>   新增 `tests/entry/background-entry.test.ts` **1 例**；
>   真机探针 `tools/probe-popup-source-lang.mjs`：workbuddy 页前后均「自动检测」，
>   `ar.wikipedia.org` 仍显示「阿拉伯语 (العربية) (自动检测)」。详见 ALIGNMENT §13（F-368）。
>
> - **上一轮（v0.0.448）**：**加载中的子帧不再抛 `[content] 翻译失败`**（F-367）。
>   用户 2026-12-12 报告扩展加载后控制台有报错（截图第一条是
>   `[imt-insert-skip] duplicate wrapper detected`）。真机复现拆成两件事：
>   ① **duplicate wrapper 是旧构建** —— 截图堆栈 `content.js:4841/4910`，
>   当前构建（含 F-365）是 `:4879/:4942`；同网址（GitHub acpbox）
>   跑「翻译 + 滚动 + 取消重译」实测 **0 条**。
>   ② **真实报错**：`translate:start` 广播到所有帧，GitHub 的 mermaid 子帧
>   （`viewscreen.githubusercontent.com`）在 `readyState=loading` 时
>   `document.body` 为 null ⇒ `bodyAreaExcludeSelectors()` 读
>   `root.ownerDocument` 抛 `TypeError`。原版 `r4e()` @2581555 首句
>   `if (rm(!1), !document.body) return;` ⇒ 补同一守卫。
>   新增 `tests/entry/content-null-body.test.ts` **2 例**；
>   真机探针 `tools/probe-duplicate-wrapper.mjs`（Edge 连续 2 轮）0 告警 / 0 error。
>   详见 ALIGNMENT §12（F-367）。
>
> - **上一轮（v0.0.447）**：**富文本开关旧布尔值不再导致整份配置回退出厂值**（F-366）。
>   v0.0.442 把 `settings.serviceRichTranslate` 从 `boolean` 改成三态对象，
>   但读取侧没迁移旧值 ⇒ `parseUserSettings({serviceRichTranslate:{bing:false}})`
>   校验失败 ⇒ 走 F-311「配置损坏」路径，**整份设置回退出厂值**。
>   修法：`serviceRichTranslateOverrideSchema` 加 `z.preprocess`
>   （旧 `boolean` → `{enableRichTranslate: value}`；新写入仍三态；非法字符串仍报错）。
>   新增 `tests/shared/schema/service-rich-translate.test.ts` **5 例**。
>   ⚠️ 回退 `z.preprocess` ⇒ **3 例失败**。详见 ALIGNMENT §11（F-366）。
>
> - **上一轮（v0.0.446）**：**修掉控制台反复出现的
>   `[imt-insert-skip] duplicate wrapper detected`**（F-365）。
>   用户 2026-12-12 报告：页面控制台反复出现该警告（截图含堆栈）。
>   ⚠️ **先排除误判**：把原版 `Ih()` / `Tc()` / `SE()` / `db()` **逐字移植**进 jsdom
>   与本仓实现**对拍 12 个场景/序列** ⇒ 判定逻辑、DOM 结果**逐字一致**
>   ⇒ **不是判定 bug**，是**调用架构差异**：
>   - 原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
>     在**请求分批之前**每段插一次 loading ⇒ 每段**一辈子只插一次**；
>   - 我方在**批次循环内**插 ⇒ 段落按**分片**进批次（同一段落的分片可落不同批次），
>     视口增量 / 动态重扫还会再进轮次 ⇒ 第二次进 `showLoadingFor()` 时，
>     批次 1 的 loading 已被 `clearLoadingByIds()` 摘掉，页面上只剩**译文 wrapper**
>     （它同样带 `TARGET_WRAPPER_CLASS`）⇒ `zp()` 的 `o=true` **必然命中** ⇒ 打警告。
>   ⚠️ 警告本身不是错（原版同一 DOM 状态下也会打），**是噪声**。
>   **修法**：`src/content/loading.ts` 新增**按段落 id 记住「已插过 loading」**的集合
>   + `resetLoadingServed()`（轮次开始 / 取消 / abort 三处清）
>   ⇒ 对齐原版「一次性」语义。
>   **附带修**：告警载荷字段名**对齐原版**
>   （`{translationPosition, sibling | firstChild | lastChild, meaningfulSibling}`）
>   ⇒ 不再显示成 `[object Object]`。
>   **验证**：单测新增 **5 例**（⚠️ 回退守卫 ⇒ **2 例失败**）；
>   **差分对拍 12 个场景/序列全部一致**；真机探针
>   `tools/probe-repeat-loading.mjs`（段落分片跨 **9 个批次**）⇒ **0 条警告**。
>   详见 ALIGNMENT §10（F-365）。
>
> - **上一轮（v0.0.445）**：**「导入 / 导出」两行去掉多余控件**（F-364）。
>   用户 2026-12-12 截图指认：「红框标出的是个明显是多余了？」
>   （红框 = 导入行里那个**可见的原生 `<input type="file">`**，真机 **295px**）。
>   ⚠️ 顺带查出**另外两处**差异（真机双侧 dump）。
>   **原版结构**（`options_v2.js` 旧基线）：
>   - 行组件 `Xr`（@4164004）的 `children` **只有按钮** ⇒ **行内 0 个 `<input>`**；
>   - 文件输入是 `.settings-v2-form-section` 的**兄弟节点**（**卡片外面**），
>     `hidden:!0`（@4182228）；按钮 `onClick` 走 `r.current?.click()`（@4182765）；
>   - 导出行**也没有**文件名文本框（导出走 `Dy.saveAs(blob, filename)`）。
>   **改动**：文件输入移出卡片 + 加 `hidden`；删掉 `#ie-file`（**170px**）
>   与 `ieFile.value = ...`；开关文案「包含术语库」→「**导出时包含术语库**」
>   （原版 `exportIncludesTerms`）；开关**默认勾选**（原版 `useState(!0)`）。
>   **验证**：`options-import-export` **18/18**（新增 **6 例**结构断言）+
>   `options-advanced-wiring` **7/7**；⚠️ **有效性已验证**（改回旧写法 ⇒ **2 例失败**）；
>   ⚠️ **顺带修掉一个测试态污染**（那条用例把开关留在未勾选态 ⇒ 已在 `finally` 复位）。
>   **真机双侧对账**（新增 `tools/probe-import-export.mjs`）：行内 input **0/0**、
>   文件输入 `hidden`/宽 0/在卡片**外**、开关 `checked:true` +
>   文案一致、卡片 **732×205** / 行 **x17 w698 h41** / 标题 **x17 w500 h21 14px/500** /
>   按钮 **x633 w82 h40** / 笔画最亮像素 **rgb(238,238,240)** ⇒ **全部与原版相同**。
>   详见 ALIGNMENT §9（F-364）。
>
> - **上一轮（v0.0.444）**：**素材禁区的判据修正** —— 第三方服务品牌图标**不再是禁区**。
>   用户 2026-12-12：「第三方品牌图标本来就是公开的，不应该是禁区，**规格有问题，
>   请修改规格，并同步修改代码**。只有原插件自身品牌图标以及其他才是禁区」。
>   ⚠️ **判据 = 素材归属**（与传输方式无关）：
>   - **第三方服务方**的公开商标图形 ⇒ ✅ **可用**，落库 `public/icons/services/`
>     （**37 个文件**：36 PNG + 1 SVG），界面改用**真图标**（扩展内 URL，
>     DOM 结构与原版同型）；
>   - **原插件运营方**的品牌资产（`TNe.free` 的「LA」粉色 logo / 扩展自身图标 /
>     品牌名 / 会员文案）⇒ ❌ **不搬**，一律自绘；
>   - ⚠️ **内联 base64 不构成可搬的依据，「原版里有」也不构成禁区的依据**。
>   **规格同步**：SPEC §A.1（素材禁区的准确边界表）+ §A.5（**例外 ②**）、
>   CLAUDE.md「禁区」、DESIGN §12.4.0u。
>   **验证**：新增 `tests/shared/service-icons.test.ts`（**6 例**，含
>   ⚠️ **`free` 不指向原插件 LA logo** 且 `free.png` 未落库）；
>   改写 `options-service-icons`（6 例）/ `popup-service-icons`（7 例）
>   ⇒ 断言改为「**扩展内真图标**」+「不外网」（⚠️ 回退到自绘 ⇒ 2 例失败）；
>   真机 `tools/probe-service-icons.mjs`：`naturalWidth = 100`（**真的加载成功**）；
>   **双侧对账**：32×32 / 圆角 `50%` / `alt: ""` 全对上，**截图逐像素同款**。
>   详见 ALIGNMENT §8。
>
> - **上一轮（v0.0.443）**：**设置页服务图标的两个渲染点补齐**，
>   并**更正** ALIGNMENT 的错误登记。
>   用户 2026-12-12 质疑「原版图标来自远程 CDN」⇒ **登记是错的，已更正**：
>   原版内置图标表 `TNe`（@304921）**38 个条目全部是内联 base64 data URI**
>   （37 PNG + 1 SVG；**表内 http 出现 0 次** ⇒ 无远程引用）。
>   ⚠️ v0.0.443 当时按「第三方品牌 PNG 属禁区」处置（全部自绘）——
>   **该口径已在 v0.0.444 修正**（第三方品牌图标可用）。
>   渲染点：服务列表行 32×32 圆形（原版 @4223572 / `options-v2.css:441`）、
>   配置抽屉头 48×48（原版 @4262223 / `:586`）——
>   ⚠️ HTML 槽位 `<img id="svc-editor-icon">` 与 48×48 CSS **早就有**，
>   但**从未被赋 `src`** ⇒ 图标恒不显示（真缺陷）。
>   详见 ALIGNMENT §5.1（取证更正）与 §7（渲染点与验证）。
>
> - **上一轮（v0.0.442 · F-363 续）**：**F-363 剩余两项差异收口**
>   （用户 2026-12-12：「ALIGNMENT F-363 另外两个差异做了」）。
>   **① 富文本开关按翻译模式分叉**：⚠️ **存储结构变更** ——
>   `settings.serviceRichTranslate` 的值从 `boolean` 改为**三态对象**
>   `{enableRichTranslate?, dualEnableRichTranslate?, translationEnableRichTranslate?}`
>   （各键缺省 = 不覆盖 ⇒ 用服务出厂值）。
>   原版证据：写入 `NDe()`（@4247526）**同时写**基础键 + 当前模式专属键
>   （`wSt()` @4256829 是键名映射）；显示 `HDe()`（@4254326）模式专属键优先；
>   判定 `Ap()`（@1613423）三态语义（**缺失 ≠ false**）。
>   ⚠️ **判定侧未改**：`computeRichConfig()` 早已是 `Ap()` 的等价移植。
>   类型在 `src/shared/schema/service-rich-translate.ts`（UI 与 background 共用）。
>   **② 服务配置抽屉可拖拽调宽**：原版 `Kn()`（@2379374）的 `resizable:!0` +
>   `FSt = "settings-v2-service-editor-width"`（@4282855）；
>   钳制 `[480, 视口宽-48]`（`hk()`/`yk()`）；键盘 `←/→` ±24、`Home`/`End`；
>   窄屏（`max-width: 600px`）不启用。
>   实现 = `src/ui/options/drawer-resize.ts`（新文件）+ `options-modern.css`
>   （逐条照抄 `options-v2.css:476-480`）。
>   **③ 验证**：新增 `tests/ui/drawer-resize.test.ts`（**11 例**）+
>   `tests/entry/options-rich-translate-ui.test.ts`（**3 例**，驱动真实 UI）；
>   改写 `tests/background/service-rich-translate.test.ts`（**22 例**）。
>   ⚠️ 三组**有效性均已验证**（回退实现 ⇒ 分别 3 / 2+1 / 2 例失败）；
>   全量单测 **2956/2956** 通过。
>   详见 ALIGNMENT **F-363** §6。
>
> - **v0.0.441 · F-363**：**「翻译服务」页的三项修正**
>   （用户 2026-12-12 连续提出三点）。
>   **① 删除「免费翻译服务」聚合行**：那行的 id 本就取「当前首选免费引擎」
>   （bing/google）⇒ **与下面两行重复** ⇒ 用户实测看到「设为默认会切换它指向谁」。
>   原版「免费用户」组**只有 2 行**（真机 dump）；原版的 `free-model`
>   被 `Fa()` 的 `Qv()` **过滤出列表**。连带清理 i18n 键 `ui_5454fea0`。
>   **② 免费引擎「配置」改回原版右侧抽屉**（`e7e()` @4282900 的 `Kn()` @2379374）：
>   mask / content-wrapper / panel / header（`h2`「翻译服务配置」）/ body；
>   宽 `min(800px, 100vw)`、`translateX(100%)` → `.is-open` ⇒ `translateX(0)`。
>   内容逐项对上：服务名 `<h3>` + 描述 +「点此测试服务」+「恢复为默认设置」
>   +「启用富文本翻译」开关（`role="switch"`）+ 说明。
>   样式**复用** `options-modern.css` 里已有的原版抽屉复刻（`common.css` 的重复实现已删）。
>   **③ 服务级「启用富文本翻译」+ 翻译逻辑接线**：新增
>   `settings.serviceRichTranslate`（缺省 = 不覆盖）；原版免费引擎**唯一的可配字段**
>   就是它（`qi.bing.allProps = [r$]`）；**关闭 ⇒ 翻译请求改走文本形态**
>   （`htmlForm = false`）。
>   **④ 验证**：新增 `tests/background/service-rich-translate.test.ts`（**11 例**，
>   回退 ⇒ 5 例失败，有效性已验证）；真机三测（形态切换 / 恢复默认 / 遮罩关闭）
>   + DOM 逐项对账（字号字重颜色一致）；`npm run check` 13 步全绿
>   （单测 **2899/2899**）。
>   **⑤ 既有测试更新**（钉的是已变更的契约）：免费组断言 3 行 ⇒ 2 行；
>   抽屉标题「配置模型」⇒「翻译服务配置」。
>   **⑥ 已知差异**：服务图标（原版 CDN，不搬二进制）/ 大模型的「恢复为默认设置」
>   未实现（按钮隐藏；2026-12-12 用户裁决「必要性不大，暂时不做」）。
>   ⚠️ 「富文本开关不随翻译模式分叉」与「抽屉无 resize handle」**已由 v0.0.442 收口**。
>   详见 ALIGNMENT **F-363**（§5 现状表 + §6 本轮明细）。
>
> - **v0.0.440 · F-362**：**「配置模型」的五项表单约束**
>   （用户同一轮连续提出五点）。
>   **① Provider ID 唯一**：后端已有（`duplicate_provider`）+ **前端预检**；
>   ⚠️ 编辑态**排除自己**（`providerId` 就是 `editingId`）。
>   **② 显示名称唯一**：范围 = **用户可改名的两类 provider，跨两类互斥**
>   （自定义 + 内置目录）；**不参与**免费引擎（另一分组）、
>   内置 AI 服务（**我方无其密钥界面 ⇒ 永不出现在列表**）、未配置的内置目录项。
>   **③ 删除那句小字**「目录为空时仍可直接发送目录外的模型 ID」
>   —— 已被 F-360 的「至少一个模型」裁决作废 ⇒ **死提示**；原版**也没有**这句
>   （原版自定义模型是 textarea + 模态框）。
>   **④ 删除服务前必须确认**：改用 `confirmDialog()`，文案「确定要删除该翻译服务吗？」、
>   按钮「取消 / 删除」；原版证据 `options_v2.js` 的 `lK()` **@4253644**。
>   **⑤ 模型 ID → 显示名称自动同步**：判据「显示名为空**或**仍等于上一个模型 ID」
>   ⇒ 手填过则不覆盖。
>   **⑥ 验证**：新增 `tests/entry/options-uniqueness-and-delete-confirm.test.ts`
>   （**9 例**，回退修复 ⇒ 6 例失败，已验证有效性）；真机逐条复测；
>   `npm run check` 13 步全绿（单测 **2899/2899**）。
>   **⑦ 连带修既有测试**：`options-entry-branches.test.ts`（跨用例复用 id ⇒ 改独立 id；
>   删除确认 ⇒ jsdom `window.confirm` 兜底加桩）。
>   详见 ALIGNMENT **F-362**。
>
> - **v0.0.439 · F-361**：**「配置模型」弹窗内的测速 与 大模型列表里的测速**
>   —— 用户问「两者执行的功能是不是一致的」。
>   **① 回答**：**底层功能一致**（同一条 `service:test` ⇒ 同一 background handler
>   ⇒ 同一条最小翻译请求 ⇒ 同一种时延测量）；
>   **输入此前不一致，且是错的**。
>   **② 真 bug**：列表行测速此前传 `currentFormOverride(row.id)`，
>   而它读的是**共享表单 DOM**（`cUrl`/`cKey`/`cModels` 全局唯一）
>   ⇒ **点 A 行的测速会读到 B 的编辑态表单值**。
>   真机实测（两端口 8802 / 8803）：编辑 `PX`（地址改 8803、不保存）后点 **`PY`** 的测速
>   ⇒ 请求**打到 8803**；修复后 ⇒ **打到 8802**。
>   **③ 原版证据**：`options_v2.js` 的 `_0()`（@4206121）第一句
>   `if(!n) throw new Error("serviceItem is undefined")`
>   ⇒ 只认该服务项自己的 `config`；`t7e()`（@4283601）传 `{provider: d.currentProvider}`。
>   **④ 修法**：列表行测速**不带** `formOverride`；
>   `currentFormOverride()` 的自定义分支判据改为 `editingId === serviceId`。
>   ⚠️ 弹窗内测速**仍带** `override`（未落盘的值必须生效，F-327）。
>   **⑤ 验证**：新增 `tests/entry/options-service-test-parity.test.ts`（3 例，
>   **回退修复 ⇒ 2 例失败**，已验证有效性）；`npm run check` 13 步全绿
>   （单测 **2899/2899**）。详见 ALIGNMENT **F-361**。
>
> - **v0.0.438 · F-360**：**「配置模型」两个 Tab 的保存流程**
>   改成 **校验参数 → 测速 → 测通了才落盘并退出**。
>   **① 用户报告**：「自定义模型 API，点击保存按钮，首先要校验参数，并且测试成功，
>   然后直接退出，当前是新增一空白页面」/「第三方模型提供商，点击保存按钮，
>   没有任何校验，直接就退出了」。
>   **② 根因**：`testService()` 返回 `void` ⇒ 调用方无法判断成败 ⇒
>   **测速失败也 `close()`**；第三方 Tab 的保存只有 `collectModels()`
>   （模型表为空时**不报错**）⇒ 零校验；自定义 Tab 不校验模型目录 ⇒
>   存出一个没有任何模型的服务（= 用户说的「空白页面」）。
>   **③ 修法**：拆出 `validateBuiltinForm()` / `validateCustomForm()` 两个
>   纯校验函数（口径 = 原版 `apiKey` / `model` 均 `required: true`），
>   `testService()` 改返回 `boolean`，保存流程改为 校验 → 测速 → 才落盘；
>   background 的 `service:test` 支持**未落盘**的服务（`override.models` +
>   按「是否目录提供商」判定分支）。
>   **④ 连带修掉 4 个真 bug**：① `currentFormOverride()` 读 `[data-model-row]` 的
>   `data-model-id`（**该属性不存在**）⇒ 测速永远用不到刚填的模型；
>   ② 「默认模型」读 `dataset.modelId`（`data-model-default` 标在 `<tr>` 上）；
>   ③ 「测试服务」新建态会先落盘；④ 保存路径清空状态区 ⇒ 测速提示消失。
>   **⑤ 真机才暴露的 bug**：第三方 handler 把校验函数的**返回对象**当布尔值
>   （`!(对象)` 恒 false）⇒ 校验失败仍测速。
>   **⑥ 验证**：单测 **2876/2876**（新增 10 例 `tests/entry/options-save-validation.test.ts`
>   + 共享 helper `tests/entry/service-form-helpers.ts`）；
>   真机 CDP 逐场景复测（模型为空 / 密钥为空 / 地址非法 / 测速失败 / 全通过）
>   + 截图复核；`npm run check` 13 步全绿。
>   详见 ALIGNMENT **F-360**。
>
> - **v0.0.437 · F-359**：**「基本设置」的卡泄漏到其它路由** ——
>   切到「快捷键」页也能看到「通用偏好 / 阅读方式 / 译文样式」。
>   **① 发现路径**：F-358 修完后**截图复核**发现（CLAUDE.md §4：必须自己截图看）
>   —— ⚠️ **DOM 探针显示 shortcuts panel 完全正确**
>   （`firstH2`=「快捷键」、targets 正确）⇒ **DOM 正确、渲染错误** ⇒ 只查 DOM 会漏掉。
>   **② 根因**：`buildGeneralSections()` 每次都新建
>   `div.settings-v2-panel.settings-v2-webpage-page`
>   （F-150：外层 panel 是 `display: contents !important`），
>   而**新建节点 `hidden` 默认 `false`**；
>   `activate()` 只在**切换路由时**按 `data-section` 显隐
>   ⇒ 一个**从未被隐藏过**的新 panel 一直 `hidden=false`
>   ⇒ 它的 7 张卡**直接参与页面顶层布局**。
>   ⚠️ F-222 的 `[hidden]{display:none !important}` 例外只对 `hidden=true` 生效
>   ⇒ 拦不住「从未 hidden」的节点。
>   **③ 修法**：新建 panel 给 `hidden = true` 初值。
>   **④ 对照原版**：原版 `#shortcuts` 时页面上**只有一个 panel**
>   ⇒ 泄漏在原版不存在。
>   **⑤ 验证**：真机逐路由（general/shortcuts/services/about）
>   各自只显示自己的卡；截图复核通过；新增 1 例单测。
>   详见 ALIGNMENT **F-359**。
>
> - **v0.0.436 · F-358**：**快捷键页整页对账：修掉 5 处结构差异**。
>   **① 起因**：F-357 之后做**逐页全量对账**（`tools/audit-options-vs-original.mjs`
>   从 8 页补到 **11 页**）⇒ 快捷键页 5 处差异。
>   ⚠️ **方法论**：逐页 diff 只报「卡片缺失 / target 缺失」，
>   **抓不到行内结构差异** ⇒ 必须真机 dump DOM 逐项对。
>   **② 五处差异**：① copy 应是**裸 `<div>`**（我方 `<span.form-copy>`）；
>   ② `<p>` 里的「此快捷键必须在**<button>**页面中更改。」**被 `applyI18n()`
>   抹掉**（它对带 `data-i18n` 的节点执行 `textContent = message`，
>   把追加的 button 整段替换 ⇒ 原版的 `<p>` **没有** `data-i18n`）；
>   ③ 「按住按键翻译」行**多标** `shortcuts.hover-hold`（那是我方内部标记，
>   原版该行**无** target ⇒ 会被搜索定位误命中）；
>   ④ 下拉形态错（compact vs 原版**非 compact** 108×40）+ **值口径错**；
>   ⑤ 空图标位多占一个 `gap`（`.settings-v2-select-icon{display:inline-flex}`
>   覆盖了 `hidden`）。
>   **③ 值口径订正（重要）**：原版**两页口径本就不同** ——
>   快捷键页 = `generalRule.mouseHoverHoldKey` 原值（`:116414`）
>   ⇒ 禁用时显示「不做任何事情」；
>   「鼠标悬停」页 = `k8e().displayedKey`（`:115772-115783`）
>   ⇒ 禁用时回落到 `mouseHoverPreferenceKey`。
>   ⚠️ **F-345 的状态机表把「我方实现」当成了原版口径** ⇒ 已订正适用范围。
>   **④ 连带修掉两个真 bug**：跳过包装时没把 `<select>` 搬进新行
>   ⇒ `row.remove()` 把它删掉 ⇒ `#mh-trigger-shortcut` **从 DOM 消失**；
>   `createSelectReplacement` 把 select 移进新容器后再 `insertBefore`
>   ⇒ `HierarchyRequestError` ⇒ 改为**先记位置再包装**。
>   **⑤ 验证**：真机逐项复测 行高 43 / `<p>` 22 / 按钮 98 / 下拉 108 /
>   copy 500，**与原版逐项相等**；逐页对账「多 target」**1 → 0**；
>   `npm run check` 13 步全绿，单测 **2865 / 2865**（新增 7 例）。
>   详见 ALIGNMENT **F-358**。
>
> - **v0.0.435 · F-357**：**设置页搜索：修掉 13 条「搜得到但点了没反应」
>   的死条目**。
>   **① 起因**：F-356 的遗留项「`shortcutGroup.*` 只在 legacy 页用 ⇒ 不引入」
>   —— 先核实，**理由是错的**：`shortcutGroup` 是**代码常量对象**
>   （`options_v2/ve.js:10901` 的 `rP = [...]`），不是 locale 键；
>   原版 locale 里确有 4 个 `shortcutGroup.<name>` 文案键，消费点**只有一个**
>   —— **legacy** `options/entry.js:4324294`。
>   ⇒ 结论（不引入）仍成立，但**理由要改**：现代页用的是另一套
>   `settingsV2.shortcuts.*`（32 键，消费点 `options_v2/entry.js:3552652` 起）。
>   **② 顺带查出的一类真缺陷**：原版搜索索引 `_Pe(e)` @4547104 有**两道过滤** ——
>   ① `itemAvailability[id] === false` ⇒ 跳过；② 导航页不存在 ⇒ 跳过。
>   **我们此前只实现了 ②** ⇒ 「导航页存在、目标不存在」的条目漏进搜索 ⇒
>   **搜得到、点了什么也不发生**（`applyRouteTarget` 的 `querySelector` 取不到
>   ⇒ 静默 `return`）。**真机实测 13 条死条目**。
>   **③ 三处处置**：① 新增 `src/ui/options-modern/item-availability.ts`
>   （`ITEM_AVAILABILITY` + `isItemAvailable()`，12 条 `false` ⇒ 功能未实现的
>   **不进搜索**，不摆空壳）；⚠️ **不能照抄原版的 `t`（= `aiWritingAvailable`）**
>   —— 我们没有 AI Write，但 `toggleTranslatePage` 等命令**确实可用**
>   ⇒ 原版 `t` 在我们这儿 = 「**该功能是否存在**」，逐条按实现清单给值。
>   ② **panel 根挂 target**（对齐原版 `:4033113` / `:4128294`）：
>   `ai-assistant.catalog` / `terms.catalog` ⇒ 此前 `terms.catalog` 写在
>   `card-head > h2` 上，而分组时 `card-head` 被整块丢弃 ⇒ **运行时 DOM 里
>   根本没有这个 target**。③ **修正 `hidden` 判据**：此前无差别
>   `if (target.hidden) continue` 会滤掉**未激活分区**里的目标 ⇒ 改为
>   「所属分区 === 当前激活分区 且 hidden」。
>   **④ 门禁升级**（`audit:ui-controls` A 维）：「可达 target」采集此前是
>   **逐个来源手工枚举** ⇒ 漏一个来源就漏一批 ⇒ 改为**统一扫全部源码**的字面量；
>   并删掉 `ai-assistant.catalog` / `shortcuts.hover` 两条**过时**白名单
>   （前者已复刻、后者运行时存在 ⇒ 白名单会**掩盖真问题**）。
>   **⑤ ⚠️ 方法论教训：静态扫 HTML 不够** —— 快捷键页的分组是**运行时重建**的
>   ⇒ 静态 HTML 里没有 `shortcuts.hover`，真机 DOM 里**有** ⇒ 静态扫描会误判。
>   **以真机运行时 DOM 为准** ⇒ 新增 `tools/audit-search-registry-runtime.mjs`。
>   **⑥ 文档同步**：DESIGN §16.4 新增「设置页搜索」规格；订正那段**已过时**的
>   「配置全盘搜索」描述（那是 **legacy 页**的实现 —— `#config-search-input`
>   在现代页运行时**不存在**，真机实测确认**没有新旧配置页混着搞**）；
>   侧栏项数 9 → **11**（实测）；§16.4 基线 v1.34.4 → **旧基线**。
>   **验证**：`npm run check` ✅ 13 步全绿，单测 **2858 / 2858**（新增 5 例）；
>   真机全量对账 ⇒ **死条目 13 → 0**；真机真点 ⇒ 死功能**搜不到**、
>   真实功能**点了有反应**；`audit:ui-controls` 8 维全过（**变异测试**通过）。
>   详见 ALIGNMENT **F-357**。
>
> - **v0.0.434 · F-356**：**快捷键页删除「翻译当前输入框」假控件
>   + 两张卡的说明文案收窄**。
>   **① 三处「删了功能没删干净」的残留**（用户口径：「明确不做的功能去除」）：
>   HTML 那一行（可聚焦可点击但 background 只 warn ⇒ 永不生效）、
>   manifest 的 `translateInputBox` command（带 `Alt+Shift+I`）、
>   搜索条目（搜得到点不动）。连带清理两处**死映射**
>   `'k-input-box'` / `'k-video-sub'`（后者是 F-253 的遗留）、
>   background 的死分支、22 份语言包的孤儿键 `cmdTranslateInputBox`。
>   ⇒ **保留命令由 8 条降为 7 条**（`audit:ui-controls` 维度 B 实测
>   「HTML 引用 7 个 / manifest 共 7 条 command」）。
>   **② ⚠️ 纠正上一轮的一处误判**：上一轮提议把卡标题「页面与字幕」改成原版
>   `shortcutGroup.others` = 「页面翻译」—— **理由不成立**：`shortcutGroup.*`
>   只在**原版 legacy options 页**渲染（`wakaru-unpack/options/entry.js` @4324295），
>   我们复刻的是 **options_v2 现代页**，其标题键
>   `settingsV2.shortcuts.pageSubtitle` = 「页面与字幕」**逐字等于原版**且已 1:1 映射
>   ⇒ 改卡名会破坏逐字一致并让 `audit:text --strict` 变红 ⇒ **卡标题不动**。
>   **③ 两张卡的说明文案随实现范围收窄**（原版说明里点名的「输入框」「侧边栏」
>   「字幕」都是本项目没有的功能）：「设置网页翻译的快捷操作」（`ui_29428908`）、
>   「设置译文显示、全文翻译快捷键」（`ui_18e32b07`）。
>   **④ 顺带修 DESIGN 的三处文档漂移**：§13.1 保留表与 §13.2 移除表
>   **自相矛盾**（`translateInputBox` 两处都列）；§13.2 曾把**已实现**的
>   `toggleMouseHoverTranslateDirectly` / `toggleTranslationMask` 误列为移除。
>   **⑤ 顺带删掉**上一轮遗留的 4 个 throwaway 探针脚本（仓库根目录）。
>   **i18n**：630 → **628 键**（删 4 死键、增 2 改写键），0 死键 / 0 残留。
>   **⑤ ⚠️ 本轮最重要的一条：删分支踩到「兜底语义」⇒ 暴露一个真缺陷。**
>   `chrome.commands.onCommand` 的兜底分支是「未显式处理的命令 ⇒ 走 `translate:page`」
>   ⇒ 任何**我们没实现**的命令按下去都会**翻译整页**。
>   F-330 补了显式分支表但**没改兜底语义** ⇒ 本轮删掉 `translateInputBox` 分支，
>   反而让它掉进兜底 ⇒ 单测立刻红了（**真去翻译整页**）。
>   ⇒ 兜底改成**显式白名单** `PAGE_COMMANDS`（4 条），未知命令一律拒绝；
>   另 3 条 manifest command 各有显式分支。
>   **⚠️ 教训**：F-330 只堵了已知的洞 ⇒ 凡「默认落到某个副作用」的兜底分支，
>   都应改成**白名单**，否则每删一个分支就漏出一个新的「按了会做别的事」。
>   详见 ALIGNMENT **F-356** §5。
>
> - **v0.0.433 · F-355**：**「AI 专家站点规则表 / 提示词区」补单测
>   + 修掉「失焦提交」死代码** —— 上一条待办结清。
>   **① 补测前**：这两个文件（v0.0.429 新建）是全仓**行覆盖最低**的两个
>   （c8 65.33 / 78.66）。**补测后**：**98.67 / 99.48** ⇒ 低覆盖清单
>   从 **12 个降到 10 个**；全仓 c8 **94.21 / 83.46 / 88.82**（125 个 `src` 文件）。
>   新单测：`tests/ui/ai-assistant-rules.test.ts`（51 例）+
>   `tests/ui/ai-assistant-prompt.test.ts`（34 例），共用
>   `tests/ui/async-helpers.ts` 的**可控定时器**（零真实延时，不靠 sleep 猜）。
>   **② ⚠️ 补测中查出并修掉一个真 bug**：`ai-assistant-rules.ts` 的编辑行上
>   挂的是原生 `blur`，而**原生 `blur` 不冒泡** ⇒ 挂在行上永远收不到子输入框的
>   失焦 ⇒ **「失焦自动提交」这个原版行为完全没实现**。
>   原版 `yu()`（@4167904）用 React 的 `onBlur`（React 映射到原生 `focusout`，**会冒泡**）
>   ⇒ 已改成 `focusout`。详见 ALIGNMENT **F-355**。
>   **③ 取证中纠正的我方误判（改测试不改源码）**：`systemPrompt` 行数是
>   **14** 不是 5；`editable=false` 本身不禁用控件（原版 `disabled` 由调用方给）；
>   `<input type=number>` 在浏览器里就拒绝 `'abc'`；**jsdom 的 `stepUp(-1)` 是
>   空操作**（jsdom 自己的 bug，实测 Chrome 正常）⇒ 递减按钮在测试里补浏览器的语义。
>
> - **v0.0.432 · F-354**：**「切换译文蒙层」（`k-mask`）运行时命令已实现**
>   —— F-351 留下的最后一条待办结清。
>   **起因**：该命令此前**只打日志不做**（background 的 `toggleTranslationMask` 分支 +
>   content 的触摸手势分支），且**从未写过**根属性 ⇒ F-309 搬来的那 6 条
>   `data-immersive-translate-root-translation-theme` 规则在本项目里是**死规则**
>   （规则在、效果不出）。
>   **① 原版两条路径都实现了**（`eI()` @4539567）：`Original`（未译）⇒ 改
>   `translationTheme` ⇒ **重译整页**；`Translated`（已译）⇒ **不动配置**、
>   直接改根元素 dataset ⇒ 立即生效。缺一条 = 行为只对一半。
>   **② 常量差点解错**：`Lp` 是 `immersiveTranslateRootTranslationTheme`
>   （`${Ue}` 前缀完整拼上），**不是** `RootTranslationTheme` ——
>   后者会映射成 `data--root-translation-theme`（多一个连字符）
>   ⇒ 原版 CSS 一条都命中不了。已写进单测用真实 DOM 断言映射结果。
>   **③ 状态判定**：原版 `Ut()` 返回 `"Original"`/`"Translated"`；本项目无同名
>   状态机，用「页面上是否已有译文」判定（`state.renders.size > 0 ||
>   state.translated.size > 0`）。
>   **④ 同源 iframe**：原版 `ls()` + `d1()`（同源 + 有 `contentDocument.body`）
>   逐 frame 写。
>   **⑤ 触摸手势与快捷键共用实现**（原版 `Pdt = () => { eI() }`）。
>   **⑥ 真机探针** `tools/verify-mask-toggle.mjs`：实测 `mask` ⇒ `blur(5px)`、
>   `opacity` ⇒ `opacity(0.1)`、`none` ⇒ `filter: none` ⇒ 那 6 条规则不再是死规则。
>   ⚠️ 探针踩的两个坑（已写进脚本注释）：① 规则带 `transition: filter 0.3s`
>   ⇒ 刚改属性时 computed filter 是**插值中**的 `blur(0px)`，必须等过渡结束再读；
>   ② `none` 兜底规则只作用于带 `-theme-mask-inner` 类的元素。
>   详见 ALIGNMENT **F-354** 与 DESIGN §13.1.1。
>
> - **v0.0.431 · F-353**：**原版副本版本错配已根除** —— 家目录那份
>   **v1.34.4** 副本（`~/translator-agent-original-plugin/`，43M）**已删除**，
>   原版副本统一为仓库内 `recovery-*-unpack/original-*/`（旧基线）。
>   **触发原因**：用户发现家目录那份是 v1.34.4。复核确认这不是「多留一份文件」，
>   而是**已在污染结论** —— 采集器 / 走读 / 抓包 / A-B 对比 / 设置页探针
>   **各自硬编码**家目录路径 ⇒ 同一轮工作里一半工具读 旧基线、一半读 v1.34.4。
>   **① 唯一解析入口** `tools/lib/original-plugin.mjs`：版本不符**直接抛错**、
>   显式指定的路径**不静默回退**（那正是本次事故的形态）；
>   **② 14 个工具 + 采集器**全部改走该入口；`prepare-original-plugin` /
>   `chrome-matrix-setup` 的解包目标也改到仓库内，不再往家目录写旧版；
>   **③ 门禁守卫** `tests/tools/original-plugin-path.test.ts`（7 条）钉死口径；
>   **④ 顺带发现第二个面**：混淆**函数名随版本漂移** —— 旧基线的 `Pee` 是
>   `new Error` 构造器、`Nee` 是 `matchMedia` 包装，而段落预过滤的对应实现叫
>   `Ene`/`Sne`/`c1` ⇒ `prefilter-parity.test.ts` 的 8 条对账**全部按 v1.34.4
>   的名字写**，切基线后 8 条全红。危险的不是「红」而是「绿」：随便换个能找到的
>   名字就会**比对到不相干的函数却通过** ⇒ 逐个按当时基线的实现特征重新定位；
>   **⑤ 顺带删掉死代码** `generate-locales.mjs`（**已删除**；无人调用；且会产出
>   15 键/语言**覆盖**掉现有 650 键的语言文件）。
>   **⑥ 矩阵已按 旧基线重采：16/16 达标**（见 ALIGNMENT F-353 §7）。
>   ⚠️ F-349（v0.0.427）那轮 16/16 **是跟 v1.34.4 对拍的**（当时命令未设
>   `ORIGINAL_PLUGIN_PATH`，采集器默认读家目录）⇒ 已用 **旧基线** 原版全量重采：
>   **16 组全 ✅**（漏译 / 多译 / 落点三列），32 个结果文件同日同源、
>   快照 HTML 未变。**达标证据以 `COMPARISON-REPORT-SNAPSHOT.md` 的
>   `## 2026-12-11 · chrome` 节为准**（取代 F-349 那轮；该轮为历史证据，现行达标证据见
>   文件顶部状态与报告 `## 2026-12-18 · chrome` / `## 2026-12-18 · edge` 节）。
>
> - **v0.0.430 · F-352**：**文档全面校准** —— 把全仓文档的过期声明
>   按代码实测逐条改正，并给 `audit:doc-facts` 加了「**行号越界**」维度。
>   **触发原因**：F-351 复核旧「仍缺」条目时发现**账本说未实现的早已实现**
>   （模糊效果 / 数字步进器 / toast 子系统…），暴露出「文档漂移无检出机制」。
>   **① 门禁新维度**：D2 —— `src/….ts:123` 的行号必须 ≤ 文件总行数
>   （原 D 维只查文件是否存在 ⇒ `general-layout.ts` 的 **12 处行号引用全部漂移**
>   而门禁全绿）。已受控实验验证会报警。
>   **② 改正 10 处失实声明**（DESIGN 的「预览未做对比度提亮」、SPEC 的
>   「`scripts/build.mjs` 尚未创建」与「等待评审定稿」、CODE-PARITY 的
>   「IMG 宽高未实现」、ASIDE 计划的「`Ree()`/`bce()` 缺口」、
>   TWELVE-PAGE-DIFF 的「待用户裁决」、旧计划（已改名 LEGACY-ALIGNMENT-PLAN 存档）停在 v0.0.77、
>   UI-COVERAGE-GAP 的「待处理」表、ALIGNMENT 的 3 处「无 toast 子系统」
>   与「`map-i18n-keys --check` 已进门禁」（**后者不实**：真正守护映射表的是
>   `tests/align/i18n-key-mapping-align.test.ts`））。
>   **③ 计划文档状态校正**：TOAST-PLAN / SECOND-PRIORITY / DYNAMIC-QUEUE
>   三份的「未开工 / 待批复 / 待开工」全部改为已落地。
>   **④ 数字类漂移**按实测值校正（覆盖率以 c8 口径 **93.55 / 82.55 / 86.43** 为准、
>   测试 **224** 个文件 / **2734** 用例、i18n **630** 键、build 产物 **47** 个文件）。
>   **⑤ 顺带修** `general-layout.ts:7` 的「6 个 section」笔误（实为 **8** 张卡）
>   与两处「属会员功能 / 模糊效果未实现」的失实注释。
>   详见 ALIGNMENT **F-352** 与 CHANGELOG 0.0.430。
>
> - **v0.0.429 · F-351**：「AI 专家」**提示词编辑器 `E7`** 落地 +
>   文案/样式缺口归零。F-350 留下的最后一条剩余项已实现，并暴露三处真问题：
>   ① **9 个被代码引用的 i18n 键不在文案源里** ⇒ `verify:i18n` 直接失败
>   （文案已**逐字取原版** `locales/{zh-CN,en}.json` 补齐，9 键全部 1:1 命中原版 key）；
>   ② **`{service}` 是具名占位符**（原版 `description.systemPrompt` /
>   `description.prompt` 逐字如此），我方 `t()` 只认 `{1}`..`{9}` ⇒ 传参替换不掉、
>   UI 会显示 `{service}` 字面量，已改按项目既有口径 `.replace('{service}', v)`；
>   ③ **提示词区 CSS 一条都没搬**（原版这些规则全挂在
>   `.settings-v2-service-editor-content` 作用域下，我方该作用域零命中）⇒
>   真机上数字步进器不是 grid、批量卡片头部不是 grid、批量区正文不是纵向 flex，
>   本轮按原版逐条搬后真机探针**与原版逐项一致**。
>   ⚠️ **刻意不搬** tailwind 工具类：原版 `options-modern.html` **不加载**
>   `tailwind-compat.css` ⇒ 原版页面上 `.flex`/`.mt-5` 同样不生效，保持一致。
>   详见 ALIGNMENT **F-351** 与 DESIGN §16.8。
>
> - **v0.0.428 · F-350**：「AI 专家」详情抽屉**外壳补齐** + 可编辑态收口。
>   真机截图暴露抽屉面板**透明**、关闭按钮在**左侧**、遮罩不出现 —— 根因是
>   ① CSS 只抄了原版 `options-v2.css:455/460/463/468/470`，漏了 `[open]` /
>   `::backdrop` / content-wrapper / panel / is-open panel / is-closing / header /
>   h2 / close 基态；② JS 从不加 `is-open`（原版 `Kn` 在 `showModal()` 后下一帧加）。
>   本轮整段补齐 `:455-472`，并按 `Kn` 实现开合（滑入 / 遮罩 / 滚动锁 `ult()` /
>   焦点还原 / `is-closing` + 350ms 兜底）。另修「创建态两个保存按钮」
>   （原版 `W` 是条件渲染，我方 `hidden` 被 `display:flex` 压过）。
>   导入/导出两个抽屉连带修好（此前缺外壳 CSS ⇒ 挤在页面流里）。
>   详见 ALIGNMENT **F-350** 与 DESIGN §16.8。
>
> - **v0.0.427 · F-349**：「AI 专家」页**界面 + 功能**全量复刻。
>   此前「安装 / 卸载」被归为「远端提示词子系统，SPEC §3.2 不实现」——**该定性有误**：
>   原版 `aiAssistants` 是**本地配置**（`localConfig`），由 content / background
>   真实消费（`au` / `sqe` / `lqe` / `rO` / `B6` / `Vk` / `Jf`），远端依赖只有目录列表。
>   本轮补齐：schema（16 投影键 + 匹配键 + 出厂 22 条预装 id 逐字）、
>   解析（`qk`/`rO`/`au`）、投影（`Vk` + `Jf`/`gb`）、`translate:with-service`
>   接线（顺序 **① 专家投影 → ② 服务级 langOverrides → ③ 上下文注入**）、
>   行 identity `<a href="#ai/<id>">` + 「安装/卸载」按钮、页内详情抽屉、
>   `#ai/<id>` 路由、启动对账（`cqe`/`uqe`）。新增 54 条单测。
>   详见 ALIGNMENT **F-349** 与 DESIGN §16.8。
>
> - 完整矩阵 **16/16 达标**（漏译/多译/落点全 0）。v0.0.410 记录：P2 漏译
>   （C1 3.0% / C2 3.7%）已修为 0.0%，且 P4 无回归；正确实现是 `body` 口径按
>   「页面上是否已有 `main` 首轮留下的 `[default-translate]`」决定保留还是清空
>   排除表；`body` 分支不再清属性。详见 ALIGNMENT **F-313**。
>   v0.0.427 改动后已重采（结果见 ALIGNMENT F-349 §4）；v0.0.428 只改 options
>   抽屉外壳与开关逻辑，v0.0.429 只改 options 提示词区，**均不触碰翻译链路**。
>
> - 版本 **0.0.430**；`check` **13 步**全绿（单测 **2734/2734**）；
>
> - **文档同步（2026-12-11 · F-351 后续）**：本轮把**全部文档的过期数字**
>   按实测值校正一遍，避免「文档比代码旧」：
>   `CLAUDE.md`（测试文件 86→**224** 个 / 用例 1224→**2734**；覆盖率改以 **c8 口径**
>   为准：**93.55 / 82.55 / 86.43**，123 个 `src` 文件进分母；<95% 的文件清单
>   更新为 **12** 个，新增 `ai-assistant-rules.ts` 65.33 / `ai-assistant-prompt.ts` 78.66
>   **两个本轮新建文件的低覆盖**；i18n 177 条→**630 个文案键**（452 键与原版 key 精确对上）；
>   build 产物 36→**47** 个文件 / **808** 条规则）、
>   `README.md`（状态表日期改 2026-12-11、UI 冒烟 22→**25/25**、i18n 602→**630**、
>   覆盖率 **93.55 / 82.55 / 86.43**、dist 文件数 40→**47**）、
>   `CONTRIBUTING.md`（补 `audit:doc-facts --strict` 干净 clone 也能跑的说明）、
>   `SPEC.md`（i18n 键数、`verify:config` 144→**181 项声明**）、
>   `DESIGN.md`（i18n 键数、§5.3 站点规则判据 798→**808** —— 798 是 v1.34.4 的值）。
>   门禁 `audit:doc-facts --strict` 13 步里已覆盖「规则数 / 门禁步数 / 当前版本 /
>   文件引用 / 跨文档单测数」五维，**但覆盖率与 i18n 键数不在其检查范围** ⇒
>   这两项目前靠人工同步，**别假设门禁能抓到**。
>
> - **v0.0.426「AI 术语库」页对账（F-348）**：页面级 flex+gap12 被
>   `display:contents` 与 `[data-section]{display:block}` 吞掉（99/454 vs 111/478）；
>   高亮卡误带 extraction-card 类（61 vs 93）；三行缺 `tabindex`/`form-copy`/
>   `label.switch-row` 包裹；提取行缺 `padding:16px`（卡 218 vs 250）；
>   新建按钮改「+ 新建术语库」。修复后结果段/两卡/行/选项区/目录卡 rect 与原版相等。
>   表格编辑器与 Pro 徽标为已登记的数据模型/会员差异。
>
> - **v0.0.425「AI 专家」页对账（F-347）**：容器类名 `-ai-assistant-page`；
>   页头 `<p data-i18n>` 覆盖了「了解用法」链接（改 span+span+a 三键）；
>   legacy 全局 `details{padding/border/背景}` 污染目录组（按原版归零）；
>   删自造空态「尚未创建自定义 AI 专家」；目录行按钮恢复原版 82×40。
>   真机页头/目录组/行 rect 与原版相等。⚠️ **v0.0.427 已推翻其中的「无卸载」
>   有意差异**：安装/卸载 + 页内详情已按原版复刻（F-349）；「已安装 61 vs 目录
>   全集 97」是**启动对账的时序差异**（原版出厂 `aiAssistantIds` 声明 22 个预装 id，
>   启动时逐个拉取补齐），不再登记为有意差异。
>
> - **v0.0.424「划词翻译」页整页对账（F-346）**：禁用态同 F-345 的静默失配
>   （`data-v2-card-group` 不存在）⇒ 四段 `is-disabled`/`aria-disabled`/`fieldset[disabled]`
>   从未生效；补 `.settings-v2-selection-block.is-disabled{opacity:.5}` 与链接
>   `pointer-events:none`；段/卡类名、服务段 target 位置、服务文案（当前翻译服务：/AI 说明）、
>   规则链接类名与说明块宽度（p 288）全部对齐。真机五段 rect/类名与原版逐项相等，
>   像素差 3821（仅服务名/图标）；开关、服务选择、测试服务实测通过。
>
> - **v0.0.423「鼠标悬停」页整页对账（F-345）**：禁用态选择器指向不存在的
>   `data-v2-card-group` ⇒ `is-disabled`/`aria-disabled`/`fieldset[disabled]` 从未生效；
>   补 `.settings-v2-hover-block.is-disabled{opacity:.5}`；段/panel 类名对齐原版；
>   触发键禁用时显示 preferenceKey（`+ ⌃ …`）+ macOS 符号；摘要 `{key}` 占位失效；
>   服务下拉误用 compact（应为 default）。真机内容区像素差 25925 → 4301，状态机四项实测通过。
>
> - **v0.0.422 修掉灰屏真因（F-344）**：确认框遮罩是 `<button>`，被 `common.css` 里
>   **未加作用域**的 legacy 规则 `button:hover:not(:disabled){background:var(--surface-3)}`
>   染成实心 `#33333D`（`--surface-3` 在现代页 = `--settings-hover`）。同一规则还让所有
>   现代页按钮 hover 时描品牌粉边框。修法：legacy 规则加 `body:not(.settings-v2-body)`，
>   只留给 popup；遮罩补高特异性兜底。真机验证 88% 单色 → 48%+36% 双层可见内容。
>
> - **v0.0.421 续修两条**：F-343 灰屏真因是 canvas `getImageData` 88ms（26 字体 × 2 次，
>   `font-support.ts` 加缓存后 `longtask` **119ms → 0**）；F-342 更正 —— 「更多译文样式」
>   应是**右侧**抽屉（此前抄成窄屏降级形态的底部抽屉），现 `top:0 / right:0 / w:609`
>   / `h:100dvh`，与原版一致（含 ID 特异性陷阱）。
>   **本轮（v0.0.420）修 3 个用户实测界面缺陷**：
>   **F-341** 仅译文模式下「源译文排序 / 学习模式 / 近似语言」三行子项不变暗
>   （原版 `ILe()` 用 `fieldset[disabled]` 整组禁用 + `opacity:.5`；我方因
>   `buildGeneralSections()` 每次新建 fieldset 而丢失状态 ⇒ 构建时设初值 +
>   重建事件重同步，实测与原版逐项相等）；
>   **F-342** 三个弹出层恒向下、第三个不铺满（照抄原版 `mv()` 翻转算法 +
>   `position:fixed` + `.is-drawer-fill` 底部抽屉，实测 `top/h/w/maxHeight` 与原版全等）；
>   **F-343** 重置设置后整页先灰一下（screencast 抓到 4 帧整屏灰 + 89ms 长任务；
>   rAF 探针证明 DOM 无空白态 ⇒ 合成器重复呈献遮罩帧 ⇒ 让遮罩帧先上屏再跑重活）。
>   详见 ALIGNMENT **F-341~F-343** 与 CHANGELOG **0.0.420**。
>
> - 之后（v0.0.419~v0.0.426）逐页对账持续推进：F-344 灰屏根因（确认框遮罩被
>   legacy 全局 `button:hover` 染色）、F-345 鼠标悬停页禁用态选择器失效、
>   F-346 划词翻译页（同上）、F-347 AI 专家页、F-348 AI 术语库页 ——
>   详见 ALIGNMENT 与 CHANGELOG 对应版本。真机逐页测量方法与口径见
>   `docs/process/archive/TWELVE-PAGE-DIFF.md`。
> - `check` **13 步**全绿（单测 **2655/2655** @ v0.0.419 口径）；
>   **覆盖率（c8 跨进程合并口径）行 95.20% / 分支 83.76% / 函数 92.60%**，
>   107/115 个文件已达 95%+（余 8 个是入口型大文件与环境分支）；
>   完整 e2e **54/54**（2026-12-07 实测）；
>   `ui-smoke` **22+12**（options+popup，含全路由重复扫描）；`audit:ui-controls` **8 维度**；
>   `audit:doc-facts` **5 维度**（A 规则数 / B 门禁步数 / C 版本 / D 文件引用 / E 跨文档单测数）。
> - **e2e 可在本机复跑（2026-12-07 更正）**：用 CFT 131 + `CHROME_PATH` 环境变量（**不是** `BROWSER_PATH`，之前一直写错），54 个用例单跑/串行全过：本机 Edge/Chrome（品牌版）**禁止 `--load-extension`**
>   （2026-12-06 穷举确证：3 种 headless 模式 + 3 个绕过 flag + Chrome 全失败；
>   `chrome://extensions-internals` 里没有我们的扩展）。真机跑绿需
>   **人工 Load unpacked + 采集器 `--attach`**，步骤见 §5.1。
>   ⇒ 2026-11 的 `e2e 50/50 / 48/48` 是**历史结论**，不代表当前环境可复跑。
> - 2026-12-06 新增的等价覆盖（不依赖真浏览器）：
>   `site-rules-realdata`（808 条真实规则全量合并）、`site-rules-wildcard`
>   （142 条纯主机通配自命中）、`site-rules-select-realdata`（784 条选回自己）、
>   `prefilter-parity`（8 个判定谓词与原版逐字对账）、`html-sanitize-xss`
>   （13 个注入向量）。
> - **完整矩阵已重跑（2026-12-07，矩阵首次跑通）**：P1–P4 × 4 组合 = 16 组，**14 组达标**；
  P1/P3/P4 双语四维全 0.0%；仅 P2 双语漏译 3.0%/3.7%（页头短词，已定位到具体段落）。
  历史记录（2026-12-06 及以前）：：`fixtures` **9/9**；
>   对比矩阵 Edge 16 组中「无 DOM 不对称且 ✅」**11 组**、
>   不可比 **5 组**（F-032/F-034 标记）、**可比条件下 ❌ 0 组**。
>   `P2·C2` 的 6.7% 回声已核实为专有名词/URL（非缺陷）。
>   Chrome 侧 16 组未重跑（品牌版禁止加载未打包扩展）。
> - **悬停/划词链路已闭合**：F-233（手动翻译补挂载）、F-234（`mounted` 提前置位）
>   两个真缺陷已修，CDP 断点实证；`mouse-hover.test.ts` 连跑 5 次稳定。
> - 新增回归防护：F-237（`content-manual-mount.test.ts`，能证明删掉修复会失败）、
>   F-238（popup 主按钮端到端，点真按钮 ⇒ 页面真被翻译）。
>
> ### 最近几轮（0.0.213 ~ 0.0.240）
>
> | 版本 | 内容 |
> |---|---|
> | 0.0.213~222 | 设置页 UI 复刻细项：8 个死类、`#rules` 选择器、死 CSS 审计、配置消费者审计 |
> | 0.0.232 | **修 F-233/F-234 两个真缺陷**（手动翻译不挂载监听 / `mounted` 提前置位）|
> | 0.0.233~234 | CDP 取证：证明挂载已生效；断点定位 `locateParagraph` 的 hit 判定 |
> | 0.0.235 | 悬停 ② e2e 稳定通过（坐标 hit + 时序复核 + patch fetch）|
> | 0.0.237 | F-233 回归单测（删掉修复即失败）|
> | 0.0.238 | popup 主按钮端到端 e2e |
> | 0.0.240 | 翻译链路复跑（可比条件 0 失败）|
>
> - 版本 **0.0.192**；`check` **2113/2113**；`e2e` **31/31**；`ui-smoke` **35/35**。
> - **toast 子系统已完成 4 步**（用户 2026-12-05 批准）：
>   ① 泛化 toast 容器（`toast.ts`）② 错误频控（`error-report.ts`，照原版 `sb()` 逐字）
>   ③ Shadow DOM 弹窗（`error-modal.ts`，照 `hEe()`）④ 内联错误元素 + 重试
>   （`error-inline.ts`，照 `Uye()`）。
>   **用户可感知变化**：翻译失败时页面不再「毫无动静」——失败段落位置出现
>   「重试 / 错误原因」，连续失败 20 次弹一次窗。
>
> ### 最近几轮（0.0.180 ~ 0.0.192）
>
> | 版本 | 内容 |
> |---|---|
> | 0.0.180~185 | 12 页真机双向对比；修规则页 header 选择器、双重 gap、表格行结构（`<tr>` → 原版 div 网格） |
> | 0.0.186 | 缺 10 段逐条定性：9 段是 §3.2 排除 |
> | 0.0.187 | **用户裁决**：不复刻 OneAIFW、不复刻开发者设置页（整页移除，12→11 导航项） |
> | 0.0.188 | 「指定翻译服务」实现成本评估 |
> | 0.0.189 | parity 报告口径收紧（真缺口 7→6，新增「判定」列） |
> | 0.0.190 | **用户裁决**：「指定翻译服务」不复刻（D-172）；清开发者页死代码 |
> | 0.0.191 | **toast 第 1+3 步**：泛化容器 + 错误频控 + Shadow DOM 弹窗 |
> | 0.0.192 | **toast 第 4 步**：内联错误元素 + 重试 |
>
> ### 关键：门禁曾多次在骗人（F-178 / F-195）
>
> 已修：① A 段读 v1.34.4 而 B 段读 旧基线；② `\bn\.` 宽松正则引入 909 伪字段；
> ③ 取证目录缺失静默降级；④ 「真缺口」提示串把死配置混在一起。
> 共 9 条契约测试守住这些口径（`tests/tools/verify-code-parity.test.ts`）。
>
> ### 12 页对比现状（`docs/process/archive/TWELVE-PAGE-DIFF.md`）
>
> - 段级完全一致 **32 / 46**
> - 5 个页面**全等**：鼠标悬停 / 划词翻译 / AI 专家 / AI 术语库 / AI 精翻
> - 翻译规则页 **9 / 13**（剩 4 段全是 §3.2 排除）
> - 缺 10 段：**9 段 §3.2 排除 + 1 段用户裁决不复刻**，已无未决项
>
> ### 已定案（不再有待办）
>
> 1. `aiTranslatedCheck`（原版「大陆渠道专属提示」，本项目无地区分发
>    ⇒ 要做只能自创判定条件）—— **2026-12-05 已裁决不实现**（D-174，见
>    ALIGNMENT D-174 章节）；非「等用户裁决」。
> 2. 弹窗 CSS 前缀已按 `imt-` 实现（品牌名红线）—— **2026-12-05 用户确认**（D-173），
>    无需再改。
>
> ⚠️ 用户规约第 4 条：**必须自己打开界面看**。`npm run check` 碰不到真机渲染
> （曾因此漏掉「基本设置 8 张卡片全不组装」这种严重缺陷）。
>
> - **0.0.151（F-158）**：逐条回 SPEC/DESIGN 原文复核 12 段「§3.2 排除」定性，全部成立；
>   补齐关于页隐私说明行（**371 = 原版**）与导入导出术语库冲突记录行（**266 = 原版**）；
>   翻译规则去掉多余 `.settings-v2-rules-inner` 包装。
> - 版本 **0.0.150**；`npm run check` **2071/2071**；`e2e` **31/31**；基线 **旧基线**。
> - **0.0.150（F-157）**：十页全量复扫。基本设置段间 0→**32px**（三层包装
>   `display:contents`，8 段高逐段等于原版）；翻译服务免费组补「免费翻译服务」
>   聚合行（原版 3 行 230）；服务列表容器 `display:contents`。
>   剩余差异全部为 §3.2 排除或用户数据差异，逐条在 F-157 定性。
> - **0.0.149（F-156）**：「AI 专家 / AI 术语库 / 翻译规则 / 关于」四页逐段对齐。
>   新增 `src/ui/options/catalog-source.ts`（远端目录 fetch + 缓存 + 语言回退，
>   URL/存储 key/结构全部照原版源码）；目录 CSS 整块换原版值（行高 56→**65**）；
>   关于页补三个真实开关（运行提醒 **266 = 原版**）；规则页 header gap 2→**4px**。
>   真机：AI 专家 4276（原版 4207）、术语库 2799（2949）、规则 1951（3248）、关于 706（1521），
>   差额全部是 §3.2 排除段或远端条目计数差异。
> - **0.0.148**：悬停页 **134/135/239**、划词页 **116/135/281/114/159** 逐像素对齐
>   （原版同值）；两页补 `service-test-group`（测试按钮真发请求）；翻译服务页
>   补页头 h2、下拉分「免费服务/大模型」、修免费引擎「配置」弹错窗、
>   测速提示带服务名。见 F-155。
> - **0.0.147**：网页翻译范围三态（main / main-side / body）界面 331 逐像素 +
>   翻译逻辑接通（`translationArea` + `preTranslateLimiter["side.enableTranslate"]`），
>   真机验证 `main-side` 会译网页侧栏 `<aside>`。见 F-154。
> - **0.0.146**：导入/导出页按原版 5 段重建（F-153），4 段实现、3 段逐像素
>   （266/113/136），历史段差 1 行（术语库冲突记录，无该子系统）。
>   新增真实「本地配置历史 + 配置预览」抽屉。
> - **最近一轮（0.0.139–0.0.145）**：快捷键页 1 段拆成原版 5 段（F-149）、悬停页补回首段
>   （F-150）、划词页 5 段全部按原版重建（F-151：116/129/285/114/160 vs 原版
>   116/135/281/114/159）、字体浮层列表左对齐 + caret 补齐（F-152）。
> - **工作重心已转移**：翻译链路问题（下面「换 Agent 必读」那套 workbuddy / MiniMax
>   排查）已在 v0.0.71 前后闭合；当前主线是**设置页 UI 逐页复刻原版旧基线**。
> - **UI 取证工具**：`node tools/audit-options-vs-original.mjs <original|ours>`，
>   自动 diff 出卡缺失/卡顺序/行缺失/行顺序/控件值五类差异。原版副本在
>   `历史临时解包目录`（临时）与 `recovery-*-unpack/original-*/`（仓库内）。
> - **最近两轮**：0.0.117 补分区卡片分组 + 窄屏布局；0.0.118 修掉
>   「基本设置多出翻译服务行」「阅读方式/翻译范围行序」「译文样式首项文案」
>   及一个致命缺陷（节点重建丢弃诊断行 ⇒ `init()` 中断 ⇒ 数字框全空）。
>   详见 `CHANGELOG.md` 顶部与 `ALIGNMENT-ORIGINAL.md` F-127 / F-128。
> - **未尽事项**：SPEC §3.2 排除项（账户/字幕/悬浮球/AI Write/图片/输入框/反馈云同步）
>   按规约不出空壳；其余原版卡片仍需逐页复核对齐。
>
> ### ✅ 已结清（原「有远端仓库后必须做」）
>
> | 项 | 现状 |
> |:---|:---|
> | **CI**（`.github/workflows/ci.yml`） | 已落地：push/PR/tag 全量门禁 + 标签自动打包与商店发布（详见 `CONTRIBUTING.md`「远程仓库、CI、Hooks 与商店发布」） |
> | **git hooks**（`.husky/`） | 已落地：Husky 9，pre-commit = `lint + format:check`，pre-push = `check` |
>
> 远端 `git@github.com:pollanyan/translator-agent.git` 已建立并验证推送。
>
> ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
> ## 🛑 换 Agent 接手必读（2026-11-21）—— 先读这段，别再原地打转
>
> **用户最终判断（原话精神）**：配置同一个 MiniMax 后，**原插件一切正常，新插件基本不能用**。
> 用户对当前 Agent 的评估是「原地打转、基本没进展」，因此换 Agent。你的任务是打破这个循环。
>
> ### 1. 用户的核心场景（唯一真实测试场）
> URL：`https://www.workbuddy.cn/space/d/UpyyRYvDkGg3Lxi24OZ0RI?shareId=467d511a-176b-4d58-a97e-af55cc21f11d&activity_share_code=ae23609a03a2cf0654b287b91c186bd3`
> - 这是**中/英/阿三语对照**的 APEC 文档，正文在**跨域 iframe**：
>   `https://workbuddy-space-static.codebuddy.work/page/.../index.html`（**sandbox 属性**）。
> - 用用户给的 MiniMax key（env `MM_API_KEY`/`MM_ENDPOINT`/`MM_MODEL`，存于临时 `mm.env`，权限600，别打印别入库）。
> - 关键对比：**原版每个段落都有转圈圈、全部翻译；新版只有一部分段落翻译**。
>
> ### 2. 已经修好的（用户已确认生效，别回退）
> - v0.0.40 每批 8（撤销错误的 16）→ 速度对齐 ~20s。
> - v0.0.41 去掉逐段 `detected==to` 提前过滤 → 不再整页拒绝翻译。
> - v0.0.42/43 iframe 守卫修复（`instanceof` 陷阱 + 跨域 sizeKnown 放行）→
>   **用户确认「可见视口翻译了」**。这三版都是真实进展，门禁全绿。
>
> ### 3. ⚠️ 走过的弯路（换 Agent 千万别重复）
> - ❌ **用 Alt+W 做真机验证**：那是**原版**快捷键！新插件是 Alt+Shift+T/W。之前多次"验证成功"
>   其实触发的是原版翻译，纯属自欺，浪费大量轮次。
> - ❌ **手写简化 fixture**：和真实页面差异太大，测不出真问题。真实 HTML 可 `curl` 直接拿：
>   `curl <上面的 codebuddy.work 静态 URL> -o inner.html`（55KB，免登录，HTTP 200）。
> - ❌ **怀疑语言检测/提示词/缓存**：cite_note 那套 no/af 冷门码分析是 gpe.wikipedia 的**另一个**
>   页面/另一个问题，和 workbuddy 主诉混在一起过，已证伪为主因（用户手动切英文后原版仍正常）。
> - ❌ **把 iframe 改成一次性全翻**：用户明确拒绝（浪费 token、偏离原版增量），别提。
> - ❌ **反复让用户手动操作**：用户已极度不耐烦。下面的自主验证法不需要用户。
>
> ### 4. ✅ 可完全自主的验证方法（无需用户，已验证可用）
> ```bash
> export PATH="/Users/yanbl/.nvm/versions/node/v26.13.0/bin:$PATH"
> cd /Users/yanbl/work/translator-agent
> # 真实 HTML 做 fixture：curl 下来的 inner.html + 跨域父页 + sandbox
> # 本地 server：127.0.0.1:9877(index) / localhost:9878(inner)，用 nohup 防止超时被杀
> chrome-devtools start --categoryExtensions --no-headless   # 带扩展支持
> chrome-devtools install_extension "$PWD/dist"
> chrome-devtools new_page "http://127.0.0.1:9877/"
> # 在 SW 里配置 key+服务，发 translate:start；用 chrome.scripting.executeScript(allFrames)
> # 读每个 frame 的 wraps/loads（跨域 iframe 从父页读不到 contentDocument，必须注入到 frame）
> ```
> 详见下方「验证手法」条目和 `tools/capture-original-network.mjs` 等现成脚本。
>
> ### 5. 用户主诉（滚动不翻译 / 只翻一部分）——✅ 已闭合（2026-11-25 v0.0.71 复验）
> **历史状态（v0.0.43，已作废）**：曾把"段落门槛导致原版翻得更多"列为头号怀疑。
> 该怀疑已被 F-057/F-058 的双侧 A/B 证伪并修复（见 `ALIGNMENT-ORIGINAL.md:4609-4802`），
> 不要再把它当当前缺口重做。
>
> **2026-11-25 端到端复验（本次，证据）**：真实 workbuddy fixture（跨域 sandbox iframe，
> 69 个 `<p>`）+ 本地 mock AI（听话的 `[[pN]]` 标记协议）+ 真实 dist 扩展（headless Edge）：
> - 首屏（不滚动）：3 段进标记批次 + 2 段单段直译 ⇒ wraps=3。**这与"只翻一部分"观感一致**。
> - 逐屏滚动到底后：**wraps 54 / 69 段（78%）**，mock 收到 13 个请求
>   （10 个标记协议批次 + 3 个单段）—— observer→enqueue→FLUSH→渲染**增量链路完整工作**。
> - 复现命令：`node tools/probe-workbuddy-fixture.mjs --serve &` 然后
>   `node tools/verify-ai-marker-protocol.mjs --side=new --duration=35`。
>
> **结论**：核心翻译功能在当前版本正常；"滚动无译文"在受控复现里不成立。
> **唯一真正受阻项**：真实 MiniMax key 端到端验证——用户给的 key 曾返回
> `insufficient_balance_error(1008)`，且临时 key 文件（`mm.env`）已被环境清理 ⇒
> 需用户提供有效 key / 充值后才能做真实服务侧的最终确认。这**不阻塞**功能修复本身。
>
> ### 6. 规矩（必须遵守）
> - 代码是一切源头：改任何东西前先读原版 bundle（`/Users/yanbl/translator-agent-original-plugin/content_main.js`
>   和 background entry.js）对应函数的逐字实现，带偏移行号。
> - 每轮三类回归（单测+e2e+真实浏览器场景）；门禁 `npm run check`+`test:e2e`+`test:ui` 全绿。
> - 版本只递增 patch；四处同步（package.json/public+dist manifest/package-lock）。
> - key 只走 env，禁止打印/入库。
>
> 现状：版本 **v0.0.107**（用户角色全界面实测 · 修 2 处误导性 UI），无 key 泄漏。
>
> 🔴 **最新状态指针（2026-12-01 · v0.0.107 全界面实测）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.107 | 真实 action popup + CDP 真实点击的全界面用户级实测：翻译链路 6/6 段、服务全流程、抽屉/下拉全正常、10 分区无竖排无溢出无报错。修 2 处误导 UI：①「语言对」过期的「开发中」徽标（F-100 已实现 `VGe()` 语义，字段真实生效）删除；②「AI 专家」空转下拉（`assistantId` 无消费者）改为原版 `U7e()` 的一行说明，`assistantId` 用 `currentAssistantId` 原样带回。保留 2 处正确标注（跳过 AI 译文 / 术语域含自身，实测零消费）。导航 14 vs 原版 19，差的 9 项全是 SPEC §3.2 排除项。`npm run check` 2058/2058 | **F-117** |
>
> 🔴 **历史状态指针（2026-12-01 · v0.0.106 三修）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.106 | ①「选择模型」筛选看似失效 → `.model-picker-item { display: grid }` 盖掉 UA `[hidden]`，补 `[hidden]` 兜底；②「触发方式等文字变竖条」→ `.settings-v2-general-copy` 的 `flex:1 1 0%` 被兄弟控件（全局 `input{width:100%}`）压成 0 宽，改非零 basis 260px + 行内文本控件定宽 140px（原版 `.shortcut-recorder` 口径）；8 宽度 × 10 分区扫描命中 0；③「自定义模型测速 403」→ 扩展 `fetch` 带 `Origin: chrome-extension://…`，网关 WAF 拒绝；按原版 `request_modifier_rule.json` 的做法**动态生成 DNR 规则**删掉 `origin`/`referer`（`src/background/request-headers.ts`，id 从 1000 起，`urlFilter` 用含端口的 `url.host`）。用户级真机实测：筛选/全选/全不选/只看已选/应用/测速全通过，服务器侧 `origin=null`。`npm run check` **2058/2058** | **F-116** |
>
> 🔴 **历史状态指针（2026-11-30 · v0.0.105 Popup「更多翻译服务」导航项）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.105 | Popup「翻译服务」下拉末尾补齐「更多翻译服务」导航项（原版 `popup.js` @1856098 的 `value:"more"`）：点击平级打开 `options.html#services`，**不写配置、不改当前服务**。自绘「+」圆环图标（原版 `Qa("more")` 是内置 PNG，不搬运）。组件层两处必要修正：`SettingsSelectItem.synthetic`（合成项在 MutationObserver 重建后保留）、`isNavigationItem`（导航项不 setValue ⇒ 触发器不退化成首项）。真机：列表 3 项、点末项打开 `options.html#services`、触发器仍「微软翻译」、原生值仍 `bing`。`npm run check` **2046/2046** | **F-115** |
>
> 🔴 **历史状态指针（2026-11-30 · v0.0.104 选择弹窗版式重做 + 测速原因可读）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.104 | ① 选择弹窗按目标版式重做：列表**单行紧凑**（行高 32px）= 复选框 · 名称 · 能力标签（`·` 分隔）· **右侧来源列（恒有文字）**；工具栏「全选 / 全不选 / 只看已选」，底部「已选 N/共 M + 取消 / 应用」。旧版三行堆叠 + 网关只回 `{id}` 时整行只剩一个 id ⇒ 用户「很丑、看不到能力标签」。② 测速失败原因可读：非 2xx 带出提供商响应体（对齐原版 `h.slice(0,500)`），服务无模型时保留原版兜底（`gpt-3.5-turbo-1106` 同口径），但失败消息追加「先获取可用模型 / 设为默认」。真机：只回 id 的网关每行 32px 且来源列有字；勾 2 个 → 「已选 2/共 5」→「只看已选」只剩 2 行；OpenRouter 真实 472 模型标签正常。`npm run check` **2044/2044** | **F-114** |
>
> 🔴 **历史状态指针（2026-11-30 · v0.0.103 选择模型弹窗重做 + 图标 ✅ 角标）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.103 | ① 选择模型弹窗按原型重做：标题「选择模型」+ 说明小字、左侧搜索框（包含式忽略大小写，过滤只切 hidden）、右侧全选/取消全选（**只作用于可见行**）、每行名称 + id + 能力标签（上下文按 1024 进制 131072⇒128K / 推理 / 图片），后台 `parseModelMetas()` 只取接口实际返回的字段；② 工具栏图标 ✅ 角标：新消息 `badge:set` ⇒ `chrome.action.setIcon({tabId, path})`，翻译真正开始后置、还原/取消清空；素材自绘 `public/icons/badge/*`（原版 `badge-icons` 不搬运）。真机：472 个候选全带标签、搜 gemini ⇒ 41 行、真实 action popup 翻译 ⇒ 288 汉字 + 图标切 badge、还原回普通图标。`npm run check` **2041/2041** | **F-113** |
>
> 🔴 **历史状态指针（2026-11-30 · v0.0.102 配置模型 5 项 + 选择弹窗 + popup 气泡）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.102 | ① 配置模型弹窗 5 项：标题改名 / 删全部字幕项 / 第三方加「显示名称」/ 自定义 Tab 顺序（ID 可见）/ 出厂默认对齐 AI 基类（**10 / 1300 / 富文本开 / 并发 200**，逐服务以 `defaultLimit` 叠加，真机 deepseek 10·关 / mimo 4·开 / openrouter 5·开）；②「获取可用模型」改**先弹选择框**（复选框 + 全选/取消全选 + 取消/**确定**，默认 0 勾、已在目录标记且不勾、确定后只追加勾选项、取消不改目录、空列表不弹）；③ popup AI 专家 tooltip 改 `clickOnly`（原版 `popup.js:97547`）—— 原「悬停翻译服务提示不支持 AI」是气泡盖住上一行的误读，配 `.assistant-tooltip select{pointer-events:none}` | **F-112** |
>
> **验证口径**：真浏览器（Edge headless）逐项数值：第三方字段序 提供商/显示名称/密钥/地址、无字幕项；自定义序 Provider ID/显示名称/密钥/地址/协议且 ID 行 634×109 可见；并发占位符 **200**；选择框 520×420 / 472 候选 / 可滚动 / 勾 2 个 ⇒「已选择 2 / 472」⇒ 确定后只追加 2 个且原 8 项不变；真实 `chrome.action.openPopup` 下 hover 翻译服务行与 AI 专家行**均不弹**、点击 AI 专家行才弹、切谷歌点翻译 ⇒「翻译整页：已开始」+ 页面 204+ 译文节点。`npm run check` **2029/2029**、e2e `config-ui` 6/6 + `user-acceptance` 6/6。
> 详见 `ALIGNMENT-ORIGINAL.md` F-112、`DESIGN.md` §12.4.0v、`CHANGELOG.md` 顶部。
>
> ⚠️ **F-111 的一处更正**：v0.0.101 曾记「AI 基类并发默认 4」—— 实为**浏览器翻译服务**
> `Mg`（`background/entry.js:21245`）的覆写，AI 基类 `Dg` 未覆写 ⇒ 继承 `Re` 的 **200**。
> `DESIGN.md` §12.4.0u 的默认值表已同步改正。
>
> 🔴 **历史状态指针（2026-11-30 · v0.0.101 编辑模型界面 9 项）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.101 | 用户 9 项 + 2 条追加要求：①「翻译通用设置」与「自定义设置」同形（details / 左对齐 / 无缩进 / 默认收起）；② 底部单套「取消 / 保存」，保存即自动测速；③「检测连通」→「测速」并移进密钥行；④ 删「站点区域」下拉（`alternateBaseUrl` 提示替代）；⑤ 删「启用 AI 智能上下文」（统一入口在 AI 精翻）；⑥ 新增「并发数」（原版 `JDe`）并修后台并发默认值（AI 基类 **4** 而非 200）；⑦ AI 批量模式统领两组提示词；⑧ 删「已创建的提供商」（Provider ID 改由名称派生）；⑨ 模型目录「设为默认」+ 服务行「删除」（当前默认禁用删）。追加：两个 Tab 都改、协议统一为三个值 | **F-111** |
>
> **验证口径**：真浏览器（Edge 1180px）9 项逐条数值（两块同 x=273/宽 634/padding 16px/都收起；动作条 1 个；测速与密钥同 field；请求数 y=797 < 并发数 y=906；两组提示词 id 与 display 正确；只剩「模型目录」；8 个设为默认 + 1 默认行；服务行 `["配置","删除","测速"]`，默认模型删除 `disabled`）。`npm run check` **2011/2011**、e2e `config-ui` **6/6**。
> 详见 `ALIGNMENT-ORIGINAL.md` F-111、`DESIGN.md` §12.4.0u、`CHANGELOG.md` 顶部。
>
> 🔴 **历史状态指针（2026-11-29 · v0.0.100 popup 四层深挖）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.100 | 用户四项报告全部修复：① AI 专家删「开发中」徽标 ⇒ 原版禁用行（单项「通用」+ `clickOnly` tooltip，启用条件 `prompt.trim().length>0`）；② 悬停/划词按钮改为**开配置抽屉**（新增 `feature-drawers.ts`，复刻 `jr`/`wa`/`QB`/`r1`，写入 `mouseHover*` 与 `selectionTranslation.*`）；③ 更多抽屉补 `.drawer-item[hidden]` 修空白行 + `-single` footer 居中 + 删重复的「自定义网站设置」；④ 简洁模式先弹确认窗（新增 `simple-mode-dialog.ts`，复刻 `gP()`），且隐藏范围从整块服务区改为只隐藏功能按钮排 | **F-110** |
>
> **验证口径**：真浏览器（Edge 340px 暗色）四项逐条实测（AI 专家 `{devBadge:false, disabled:true, options:["通用"]}`；悬停抽屉 `340×439` + 2 个选择器；更多抽屉 `blankRows:[]` / `footerBtn:false`；简洁弹窗 `340×304` / `features:["划词翻译","鼠标悬停翻译"]`）。`npm run check` **1982/1982**。
> 详见 `ALIGNMENT-ORIGINAL.md` F-110、`DESIGN.md` §12.4.0t、`CHANGELOG.md` 顶部。
>
> 🔴 **历史状态指针（2026-11-29 · v0.0.99 popup 悬浮 tooltip）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.99 | 「启用 AI 精翻」`?` 与「双语/仅译文」按钮改用**原版 `hr` 自绘气泡**（黑底白字 / 8px 圆角 / hover 触发；AI 宽 300 + `multiple`，模式按钮 4 种动态文案 + `tipStyle{left:-20,transform:unset,fontSize:13,whiteSpace:pre}`）；删掉模式按钮自造的 `title` 与快捷键后缀（原版没有）；`CONSUMED_RULE_FIELDS` 补 `translationMode` 并打通 `rule:match` | **F-109** |
>
> **验证口径**：真浏览器（Edge 330px 暗色）实测 AI 气泡 200×59 / 模式气泡 200×48、
> `bg rgb(0,0,0)` / 白字 / 圆角 8px / `padding 6px 20px` / 定位层 `z-index 1000`；
> 功能按钮**不**被 tooltip 包裹（原版只有 `title`，且只有悬停 / 划词两项）。
> `npm run check` **1968/1968**、lint 0、format 通过、i18n 0 死键。
> 详见 `ALIGNMENT-ORIGINAL.md` F-109、`DESIGN.md` §12.4.0s、`CHANGELOG.md` 顶部。
>
> 🔴 **历史状态指针（2026-11-29 · v0.0.96–v0.0.98 三轮 UI 对齐）**：
>
> | 版本 | 内容 | 账本 |
> |---|---|---|
> | v0.0.96 | 设置页「译文样式」卡改成原版旧基线 modern 的**三段式**（标题行 / 大预览 / 底部横排按钮「颜色和字号·字体·更多译文样式」+ 浮层）；**删掉自创的「启用译文主题」开关**（关主题靠下拉选「无」）；长段落开关文案改用 modern 词条；顺带修 `triggerMode` 出厂默认 `icon`→`mini`（verify:config 门禁红根因）| **D-033** |
> | v0.0.97 | popup **打开即判定**当前页能不能翻（原版 `zF()` 六分类），不能翻显示**橙黄色 `#D0931D`** 提示 + 禁用主按钮 + 不渲染操作按钮排 | **D-034** |
> | v0.0.98 | popup 品牌行 4 处：AI 标记移到「象译」后（`.brand-name-row`）/ 简洁模式开关 `flex: 0 0 auto` 不再被压扁 / `?` 加 8px 间距（原版 `ml-2`）/ **两个白色圆恢复正圆**（AI 开关 `calc(100% - 4px)` 双层扣减、简洁模式圆点缺 `flex`）| **F-108** |
>
> **验证口径**：全部真浏览器（Edge）逐项度量对比原版；`npm run check` **1954/1954** 全绿。
> 详见 `ALIGNMENT-ORIGINAL.md` D-033 / D-034 / F-108，以及 `CHANGELOG.md` 顶部三条。
> ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
>
> 🔴🔴 **用户强制规约已写入根目录 `CLAUDE.md` 顶部（2026-11-17，每会话第一必读）**：
> 完整复刻原版 UI（除非规格另有说明/明确删除）、有歧义才问、一次一件做完即验、
> 门禁≠覆盖测试（须自己把每个界面点开截图与原版比对，不让用户截图）、每轮三类回归、
> 版本只递增 patch、禁止说做不一。**任何 UI 决策必须有原版源码行号证据。**
>
> 🔴 **最新状态指针（2026-11-23 · v0.0.49 修「中文被翻译成中文」+ 仅译文模式闪动）**：
> **用户实报三张截图**：① 首页 `2026 年 APEC「中国年」` 被翻成 `2026 年 APEC"中国年"`
> （**只是引号变了**）；② 后续页面同样有中文翻译成中文；③ 双语对照切仅译文看着正常，
> 但**页面剧烈闪动后回归正常**。
>
> **真因**：**v0.0.41 把原版的逐段同语言过滤（`Yr()` mK_2.js:9815）整体删掉**，
> 改用「全部发引擎 + 渲染期『译文==原文 ⇒ 不插入』兜底」——**那条兜底不成立**：
> 模型把中文「翻译」成引号不同的中文 ⇒ 中文译文被插进页面；
> 仅译文模式下译文元素被反复插入/移除 ⇒ **剧烈闪动**。
> **修复**：恢复**请求级**同语言过滤（同语言段落根本不发引擎）。
> 之所以现在能恢复（v0.0.41 当初删它是对的）：逐段检测已按原版 `Tt()`+`tNe()` 投票复刻
> （v0.0.21），实测三语页 中文段→`zh-CN`、英文段→`auto`、阿语段→`ar`
> ⇒ 过滤**只**命中真正的同语言段。
>
> **实测（整页中文 fixture）**：修复前 19 个译文元素、滚动后掉到 13（**闪动**）且有中文→中文；
> **修复后 3 个元素、滚动前后稳定、中文→中文 = 0**；
> 仅译文模式实测（`tools/verify-translation-only-stability.mjs`）：2 秒内稳定，
> 变更累计冻结（13 个就地替换不再抖动）。
>
> ⚠️ **另查清（非代码问题）**：用户给的 MiniMax key 现在返回
> **HTTP 402 `insufficient_balance_error`（1008）** ⇒ 所有 AI 请求被拒 ⇒ 页面一条译文都没有
> ⇒ **需要充值或换 key**。用户反馈的「中文翻译成中文」是**余额尚有时**的真实缺陷（已修）。
>
> ⚠️ **探针口径提醒**（本轮踩到）：后台 `ConfigStore.getSettings()` **带内存缓存**
> ⇒ 直接 `chrome.storage.local.set` 写配置**不会**失效缓存 ⇒ 内容脚本拿到的还是旧设置
> ⇒ **探针必须走 `config:set` 消息**（options 页走的就是这条正规路径）。
>
> **同版本第二处修复（F-063）**：「隐藏元素变可见」路（`parseRoot` 的 `queuedMode='skipAndMark'`）
> 与「动态重扫」路（`queuedMode='none'`）**撞车** ⇒ 同一段**渲染两次**
> ⇒ 页面上叠**两个一模一样的译文 wrapper**。
> 真因：本项目「已译」判据只有 `state.renders`（**渲染完成后**才写）+ `queuedContainerTexts`
> ⇒ **在途**（本轮已接手、未渲染完）的段落两个判据都命不中。
> 原版是「**登记即去重**」：`bO()` @10196 解析时 `s.paragraphs.push(t)`，
> `oce()` @9292 按 `rootNodes[0]` 同一性查重 ⇒ 登记**早于** `await s2(...)` 发请求
> ⇒ 天然覆盖在途窗口；失败时 `S9(s,t)` 注销以便重试。
> 修复：`src/content/index.ts` 新增**在途登记**
> （`inFlightContainerTexts` + `markInFlight`/`unmarkInFlight` 计数制），
> `translateRound` 拆成内层 + 包装层（准备前登记、`finally` 注销），
> `parseRoot` fresh 过滤加 `isInFlight` 判据（对 `queuedMode='none'` 也生效）。
> ⚠️ **不能用「已排队」判据代替**（v0.0.45→v0.0.45b 回退教训）：
> 动态重扫 dirty root 可能 body 级 ⇒ 首轮排队的段永远发不出去
> ⇒ 快照矩阵 P2-C1 段落数 197→186、漏译 0.5%→4.6%。
> 实测（Edge headless + dist 扩展，9877/9878 fixture，bing auto→zh-CN dual，滚动 4000/9000）：
> 修复前 inner 页 54 个 wrapper / 同文本重复 **4** ⇒ 修复后 52 个 / 重复 **0** ✅。
> 详见 ALIGNMENT F-063。
>
> 🔴 **最新状态指针（2026-11-23 晚 · v0.0.50 复刻原版 popup「当前网站翻译设置」三态 + 修正 `never` 语义）**：
> 走读原版 popup 时发现两处偏差（本轮新证据，不是用户实报）：
> ① 原版 More 抽屉的**第一行**是「当前网站翻译设置」（跟随全局 / 自动翻译 / 不自动翻译，
>    `na()` 组件，popup.js:93947-93958）⇒ 本项目**没有这一行** ⇒ 后台的站点偏好接口
>    （`site-preference:get/set`，2026-11-14 就有）**一直没有 UI**，用户根本设不了；
> ② 本项目把 `never` 实现成「本页完全不翻译」（`translatePage()` 里的早退），
>    **比原版更严** —— 原版的 `translationUrlPattern.excludeMatches`
>    **只在自动翻译判定里生效**（`mpt()` content_main/entry.js:111717-111721）
>    ⇒ 「不自动翻译」= 打开站点不自动翻，**点翻译按钮照翻**。
>
> **修复**：popup 抽屉新增三态分段选择器（原版 DOM 结构 + CSS 逐条照抄）、
> 「AI 术语库设置」动作行（`options.html#terms`，原版 `oe()` popup.js:93753）、
> 不可翻译 URL（PDF / 扩展商店）整行隐藏（原版 `yi()` popup.js:93263）、
> 点选后的原版联动（always+未翻译 ⇒ 100 ms 后翻整页；never+已翻译 ⇒ 100 ms 后还原）；
> 内容脚本删掉 `never` 的早退 ⇒ 只关自动翻译（自动翻译仍只认 `always`）。
>
> ⚠️ **顺带更正本项目的旧错误结论**：`public/popup.html` 里「2026-11-17：删除「本站翻译」
> —— 原版 `hB()` 从未被调用（死代码），`Fm()` 抽屉里没有此控件」**结论有误**：
> 死代码的是 `hB()`，但 `currentSiteTranslateSetting` **确实在 `Fm()` 抽屉里**。
>
> ⚠️ **载体差异（有意，不搬运原版配置结构）**：原版存
> `translationUrlPattern.matches/excludeMatches`（URL 粒度），
> 本项目沿用既有的 **hostname 级站点偏好存储**（`ConfigStore.setSitePreference`），
> 承载同一语义 ⇒ **不新增顶层配置字段**，`verify:config` 字段清单不变。
>
> **验证**：新增 3 个测试文件 9 个用例（`tests/entry/popup-site-preference.test.ts`、
> `popup-site-preference-pdf.test.ts`、`content-site-preference.test.ts`）全绿；
> ⚠️ popup 入口每进程只加载一次 ⇒ 需要不同 tab URL 的用例必须**拆独立测试文件**。
> 详见 ALIGNMENT F-064。
>
> **同版本第二处修复（F-065 · 比较器盲区）**：自查矩阵基线时发现
> 2026-11-23 凌晨 04:31～04:46 那轮「v0.0.48 全量重采」的**我方侧 P1-C4 是降级的**
> （未译块 **115/186 = 61.8%**，原版只有 45/186 = 24.2%），
> 但报告仍写「漏译 0/186、措辞 15.6%、达标 ✅」⇒ **假达标进了基线**。
> 根因：降级判据只有 `isOriginalDegraded`（抓原版侧）与 `isBothSidesUntranslated`
> （抓两侧都没翻）⇒ **缺对称的「我方降级」判据**；
> 采集侧虽有「我方降级就重采」的质量门（`run.ts::runCombo`），
> 但重采可能连续落在降级态 ⇒ **比较侧必须再兜一次**。
> 修复：`tests/comparison/compare.ts` 新增 `isOursDegraded()`（与原版侧判据完全对称）
> ⇒ `run.ts::compareCombo()` 的样本有效性 `valid = !原版降级 && !我方降级 && !两侧都没翻`
> ⇒ 降级样本被排除出中位数聚合，全部无效时判不达标。
> **只加严，不改归一化 / 比较器 / 阈值**（F-029）；单测 4 条。
> 详见 ALIGNMENT F-065。
>
> 🔴 **最新状态指针（2026-11-23 夜 · v0.0.51 补齐原版 128 种语言集合）**：
> 自审 UI 覆盖时发现：popup 与设置页的语言下拉**只有 12 种语言**，而原版是 **128 个语言码**
> （`content_main/Qi.js` 的 `ni`，与 `options/Zi.js` 的 `mi`、`popup/popup.js:10005` 的 `Kr` 逐项一致）。
> 更严重的是 `normalizeLangCode()`（原版 `We()`，`content_main/jV.js:326-367` 的实现）
> 拿 **70 项的引擎语言表** `GOOGLE_LANG_MAP` 当「标准码表」
> ⇒ 原版 128 个码里 **58 个被静默折叠成 `auto`**
> ⇒ 同语言判定（`Yr()`）对这些码产生**假阳性**（源/目标都成 `auto` ⇒ 误判同语言 ⇒ 段落不翻译）。
>
> **修复**：
> - 新增 `scripts/gen-languages-data.mjs` —— 从原版 `Qi.js`（`ni`）+ `Zi.js`（6 套语言名）
>   **生成** `src/shared/languages-data.ts`（128 码 × 6 名）；
>   生成器导出 `buildLanguageData()` 供门禁复用；
> - `src/shared/languages.ts` 重写为**共享事实来源**：`LANGUAGES`（128）、
>   `STANDARD_LANGUAGE_CODES`、`languageLabel()`（复刻 `Ht()`，`options/nn.js:28-58`）、
>   `orderLanguages()`（复刻 `RE()`，`popup/popup.js:55281`）；
> - `src/shared/lang.ts`：`normalizeLangCode()` 改用原版 `ni`（128 码）⇒ 58 个码不再折叠；
> - popup / 设置页的下拉改用共享列表：目标 **127** 项（无「自动检测」，原版 `Uee()` popup.js:83553）、
>   源 **128** 项（`auto,en` 优先，原版 popup.js:83907），标签按浏览器界面语言合成；
> - i18n 移除 4 个只为语言标签存在的键 ⇒ 重派生 22 份 locales（270 键，0 死键 / 0 残留）；
> - `npm run verify:config` 新增「语言码表与语言名（逐字）」比对（防止生成器与原版漂移）。
>
> **单测**：新增 `tests/shared/languages.test.ts`（6 条）+ `tests/entry/popup-entry.test.ts` 增 2 条。
> **残留偏差已登记 D-028**：原版是**可搜索的自定义下拉**且按服务支持语言过滤（`kP()` popup.js:77652），
> 我们是原生 `<select>`（功能不缺、语言不少，但服务不支持的语言仍可选）。
> 详见 ALIGNMENT F-066 / D-028。
>
> **同版本第三处修复（F-067 · More 抽屉第二行「译文偏好」）**：
> 原版 `Fm()` 抽屉行序 = `currentSiteTranslateSetting` → **`translationPreference`**
> → `alwaysTranslateSomeLanguage` → … → `aiTermsSetting`；本项目补完第一行与
> 「AI 术语库设置」后**第二行仍缺** ⇒ 抽屉里没法切「双语对照 / 仅译文」。
> 实现：`public/popup.html` 新增 `#translation-preference`（`role=radiogroup` + 两个
> `role=radio`）、`src/ui/popup/index.ts` 新增 `renderTranslationPreference()` /
> `applyTranslationPreference()`（走后台既有 `toggle:mode` 消息 = 原版 `ge()` 语义）、
> `src/styles/common.css` 把抽屉分段项**选中态改成原版品牌粉**（`--primary` #ea4c89；
> 此前误用设置页主题色 `--brand` 靛蓝 ⇒ 与原版不符，已改）。
> 图标：原版两个选项带 24×24 SVG（`xu`/`vu`），但**禁区不允许搬运原插件图标**
> ⇒ 本项目用纯文字标签（有意偏差，已在 F-067 落账）。
> 自检工具：本轮新增 `tools/ui-drawer-shot.mjs`（装扩展 → 强制展开 More 抽屉 → 截图），
> 已亲眼确认抽屉行序与选中态与原版一致。
> 单测：`tests/entry/popup-site-preference.test.ts` 增 3 条。
>
> ⚠️ **本轮踩坑记一笔**：原版同时存在「128 码的 `ni`」与「70 码的引擎语言表」，
> 早前凭直觉选了后者 ⇒ 静默砍掉 58 种语言 + 同语言判定假阳性。
> **取原版的哪张表必须先看清它被谁消费**（`ni` 既是归一表也是 UI 表）。
>
> 🔴 **最新状态指针（2026-11-23 夜 · v0.0.52 补上「总是翻译 {语言} 页面」+ 接上 `translationLanguagePattern`）**：
> 走读原版 popup 时发现：**原版 More 抽屉第三行是 `alwaysTranslateSomeLanguage`**（总是翻译 {语言} 页面），
> 本项目补完 F-064（第一行）、F-067（第二行）后仍缺；更关键的是**整个顶层配置
> `translationLanguagePattern` 从未实现**（此前在 `verify:config` 里登记成「豁免」、
> 在 `verify-code-parity` 里列为「显式不消费字段」）⇒ 用户无法表达
> 「这个语言的页面总是翻译 / 这个语言永不翻译」。
>
> **原版证据**：抽屉行 `popup.js:93982-93988`（`Ae` 整行仅在当前页语言 ≠ auto 时出现、
> `P` 勾选态 = `matches.includes(currentLang)`、`language` 取 `Xi(..., false, true)` = 本地化名不带原生名后缀、
> `O()` 关闭 ⇒ 两个列表都删、打开 ⇒ 加 `matches` 删 `excludeMatches`）；
> 内容侧页面级 `Ahe()`（`content_main/entry.js:46930-46950`）+ `mpt()`（`:111701-111724`）
> ⇒ 页面语言命中 `matches` 且 ≠ 目标语言 ⇒ 打开页面即自动翻译；
> 段落级 `s2()`（`all-functions.js:10277` 的 `h.some(...)`）⇒ 段落语言命中 `excludeMatches` ⇒ 该段不翻译。
> 出厂两个数组都是空的 ⇒ 默认不生效（不改变任何既有行为）。
>
> **修复**：
> - `src/shared/schema/user-settings.ts`：新增顶层字段 `translationLanguagePattern`
>   （`matches` / `excludeMatches`，两个数组默认空）；
> - `src/shared/languages.ts`：新增 `matchLanguagePattern()` —— 复刻 `Ahe()` 的
>   `<all>` / `*` 匹配（⚠️ 非法正则 try/catch 跳过 = 与原版的安全偏离）；
> - `src/content/index.ts`：接上**段落级排除**（请求级过滤追加一条）与
>   **页面级自动翻译**判定；`reportStatus()` 追加 `sourceLanguage`（页面级语言）
>   ⇒ 供 popup 取当前页语言（原版靠内容脚本的 `getCurrentPageLanguage` 消息）；
> - `src/ui/popup/index.ts` + `public/popup.html`：抽屉新增第三行开关
>   （`renderAlwaysTranslateLang()` / `applyAlwaysTranslateLang()`）；
> - `npm run verify:config`：该字段从「豁免」改为**逐字比对**（已声明并比对项 128 → **130**）；
> - i18n 新增 `ui_0e61bb6e`（总是翻译$1页面）⇒ 重派生 22 份 locales（272 键，0 死键 / 0 残留）。
>
> **单测**：新增 9 条（`tests/entry/popup-always-translate-lang.test.ts` 5 条 +
> `tests/entry/content-translation-language-pattern-auto.test.ts` 2 条 +
> `tests/entry/content-translation-language-pattern-exclude.test.ts` 2 条）。
> ⚠️ **页面标题走独立路径**（原版 `SN()`，`entry.js:16327`）⇒ 原版的 `excludeMatches`
> 只作用在段落级 ⇒ 标题仍会单独翻一次，本项目同款（测试已显式排除标题请求）。
> **残留待补**（已登记）：原版 `translationParagraphLanguagePattern`（29 个域名强制逐段检测）、
> 原版 options 页的两个语言多选器。
> 详见 ALIGNMENT F-068。
>
> 🔴 **最新状态指针（2026-11-23 夜 · v0.0.53 设置页「更多进阶设置」语言列表块 + 抽屉 footer）**：
> 补 F-068 留下的待补项：原版 options 页在**基本设置**卡里有「更多进阶设置」折叠面板
> （`BNe()`，options/entry.js:37083），面板内 5 个列表块中有两个是**语言**块
> ——「总是翻译的语言」/「永不翻译的语言」（`NNe()` :37051 / `ONe()` :37067，
> 组件 `N4()` :33060：`div.langs-list` + `div.lang-card` = 本地化名 + 原生名后缀 + ✕；
> 候选 = 码表 + `<all>`）⇒ 本项目此前只有 popup 抽屉里的**单语言**开关，批量配置语言无入口。
> 原版写入语义 `Aae()`（:37332）：chip 的 ✕ ⇒ 两个列表都删；勾选 ⇒ 加本列表、删另一列表。
> 同时补上原版 popup More 抽屉底部的 footer（popup.js:93919-93936
> `div.drawer-footer-actions` = 「问题反馈」+「自定义网站设置」）——
> 「问题反馈 / 咨询客服」属 SPEC §3.2 排除项，只做「自定义网站设置」。
>
> **修复**：
> - 新增 `src/ui/options/language-pattern-editor.ts`（`createLanguagePatternEditor()`）：
>   卡片渲染 + 搜索候选弹出层 + 增删语义；标签用 `languageLabel()`（复刻原版 `Ht()`：本地化名 + 原生名后缀）；
> - `public/options.html`：基本设置卡末尾新增 `<details id="lang-pattern-details">` 与两个块；
> - `src/ui/options/index.ts`：`fillLangPatterns()` 回填 + 变更即 `config:set`；
> - `src/shared/languages.ts` 新增 `ALL_LANGUAGES_CODE = '<all>'`；
>   `scripts/gen-languages-data.mjs` 在 128 码后追加 `<all>` 条目（数据表 129 条，
>   但 `LANGUAGES` / `STANDARD_LANGUAGE_CODES` 仍**排除**它 —— 语言下拉里不该出现「所有语言」）；
> - `src/styles/common.css`：语言块 + 候选弹出层 + 抽屉 footer 样式；
> - `public/popup.html` + `src/ui/popup/index.ts`：抽屉 footer「自定义网站设置」
>   ⇒ 打开 `options.html` + 关抽屉（同原版 `openOptionsPage(undefined, "")`）；
> - i18n 新增 8 键 ⇒ 重派生 22 份 locales（280 键，0 死键 / 0 残留）。
>
> **单测**：新增 6 条（`tests/entry/options-lang-pattern.test.ts`）。
> **自检截图**（新增工具 `tools/ui-options-shot.mjs`，仿 `tools/ui-drawer-shot.mjs`）：
> `/tmp/ui-shots-v53/options-lang2.png`（两个块）、`/tmp/ui-shots-v53/options-picker2.png`
> （候选弹出层在视口内、标签「英语 (English)」）、`/tmp/ui-shots-v53/popup-drawer.png`（抽屉 footer）。
> **残留待补**（已登记）：原版该面板的三个**网址类**列表块（由 popup 抽屉站点偏好承载，F-064）、
> 原版「编辑」下拉的 `Soe()`/`Ot` 组件（我们自绘弹出层）。
> 详见 ALIGNMENT F-069。
>
> 🔴 **最新状态指针（2026-11-23 夜 · v0.0.54 逐段同语言判定补上 client 语言特判）**：
> 原版 `s2()`（`recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js:10277`）
> 的同语言判定**不只用检测结果**：
> ```js
> let b = RS();                                    // b = 用户指定源语言（client）
> if (r.isDetectParagraphLanguage) b = "auto";
> let p = await o({ text: c, minLength: 15, ... }); // p = 逐段检测到的语言
> let y = p;
> b !== "auto" && (y = p.startsWith("zh") ? p : b);  // ← client 语言特判
> ```
> ⇒ 用户**显式指定**源语言且该段**不是中文**时，比较用的语言改用 **client 语言**；
> 中文段仍用检测结果。我们 v0.0.49 恢复的请求级过滤一直只用 `detected`
> ⇒ 源语言 = 目标语言时，检测不出来的段落仍会被白送去翻译一次。
>
> **修复**：
> - 新增 `src/content/same-lang-filter.ts`：
>   `resolveSameLangCheckLang(detected, requestFrom)` 逐字复刻 `y` 的求法；
>   `shouldSkipSegment({detected, requestFrom, targetLanguage, ignoreZhCNandZhTW, excludedLanguages})`
>   合并原版两个判据（同语言跳过 + 排除语言跳过）；
> - `src/content/index.ts` 的 `usable` 过滤改调 `shouldSkipSegment(...)`。
> - ⚠️ 默认（源语言 `auto`）行为不变 ⇒ 快照矩阵口径（`sourceLanguage=auto`）不受影响。
>
> **单测**：新增 6 条（`tests/content/same-lang-filter.test.ts`）；全量 1640 pass / 0 fail。
> **教训**：同语言判定里「用哪个语言比较」与「怎么比较」是**同级语义** ——
> 早期只抄了「怎么比较」（`Yr()`），漏了「用哪个比较」（client 特判）。
> 详见 ALIGNMENT F-070。
>
> 🔴 **最新状态指针（2026-11-23 夜 · v0.0.55 补上原版 `translationParagraphLanguagePattern`）**：
> 原版还有一个顶层配置我们此前**完全没实现**：`translationParagraphLanguagePattern`
> （出厂 **29 个域名 + 1 个选择器**：reddit / twitter / x / medium / github / youtube /
> mail.google.com / discord / instagram / telegram / whatsapp / slack / indeed / bsky / steam …）。
> ⇒ 原版在这些站点**默认逐段做语言检测**（混排页面按段落分别判源语言）。
>
> **原版判定链**：
> - `dh(e, t)`（`all-functions.js:6290`）= URL 模式（`gt` → `dy`）+ 选择器模式判定：
>   `excludeMatches` 优先 ⇒ false；`matches` 命中 ⇒ true；再看选择器。
> - `Lr()`（`mK_2.js:18343-18370`）用 `dh(url, translationParagraphLanguagePattern)`
>   得 `isDetectParagraphLanguage`；
> - `entry.js:23185`：`isDetectParagraphLanguage: rule.detectParagraphLanguage || ctx.state.isDetectParagraphLanguage`
> - `s2()`（`all-functions.js:10277`）：`if (r.isDetectParagraphLanguage) b = "auto";`
>   ⇒ 请求的 `from` 用**逐段检测结果**，而不是用户指定的源语言。
>
> **修复**：
> - 新增 `src/shared/url-pattern.ts`：
>   `findMatchingUrlPattern()`（逐字复刻原版 `dy()`，`all-functions.js:673` /
>   可读副本 `options/cG.js:655-740`）、`matchUrlPattern()`、
>   `hasSelectorMatch()`、`matchUrlAndSelectorPattern()`（= 原版 `dh()`）。
>   ⚠️ 原版 `*.` 前缀 = `[^/]*?` + 字面量 `.` ⇒ **`*.twitter.com` 不匹配裸 `twitter.com`**
>   （原版出厂列表把 `x.com` 与 `*.x.com` 并列即印证）。
> - `src/shared/schema/user-settings.ts`：新增顶层字段 `translationParagraphLanguagePattern`
>   （matches / excludeMatches / selectorMatches / selectorExcludeMatches），
>   默认值 = 原版出厂值**逐字**。
> - `src/content/index.ts`：
>   `requestFrom = rule.detectParagraphLanguage === true || detectParagraphByUrl ? 'auto' : userFrom`，
>   `detectParagraphByUrl = matchUrlAndSelectorPattern(location.href, settings.translationParagraphLanguagePattern)`。
> - `scripts/verify-config-parity.mjs`：删除该字段的显式豁免 ⇒ 改为**逐字比对**
>   （「已声明并比对 134 项」）。
>
> **单测**：新增 14 条 —— `tests/shared/url-pattern.test.ts`（12）
> + `tests/entry/content-paragraph-lang-pattern-detect.test.ts` /
> `content-paragraph-lang-pattern-off.test.ts`（对照组，各 1）。
> **教训**：原版的「站点规则」不止 `rules[]` 一套 —— 还有**按 URL 生效的顶层 pattern**
> （`translationParagraphLanguagePattern` / `translationUrlPattern`）；
> 读原版配置时只盯着 `rules[]` 会漏掉它们。
> 详见 ALIGNMENT F-071.
>
> 🔴 **最新状态指针（2026-11-24 午 · v0.0.56 修 F-072：译文/loading 插入落点错位 + 缺 `eYe()` 闸门）**：
> 复验 edge 矩阵时 `P2-C1` ours 侧出现**漏译 7/197**（原 197 段 / 我 190 段）：
> 页面下半部分（约视口外）的段落译文被**整片抹掉**且不再补回，一次清掉 307 个译文 wrapper。
>
> **根因（原版 v1.34.4 逐字取证，`content_main-entry-auto/entry.js`）**：
> - 原版 loading 与译文 wrapper **都插在段落容器内部**，锚点由 `u1(ctx, rootNodes, position)`
>   给出（`:22873`：before ⇒ `rootNodes[0]`；after ⇒ `rootNodes[last].nextSibling`）；
>   译文走 `o1()`（`:21954-21961`），loading 走
>   `zp(ctx, _, commonAncestorContainer, [L], O, true)`（`:23433-23448`）。
> - 原版 MutationObserver 回调 `g()`（`:25426-25482`）用 `U.closest('[data-imt-p="1"]')`
>   判「已译容器」⇒ 命中就走 `c2()` 清译文；靠 `XQe()`（`:25393-25402`）的**三重自更新闸门**兜底：
>   DOM 标记（`AN()` 打 `immersive`/`formatHtml`，`setTimeout(0)` 清除 ⇒ `X9()` 命中）、
>   自更新序号（`Sg()`/`xN()`）、以及 **`checkSelfUpdate && eYe(e)`**（`:25905-25914`：
>   整条 mutation 的全部增删节点都是自有节点 ⇒ 整条忽略）。
> - 原版 `data-imt-p` 在**解析期**打标（`:23193`，`bO()` 内）。
>
> **我们 v0.0.55 的失配**：loading 插在**容器外**（`container.nextSibling`）⇒ mutation target
> 落在容器外 ⇒ `closest()` 命中**更大的祖先** ⇒ 成片误清；且**无 `eYe()` 等价物**
> （`mutationConfig.checkSelfUpdate` 出厂 `true` 却从未被消费，schema 注释还谎称「已近似覆盖」）。
>
> **修复**：
> - 新增 `src/content/dom-insert.ts`：`resolveInsertAnchor()`（逐字复刻 `u1()`）、
>   `insertAtAnchor()`（复刻 `zp()` 的 `o=true` 三处重复 wrapper 探针 + `du()` 语义
>   —— **起点含自身**、文本节点需 `trim()` 非空）。
> - `src/content/mutation-filter.ts` 新增 `isSelfUpdateMutation()`（逐字复刻 `eYe()`）。
> - `src/content/dynamic-{queue,rescan}.ts` 补 `checkSelfUpdate` 并抽出可单测的
>   `createFoldRecord()`（判定顺序对齐原版 `XQe()`）。
> - `src/content/loading.ts` 改为**插在段落容器内部**（锚点 = `resolveInsertAnchor()`，开重复检测）。
> - `src/content/index.ts`：译文插入改用 `resolveInsertAnchor()` + `insertAtAnchor()`；
>   `data-imt-p` 改为**解析期**打标。
>
> **验证**：`npm run check` ⇒ tests **1681 / pass 1681 / fail 0**，lint / format 全绿；
> 真浏览器 Edge 快照口径 `P2-C1` ours **197/197 段、漏译 0/197**（修复前 190/197、漏译 7/197）。
> **教训**：「插在哪」与「插什么」同等重要 —— 插入锚点与容器的关系决定了下一次 MutationObserver
> 事件的 `target` 与 `closest()` 命中范围；原版的自更新闸门是**三重**的，只抄一层等于没有。
>
> 🔴 **最新状态指针（2026-11-24 晚 · v0.0.57 补 F-073：逐段语言判定缺原版 `Tt()` 最终判定链）**：
> 逐段源语言判定（`languageByLocal`）此前只做了「候选数组 + `tNe()` 投票」，
> **没有**原版 `Tt()` 投票之后的全部判定，也没有投票之前的**中文二次加权**。
>
> **根因（原版 v1.34.4 逐字取证，`content_main-entry-auto/mK_2.js:8045-8122`）**：
> - 候选构造：`r = eNe(e.text)` ⇒ `if (!r) return "auto"` ⇒ `i = { ...e, text: r, minLength: 2 }`
>   ⇒ `o = yb("locale-chinese", i)`（`m0(r)`）⇒ `a = [o]` ⇒（未 `ignorePageLang`）`a.push(xr())`
>   ⇒ `s = yb("google-model", i)` ⇒ `s == "auto"` 时 `a.unshift(yb("background", i))`
>   （**送 SW 的是去链接后的 `r`**，SW handler `background-entry-auto/entry.js:17787-17801` 读 `data.text`）
>   ⇒ **`if (a[0]?.startsWith("zh") && o?.startsWith("zh")) a.unshift(o)`（中文二次加权，`o` 计两票）**。
> - 最终判定链：`l = tNe(a, strictCheck||false, r)` ⇒ §1 `l==="auto" && serverDetect` ⇒ 服务端兜底
>   ⇒ §2 `l=="auto" && s!="auto"` ⇒ 返回 `s` ⇒ §3 `l.startsWith("zh") && !o.startsWith("zh")` ⇒ `"auto"`
>   ⇒ §4 `l=="auto"` ⇒ `chineseFirst` 分支 / `!translateService || !rG.includes(...)` ⇒ `"auto"`
>   / 否则返回候选首项（`rG` = `["caiyun","cai"]`，`content_main/yd.js:30`）⇒ 末尾 `return l`。
> - 主链调用点 `content_main-entry-auto/entry.js:24102-24108`（`s2()`）**未传**
>   `strictCheck`/`chineseFirst`/`serverDetect`/`ignorePageLang`/`addJsLangDetect` ⇒ 主链这四项恒「关」。
>
> **我们 v0.0.56 的失配**：① 无中文二次加权（`zh-CN`/`zh-TW` 混排段因平票被打成 `auto`）；
> ② 无中文守卫（`detected` 会停在 `zh-CN`/`zh-TW`）；③ **送 SW 做 CLD 的是原始文本**，
> 而原版送的是 `eNe()` 去链接后的 `r`；④ `settings.translationService` 未透传（`rG` 分支拿不到）。
>
> **修复**：
> - 新增 `src/content/language-final.ts`：`AUTO_FALLBACK_SERVICES`（= `rG`）、
>   `buildTtCandidates()`（复刻中文二次加权）、`decideTtLanguage()`（复刻 §1~§4，纯函数、不碰 chrome）。
> - `src/content/language-detect.ts::detectLocalLanguages()` 走完判定链
>   + 补「去链接后为空 ⇒ auto」早退 + 透传 `translateService`。
> - `src/content/source-language.ts::detectLocalLanguages()` 改送 `stripDetectionLinks()` 后的文本给 SW。
>
> **验证**：`npm run typecheck` 通过；`tests/content/*.test.ts` ⇒ **769 / pass 769 / fail 0**；
> golden 差分 `local===resultRecalc` **519/519 = 100%**、`tnereal102` **102/102**、
> `expectedResult` 518/519 = 99.81% ⇒ 判定链未改变原版已记录的逐段结果。
> **外部通道差异（非行为差异）**：`google-model`（`LanguageDetector`）本机无模型 ⇒ 原版同样恒 `'auto'`；
> `D0()` 服务端兜底依赖原厂服务器 ⇒ 不可实现（链中保留注入点）；`rG` 两个引擎本项目没有
> ⇒ `l == "auto"` 恒 `"auto"`（与原版对其它引擎一致）。
> **教训**：投票函数（`tNe()`）只是整条判定链的**一环**；只看投票结果会漏掉
> 「候选怎么构造」（加权、早退、送给外部检测器的文本）这三处真正的行为差异。
> 详见 ALIGNMENT F-073。

> 🔴 **最新状态指针（2026-11-24 夜 · v0.0.58 修 F-074：引擎语言表用旧版 + 源语言未登记时的兜底口径错位）**：
> ① 我们的 `GOOGLE_LANG_MAP` 只有 **110 条**（v1.34.3 的 `sre`），
> 原版 v1.34.4 的 Google 语言表（`content_main/DP.js:19` 的 `lre`）是 **113 条**
> ⇒ 5 个码（`fil`/`sa`/`sm`/`sq`/`ug`）原版能翻、我们发 `auto`；
> 2 个码（`ti`/`zh-SG`）原版已删、我们还留着 ⇒ 多翻。
> ② **源语言**未登记时的兜底口径两端都错：原版 Google `DP.js:505`
> `let o = e.langMap.get(from) || "auto";` ⇒ 发 `auto`；原版 Bing `I6.js:396`
> `let o = HP.get(from) ?? "";` + `:399` `if (o && o !== "auto") s.searchParams.set("from", o);`
> ⇒ **不写 `from` 参数**；我们此前用**目标语言**口径的 `toGoogleLang()` / `toBingLang()`
> 去管**源**语言（未命中就原样透传）。
>
> **修复**：
> - `src/shared/lang.ts`：`GOOGLE_LANG_MAP` 整体换成 v1.34.4 `lre` 的 113 条；
>   新增**源语言口径**的 `toGoogleSourceLang()`（未登记 ⇒ `'auto'`）与
>   `toBingSourceLang()`（未登记 ⇒ `''`）；`toGoogleLang()` / `toBingLang()` 保持不变
>   （那是目标语言口径，对应原版 `DP.js:506` / `I6.js:397` 的「未登记 ⇒ 原样透传」）。
> - `src/background/services/google.ts` / `bing.ts`：源语言改用新函数；
>   Bing 侧空串 / `auto` ⇒ 不写 `from`。
>
> **验证**：`tests/background/services/protocol.test.ts` 新增 7 条；
> `tests/shared/response-and-lang.test.ts` 新增 2 组 describe（113 条 + 5 增 2 减 + 两个新映射）；
> `npm run check` ⇒ tests **1717 / pass 1717 / fail 0**；`npm run lint`、`npm run format:check` 全绿。
> **教训**：**「源语言」与「目标语言」的兜底口径不同** —— 原版 Google 源语言未登记 ⇒ `auto`，
> 目标语言未登记 ⇒ 原样透传；我们早期用同一个函数管两端 ⇒ 两端都错。
> 语言表要跟版本走：110 条（1.34.3 `sre`）与 113 条（1.34.4 `lre`）差 5 增 2 减，
> 只看「有没有这个语言」发现不了 ⇒ 必须逐条比对数组。
> 详见 ALIGNMENT F-074。
>
> 🔴 **最新状态指针（2026-11-24 深夜 · v0.0.59 对齐 D-019：翻译范围出厂默认值 `translationArea` 改为原版的 `"main"`）**：
> 原版的**默认状态**是 `translationArea = "main"`
> （`recovery-v1.34.4-unpack/wakaru-unpack/content_main/MG.js:71`；
> 出厂 `default_config.content.json` 里没有这个字段 ⇒ 运行时默认值就来自这行），
> popup 的「翻译全部」开关也是同语义（`popup.js:93736-93751`
> `translationArea: he ? "body" : "main"` ⇒ 默认**不勾选**）。
> 我们此前出厂默认是 `"body"` ⇒ 新装用户直接跑整页口径（页头/页脚/导航照译），
> 且 popup 开关默认是勾上的 ⇒ 与原版相反（D-019 一直挂着「未对齐」）。
>
> **修复（只改默认值，两条路径的实现都没动）**：
> - `src/shared/schema/user-settings.ts`：`translationArea` 默认 `'body'` ⇒ `'main'`（+ 证据注释重写）。
> - `src/ui/options/index.ts`：设置页回填的兜底 `'body'` ⇒ `'main'`。
> - `tests/comparison/collect.ts`：**显式带 `area: 'body'`** ⇒ 采集两侧都跑**整页**命令
>   （原版侧发 SW 指令 `translateTheWholePage`，原版 `yH()` @4229848 显式
>   `Kt(Un(),{translationArea:"body"})`）⇒ **矩阵口径不再依赖默认值**，两侧仍可比。
>   `COLLECT_OURS_AREA` 仍可覆盖成其它口径做 A/B 取证。
> - `tests/shared/schema/user-settings-defaults.test.ts`：3 条回归（默认 `'main'` / 显式 `'body'` / 非法值回退）。
>
> **验证**：`npm run check` ⇒ tests **1720 / pass 1720 / fail 0**；
> edge 快照矩阵（`/tmp/dist-f074`）复核 16 组，**逐位与 v0.0.57 跑出的 F-072 结果相同**
> ⇒ 默认值改动对矩阵零影响（因为采集器显式指定了口径）。
> **仍未做**：D-019 的**正文范围收敛**（原版 `Vce()` @2266036 的 Readability 路径）依旧未做 ——
> 我们的 `"main"` = 站点规则 `bodyRule` 容器 + 保留排除项，没有规则时仍是整页。
> **教训**：默认值也是「可观察行为」的一部分；之前为了让采集口径一致而把默认值改成
> `"body"`，代价是**默认状态与原版相反** —— 正确做法是让**采集器显式指定口径**，
> 把默认值还给原版。
>
> 🔴 **最新状态指针（2026-11-24 深夜 · v0.0.60 对齐 D-028 的一半：目标语言下拉按当前服务支持的语言过滤）**：
> 原版目标语言下拉按**当前服务**的语言支持表过滤：
> `kP()`（`popup-entry-auto/popup.js:77652-77663`）→ `W9()`/`EP()`
> （`popup.js:77635-77650`）查**服务类的 `static langMap`**；
> 服务没有语言表（原版 **openai**：`Ky`@`background/entry.js:34033`、
> `Qy`@33862 都没有 `langMap`）⇒ 一律放行；原版出厂 44 个服务**都没有**
> `unsupportedLanguages`、也没有 `type` ⇒ 过滤只依赖 `langMap`。
>
> **本轮改动**：
> - 新增 `src/shared/service-langs.ts`：DeepL 91 键（`entry.js:30089` `ld = new Map(aI)`；
>   原表 93 条里 `ja`/`pl` 各重复一次 ⇒ Map 取先出现者）、Claude / Gemini 116 键
>   （`entry.js:39168` `rD = new Map(gs)`、`entry.js:38863` `eD = new Map(gs)`，
>   `gs` @`background/Ra.js:976`）；Google 113 键、Bing 82 键沿用 `src/shared/lang.ts`。
> - `serviceSupportsLanguage()`（复刻 `W9()`/`EP()`）、
>   `filterTargetLanguagesForService()`（复刻 `kP()`）：当前目标语言不被该服务支持时，
>   原版在首位 `unshift("placeholder")`（`popup.js:77660`），原生 `<select>` 存不了
>   `"placeholder"` ⇒ 改为在首位插入**当前语言码本身**（语义等价：这一项对本服务无效），
>   保证选中值不丢。
> - popup（`populateLanguages()`）与设置页（`fillTargetLanguages()`）都接上；
>   切换服务时重新过滤。
>
> **效果**：bing 服务下目标语言下拉从 127 项收敛到 **81 项**（82 码 langMap 去掉「自动检测」）
> ⇒ **用户不再能选到该服务不支持的语言**（原版同样选不到）。
>
> **验证**：`npm run check` ⇒ tests **1724 / pass 1724 / fail 0**；
> 新增 `tests/shared/service-langs.test.ts`（4 条）；
> `tests/entry/popup-entry.test.ts` 的目标语言断言改为「按服务过滤后的 81 项」。
>
> **⚠️ 仍未对齐**（D-028 剩余部分）：**可搜索的自定义下拉组件**、
> **选中项位置细节**（原版 `aKe()` `options/entry.js:88254`：源语言下拉把选中项**追加到末尾**、
> 目标语言下拉 `strictSupportedLanguages: true` 不追加；源语言为 `auto` 时列表里**不出现** `auto`）。
>
> 🔴 **最新状态指针（2026-11-24 深夜 · v0.0.61 对齐 D-028 的另一半：语言下拉的「最近使用」与排序三步顺序）**：
> 原版语言下拉带「最近使用」且**排序顺序固定三步**：
> ① `vY()`/`Y7e()`（`popup-entry-auto/popup.js:55262`、`options-entry-auto/entry.js:9890`）
> 把新语言**置顶**、去重、截断 10（`auto`/`placeholder` 不动）；
> ② `Z3()`/`ml()`（读）与 `J3()`/`Es()`（写）用原版原样的存储键
> `recentUsedLanguages` / `recentUsedSourceLanguages` / `recentUsedTargetLanguages` /
> `recentUsedInterfaceLanguages`（`options/nn.js:19-23`，popup 与设置页**共用**同一套）；
> ③ `RE()`/`Xl()`（`popup.js:55281`、`options/entry.js:36977`）的顺序 =
> **优先段 → 最近使用段 → 前 12/15 个候选 → 其余按本地化名**。
>
> **本轮改动**：
> - 新增 `src/shared/recent-languages.ts`：`promoteRecentLanguage()`（复刻 `vY()`）、
>   `readRecentLanguages()`（复刻 `Z3()`）、`rememberRecentLanguage()`（复刻 `J3()`），
>   存储键与原版逐字一致。
> - popup：打开时读一次（`Z3(scope)` `popup.js:83612`）、选中语言时写一次
>   （`J3(a[0],"source")` `:83920`；目标语言 `saveRecentLanguage(value,"target")` `:83806`）；
>   设置页同理（`ml("target")` `options/entry.js:36953`、`Es(T,"target")` `:36966`）。
> - **三步顺序改正**（此前是「先在 128 码上排序、再按服务过滤」，与原版相反）：
>   popup 目标下拉 = 按服务过滤（`kP()`）→ 去掉 `auto` → 排序
>   （`priorityLanguages: [界面语言]`、`recentLanguageLimit: 5`，`popup.js:83845-83858` + `:83927-83952`）；
>   设置页目标下拉 = `vl()` 过滤 → `Xl(h, 15, …)` 排序（`headCount` = **15**）→ 排序后去 `auto`
>   （`options/entry.js:36974-36985`）；
>   popup 源下拉 = `priorityLanguages: ["auto","en"]`、最近使用**不限条数**
>   （存储封顶 10）（`zee()` `popup.js:83893-83921`）。
> - 「界面语言」优先段：原版用配置项 `ctx.config.interfaceLanguage`（出厂 `"en"`），
>   我们没有该配置项 ⇒ 取浏览器界面语言并归一到码表（`normalizeLangCode`）——
>   ⚠️ 这是一处**有意偏差**（已登记在 ALIGNMENT D-028）。
>
> **验证**：新增 `tests/shared/recent-languages.test.ts`（8 条）；
> Edge 真浏览器实测（`/tmp/shot-recent2.mjs`）：初始目标下拉 `zh-CN,zh-TW,zh-HK,en,ja,ko`；
> 选 `ja` 后变 `zh-CN,ja,zh-TW,zh-HK,en,ko`（最近使用插在优先段之后）；
> 源语言选 `fr` 后 `auto,en,fr,zh-CN,…`；**重开 popup 仍保持** ⇒ 持久化生效。
> 本轮**只改 popup/options UI + 新 shared 模块，不触碰内容脚本** ⇒ 不需要重跑全量矩阵。
> **教训**：原版的「排序」不是一次性动作，而是**过滤 → 排序 → 截断**的固定流水线；
> 顺序错了，同样的集合也会排出不一样的列表（我们先前就踩了）。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.62 补 F-075：落地原版顶层「按网址生效」配置族 + popup 三态改回原版载体）**：
> 原版把「总是翻译此网站 / 从不翻译此网站」写在**顶层配置**
> `translationUrlPattern.matches/excludeMatches`，设置页「更多进阶设置」里可编辑；
> 我们此前**没有这个字段**，popup 抽屉三态用**自造的独立存储**
> （hostname → always/never/default）⇒ 用户在设置页看不到、也导不出（载体差异，F-064 登记过）。
> 本轮**改回原版载体**，并补齐原版另外两个网址字段。
>
> **两种「不翻译」语义必须分清**（本轮最大的坑）：
> - `excludeMatches` 命中 ⇒ **只关自动翻译，手动照翻**
>   （原版 `mpt()` `content_main/entry.js:111721-111724`）；
> - `userBlockUrls` / `blockUrls` 命中 ⇒ **整页不翻**（手动也挡；
>   原版 `R9e()` `content_main/entry.js:112403` 连页面初始化都不跑）。
>
> **本轮改动**：
> - **schema**（`src/shared/schema/user-settings.ts`）：新增 `translationUrlPattern`
>   （默认 `{matches:[],excludeMatches:[]}`，证据 `content_main/MG.js:71-74`）、
>   `userBlockUrls`（默认 `[]`）、`blockUrls`（**逐条抄原版出厂 57 条**，
>   证据 `recovery-v1.34.4-functions/original-default-config.content.json`）。
> - **新增模块** `src/shared/site-url-pattern.ts`：`isAlwaysTranslateUrl()`（原版 `hk()`/`u1e()`）、
>   `isNeverTranslateUrl()`（原版 `Dot()`）、
>   `applySiteUrlPatternMode()`（原版 `H(he)`：按当前网址剔除 + 追加 hostname）。
> - **内容脚本**：新增「整页不翻」判定（内置 15 条**按 `je.js:495-512` 逐条改正**
>   + `blockUrls` + `userBlockUrls`），init 与 `translatePage()` 两处挡下；
>   自动翻译改为「`isAlwaysTranslateUrl()` ⇒ 自动翻译」，再用 `isNeverTranslateUrl()`
>   关掉自动翻译（**只关自动，手动照翻**）。
> - **popup 三态**改读写顶层配置（`config:get` + `config:set`），原版联动保留。
> - **退役自造载体**：`site-preference:get/set` 消息、独立存储
>   `immersiveTranslateSitePreferences`、`STORAGE_KEYS.sitePreferences`、
>   options 导入导出里的 `sitePreferences` 全部删除。
> - **设置页 UI**：新增 `src/ui/options/url-list-editor.ts`，「更多进阶设置」内补三块
>   （禁用的网站 / 总是翻译的网站 / 从不翻译的网站），互斥语义复刻原版 `br()`/`Wn()`；
>   新增 8 条 i18n 文案（22 语言 × 288 键）。
>
> **验证**：新增 `tests/shared/site-url-pattern.test.ts`（8 条）、
> `tests/entry/content-blocked-url.test.ts`（2 条）、
> `tests/background/site-preference-retired.test.ts`（3 条），改写 popup / content 两个
> site-preference 测试；`npm run check` ⇒ tests **1740 / pass 1740 / fail 0**，
> `verify:config` 136 项逐条比对**未登记 0 项 / 差异 0 项**，lint 与 format 全绿。
> **教训**：① 自造载体 ≠ 对齐原版 —— 载体必须一起对齐，否则用户在设置页根本看不到；
> ② 出厂列表必须**逐条抄** —— 我第一次只抄了 `blockUrls` 前 10 条、内置 15 条还凭印象写错，
> 是 `verify:config` 的逐项比对抓出来的（不是单测抓的）；
> ③ 差一行原版代码就是两种语义（`mpt()` 末行区分「只关自动」与「整页不翻」）。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.63 补 F-076：把原版「按网址生效」的配置族一次取齐 —— 强制源语言 / 覆写翻译模式 / 禁止动态重扫）**：
> F-075（v0.0.62）只取了原版网址族里「最容易想到的三个」顶层字段，
> 剩下三个**有明确运行时消费点**的字段我们一个都没有 ⇒ 本轮补齐。
>
> **本轮新增的三个顶层字段**（`src/shared/schema/user-settings.ts`，各自带原版逐字注释）：
> - `sourceLanguageUrlPattern`（默认 `{}`）：形状 `{ [语言码]: { matches: string[] } }`。
>   原版 `Lr()`（`content_main/mK_2.js:18377-18394`）把各语言的 `matches` 汇总成
>   「模式 → 语言码」映射，取**第一个命中的模式** ⇒ 命中 ⇒ **直接取该语言码**、
>   **不再走页面语言检测**（`content_main/entry.js:110641-110644`）。
> - `translationModeUrlPattern`（默认 `{dualMatches: [], translationMatches: ['https://app.immersivetranslate.*/pdf/']}`）。
>   原版 `See()`（`content_main/mK_2.js:11253-11271`）⇒ **`translationMatches` 优先于 `dualMatches`**，
>   命中 ⇒ **覆写用户设定的模式**（调用点 `content_main/entry.js:110646-110651`）。
> - `mutationBlockUrls`（默认 `['*.larkoffice.com', '*.larksuite.com']`）。
>   原版 `Lr()`（`mK_2.js:18376`）+ 消费点 `content_main/entry.js:24727`、`:24791`
>   ⇒ 命中 ⇒ **不注册 dynamicContainerObserver**（页面此后新增内容不补翻）。
>
> **落点**：
> - 新判定 `src/shared/site-url-pattern.ts`：`resolveSourceLanguageForUrl()`、
>   `resolveTranslationModeForUrl()`（沿用 `matchUrlPattern()` = 原版 `dy()`/`Mt()` 算法）。
> - 内容脚本 `src/content/index.ts`：`effectiveSourceLanguage()`（网址强制 > 用户设置 > auto）、
>   `effectiveTranslationMode()`（渲染 / `applyState` / 状态上报三处统一走它）、
>   `setupDynamicRescan()`（命中 `mutationBlockUrls` ⇒ 直接返回 `null`）。
> - 逐段语言检测 `src/content/source-language.ts`：`detectLocalLanguages()` 新增
>   `forcedSourceLanguage` 参数 ⇒ 网址强制的语言**取代**第三候选。
>
> **验证**：新增 `tests/entry/content-url-source-language.test.ts`（1 条）、
> `tests/entry/content-url-translation-mode.test.ts`（1 条）、
> `tests/entry/content-url-mutation-block.test.ts`（2 条），
> `tests/shared/site-url-pattern.test.ts` 扩 3 条；`npm run check` ⇒ tests
> **1747 / pass 1747 / fail 0**，`verify:config` **139** 项逐条比对**未登记 0 项**，
> lint 与 format 全绿。
> **仍登记为未实现**（本项目无对应子系统，已在 ALIGNMENT F-076 落账）：
> `inputTranslationBlockUrls`（无输入翻译）、`immediateTranslationPattern` +
> `translationStartMode`（原版「加载即翻译」另一条路径）、`defaultAlwaysTranslatedUrls`
> （原版是**配置迁移**不是运行时判定）、`translationModeLanguagePattern` /
> `translationLanguagePairs`、`selectionTranslation.urlPattern` / `aiWriting.urlPattern`
> （无划词翻译 / AI 写作）。
> **教训**：① 同一族配置要**一次取齐** —— 判据应当是「原版有没有运行时消费点」，
> 而不是「这个字段好不好理解」；
> ② 出厂值里**带非空默认**的字段优先 —— `translationModeUrlPattern.translationMatches`
> 出厂就有一条 ⇒ 说明原版默认就在用它 ⇒ 漏实现等于默认行为就不一样；
> ③ 测「不做什么」要有**区分度** —— 本轮「命中 `mutationBlockUrls` ⇒ 不注册观察器」的断言
> 最初**空转**（去掉配置后同样通过），排查后确认是断言时机早于 `translate:start`
> （观察器在翻译时才挂）⇒ 改成「先派发翻译、再断言 observe 记录」，
> 并用「去掉配置 ⇒ 应 observe 到 body」做反向对照，断言才有意义。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.64 补 D-028 收尾：语言选择器改成原版的「可搜索自绘下拉」）**：
> 0.0.60～0.0.63 已把语言下拉的**集合、标签、排序、按服务过滤、最近使用**全部对齐，
> 但**控件形态**仍是原生 `<select>`（128 项一次铺开、无搜索）⇒ 本轮复刻原版组件。
> **新组件** `src/ui/components/language-picker.ts`（无框架原生 TS）：
> - 逐字复刻原版 `Y9()`（`popup-entry-auto/popup.js:83576`）+ `gm()`（`:82972`）：
>   过滤规则 `label.includes(q) || value.includes(q)`；
>   键盘 ArrowUp/Down、Home/End、Enter/Space、Escape；点外部关闭。
> - **两种形态**：popup 源/目标语言 = **底部抽屉**（复刻 `Tr()` `:78256`）；
>   设置页「目标语言」= **锚定下拉**（复刻 `RNe()` `options-entry-auto/entry.js:36945`）。
> - 列表整形按 `Uee()`（`:83548`）/ `aKe()`（`options/entry.js:88254`）：
>   popup 源语言选中项**追加到末尾**、目标语言不追加、源语言列表**不含** `auto`。
> - 「自动检测」标签复刻 `W = q ? `${q} (${t("languages.auto")})` : j`（`:83590`）
>   ⇒ 已知页面语言时显示「英语 (English) (自动检测)」；
>   且**仅在页面语言变化时**重建列表（popup 状态 2s 轮询）。
> - 样式：原版 `base.css` 调色板以 CSS 变量落进 `src/styles/common.css`（亮/暗两套）；
>   抽屉一律用 `select-drawer-*` 作用域，不污染我们自己的「更多」抽屉（`.drawer*`）。
> **顺带修正**：`orderLanguages()` 未去重（原版 `Q$()`/`PE()` 内部用 `Set`）
> ⇒ 设置页目标语言在「当前目标 = 界面语言」时出现**两项重复**；现已去重。
> **验证**：新增 `tests/ui/language-picker.test.ts`（7 条）、`tests/entry/picker-helpers.ts`；
> 改 `tests/entry/popup-entry*.test.ts`、`tests/entry/options-*.test.ts`、
> `tests/e2e/config-ui.test.ts`、`tools/ui-smoke.mjs`；
> `tests/shared/languages.test.ts` 增 1 条（去重语义）；
> `npm run check` ⇒ tests **1756 / pass 1756 / fail 0**；
> headed Edge 真浏览器截图自检（popup 抽屉 + 设置页下拉 + 搜索过滤 + 暗色主题）。
> **有意不复刻**：原版 popup 的 **legacy 布局**（`.legacy-popup-root` 的 `::after`
> 「原文语言/目标语言」文字标签、`height: 55px`）—— 本项目复刻**现代布局**，
> 且 2026-11-17 用户明确要求去掉那两个字。
> **教训**：① 自绘控件**必须自己截图看** —— 门禁全绿也发现不了
> 「面板 `display:none` 没被覆盖」「文字被 `width:0` 吃掉」这类问题；
> ② 组件要把**当前值**暴露成可读属性（`data-lang-value` / `data-lang-items`），
> 否则 e2e 只能靠 DOM 结构猜，原生 `<select>` 的 `options` 语义丢失后测试会跟着失效；
> ③ 复刻原版列表顺序时注意原版**内部用 `Set` 去重**（`Q$()`/`PE()`）——
> 我们漏了这一步，设置页就多出一项重复语言。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.68 F-079：设置页补上原版「译文显示样式」里的「自定义颜色和大小」变量编辑器）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> 设置页分区 `DNe({config})` `options/entry.js:36540`（主题下拉 `PNe` :36782 + 预览 +
> 「自定义颜色和大小」:36654 + 「设置字体」:37778）；
> 变量描述符 `VNe(e)` `options/entry.js:37714`（公共 5 项：textColor / zoom / spacingScale / weight / italics）；
> 各主题额外变量 `m1` `options/de.js:327`（17 个主题）；
> 取值顺序 `options/entry.js:36661`（用户值 → CSS 默认 → 描述符默认）；
> 默认值来源 `oX(e,t)` `options/entry.js:29694-29709`（**读内置 CSS 源码文本** `dn()["inject.css"]`）；
> 字段形态 `Ur(e)` `options/entry.js:32481`；400 ms 防抖保存 :36690 附近；
> 重置 :36725（保留 zoom / spacingScale）；暗色对比度提示 :36684。
> **失配**：我们只有主题下拉 + 预览 + 手填字体名，**没有任何变量编辑器** ⇒
> `config.translationThemePatterns` 用户永远改不了（渲染链路其实早已支持这些变量）。
> **改动**：**新建** `src/shared/theme-variables.ts`（变量表 + `themeVariables()` + `normalizeSpacingScale()`）；
> **新建** `src/shared/theme-css.ts`（CSS 生成/解析下沉为无 DOM 依赖的共享模块 +
> `themeCssDefaultFromText()`）；**新建** `src/shared/default-inject-css.ts`
> （构建期内联的内置样式文本，`scripts/build.mjs` 的 `__DEFAULT_INJECT_CSS__` 现同时注入 content.js 与 options.js）；
> `public/options.html` 新增「自定义颜色和大小」折叠块 + 「恢复为默认颜色」链接；
> `src/ui/options/index.ts` 新增变量字段渲染（color / number / boolean）+ 400 ms 防抖保存 +
> 预览 CSS 注入 + 重置；i18n 新增 13 个自有文案键（共 306 键 / 22 份同步）。
> **回归守卫**：新建 `tests/shared/theme-variables.test.ts`（6 例）、
> `tests/entry/options-theme-variables.test.ts`（4 例）。
> **验证**：`npm run check` 全绿；`npm test` ⇒ tests **1780 / pass 1780 / fail 0**；
> `verify:config` 139 项 0 未登记；`verify:i18n` 22 语言 × 306 键 0 死键。
> **踩坑（已修）**：最初用 `getComputedStyle` 取默认值 ⇒ **自反馈环**（预览 CSS 把用户值写回同名变量，
> 「恢复为默认颜色」清不掉）；原版读 CSS **源码文本** ⇒ 照抄后修复。
> **有意差异**：原版「设置字体」的字体清单与「本机是否安装」的判定已在下一轮（F-080，v0.0.69）
> 按原版补齐。
> **教训**：① **默认值要读「源」而不是读「当前生效值」**——预览 CSS 会写回与默认值同名的变量；
> ② 复刻「构建期内联 CSS 文本」这类机制时**构建脚本也要一起改**（`define` 原先只注入了 content.js）。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.70 F-081：设置页补上原版「预览全部样式」折叠块）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/options-entry-auto/`）：
> 分区结构 `DNe({config})` `options/entry.js:36540`（主题下拉 → 源文示例 → 译文预览 `v()` →
> 「自定义颜色和大小」`y()` → 「设置字体」`qNe()` → 「预览全部样式」`LNe()`）；
> `LNe({selectedTheme, translationThemes, selectDisplay})` `:36733-36772`
> （`<details>` + `summary`「预览全部样式」+ 每主题一行：radio[name=theme] + 主题名 + 预览文本）；
> 预览类名 `ih(e,t,n,r)` `:30289` / `oh(e)` `:30315` / `jb(e)` `:30327`；
> 类名常量 `options/de.js:290-300`；单主题预览 `v()` `:36600`（两层 `<font>`）；
> locale 文案 `previewAllThemes` / `sampleSourceText` / `sampleTargetText`（zh 与 en 下源文/译文互换）。
> **失配**：我们没有「预览全部样式」折叠块；单个主题预览只有一层元素 + 一句硬编码英文，
> 没有源文示例，也不是原版的两层 `<font>` 结构。
> **改动**：`public/options.html` 预览区改成「源文示例 + 译文示例（两层 `<font>`）」
> （示例文本单独放带 `data-i18n` 的子元素，否则 `applyI18n()` 写 `textContent` 会抹掉嵌套结构）+
> 新增「预览全部样式」折叠块（容器带 `imt-state="dual"`，主题样式类才能命中）；
> `src/ui/options/index.ts` 新增 `themeOuterClasses()` / `themeInnerClasses()` /
> `renderAllThemePreviews()` / `syncThemeAllRadios()`；
> `src/styles/common.css` 新增 `.theme-preview-source` / `.theme-all-*`；
> i18n 新增 3 个自有文案键（共 313 键 / 22 份同步）。
> **回归守卫**：新建 `tests/entry/options-theme-all.test.ts`（5 例）；
> 改 `tests/entry/options-new-features.test.ts`（预览类名断言改到两层 `<font>`）。
> **验证**：`npm run check` 全绿；`npm test` ⇒ tests **1800 / pass 1800 / fail 0**；
> 真浏览器（headed Edge）自检：展开「预览全部样式」⇒ 24 行，各主题样式**实际生效**
> （虚线下划线 / 直线下划线 / 虚线边框 / 实线边框 / 模糊 / 透明 / 点状下划线 / 分割线 /
> 高亮 / 马克笔 / 马克笔2 / 引用样式 …），radio 选中态跟随当前主题。
> **待补**：原版 `v()` 在暗色主题下对用户自定义 `textColor` 做对比度提亮
> （`Lb(color, {minContrastRatio: 4.5})`）—— 我们的单主题预览未做这步（已登记在 F-081）。
> **教训**：① **复刻 UI 要连「预览」这种辅助视图一起复刻**——原版把 24 个主题的效果直接
> 铺在设置页里，缺了它用户只能逐个切换主题去试；
> ② 「示例文本」这类**本地化内容**不能硬编码：原版的源文/译文示例在 zh 与 en 下是**互换**的
> （源文永远是另一门语言）⇒ 只能走 i18n。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.69 F-080：设置页补上原版「设置字体」的字体清单下拉）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/` + `~/translator-agent-original-plugin/`）：
> 出厂配置顶层 `translationFonts`（**79 项**）与 `selectTranslationFont`（出厂空串 = 跟随网页字体）；
> 设置页折叠块 `qNe({config})` `options/entry.js:37778`；
> 字体清单组件 `WNe({config, isOpen})` `options/entry.js:37785`
> （只列本机装了的 `jm()`，非空时 `unshift("none")`，懒加载）；
> 字体支持性判定 `jm(e,t)` / `tae(e,t)` `options/entry.js:34000`
> （canvas 2D 分别以 `Arial` 与目标字体渲染样本文字、比对**非零像素**；`Arial` 特判；无 canvas ⇒ false）；
> 组合框 `bw(...)` `options/entry.js:36109`（勾选框 + `Ot` 的 `hideSearch: true` 下拉，或自定义文本输入；
> 勾选初值 = `!values.some(v => v.value === value)`）；
> 不受支持时的提示 `options/entry.js:37802` 附近（**字体仍然生效**）；
> 选项文案回退 `options/entry.js:37828` 附近（`t('font.<name>')` 取不到 ⇒ 用字体名本身）；
> 原版 zh-CN 的 `font.*` 共 31 条（含 `font.none` = 「无」）。
> **失配**：我们只有一个手填字体名的输入框；而且此前把「79 项字体清单」误判成
> 「不搬运的第三方素材」⇒ 它其实只是**系统字体名称**（与语言名、站点规则同性质），
> 应按「配置复刻 = 逐字段对齐」补齐。
> **改动**：**新建** `src/shared/translation-fonts.ts`（79 项清单 + 30 条中文译名 + `fontDisplayName()`）；
> **新建** `src/shared/font-support.ts`（`jm()` / `tae()` 的 canvas 像素比对）；
> `src/shared/schema/user-settings.ts` 新增顶层 `translationFonts` 字段；
> `public/options.html` 把「译文字体」行换成原版折叠块 + 「输入自定义字体」勾选框 + 下拉 / 自定义输入两态；
> `src/ui/options/index.ts` 新增 `buildFontItems()` / `applyFontMode()` / `onFontChanged()` / `setupFontPicker()`；
> `src/ui/components/language-picker.ts` 新增 `hideSearch`（原版 `Ot` 同名选项）；
> `src/styles/common.css` 新增 `.font-combo*`，并给 `.imt-dropdown` 补 `z-index: 35`；
> i18n 新增 4 个自有文案键、移除 3 个随旧输入框下线的键（共 307 键 / 22 份同步）。
> **回归守卫**：新建 `tests/shared/translation-fonts.test.ts`（5 例）、
> `tests/shared/font-support.test.ts`（4 例）、`tests/entry/options-font-picker.test.ts`（5 例）。
> **验证**：`npm run check` 全绿；`npm test` ⇒ tests **1795 / pass 1795 / fail 0**；
> `verify:config` 139 项 0 未登记；`verify:i18n` 22 语言 × 307 键 0 死键；
> `npm run test:ui` ⇒ options 19/19（控件 130）+ popup 12/12；
> 真浏览器（headed Edge）自检：展开「设置字体」⇒ 左侧勾选框 + 右侧**无搜索框**的下拉 ⇒
> 26 项（本机 25 个字体 + 「无」），中文名正确（苹方 / 华文楷体 / 华文宋体 / 冬青黑体 / 兰亭黑 …）。
> **踩坑（已修）**：① 用 `hidden` 属性隐藏搜索框无效（`.imt-search-box { display: flex }`
> 特异性高于 UA 的 `[hidden]`）⇒ 改走行内 `style.display`；
> ② `.imt-dropdown` 不设 z-index 时会被下方行的药丸开关盖住 ⇒ 补 `z-index: 35`。
> **有意差异**：原版「不受支持的字体」弹 toast；我们用设置页状态行提示
> （本项目无 toast 组件）⇒ 文案与「仍然生效」的语义一致，呈现形态不同。
> **仍登记未实现**：原版「预览全部样式」折叠块（`LNe`，`options/entry.js:36786`）。
> **教训**：**「不搬运第三方素材」的判断要落到具体内容上**——79 个系统字体**名称**不是素材，
> 与语言名、站点规则同性质 ⇒ 不能因为「原版有清单」就整块放弃对齐；
> 复刻「本机能力探测」类功能时要连判定算法一起抄（canvas 像素比对，不是 `document.fonts.check`）。
> 🔴 **最新状态指针（2026-11-25 · v0.0.67 F-078：设置页补上原版的「界面语言」——面板语言与目标语言解耦）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> 配置字段 = 顶层 `config.interfaceLanguage`（运行时字段，不在 `original-default-config.json`）；
> 缺省回退 `background/KC.js:1692-1698`（未配置 ⇒ 浏览器界面语言）；
> 设置页控件 `INe({config})` `options/entry.js:36425-36500`
> （`button.select.options-lang-select-trigger` + `.options-language-dropdown`，
> 选项 = `Xl(wv, 3, …, { priorityLanguages: ['en', current], recentLanguageLimit: 5 })`）；
> 22 项列表 `wv` `options/OM.js`；
> 切换机制 `options/entry.js:204076` 附近 `q9e()`（按 `interfaceLanguage` 取词条，
> **与目标语言无关**）；请求头消费 `background/Le.js:565/593/621`。
> **失配**：我们**完全没有**这个设置项（`src/ui/options/index.ts` 还留着「我们没有这个配置项」的注释）；
> `tools/ui-field-diff.mjs` 的字段差分把它列为原版独有项。
> **改动**：`src/shared/schema/user-settings.ts` 新增顶层 `interfaceLanguage`（optional）；
> **新建** `src/shared/interface-languages.ts`（22 项列表 + `interfaceLocaleDir()` + `isInterfaceLanguage()`）；
> `src/ui/i18n.ts` 新增**文案覆盖表**（`loadUiLocale()` / `setUiMessageOverride()`，
> `t()` 先查覆盖表再查 `chrome.i18n.getMessage`，载入失败保留上一次成功的覆盖表）；
> `public/options.html` 在「翻译服务」与「显示模式」之间插入「界面语言」行；
> `src/ui/options/index.ts` + `src/ui/popup/index.ts` 的 `init()` 先
> `applyConfiguredInterfaceLocale()` 再建语言选择器；设置页新增 `interfacePicker`
> （复用 v0.0.64 的 `mountLanguagePicker`）；i18n 新增 2 个自有文案键（共 293 键 / 22 份同步）。
> **回归守卫**：新建 `tests/shared/interface-languages.test.ts`、
> `tests/entry/options-interface-language.test.ts`；`tests/ui/i18n.test.ts` 新增 3 例。
> **验证**：`npm run check` ⇒ tests **1770 / pass 1770 / fail 0**；
> `verify:config` 139 项 0 未登记；`verify:i18n` 293 键 0 死键；
> `verify:parity` C 类「生产零调用」3 → **1**（`openOptionsAt`）；
> `npm run test:ui` ⇒ options 19/19（控件 122）+ popup 12/12；
> 真浏览器（headed Edge + CDP 装载扩展）自检：行位置 ✓、下拉 22 项按原版排序 ✓、
> 选中日语后整页重载且**面板文案切成英文** ✓。
> **有意差异 / 翻译债**：原版原地重渲染、我们整页重载（终态相同）；
> 19 个非中英 locale 的 291 条自有 UI 文案目前落到英文（原版词条按 SPEC 不搬运）⇒ 已登记待办。
> **教训**：① 「界面语言 ≠ 目标语言」是两个独立维度，只按目标语言推导 UI 语言必然缺一维；
> ② UI 缺口用 `tools/ui-field-diff.mjs` 的**字段差分**探测，比逐页比对快得多；
> ③ 自绘控件的「当前值」必须同时写进配置**和**运行时（覆盖表），否则刷新后回退。
> 🔴 **最新状态指针（2026-11-25 · v0.0.66 F-077：纯文本形态的「正则保护」——邮箱 / 标签字面量不再被翻译）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/`）：
> `mee()` `content_main/mK_2.js:10871-10915`（占位符 id 从 **1001** 起、变量值经
> `HV()` `content_main/jV.js:39-41` 转 `&lt;`/`&gt;` 实体、`isOnlyPlaceholder` 判定）、
> 调用点 `content_main/mK_2.js:23910`（**只作用于纯文本形态**）、
> 还原 `RC()` `content_main/mK_2.js:24079`、
> `isOnlyPlaceholder` ⇒ **不发请求** `content_main/mK_2.js:24060`、
> 内置秘密正则 `NC` `content_main/PL_2.js:11-27`（3 条**整串**匹配）。
> **失配**：`generalRule.excludeRegexps`（`src/shared/schema/user-settings.ts:613-619`）
> 声明了但**零消费** ⇒ 正文里的 `user@example.com` 照常发给引擎并被翻译；
> `npm run verify:parity` 把它列进 B 类「本项目零消费」（真缺口 12 个之一）。
> **改动**：新增 `src/shared/safe-regex.ts`（`safeReplaceWithFlags` / `safeTestWithFlags`）；
> `src/content/rich-text.ts` 新增 `applyExcludeRegexps()` + 内置 `DEFAULT_SECRET_REGEXPS`；
> `src/content/index.ts::translateRoundInner` 仅纯文本形态（`!useHtml`）且服务有分隔符时
> 先保护再发请求，返回项新增 `onlyPlaceholder` 并在 `usable` 过滤链**首部**剔除；
> 语言检测仍用**未保护**的原文（原版 `mee()` 在语言检测之后）。
> **出厂正则照抄**（`original-default-config.json`）：
> `["(&lt;\\/?[a-zA-Z0-9]+(?:[^&gt;]*?)&gt;)", "(^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})", "(<canvas>)"]`
> ⇒ 前两条是 **HTML 实体形态**（直觉会写成裸标签正则，那就与原版不等价）。
> **回归守卫**：新建 `tests/content/exclude-text.test.ts`（10 例）+
> `tests/entry/content-exclude-regexps.test.ts`（2 例集成；
> 反向验证：保护分支改 `if (false)` ⇒ 第 ① 例 fail、第 ② 例仍过 ⇒ 守卫有效）。
> **验证**：`npm run check` ⇒ tests **1759 / pass 1759 / fail 0**；
> `verify:config` 139 项 0 未登记；`verify:i18n` 291 键 0 死键；
> `verify:parity` B 类 24 → **23**（真缺口 12 → **11**）。
> **有意差异**：原版 `mee()` 无条件替换；我们加「文本超 10 000 字符不替换」上限
> （避免超长正则在长页面拖慢扫描）；出厂三条正则都很短，正常页面不受影响。
> **教训**：① 「声明了但零消费」的字段要逐个查原版消费点，不能因为「看起来无关」就留在豁免表里；
> ② 复刻要连**形状**一起抄（出厂前两条是实体形态）；
> ③ B 类真缺口要**按「翻译质量类 / 可观察」排序**再动手，别按字段名顺序。
>
> 🔴 **最新状态指针（2026-11-25 · v0.0.65 D-019 第二步：`main` 口径不再收窄扫描根）**：
> **原版逐字证据**（`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js:24784-24827`，`mge()`）：
> 先 `jp(bodyNode)` 建容器，**除非 `bodyIsRoot`（出厂 `false`）仍 `jp(document.body)`**
> ⇒ `bodyNode` / `articleSelector` **不圈定翻译范围**；
> `main` 与 `body` 的差别只在**排除项**（`Si()` `:19069-19152` 清空
> `selectors` / `excludeSelectors` / `excludeSelectorsRegexes`）+ `DQe()` 只在 `main` 执行。
> **实测**（edge 快照 P4-C1，**main 口径两侧对照**，采集器新增
> `COLLECT_OURS_AREA=main` / `COLLECT_ORIGINAL_AREA=main`）：
> 原版 main 译文 **421** 段、body 口径 **424** 段（只差 3 段）⇒ 原版 `main ≈ body`；
> 原版**照译** `#bodyContent` 之外的 `<NAV>`（TOC / 外观设置侧栏 12 段）。
> 我们此前按 `articleSelector` 收窄 ⇒ 官方比较器判定
> **漏译 12/421 (2.9%) > 2.0% 门限**、多译 0/427。
> **改动**：删 `src/content/scanner.ts::findRuleBodyNode()`；
> `src/content/index.ts::resolveScanRoot()` 恒返回 `document.body`。
> **回归守卫**：新建 `tests/entry/content-main-area-scan-root.test.ts`
> （旧代码下实测 fail → 新代码 pass 的双向验证）；
> 改写 `tests/content/scanner.test.ts` / `tests/content/scanner-branches.test.ts`。
> **复测**：main 口径 P4-C1 ⇒ **漏译 0/421 (0.0%) · 多译 0/425 · 落点 0/420 · 回声 0** ✅
> （此前 2.9% 超门限）。
> **澄清旧疑点**：原版 body 口径**确实排除** `.mw-editsection`（body 口径原版段落里有
> `"Etymology[edit]"` 这类合并段）⇒ 与 `Si()` 的 body 分支清空 `excludeSelectors`
> **不矛盾**：维基站点规则的裸键 `excludeSelectors`（6 条）**替换**了 general 的
> `["[default-translate]"]`（原版 `Fr()` `content_main/MG.js:672`；裸键 = 替换）
> ⇒ `[default-translate]` 合并后不存在 ⇒ `DQe()` 给 `nav` 打的
> `default-translate="no"` **无排除效果** ⇒ 原版照译 `<nav>` ✓。
> **仍未做**：原版 `uqe()` / `dqe()` 的 Readability 正文识别（`bodyNode` 的**来源**）——
> 但它**只影响 AI 术语上下文与容器构建顺序**，不再影响翻译范围。
> **验证**：`npm run check` ⇒ tests **1747 / pass 1747 / fail 0**；
> `verify:config` 139 项 0 未登记；`verify:i18n` 291 键 0 死键；
> `npm run test:ui` ⇒ options 19/19 + popup 12/12；
> e2e **31/31**；`npm run lint` / `format:check` 全绿。
> **教训**：① 「原版 main ≈ body」这件事**只有把两侧都切到 main 口径实测**才看得出来 ——
> 之前一直在 body 口径对比，main 的行为差异被默认值掩盖；
> ② 自写 diff 脚本（按 sourceText 匹配）会给出**错误差集**（miss 29 / extra 35），
> **必须用官方比较器** `tests/comparison/compare.ts`（missed 12 / extra 0）；
> ③ 删代码前先确认「这条逻辑是不是原版行为」—— `findRuleBodyNode()` 实现了
> 与原版相悖的「收窄扫描根」，它活了很久是因为**从没在 main 口径下被测过**。
>
> 🔴 **最新状态指针（2026-11-25 晚 · v0.0.71 补 F-082 长段落自动换行 + F-083 `<br>` 是段落边界）**：
> **F-082（设置页缺原版「开启长段落自动换行」+ 内容脚本不消费 `generalRule.lineBreakMaxTextCount`）**：
> 原版 `WBe()` `options/entry.js:48175-48209`（开关：开 = 280 / 关 = 0）
> + **`QBe()` `:48211-48249`（条件数字框：只在开关打开时出现，可改具体值）**
> + 内容脚本 `Ice()` `content_main/entry.js:17097-17125`（`<br data-imt-split-line="1">`
> 与 `<hr data-imt-split-divider="1">`）+ 切分算法 `Of()` `content_main/jV.js:694-1046`
> + 内置缩写表 `fMe` `content_main/nx.js:15-21`。
> **实施**：新增 `src/content/long-break.ts`（`Of()`/`Ice()` 逐字复刻）、
> `src/content/own-nodes.ts`（等价原版 `immersive` 属性的 `WeakSet`）、
> `src/content/scanner.ts` 接 `lineBreakMaxTextCount` / `customAbbreviations`、
> `src/content/dom-insert.ts` 接 `KWe()`、设置页开关 + 条件数字框。
> 出厂 `lineBreakMaxTextCount = 0` ⇒ **默认行为零变化**。
>
> **F-083（`<br>` 不是段落边界）—— 本轮最重要的发现**：
> 原版 `al()` `content_main/mK_2.js:10728-10762` 把 **`br` / `input` 显式判为块级**
> ⇒ 主循环 `entry.js:17292-17296` 遇块级元素即 `v(G)` **落段**
> ⇒ `<p>Hello<br>world</p>` 在原版是 **2 段 / 2 次翻译 / 2 个译文元素**。
> 我们此前按「同一范围内聚成一段」把两边文本并成一段（"Helloworld"）⇒ 段落数 / 落点 /
> 发给引擎的文本全不同。**已修**（扫描器元素分支：`<br>` ⇒ 关闭当前打开的段落）。
>
> **验证（真浏览器双侧对照，新工具 `tools/probe-br-split.mjs`）**：
> Edge headless + 原版 v1.34.4 vs 本项目 `dist`，同一张夹具页、`lineBreakMaxTextCount=20`：
> **源 DOM 结构、`<br>`/`<hr>` 位置、译文元素个数与文案逐项一致**
> （4 段 ⇒ 4 个译文元素：「这是第一句话。/ 第二句话接着说！/ 第三个？/ 还有第四个。」）；
> 唯一差异 = 原版自带的登录弹窗 `DIV`（原版自有 UI，非译文）。
> `npm run check` 全绿 ⇒ **1823 / pass 1823 / fail 0**。
>
> **教训**：**「原版把 `<br>` 当块级」这类判据必须回到 `al()` 看，不能靠直觉**
> —— 本项目的段落模型是「按 scope 聚合」，与原版的「全局 flatNodes + 遇块级落段」
> 长得像但不等价；差异只在 `<br>` 这种**无子节点的块级元素**上暴露出来。
> 另外：**别用「同一段文字被并成一段」当无害**——它直接决定请求条数与落点。

> 🔴 **历史状态指针（2026-11-22 晚 · v0.0.48 收口：服务默认值全对齐 + 快照矩阵重采 16/16 全绿）**：
> **v0.0.44～v0.0.48 的全部改动已用快照口径（`--snapshot`，冻结 DOM）重采矩阵：
> edge 16/16 全 ✅**（漏译 0.0～0.5%、多译 0.0～1.6%、落点全 0.0%），
> 且 32 个结果文件 `capturedAt` **同为 2026-11-22**（同源，可计入达标分母）
> ⇒ **32/32 验收基线保持** ⇒ 标记协议 / 隐藏元素重处理 / 分语言提示词 /
> 各服务默认值 四项改动**对矩阵零回归**。
>
> **本轮补齐的「各服务默认值」**（原版逐类扫描，见 ALIGNMENT F-061）：
> 基类 1800/50、**AI 基类 1200/1**、**google 类 1200/25**（服务配置把段数覆盖成 50）、
> bing/deepl 1800、claude 2000、gemini 3000 ⇒ **本项目 6 类服务的有效值已与原版逐项一致**。
> ⚠️ 顺带查清一个隐藏口径：**AI 服务在 recommended 模式下会覆盖服务级的
> `maxTextLengthPerRequest`**，裸配置会落到原版兜底 `itemsPerRequest ?? 16`
> ⇒ **16 段 × 200 = 3200 字符**（正是 v0.0.38 记录的 MiniMax 单请求 hang 配置）；
> 生产路径始终先 `applyAiCommonSettings()`（默认 8）⇒ 1600 字符 ✓。
>
> ⚠️ **口径澄清（下一轮别再踩）**：验收门禁是**快照口径**（`--snapshot`）。
> 本轮先跑的**实时页面**口径出现 3 组 ❌（P3-C2 / P4-C3 / P4-C4，均带工具自己的
> 「页面 DOM 不对称」告警）；查证**不是本次改动的回归**（用 v0.0.43 前的旧构建
> 在 MDN 上复测，页脚同样「首屏 0 段 / 滚到底 23 段」）⇒ 实时口径结果**不计入分母**。
>
> 🔴 **历史状态指针（2026-11-22 · 原版 vs 新版 · 同一真实 MiniMax 的 A/B 已打通）**：
> HANDOFF 一直缺的「让原版也用上用户的 MiniMax」这一环**已补上**：
> `tools/ab-original-vs-ours-minimax.mjs` —— 拦截原版拉取出厂配置的请求
> （`config.immersivetranslate.com/default_config.json`）并改写
> `translationServices.deepseek.apiUrl` / `APIKEY` / `model`，
> 再用原版自己的消息 `setUserConfig`（信封 `{to,from,payload:{method,data}}`）
> 选中该服务 ⇒ **原版真的在用用户的 MiniMax**。
>
> **同页双侧 · 同一真实 MiniMax 的实测结果**：
>
> | 项 | 原版 | 新版（v0.0.46） |
> | -- | ---- | -------------- |
> | AI 请求协议 | `[[pN]]` 标记 + `[[source_end]]` | **同** ✓（线上抓包逐字一致） |
> | 用户提示词 | 「翻译为简体中文：」 | **同** ✓（v0.0.46 补齐 `langOverrides`） |
> | 首屏译文 | 15 段 | 15 段 |
> | **滚后译文** | 22 段（增量 7） | **30 段（增量 15）** ✅ |
> | 圈圈峰值 | 15 | 14 |
>
> ⇒ **线上铁证**：原版确实用 `[[pN]]` 标记协议（v0.0.44 修复的最终依据），
> 且按语言对换提示词（v0.0.46 修复的最后一个请求体差异）。
> ⇒ 用户两个主诉（部分段落没译文 / 滚动不翻译）均已在真实 key + 真实页面上验证修复。
>
> 🔴 **历史状态指针（2026-11-21 晚 · v0.0.45 修掉「滚到新视口不翻译」的真因）**：
> **两个用户主诉都已在真实页面 fixture 上复现并定位，两个都已修**（v0.0.44 / v0.0.45）：
>
> **① v0.0.44：AI 多段请求协议**（`[[pN]]` 标记协议 + 按 id 回填）。
> 上一条指针的头号怀疑（"原版段落门槛更宽、翻的段更多"）**已被双侧 A/B 证伪**：
> 同一真实 HTML fixture + 同一个 Google 引擎，原版 15 段 / 新版 15 段（请求体段落集合
> 也一致）⇒ 段落选择不是问题，差异只在 **AI 引擎路径**。
> 原版 v1.34.4 的 AI **批量**路径用**逐项编号的 `[[pN]]` 标记协议**并**按 id 回填**
> （`Bz()` @840414 / `Sh()` @840650 / `Uz()` @841900 / `jz()` @841988 /
> `_translate()` @1364684）；本项目此前是 `%%` 拼接 + **按下标**回填 ⇒
> MiniMax 这类模型丢分隔符 / 合并输出 ⇒ 译文条数 < 请求条数 ⇒ 批次尾部段落
> 拿到空串 ⇒ 不渲染 ⇒ 「只有一部分段落被翻译」。
> 修复：新增 `src/background/services/ai-batch-protocol.ts`（逐字复刻原版协议纯函数）；
> AI / Gemini 服务改用标记协议（多条）+ 纯文本协议（单条），响应**按 id 回填**，
> 缺失 id 走「合成一批重发」的恢复（原版 `recoveryPolicy`）；提示词口径按原版改为
> `aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`（原版 options 同名字段即这两个键），
> 三段提示词**逐字**入库；options 的「系统提示词 / 用户提示词」改为读写 `aiBatch.*`。
> **红→绿验证**：同一个「会合并输出的模型」下 —— 修复前只译出 **5 段**、修复后 **17 段**。
>
> **② v0.0.45：滚动渐显页面「滚到新视口不翻译 / 无圈圈」。**
> 真机现象本轮**在真实 fixture 上复现了**：滚动 iframe 内部后，
> **原版 +7 段译文、本项目 +0 段**。
> 真因：fixture 用 `.reveal { opacity: 0 }` + 进视口加 `.in` 做滚动渐显 ⇒
> 扫描期这些区块被判「隐藏」⇒ **整棵子树被跳过 ⇒ 之后永远不会被翻译**。
> 原版的补法（`content_main.js` 逐字取证）：`onIgnoreElement`（@2312480）登记隐藏
> 元素 + `GQe()`（ResizeObserver）+ `qQe()`（style/class 属性观察）+ `bge()`
> （@2372000）「不再隐藏 ⇒ 重新处理」（`jp()`）—— 本项目此前**完全缺失**。
> 修复：新增 `src/content/ignored-elements.ts`（逐字复刻上述观察器），
> `scanner.ts` 加 `onIgnoreElement` 回调，`index.ts` 登记并在变可见时**重新扫描翻译**。
> ⚠️ 两个实测坑（别再踩）：
> ① 判据**不能**用 `opacity === "0"`（加类名那一刻 CSS 过渡还没开始）⇒
> 「class/style 变化后」改用宽松判据（只看 display 与 rect）；
> ② **不能**改成「只跳过隐藏元素自身、继续走子元素」⇒ 会把维基下拉菜单里的
> 「Donate / Create account」收进来 ⇒ 多译（原版不译）。
> 验证：workbuddy fixture 滚动后 15→29~43 段（增量翻译生效）；
> gpe.wikipedia 总译文 63（原版 64）且 `.vector-dropdown-content` 内译文 **0** ⇒ 无多译。
>
> 🔴 **历史状态指针（2026-11-21 晚 · v0.0.44 修掉「只有一部分段落被翻译」的真因）**：
> **上一条指针的头号怀疑（"原版段落门槛更宽、翻的段更多"）已被双侧 A/B 证伪**，
> 真因在 **AI 响应的回填方式**，已在 v0.0.44 修复（详见下）。
>
> **① 证伪「段落门槛」假设（真实页面 + 双侧同引擎 A/B）**：
> 用用户真实页面 HTML（curl 静态页 55KB，免登录）+ 跨域 sandbox iframe fixture，
> 两侧**同一个 Google 免费引擎**跑同一页：
> **原版 15 段 / 新版 15 段**（请求体段落集合也一致，新版还多 2 段父页导航）。
> ⇒ 段落选择不是问题，差异只在 **AI 引擎路径**。
> 工具：`tools/ab-paragraph-count.mjs`、`tools/ab-request-paragraphs.mjs`（可复跑）。
>
> **② 真因（按原版源码取证）**：原版 v1.34.4 的 AI **批量**路径用**逐项编号的
> `[[pN]]` 标记协议**并**按 id 回填**：
> `Bz()` @840414（构造 `[[p0]]…[[source_end]]`）、`Sh()` @840650（选协议）、
> `Uz()` @841900 / `jz()` @841988（按 id 解析）、`_translate()` @1364684（选提示词）。
> 本项目此前是 **`%%` 拼接 + 按下标回填** ⇒ MiniMax 这类模型丢分隔符 / 合并输出
> ⇒ 译文条数 < 请求条数 ⇒ **批次尾部段落拿到空串 ⇒ 不渲染**
> ⇒ 页面上就是「原版每个段落都有圈圈、全部翻译；新版只有一部分段落翻译」。
>
> **③ 修复（v0.0.44）**：新增 `src/background/services/ai-batch-protocol.ts`
> （逐字复刻原版协议纯函数）；AI / Gemini 服务改用标记协议（多条）+ 纯文本协议（单条）；
> 响应**按 id 回填**；缺失 id 走「合成一批重发」的恢复（原版 `recoveryPolicy`）；
> 提示词口径按原版改为 `aiBatch.taskSystemPrompt` / `aiBatch.userPrompt`
> （原版 options 同名字段即这两个键），三段提示词**逐字**入库；
> options 的「系统提示词 / 用户提示词」改为读写 `aiBatch.*`。
>
> **④ 红→绿验证（真浏览器 + 真扩展 + 真实页面 fixture + 本地 mock 模型）**：
> 同一个「会合并输出的模型」下 —— **修复前只译出 4 段、修复后译出 17 段**
> （= 全部入队段落）。工具：`tools/verify-ai-marker-protocol.mjs`
> （`--side=old --ext=/tmp/legacy-repo/dist` 可跑旧版对照）。
>
> **⑤ 仍未闭合**：滚动到新视口「等 20s 没圈圈没译文」的真机现象**未复现**
> （复现里增量链路正常：observer→enqueue→FLUSH→渲染都工作）。本轮修的是
> **AI 响应回填**（能解释「部分段落没译文」），滚动观感问题仍需用户在真机确认。
> ⚠️ 用户若仍反馈「部分段落没译文」，请先用 `tools/verify-ai-marker-protocol.mjs`
> 确认标记协议生效（mock 日志里应有 `[[pN]]`），再看别的环节。
>
> 🔴 **历史状态指针（2026-11-21 · 增量滚动翻译定位结论 + 未闭合感知问题）**：
> 用户 v0.0.43 真机反馈：可见视口能翻译了（iframe 修复生效），但「滚到新视口等 20 秒
> 没圈圈没译文，按钮仍显示原文」。用用户真实页面 HTML（curl
> `workbuddy-space-static.codebuddy.work/.../index.html` 55KB 免登录可直接下）+ sandbox +
> 跨域 fixture + chrome-devtools 装诊断版扩展 + `data-incr-diag` 事件日志，全自动复现定位：
> - observer 工作正常：首屏 `io-callback entries=47 hit=25` → 25 段入队 → FLUSH round=25；
>   滚动后 `io-callback entries=16 hit=3 scrollY=7620` → 3 段入队 → FLUSH round=3。
> - 正式版基线（真实 HTML）：首屏 wraps=14，滚到底 wraps 14→19→（继续增长），loads>0。
> ⇒ **增量滚动翻译代码本身正常**（observer 触发、enqueue、FLUSH、渲染全链路都工作），
> 只是慢（MiniMax 每批 3-5s，新批次排队）+ scanner 门槛过滤大量 `<p>`（129 个 `<p>`
> 只扫出 47 段，最终翻 ~26 段，原版亦有类似门槛）。真机「完全没反应」未能在复现中重现，
> 疑为逐批延迟/个别批次失败的网络抖动，非逻辑缺陷。
> ⚠️ 诊断版一次 wraps=0 是服务配置 id 写成 `'d svc'`（带空格）导致，非诊断代码 bug。
> **下一步**：若要改善滚动等待感，方向是对比原版对同一真实 HTML 的段落门槛
> （scanner minTextCount / $d()），看原版为何翻更多段；可装原版扩展跑同 fixture 数译文段数。
> 不要盲目把 iframe 改成一次性全翻（用户明确拒绝，浪费 token、偏离原版增量）。
> 现状：工作区干净，仍 v0.0.43，未改代码。诊断代码已全部移除。key 在 mm.env（权限600）。
>
> 🔴 **历史状态指针（2026-11-20 · v0.0.43 修复跨域 iframe 内段落不翻译）**：
> v0.0.42 修了同源 iframe（instanceof 陷阱），但用户 workbuddy 页正文在**跨域** iframe
> （workbuddy-space-static.codebuddy.work），仍无圈圈无译文。chrome-devtools + 跨域 fixture
> （顶层 127.0.0.1:9877 / iframe localhost:9878）真机复现：跨域 iframe 的 frameElement=null
> ⇒ 尺寸 0 ⇒ 仍被跳过。原版 content_guard.js 对跨域不跳过（走 postMessage 协商确认可见注入）。
> 修复：FrameGuardContext 加 sizeKnown，跨域尺寸未知时 shouldSkipInvisibleFrame 放行。
> 真机验证：跨域 iframe wraps 0→6。sizeKnown=false 的用例已加测试。门禁全绿。
> 验证手法：chrome-devtools evaluate_script + chrome.scripting.executeScript(allFrames)
> 读每个 frame 的 wraps/loads（跨域 contentDocument 从父页读不到，须注入到 frame）。
> 版本 0.0.42→0.0.43。
>
> 🔴 **历史状态指针（2026-11-20 · v0.0.42 修复 iframe 内段落不翻译）**：
> 用户三语页（workbuddy 分享页）正文在 iframe，新版 iframe 整块无圈圈无译文。
> 用 chrome-devtools 装扩展 + 本地 iframe fixture 真机复现 + DOM 诊断锁定：
> `content-guard.ts` 的 `frame instanceof HTMLIFrameElement` 在 isolated world 恒 false
> ⇒ 尺寸 0 ⇒ 可见 iframe 被误判隐藏 ⇒ 整个 iframe 跳过翻译（dbgStarted 有、dbgGuard 无
> 为铁证）。修复：`readIframeSize()` 用 nodeType/tagName 判定。真机：wraps 0→5。
> ⚠️ 验证方法教训：此前用 Alt+W 做"真机验证"是错的（Alt+W 是原版快捷键，
> 新插件是 Alt+Shift+T/W），看到的"成功"全是原版翻译 ⇒ 张冠李戴。正确自主验证：
> chrome-devtools start --categoryExtensions → install_extension dist → new_page fixture
> → SW evaluate 发 translate:start → 读 DOM。门禁全绿。版本 0.0.41→0.0.42。
>
> 🔴 **历史状态指针（2026-11-20 · v0.0.41 修复多语页面整页拒绝翻译）**：
> 用户中/英/阿三语页（workbuddy 分享页）实测 + 借出真浏览器复现确认：原版「原文语言」
> 取值不影响翻译，新版因 `usable` 逐段 `detected==to` 过滤导致整页无译文（标题翻了、
> 正文 wraps=0）。修复：去掉逐段同语言提前过滤，全部发引擎，由「译文==原文不渲染」兜底。
> 三语 fixture 验证英/阿段全译成中文、中文段不渲染；单语中文页行为不变。测试
> `multilingual-translate.test.ts`。门禁全绿。版本 0.0.40→0.0.41。
>
> 🔴 **（历史）未闭合 BUG（2026-11-20 · 用户报告「同一列表部分段落无圈圈/无译文」）**：
> 用户确切场景 `https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2`（Chrome+Edge 一致、
> 都用 MiniMax、速度已对齐）。对比图证实：原版每个 reference 列表项都有圈圈，新版
> cite_note-3 / cite_note-4 无圈圈无译文，1/2/5 正常。用户的 `querySelector` 在 cite_note-3
> 返回 null；`JSON.stringify(所有loading的{id,parent,near})` 显示 near 只有 0/1/4（=引用1/2/5），
> 引用3/4 的 loading id 完全缺失 ⇒ **这两段从没进翻译流程**。
> **根因链（已用真实 key + 扩展 SW 实测确认）**：
> - `chrome.i18n.detectLanguage` 对 cite3 短引文返回 `no`（挪威语）、cite4 返回 `af`（南非荷兰语），
>   其他段落返回 en。原版 CLD 也返回 no/af（已 A/B 原版确认），差异在投票第三候选。
> - 逐段投票 `tNe([cld, 中文检测, pageLang], false, clean)`：`singleCandidate && len>20` 时返回
>   冷门码。用 node 复刻确认：`pageLang=auto` → cite3 得 `no`、cite4 得 `af`；
>   `pageLang=en` → 得 `auto`（正常）。⇒ **pageLang 是否=en 决定这两段能否翻译**。
> - `detectPageLanguage` 对 gpe 页的 bodyLang（#content 文本 5071 字）实测=en，`We('gpe')=auto`，
>   权重 html/body/tab 各 1 ⇒ 应返回 en。我的 headless 插桩实测 pageLang=en、cite3/4 from=auto
>   ⇒ **我的环境正常、复现不出**（这就是先前多轮误判的根源）。
> - 用户环境异常极可能是 `resolvePageLevelLanguage` 的**缓存 bug**（index.ts line 1431-1451）：
>   缓存 key 只有 `state.ruleIds.join('|')`，不含页面 URL/语言；translateTitle(line1566) 首次调用
>   可能在 ruleIds 未就绪/复用旧缓存时算出非 en 的 pageLang 并缓存 ⇒ 逐段检测保留 no/af。
> **待办**：① 等用户用一个「多国语言页面」验证自动检测行为（担心无脑 auto→en 会误译多语页）；
> ② 根治方向：让逐段冷门 CLD 码在页面主语言明确时被中和（补 google-model 等价的第二意见，
>    或修复 pageLang 缓存），不能简单把 sourceLanguage=auto 固定成 en。③ 修复后加测试、bump patch。
> 现状：工作区干净，仍 v0.0.40，未提交任何改动。key 在临时 mm.env（权限600）。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.40 撤销 batch 16→8，修复翻译卡死）**：
> 用户升级 v0.0.39 后反馈「一闪而过、没翻译、按钮翻转」，给出确切场景
> **gpe.wikipedia + MiniMax-M3.1-Flash**（让用户记住，勿再问 URL）。
> 真浏览器对照实验：batch=16 → 请求体 ~3200 字符、MiniMax 偶发单请求 hang
> （101s 超时）、11 发/10 完成、整页被 background `Promise.all` 拖死；
> batch=8 → 18~19 发全完成、108 段全部译出（连续复测稳定）。
> v0.0.38 的 8→16 是误据 `iZ()` 兜底 `?? 16`，原版出厂就是 `itemsPerRequest=8`。
> 修复：出厂每批恢复 8（schema/options/注释全更正），保留 v0.0.39 的 flush 圈圈修复
> （对照证明卡死与 flush 无关）。测试 `ai-batch-size-8.test.ts` 替换旧 16 测试。
> 圈圈「视口内少部分没显示」经真实维基页反复测 `hiddenInView=0`：视口内应翻段落
> 100% 有圈圈，没圈圈的是 nav 目录项（原版排除 nav，正确行为）。门禁全绿。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.39 修复「圈圈开头闪一下就没了」· flush 等翻译结束）**：
> 用户加载 v0.0.38 后确认页面闪烁但圈圈太快看不到。真实 key 真浏览器探针复现：
> 圈圈 518ms 出现、**~1.3s 全清**，而请求跑到 2.4~8.5s、译文 3.3~4.4s 才渲染。
> 根因：`flush()` 重入分支直接 `return` ⇒ `translatePage()` 的 `await flush()`
> 没等翻译就返回 ⇒ 紧随的 `clearAllLoading()` 在请求在飞时清空圈圈。原版用
> `Promise.allSettled` 等所有批次。修复：`activeFlush` 保存正在执行的轮次，
> 重入时 `await activeFlush`。真浏览器复测圈圈 521ms→5633ms 持续覆盖整个翻译，
> 截图可见；新增 e2e `loading-persistence.test.ts`（1200ms 延迟 mock）。
> 单测/e2e/ui/lint/build/check 全绿。
> API key 已由用户提供并放在会话临时环境变量文件（权限600、不进仓库、不打印），
> 端点 `api.minimaxi.com/v1`、模型 `MiniMax-M3.1-Flash`。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.38 修复单模型下仍慢 50% · 每批条数 8→16 对齐原版自建服务）**：
> 用户删掉多余模型后单 `MiniMax-M3.1-Flash` 仍 20s vs 35s（慢 50%）、且看不到圈圈。
> 按铁律 #0 读原版定位真正批大小差异：options `entry.js:1159878` 证实**自建 AI 服务
> 是最小配置 `{type,extends,group,name}`，无 `aiBatch`** ⇒ background `iZ()`
> （entry.js:781900）/ content `iBe()`（mK_2.js:562018）走 `itemsPerRequest ?? 16`
> ⇒ 原版自建服务**每批 16 段、单请求 16×200=3200 字符**（entry.js:787110）。
> `default_config.json` 的 8 只针对内置 ai 服务，v0.0.33 误当全局默认。
> 本项目一律 8 ⇒ 请求数翻倍（25 vs ~13）⇒ 慢 50%，与实测 1.75× 吻合。
> 修复：出厂默认 8→16（schema 两处 + options 表单兜底）+ 补 `maxTextLength = 批段数×200`。
> 回归 `ai-batch-size-16.test.ts`（16 段由 2 批变 1 批）、单测1539/e2e30/ui19+12/build 全绿。
> 圈圈问题：真浏览器探针确认 spinner DOM/CSS/动画均正常生成可见（`data-immersive-translate-loading-id`
> + `rgba(0,0,0,0.376)` 边框 + 0.6s 动画），本机无法复现用户「看不到」，保持观察。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.37 修复「看不到转圈圈」spinner CSS 对齐原版）**：
> 用户反馈慢+看不到圈圈。真实 key（`api.minimaxi.com` + `MiniMax-M3.1-Flash`）实测：
> 并发正常（25 请求 65ms 发出）、无 429；用户查明慢是配了两个模型自动选了慢的
> M3.1，删除后正常——非代码问题。「看不到圈圈」按铁律 #0 读原版
> `content_main/T.js:5017-5045`：spinner **固定深色边框 rgba(0,0,0,0.375)，无 dark
> 变白分支**；本项目自作主张加了 prefers-color-scheme:dark 变白分支 ⇒ 系统深色+
> 白底网页时全白隐形。已逐字照抄原版删除该分支（及原版没有的 reduced-motion），
> 动画名/时长对齐 `immersive-translate-loading-animation 0.6s`。真浏览器 darkScheme=true
> 验证边框变 `rgba(0,0,0,0.376)`、圈圈可见。单测1534/e2e30/ui12+smoke/lint/build 全绿。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.36 并发上限对齐原版200）**：
> 用户给确切场景 gpe.wikipedia + MiniMax 仍慢一个数量级。按新增最高铁律 #0
> 「每个问题都从原插件找答案」读原版 getConcurrencyLimit()（entry.js:26679）：
> 默认并发 **200**（AI 服务都未配 ⇒ 200，google/bing=50）。本项目 content/background
> 自作主张用「保守6」⇒ 25批5轮串行。改为对齐原版：content=200、background 未配用200。
> 真浏览器验证并发峰值25、耗时理论5s→1.25s（4倍）。CLAUDE.md 写死铁律 #0。
> 单测1534/1534、e2e30/30、ui19+12 全绿。
>
> 🔴 **历史状态指针（2026-11-19 · v0.0.35 content 侧批次并发）**：
> 逐层取证发现真正瓶颈在 **content 侧**：v0.0.34 只改了 background 并发，但 content
> `for await batch` 串行、一次只发一批 ⇒ background 并发无效（用户「圈圈少/慢」根因）。
> 改为 content 侧 mapWithConcurrency(batches,6) 并发发批，partAccumulator 按 index 落位。
> 真浏览器验证并发峰值2、译文/顺序正常；单测1534/e2e30/ui19+12 全绿。
> （排障：探针残留 Edge 进程致浏览器启动失败，清理后恢复，非代码问题。）
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.34 清除缓存 + 并发提速）**：
> 用户实测两处：① Popup More 抽屉缺清除缓存（原版有「翻译缓存(N)清除缓存」）⇒
> 加 cache:size/cache:clear 协议 + UI；② 翻译奇慢，原版很多圈圈转、新插件没有 ⇒
> 真根因是原版 lZ() 用 Promise.allSettled **并发**、本项目 for-await **串行**。
> 改为 mapWithConcurrency 并发（上限取 concurrencyLimit/默认6）+ 按 batch index 归位。
> 真浏览器验证并发峰值2、圈圈峰值10、译文顺序正确。单测1533/e2e30/ui19+12 全绿。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.33 配置默认值全面对齐原插件）**：
> 用户要求「所有配置默认值改为与原插件一致，别再折腾」。全面默认值审计后修两项真正
> 让新插件比原版差的：① aiBatch.mode 默认 recommended（原版 SDK Ic=pn??recommended，
> 原插件截图即增强模式；本项目此前 custom 每批4段慢2×）⇒ schema/UI/base 全改 recommended；
> ② ignoreResRegexs 默认原版13条拒答正则（此前空数组+死代码，拒答被当译文）。
> 有意差异保留（分析后不违反铁律#8）：translationArea=body（采集对齐D-019）、快捷键改键、
> limit/interval（限流器死代码无实际影响）。真浏览器确认 UI 默认增强与原版一致。
> 单测1533/1533、e2e 30/30、ui 19+12 全绿。v0.0.32 切批修复保留。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.32 修复 AI 增强模式不生效/MiniMax 奇慢）**：
> 用户实测 MiniMax 奇慢、原版正常。根因：用户选「增强(recommended,16段/批)」后，
> config:get 和 translate:with-service 都用未合并 aiBatch 的 config 算切批（固定 4 段）
> ⇒ 16 段被二次切成 4 个串行请求。修复两处都用合并后的配置算批限额 ⇒ 16 段 1 请求。
> 按 CLAUDE.md 铁律 #8（效率不得低于原版、规格错了改规格）刷新 DESIGN §4.5.3。
> 主题竖线：按用户纠正回退画蛇添足改动，当前对齐原版（竖线仅分隔原文/译文，仅译文不需要）。
> 单测 1533/1533、e2e 30/30、ui 19+12 全绿。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.31 搜索框 VS Code 风格）**：
> 用户要求把顶部 sticky 搜索框移到左侧菜单栏最上面（VS Code 风格），并指出它
> 导致首次加载定位问题。搜索框移入 sidebar 顶部；主内容区无 sticky 遮挡 ⇒
> applyHashRoute offset 76→12，定位更稳。真浏览器确认侧栏顶搜索框 + 基本设置定位。
> 单测 1530/1530、e2e 30/30、ui 19+12 全绿。v0.0.29 AI 多段切分 / v0.0.30 首次定位修复保留。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.29 AI 多段切分修复）**：
> 用户配置 minimax 后「翻译通但结果不正常」。根因：AI 服务按严格 `\n\n%%\n\n`
> 切多段，国产模型返回单换行/无换行 %% ⇒ 整批合并成 1 段 ⇒ 译文错位/漏译。
> 对齐原版 entry.js:38662 归一化逻辑，抽 splitTranslatedParts() 供 OpenAI/Anthropic
> 两分支共用；红→绿测试固化。单测 1528/1528、e2e 30/30、ui 19+12 全绿。
> v0.0.28 错误信息带真实 HTTP 状态保留。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.27 主动探测）**：
> 用户要求「主动跑、主动发现问题」。新建 3 个覆盖探针（tools/ui-probe.mjs /
> ui-interaction-probe.mjs / ui-field-diff.mjs）并实跑，修复发现的问题：
> 新增模型弹窗审美（全宽输入框 634px，对齐原版）、弹窗标题错配（编辑模型）、
> 2 处 fallback 文案。console 0 报错，单测 1526/1526、e2e 30/30、ui 19+12 全绿。
> 详见 `docs/process/archive/UI-COVERAGE-GAP.md`。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.26 假阳性修复）**：
> 用户实测指出 v0.0.25 两处「class 有、效果无」假阳性：
> ① 进入配置落翻译服务 → 点击导航写 hash 刷新残留 ⇒ 去掉写 hash + 无 hash 回顶部；
> ② 主题预览无变化 → 只加 1 类主题类名 ⇒ 改加全部 4 类（blockquote 等 wrapper 类才生效）。
> 真浏览器 computed style + 截图验证；单测 1526、e2e 30/30、ui 19+12、复现 6/6 全绿。
>
> 🔴 **历史状态指针（2026-11-18 · v0.0.25 用户 4 大阻塞点修复）**：
> 用户指出 4 个严重影响手工测试的问题，按 diagnosing-bugs + modern-web-guidance 修复：
> ① 服务列表空（统一 services:list + 创建/删除后刷新）；② 显示名称空（兜底 ID）；
> ③ 新增模型原生 `<dialog>` 弹窗；④ 主题中文名/预览生效/翻译生效；⑤ 设置入口落基本设置。
> 红→绿复现脚本 `tools/repro-options-4bugs.mjs` 6/6；单测 1524/1524、e2e 30/30、
> ui 19+12、lint/format/build 全绿；真浏览器逐项验证弹窗/主题/服务列表。
> 详见 `docs/process/archive/UI-COVERAGE-GAP.md`。
>
> 🔴 **历史状态指针（2026-11-17 · v0.0.24 完整 UI 覆盖测试+逐件对齐）**：
> 按用户规约（CLAUDE.md 顶部）完成**完整覆盖测试**：原插件 MV3 可直接加载，
> 两版各 10 分区 + popup 全截图（/tmp/orig-shots、/tmp/ours-final），逐张肉眼比对。
> 逐件取证→改→验→提交（每件一个版本）：
> - v0.0.17 general 标题/下拉 more/蓝色分区标题；v0.0.18 目标语言下拉+友好名；
> - v0.0.19 删「设置」统领页头；v0.0.20 AI 专家去内部 id；v0.0.21 主按钮快捷键标注
>   真 bug（依赖 status 查询、currentTabId=null 时不显示 ⇒ init 同步设置）；
> - v0.0.22 删多余源语言字段；v0.0.23 补清除缓存（cache:clear 协议）；v0.0.24 显示模式说明。
> - **差距清单**：`docs/process/archive/UI-COVERAGE-GAP.md`（逐件状态+证据+判定原则）。
> - 剩余未改项多为**规格裁剪/本项目特有字段/观感**（详见该清单 #5），非复刻缺口。
> - 三类回归每轮全绿；最终 check 1524/1524、e2e 30/30、ui 19+12、lint/format/build。
> - ⚠️ 仍存原版有但本项目按规格不做的：登录/会员/促销、文档/文本翻译、界面语言、
>   品牌顶栏、AI Write/字幕/悬浮球/价格等导航项、通览模式（用户改为整页通览）。
>
> 🔴 **历史状态指针（2026-11-17 · v0.0.17 Options 对齐原版）**：
> 先回退上轮半成品至 v0.0.16 干净点，再按规约逐件取证实施：
> - general 卡头「通用」→「基本设置」（原版 `general` 键左右同用，L123844/L36389）；
> - 翻译服务下拉删上下级措辞、描述改「选择一项翻译服务」、加「更多翻译服务」跳 #services
>   （原版 Zd() more 项 L35268/35164），并修 more 哨兵残留 bug；
> - 分区标题蓝色（用户要求覆盖原版无颜色，--section-title + forced-colors）。
> - **覆盖测试能力已建**：原插件 MV3 可直接加载，两版各 10 分区截图在
>   /tmp/orig-shots 与 /tmp/ours-shots2，逐张肉眼对照过。
> - 回归：单测 1521/1521、e2e 30/30、ui 19+12、lint/format/build 全绿。
> - **仍存差距（覆盖测试发现，待后续按规约逐件处理）**：目标语言显示代码 zh-CN
>   而非原版「简体中文」；翻译服务下缺「点此测试服务」链接；原版有清除缓存/重置设置
>   操作（本项目版本号 chip 位置不同）；原版字段说明文案更全/间距更舒展（部分属规格裁剪）。
>
> 🔴 **历史状态指针（2026-11-17 · v0.0.16 Options 三处规格裁决）**：
> 用户对上轮提出的 3 处规格矛盾做了明确裁决，已逐条落地：
> - **§1.4 翻译服务下拉**：用户澄清 §1.3 配置服务、§1.4 下拉引用服务，是分工非二选一。
>   `#general` 加翻译服务下拉（`services:list` 数据源），写 `translationService`，
>   与「设为默认」等价且同步；数据源与 popup/服务列表同一份。
> - **删除入口**：只在「翻译服务」服务行（自定义服务），移除「自定义模型 API」
>   表格的重复删除；`.link.danger` 显危险色。
> - **措辞统一**：「测试服务」→「检测连通」（ui_eb3f7e30 + 2 处 HTML fallback）。
> - 文档同步：SPEC §4.0、UI-REPLICA §1.4 消除矛盾。
> - **回归**：单测 1518/1518、ui-smoke options 19/19、e2e 30/30、lint/format/build
>   全绿；真浏览器截图确认下拉位置/删除单一入口/按钮文案。
>
> 🔴 **历史状态指针（2026-11-17 · v0.0.15 Options 顺序/风格/分隔线）**：
> 用户反馈 Options 顺序错位 + 风格不一致 + 新需求「分区加分隔线」。按方法论先读
> 规格 UI-REPLICA §1 + 原版 `pit()` 源码 + 只读全面审计，确认根因后修：
> - **顺序**：DOM section 顺序 ≠ 导航顺序（ai/shortcuts 错位）⇒ 点菜单右边跳跃。
>   重排 DOM 与导航/规格 §1.2 一致；实测点 shortcuts 滚动目标 top=76、无跳跃。
> - **两套头部**：`.topbar` h1 随导航 `setPanelTitle()` 联动 ⇒「基本设置」同时是
>   大标题(图1)+卡片头(图2)。删联动、页头固定「设置」、10 分区统一 `.card-head`。
>   并修 terms/shortcuts 卡头重排前就有的 i18n 错配（旧键显示「翻译偏好/全部设置」）。
> - **新需求**：section 间插 9 条 `<hr class="section-divider">`，通览分区边界清晰。
> - 另修：hash 覆盖 5/10→10/10、`suppressUntil` TDZ、服务状态点（规格 §4.0）。
> - **回归**：单测 1513/1513（options-layout 7 条）、ui-smoke options 19/19（+3 断言）、
>   e2e 30/30、lint/format/build 全绿；真浏览器截图确认顺序/风格/分隔线。
>
> 🔴 **历史状态指针（2026-11-17 · v0.0.14 翻译回归修复）**：
> **用户强制要求：每一轮 UI 改动都必须做三类回归测试**（用户原话「除了做对比测试
> 比对差异性，每一轮一定要做一下回归测试，包括单元测试、集成测试（界面与翻译联动）
> 与用户测试（模仿用户使用场景，做一下实测）」）。v0.0.13 只做了 UI 对照与 response.ok
> 断言，漏了「点按钮 → 真出译文」的用户场景，结果翻译回归未发现。
> - **回归根因**：popup 作为独立页/多窗口时 active tab 查询返回扩展页自身，
>   `resolveTab()` 未过滤 ⇒ 对 chrome-extension:// 页发 translate:start 没有 content
>   接收端 ⇒ 用户看到「内容脚本未响应：Could not establish connection」。
> - **修复**：三处加固见 `CHANGELOG.md` v0.0.14；新增 content 防重复注入哨兵。
> - **回归测试（已落地，每轮必跑）**：
>   ① 单测 `npm test`：**1506/1506**（新增 7 条：content:ping 同步返回、popup
>      resolveTab 过滤扩展页、background 显式 tabId/sender.tab 扩展页回退、
>      content 不可达时按需注入与失败兜底）；
>   ② 集成（界面↔翻译）`tests/entry/popup-entry.test.ts`：点主按钮发 translate:page；
>   ③ 用户场景 E2E `tests/e2e/user-translation-regression.test.ts`（`npm run test:e2e`
>      **30/30**）：**点击真实 popup 按钮** → 断言页面 DOM 出现译文 wrapper，
>     不再只验 response.ok；用 SW fetch patch 打假译文，页面置前台触发观察器。
> - **gate**：check 1506/1506、e2e 30/30、ui 16+12、lint/format/build 全绿。
>
> 🔴 **历史状态指针（2026-11-15 · 阶段 4 收口）**：
> ① **目标**：按原插件 v1.34.4 代码逻辑完整复刻、翻译质量不低于原版。
>    **gate 全绿**：`check` 1363/1363、`test:e2e` 29/29、
>    `test:ui` options 16/16 + popup 12/12、`verify:snapshot` 16 组可比、
>    lint/format/build 通过。edge 快照 **16/16 ✅**（两侧 `capturedAt`
>    均为 2026-11-15，F-038 同源前提成立）。
> ② ⚠️ **分母更正（F-039，不许再沿用「32/32 ✅」）**：报告里的 chrome 节
>    16 组**不满足 F-038 同源前提** —— C1/C2 采于 2026-11-09（快照文件
>    11-11 才生成），C3/C4 我方 11-13 / 原版 11-09（时差 98h）。
>    ⇒ 达标判定目前**只能采信 edge 16/16**。Chrome 侧重采需人工装载
>    `dist/` + `--remote-debugging-port=9222`（本机 CDP 未运行）。
> ③ ⚠️ **P2 唯一 1 条落点差异（0.5%，在阈值内、判定 ✅）真因已定案**：
>    原版落点 = `GC(flatNodes)`（**文本节点 + stayOriginal 元素节点**），
>    本项目 `container` 只按 `Text[]` 算 ⇒ 含 `<img>` 的段落公共祖先退化为
>    内层 `<a>`。项目已有的逐字复刻 `GC()` 被降为只读字段，没接到落点。
>    **改落点会动 32/32，须按方案核对后动手**；本轮未改产品行为。
>    一处「沿祖先链回溯」的自造补丁经逐段比对证明**完全无效**（196 段
>    逐字全等）且破坏 dist 同源，已回退。详见
>    `docs/process/ALIGNMENT-ORIGINAL.md` F-039。
> ④ ~~16 组全量重采进行中~~：**已完成**。edge 侧 16 组两侧均 2026-11-15；
>    报告已按当前落盘数据重新生成，采集期间未 build。
> ⑤ **本轮（同日续）纯取证收口，未改任何产品行为**：
>    - 报告生成器新增**自动同源性取证**（只读主结果文件的 `capturedAt`）：
>      edge 节 `2026-11-15 ×32` 单日；chrome 节 `2026-11-09 ×24 / 2026-11-13 ×8`
>      ⇒ 报告里直接标注「本节不可计入达标分母」，标题日期不再误导；
>      并修好两节之间缺空行的排版。**只加说明文字，不动判定 / 归一化 /
>      比较器 / 阈值**（`tests/comparison/run.ts`）。
>    - `S()` 4 个调用点已走读：`GC()` 上界 `t` 是切段时由 `S()` 写入的容器
>      （覆盖式），**不是**全局 `root`；本项目候选是 `findBlockScope()` 的
>      `scope`，逐点等价性待接线单测验证。补入
>      `PLACEMENT-GC-REPLICA-PLAN.md §2.2.1` 与 `ALIGNMENT` F-039 补录。
>    - `scanner.ts` 两处与 F-039 矛盾的旧注释已更正（仅注释）。
>    - ⚠️ **`translationArea` 默认 `body` 不是遗留欠账**：D-019 已定案为
>      有意差异（采集走整页口径，两侧须一致），且后续更正证明多译属采集
>      环境干扰。**勿当「默认值抄错」去改。** 详见 `ALIGNMENT` F-039 补录。
> ⑥ **F-041（同日续）：D-023 主机制完整定位，方案待核对、未开工**。
>    原版在**批次层** `mK_2.js:9739-9803` 的 `_Ne()` 用
>    `text.split(/\r?\n/)` 把每段按行拆成多个请求 item，换行存进
>    `prefix/suffix`、译文按 `partIndex` 合并（`Y$()` 第一行就调它）；
>    本项目 `src/shared/batching.ts` 只复刻了分组 + 贪心分批，
>    **漏了这一层** ⇒ 「原版 3 段 / 我方 1 段」的真因，与
>    `lineBreakMaxTextCount`（DOM 层 `Ice()`，出厂 0）无关。
>    本轮**只更正 `batching.ts` 的错误注释，未改行为**。
>    复刻清单 / 取舍 / 5 项待办见 `ALIGNMENT` F-041；因会改变
>    **所有含换行段落的请求体**，须先经用户核对、再 `FORCE=1` 全量
>    重采 16 组，且与落点接线（F-039）**不要同轮开工**。
> ⑦ **F-042（2026-11-16）：D-021 已销账**（**账本状态过时**，不是真欠账）。
>    D-021 的修复早在 **2026-11-08** 落地：根因是 `t1()` 把
>    **未上提**的原始节点喂给 `Ore()`（`flatNodes.original`），隐藏
>    `<a class="headerlink">` 的 `innerText === ""` 与 `¶` 文本节点的
>    `textContent === "¶"` 不等 ⇒ `f()` 发**纯文本 `¶`**；
>    本项目此前把上提后的 `flat` 也喂给 `Ore()` 等价物 ⇒ 误发 `<a>¶</a>`。
>    现有 `tests/content/d021-headerlink.test.ts` **5/5 通过**（含反例），
>    最新同源快照 P1-C2 实测 `Numbers¶` → `数字¶` ⇒ **当前已对齐**。
>    ⚠️ 旧抓包（11-01 / 11-07）**早于修复**，不能当现状。
>    D-018 复核：**现象仍在**（P1-C3/C4 段落数我方 11/15 vs 原版
>    142/52，in-place 成功率仍低），但「并存」非我方锅 ⇒ **次要项**。
>    ⇒ **新规则**：判断 D 编号是否真欠账，必须三方对齐 ——
>    章节内是否已有定案+修复记录、修复提交时间 vs 抓包时间、
>    当前产物实测（快照/单测）。
> ⑧ **F-043（2026-11-16）：`verify:parity` B 类口径更正 + 28 个真缺口已分组**。
>    B 类标题原为「schema 声明但源码零消费（**死配置**）」，**对多数字段是错的**：
>    逐字段检索原版后，**28 个原版确实消费**（真缺口）、**10 个才是出厂死配置**。
>    门禁脚本已加「原版读取」自动取证列（现报 35 个本项目零消费、
>    其中 25 个原版也读取）⇒ **以后不会再被误读**。
>    三组取证 + 总方案已完成：
>    `docs/process/archive/F-043-CONFIG-GAP-MASTER-PLAN.md`（分类表 + 6 个批次 + 定夺清单）、
>    `CSS-GLOBAL-ATTR-REPLICA-PLAN.md`（第 1 组详案）。
>    ⛔ **全部未开工**（按铁律先出方案核对）。
>    关键结论：**出厂值非空、影响默认可观察行为的只有 9 组字段**
>    （侧栏阈值 4 个、`injectedCss`、`globalAttributes`、
>    `mainFrameMin*` 2 个、`urlChangeDelay`、`domCheckTimeout`、
>    `enableServerDetectLanguage`）⇒ **不必全做**。
>    ⚠️ 另有 `waitForSelectorsTimeout` / `cacheMaxAgeDay` **建议不接**
>    （本项目无对应机制 ⇒ 会是空壳）。
>    建议次序：**批 1（侧栏阈值，改动最小）→ 批 2（属性）→ 落点接线 →
>    按行分片**（后两项重采次数多，越后做越省事）。
> ⑨ **F-044（2026-11-16）：D-025 与 F-039 实为同一件事**。
>    抓包工具新增 `--scroll=N`（滚动补翻，绕过原版视口门禁），
>    实测 P2 译文段落 **104 → 489** ⇒ 维基信息框的表格段终于进入请求。
>    用原版**真实发送文本**逐条比对快照原版 kind：
>    「发送文本去标签后的纯文本」口径复现原版形态
>    **P1-C2 95/97（98%）、P2-C1 75/76（99%）**；
>    同时**证伪 5 条候选**（富 HTML / 纯文本 / 发送文本原样 /
>    去标签纯文本 / 占位符计数）。
>    ⇒ 剩余偏差的根因 = **我方没有原版 `Ore()` 的分组等价物**
>    ⇒ 落点接线（`GC()` 口径）会**一处接线、四处对齐**
>    （落点 / rootFrame / display / text）⇒ **建议合并处理**，
>    不单独接线形态输入。
>    ⚠️ 逐段 `Ore()` 分组结果**未复算** ⇒ D-025 **仍不销账**。
>    取证工具：`tools/probe-d025-inline-shape.mjs`（可复跑）。
>
> ⑨' **F-045（2026-11-16）：D-025 形态公式完全定案**（实证 **342/343 = 99.7%**）。
>    `e.text` = 原版发送文本中**保留 `<cN>` 变量占位符、去掉其它标签**
>    ⇒ 按此串跑三条件（`<=4` 词 / `<=24` 字符 / `<2` 行）即原版形态。
>    依据 `t1()` 的部件拼接（`entry.js:17995-18018`）：变量部件
>    `f += v.text.trim()`（占位符计入）、文本部件 `f += v.text`（标签已折叠）。
>    唯一失败 `3.1.1. Numbers¶` 是**同 sourceText 两形态的配对歧义**
>    （抓包有 33/14 字符两份，快照只记一份 kind）。
>    工具 `tools/verify-d025-shape-formula.mjs` 可复跑。
>    ⇒ 本项目 `paragraph.text` 平铺、既不含变量占位符也不含标签折叠信息
>    ⇒ **形态接线必须并入 §2 的 flatNodes 等价物**（不单独接）
>    ⇒ 落点方案 §5 第 4 问的「合并处理」结论成立且更强。
>    ⚠️ **仍未改实现**，D-025 不销账（方案待核对）。
> ⑩ **F-041 按行分片详案已完成**：`docs/process/archive/LINE-SPLIT-REPLICA-PLAN.md`。
>    原版 `Y$` 第一行 `_Ne()` 按 `\r?\n` 拆请求 item，
>    本项目 `src/shared/batching.ts` 只复刻了分组 + 贪心分批。
>    接线点 = `src/content/index.ts:2689-2699`（`groupByKey` 之前）。
>    本轮实测：本地 2322 个请求项**无一超过 1800**（最长 667），
>    含换行 9 项 ⇒ **推荐方案 b**（先接按行拆分，
>    超长行 `RNe`/`Of()` 分支出厂不触发、登记待补）。
>    ⚠️ **未开工**，方案待核对。
> ⑪ **F-046（2026-11-16）：D-023 最后一个观测闭合** ——
>    `_Ne()` 拆的是 `t1()` 经 `Xd(_N())`（`entry.js:18148`）**折叠后**
>    残余的 `\n`；源 HTML 里元素间的 4 个排版换行已被折叠成空格
>    ⇒ `_Ne()` 看不到 ⇒ 不拆（真实抓包逐字证实 3 个 item 的形态）。
>    ⇒ 复刻按行拆分**必须放在 `t1()` 语义之后**，不能在原始
>    `paragraph.text` 上直接拆（否则会过度拆分）。
>    ⚠️ **机制全闭合但仍未改实现**，D-023 不销账。
>
> ⑫ **F-048（2026-11-16）：批 2「样式与全局属性链路」已落地**。
>    **此前译文 wrapper 零样式** —— `src/styles/inject.css` 被 build 拷贝到
>    `dist/styles/` 但**从无任何消费**（manifest 无 css 字段、无
>    `web_accessible_resources`、`content.js` 无 `createElement("style")`）。
>    已按原版逐字补齐：`$h()` 三层 CSS 注入（`Xn` 原语 + 三个 data-id）、
>    `T9`/`wGe`/`$ue` 主题 CSS（含 17 主题 / 20 属性名表、truthy 判定、
>    `borderRadius` 补 px、`-rgb` 变量）、`Xue` 深色页对比度修正（24 次二分）、
>    `E9` / `Q3`（**两处**调用点）/ `Sce`、`imt-translation-dir` 的 `AO` 写入。
>    层① 内置样式：原版 inject.css 属第三方构建产物（18458 字符，按 SPEC §A.5
>    不入库）⇒ 本项目**行为重写**：`:root` **23 条主题变量与原版逐条一致**
>    （脚本对账零差异），主题规则改为**变量驱动**（此前硬编码颜色 ⇒ 主题变量
>    完全不生效）。
>    落点：`src/content/style-inject.ts`（新）+ `index.ts` / `scanner.ts` 接线
>    + `scripts/build.mjs` 构建期内联。
>    门禁：`check` **1421/1421**、`test:e2e` **30/30**（含 F-048 真浏览器
>    CSS 注入用例）、`test:ui` 16/16+12/12、`verify:snapshot` 16 组可比、
>    lint/format/build 全绿。`verify:parity` B 类零消费 **37 → 32**
>    （同口径 worktree 对比，零新增）。
>    ⚠️ **顺带修了门禁自身的 bug**：`scripts/verify-code-parity.mjs` 的
>    schema 声明识别只认**单行**写法 ⇒ **26 个多行声明的字段根本没进
>    统计**（声明数虚报 85，实际 110）。改 schema 格式时暴露 ⇒ 已改为
>    容忍换行。**B 类真实基线是 37（旧报告的 28 是漏统计）**。
>    ⚠️ **批 2 不改译文文本**（样式层）⇒ 矩阵措辞维度不受影响；
>    重采时**额外核对译文外壳 computed style**。
>    详见 `ALIGNMENT` F-048 与 `CSS-GLOBAL-ATTR-REPLICA-PLAN.md` §6。
>
> ⑬ **F-049 + F-050（2026-11-16）：落点接线与形态判据接线已落地** ——
>    **P2 那条唯一落点差异已消除**（0.5% → **0.0%**）。
>    - **F-049 落点**：译文落点改为原版 `GC(flatNodes, bound)` 口径。
>      原版 `zp()` 第三参吃 `GC(flatNodes)`（**文本节点 + stayOriginal 元素节点**），
>      本项目此前用 `commonAncestor(Text[])` ⇒ 含 `<img>` 的段落公共祖先
>      退到内层 `<a>`。已按原版逐字接线：
>      `scanner.ts` 新增 `flatNodesOf()`（原版 `x()` 语义），
>      `paragraph.container = resolveCommonAncestorContainer(flatNodes, scope, scope, rule)`，
>      `paragraph.commonAncestorContainer = paragraph.container`（原版同值）。
>      **上界定案**：`scope`（`findBlockScope()`）**就是**原版 `S()` 的上界
>      （最近块级容器，`entry.js:17297-17303` 的 `Y ? G : G.parentElement`）；
>      且 `isBlock()` 对 atomic 返回 false ⇒ `GC()` 的 atomic 跳过分支
>      在本项目口径下不触发（**不是漏实现**）。
>      **实证**：探针 `tools/probe-f049-placement-sample.mjs` 复现 F-039 目标样本
>      （`Authority control databases`）⇒ 落点从 `<a>` 上抬到 `<div>`，
>      **与原版 `anchorPath` 逐字一致**；真实浏览器重采 P2-C1
>      **落点 0/196 (0.0%)**，五维全绿。
>    - **F-050 形态判据**：`e.text` 改为原版 `t1()` 的 `text` 字段
>      （**保留 `<cN>` 变量占位符、去掉其它标签**），并在**渲染期**计算
>      （原版 `I9()`/`IN()`/`LN()` 就在渲染链）。
>      新增 `originalShapeText()` / `isInlineByOriginalText()`；
>      `resolveInlineShape()` 在 `index.ts` 渲染期求值；
>      `paragraph.inline` 降级为扫描期初值。
>      单测 `tests/content/f050-shape-formula.test.ts` 5/5；
>      `check` **1427/1427**。
>    - **方案收口**：`PLACEMENT-GC-REPLICA-PLAN.md` §2 复刻清单全打勾、
>      §3 取舍定案（**否决**「登记为有意差异」的替代口径）、
>      §5 四个待确认问题全部定案、新增实施结果。
>    - ⚠️ **D-025 未销账**：形态输入已回原版口径，但 F-044 指出
>      「我方没有原版 `Ore()` 的分组等价物」仍是剩余偏差的根因；
>      且 `isPreWhitespace` 参与的 `t1()` 分支仍未接线 ⇒ **如实登记**。
>    - ⚠️ **全量 16 组重采正在跑**（F-049+F-050 合并一次，避免分两次各 ~2h）；
>      重采期间**禁止 build**。Chrome 侧 16 组仍需人工装载 `dist/`。
>
> ⑭ **F-052（2026-11-16）：按行分片（F-041）已接线** ——
>    **D-023 的主机制**（原版 3 段 / 我方 1 段）已按原版逐字复刻落地。
>    - **接线点**：`src/content/index.ts` 的 `translatePage()` ——
>      **先分片 → 再分组 → 再分批**（与原版 `Y$()` 同序，`mK_2.js:9665-9667`）。
>      拆分输入 = `item.sent`（= 原版 `t.text` = `g = html || text`）⇒
>      **两边拆的是同一个字符串**。
>    - `src/shared/batching.ts` 新增 `splitSentenceParts()` /
>      `splitLongLine()` / `mergeTranslatedParts()` /
>      `assembleTranslatedSentence()` / `createPartAccumulator()`。
>    - **抓包逐条比对**：我方从「1 个含 `\n` 的 item」变成「3 个分片」，
>      **逐行文本与原版逐字相同**（差异只剩 rich tag 形态，另一条已定案项）。
>    - ⚠️ **实施中修掉两处真实缺陷**（详见 `ALIGNMENT` F-052 §3）：
>      ① **严重** —— 首版把渲染循环从 `forEach` 改成 `for...of` 后，
>      两处「译文与原文相同 → 不产生译文元素」的 `return` **没改成 `continue`**
>      ⇒ **页面遇到第一个回声段落就整页停止翻译**；
>      ② **严重** —— 分片译文**按批**聚合，而原版 `rh()` 的状态表
>      **跨批次存活** ⇒ **批次边界切在句子中间**时该句永远等不齐
>      ⇒ **整句漏译**。已改为 `createPartAccumulator()` 跨批次聚合。
>    - 单测 `tests/shared/line-split.test.ts` **24/24**；
>      `npm run check` **1451/1451**（原 1427 + 新 24）。
>    - ⚠️ **D-023 仍不销账**：机制已全部闭合，**只差真实浏览器重采证据**
>      （与 F-049/F-050 合并一次重采）。
>    - ⚠️ **长行细分的切点**是已知差异：原版 `Of()` 是完整句法切分器，
>      本项目用「按空白切」替身 ⇒ **该分支出厂不触发**
>      （实测请求项最长 667 字符 ≪ 1800）。
>
> ⑮ **F-053（2026-11-16）：批 4 + 批 5 已落地** ——
>    **页面初始化的三道时序门**此前一道都没有，现按原版补齐：
>    ① **domready 竞速**（`entry.js:113494-113498`，`domCheckTimeout=500`）；
>    ② **主框架文本门槛**（`H9e()`，`mainFrameMinTextCount=50` /
>       `mainFrameMinWordCount=5`）⇒ 正文不足则**推迟开翻**
>       （原版 `EH` 重试：立即试一次，不满足则每 100 ms 重试，
>       超 `?? 3000` 后**继续翻**；iframe 里则**不翻**）；
>    ③ **开翻前初始等待**（`urlChangeDelay=50`）。
>    - 新增 `src/content/page-init-gate.ts`；
>      `src/content/url-rule-watch.ts` 补 `urlChangeEnabled()` /
>      `shouldRestartAfterUrlChange()`（原版 `ZQe()` 的两个前置条件）。
>    - ⚠️ **顺带修好一个真实缺陷**：站点规则的 `mutationConfig.add` 覆盖
>      **此前被整个丢弃**（`mutationConfig` 不在 `CONSUMED_RULE_FIELDS`）
>      ⇒ `linkin` / `common-stable` 的 `paragraphStableWindow: false`、
>      `drizzle` / `yahoo` 的 `enableUrlChange: true` 全部失效。
>      已补白名单 + schema 改 `looseObject`（**声明字段仍是 5 个**）。
>    - 单测 `tests/content/page-init-gate.test.ts` **19 条** +
>      `tests/shared/site-rules.test.ts` 补 1 条；
>      `npm run check` **1470/1470**；
>      `verify:parity` **B 类 32 → 28**（真缺口 **20 → 16**），零新增。
>    - ⚠️ **`waitForSelectorsTimeout` 仍不接**（本项目无 `waitForSelectors`
>      ⇒ 接了就是空壳）。
>    - ⚠️ 批 4/5 只改**时序**，不改请求体 ⇒ 措辞维度不受影响；
>      但**开翻时刻**变了 ⇒ 重采时注意首屏段落的覆盖时机。
>
> ⑯ **F-054（2026-11-16）：批 3 已落地** ——
>    **页面级语言投票**（`Sge()` 等价物）接线落地，`pageLangDetectWeight` 销账。
>    - 新增 `src/content/page-language.ts`：
>      `normalizeLangCode()`（`We()`）/ `votePageLanguage()`（`tYe()`）/
>      `detectBodyLanguage()`（`v9()`）/ `detectPageLanguage()`（`Sge()`）。
>    - 原版 `mZ = Sge()` = **`<html lang>` 与正文检测语言**加权投票
>      （出厂权重 body=html=1，**严格大于**语义 ⇒ body 语言胜出）。
>    - `xr()` = `_S !== "auto" ? _S : mZ` ⇒ **三处此前用错 `<html lang>` 的输入**
>      统一改为 `mZ`：同语言 toast / 逐段检测第三候选 / 标题翻译兜底。
>    - `mZ` 带缓存（按 `state.ruleIds` 变化重算）；用户显式指定源语言时
>      直接用它（等价 `_S !== "auto"` 短路）。
>    - 单测 `tests/content/page-language.test.ts` **15 条**；
>      `npm run check` **1486/1486**；
>      `verify:parity` **B 类 28 → 27**（真缺口 16 → 15），零新增。
>    - ⚠️ **`isMonkey() || isSafari()` 分支照写但不伪造环境**
>      （Chromium 扩展恒 false ⇒ 不可达）。
>    - ✅ **F-043 六批全部落地**：批 6（`injectedCss`）实际已随 F-048
>      的 `$h()` 三层 CSS 注入完成（层③整体注入出厂 9 条规则），
>      `verify:parity` B 类已不含 `injectedCss` / `additionalInjectedCss`。
>
> ⑰ **F-055（2026-11-16）：More 抽屉 4 开关全量接线** ——
>    用户定夺：划词/悬停**暂不实现**（保留按钮标注「开发中」），
>    4 个开关 **B3/B4/B5/B6 全做**。此前 4 键是本项目自造且只存不用
>    ⇒ 按复刻铁律属缺陷，现已全部改为原版键 + 真实运行时：
>    - **B3** `forceAll` → `translationArea`（`body`/`main`）；
>    - **B4** `navTranslate` → `generalRule.preTranslateLimiter["side.enableTranslate"]`
>      （新增 `pre-translate-limiter.ts`，站点规则覆盖也生效）；
>    - **B5** `cacheTranslate` → `cache.enabled` + `cacheMaxAgeDay`
>      （新增 `translation-cache.ts`，内存 500 条 FIFO，**命中不发引擎**）；
>      ⚠️ 只做内存层（不跨浏览器重启）⇒ `FORCE=1` 重采天然隔离无污染；
>    - **B6** `editTranslation` → `enableEditTranslation`（消息 `edit:toggle`
>      + content `contenteditable` 的渲染 / 同步 / 还原）。
>    - 单测 +13（`pre-translate-limiter` 6 + `translation-cache` 7）；
>      `npm run check` **1501/1501**；
>      `verify:parity` **B 类 27 → 25**（真缺口 16 → 13），零新增；
>      `build` / `test:ui`（16+12） / `test:e2e`（30/30）全绿。
>    - 方案 / 取证 / 已知差异见
>      `docs/process/archive/MORE-DRAWER-REPLICA-PLAN.md` 与 `ALIGNMENT` F-055。
>
> 🔴 **当前主线（2026-11-17 · v0.0.11 · Popup + Options UI 精修）**：
>    用户给出 popup 三张验收图 + 标注建议，要求对齐原插件 + 美化；Popup 完成后
>    继续 Options 源码审计精修。两者均按方法论（先读规格+源码取证 → 真浏览器截图 →
>    改代码）完成，详见 `docs/process/archive/POPUP-UI-REFINE-PLAN.md` /
>    `OPTIONS-UI-REFINE-PLAN.md`。门禁 check 1502/1502、e2e 30/30、ui 16+12、
>    lint/format/build 全绿；版本 0.0.10→**0.0.11**（只递增 patch，四处一致）。
>    Popup：品牌行 + 删冗余控件 + 精致 switch + AI精翻小字入ⓘ + 本站翻译入抽屉；
>    Options：AI 保存按钮归位 + cai-assistant 填充 + 主题保存归位 + 圆角 switch +
>    舒展布局 + 清开发文案 + 主题友好名 + 标题联动。
>
> 🔴 **上一主线（2026-11-17 · v0.0.10 · 右键菜单重构 + 方法论纠偏）**：
>    用户三张验收图（原版未翻译/翻译中单条 + 我们的 2 级菜单）+ 原版 `qm` 源码 +
>    真浏览器 `contextMenus.create` 探针三方交叉验证 ⇒ **推翻「右键菜单 4 条」旧定案**
>    （此前把两个扩展菜单拼一张图误读）。现页面右键**只 1 条**：
>    `imt-agent-toggle-page`，未翻译「翻译当前网页 (⌥+⇧+T)」/ 已翻译「显示原文 (⌥+⇧+T)」
>    随状态翻转。工程例外：快捷键 `Alt+A`→`Alt+Shift+T`（与原扩展全局冲突）、
>    菜单 ID 加前缀。同步更正 DESIGN §16.7 / UI-REPLICA-PLAN §3+§7 / ALIGNMENT D-028。
>    **方法论铁律（用户反复强调，必须遵守）**：先读需求/规格/交接 → 以**原插件源码**
>    为准分析差异 → 最后才是对比验证 + 改代码；图只能当线索，必须源码交叉验证，
>    禁止凭拼图推测（本次与版本号遗漏同源）。
>    版本 **0.0.9 → 0.0.10**（只递增 patch，四处一致）。门禁 `check` **1504/1504** ·
>    `test:ui` 16+12 · `test:e2e` 30/30 · lint/format/build 全绿；真浏览器探针确认版本与单条菜单。
>    此前 F-052～F-056（翻译逻辑 + UI 审计）已落地，重采遗留（P4-C4 结构不可比、
>    P2-C4 引擎波动）属采集侧、非产品回归，暂不处理。
>
> 🟢 **上一轮状态指针（2026-11-14 · v0.0.8 · 用户 7 张截图复核轮）**：
> ① **目标**：按原插件 v1.34.4 代码逻辑完整复刻、翻译质量不低于原版。
>    **快照矩阵 32/32 ✅**（`docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`，
>    `verify:snapshot` 16 组全部可比、0 组不可比）。达标只看这份报告。
>    ⚠️ 该口径已被上方 ② 更正：chrome 16 组不同源，不可计入分母。
> ② **本轮 UI 复核**（用户批评「惨不忍睹」「冒出不要求实现的文档/文本翻译」
>    「右键菜单还是不一样」后重做）：
>    - **popup**：原版 `popup.js` 的 `pm()` / `km()` / `nie()` / `oie()` / `WR()` /
>      `ZR()` / `Fm()` 逐块取证后照抄 —— 无品牌顶栏 / 登录态 / 简洁模式；
>      主按钮 `dataset.state` 双态 + 快捷键标注，左侧独立 `[A]` 模式按钮；
>      品牌纯色 `#ea4c89`、48px 高、12px 圆角；**功能按钮只 2 项**
>      （鼠标悬停 / 划词翻译，删掉 `文档翻译`/`文本翻译`，SPEC §3.2 PDF 排除）；
>      footer 三栏「设置 / V 0.0.8 / 更多功能」（删「隐私持续保护中」）；
>      More 抽屉 4 个第二优先级开关逐项标注「开发中」。
>    - **右键菜单（2026-11-17 最终定案，推翻本段旧「4 条」）**：页面右键**只 1 条**
>      `imt-agent-toggle-page`，未翻译「翻译当前网页 (⌥+⇧+T)」/ 已翻译「显示原文 (⌥+⇧+T)」
>      随状态翻转 + `isShowContextMenu` 显隐。依据原版 `qm` page context 仅 1 条 +
>      用户三张验收图交叉验证。旧「4 条」定案系把两扩展菜单拼一张图误读，已作废；
>      `DESIGN §16.7` / `UI-REPLICA-PLAN.md §7` / `ALIGNMENT D-028` 已同步更正。
>      ⚠️ 工程例外：快捷键原版 `Alt+A` 与本机原版扩展全局冲突 ⇒ 改 `Alt+Shift+T`；
>      菜单 ID 加前缀避免与原插件注册冲突。
>    - **设置页**：左导航 4 → **10 项**（原版 `pit()` 16 项按 §3.2 过滤）+ 顶部搜索；
>      修重复 id `a-assistant`；清除无运行时消费点的假开关（4 个分区改 `.scope-note`）；
>      进阶设置接真实配置键；快捷键 manifest 只读回填；导入/导出/重置真实动作；
>      关于页显示真实版本与 801 规则数。新增 `config:reset` +
>      `ConfigStore.resetSettings()`（全量覆盖，避免合并语义残留未知键）。
> ③ **版本**：只递增 patch，0.0.7 → **0.0.8**；`package.json` / `public/manifest.json`
>    / `dist/manifest.json` 三处一致，`dist/` 已重新 `npm run build`。
> ④ **门禁与三层测试**：`npm run check` **1363/1363**（含 lint/format/typecheck/
>    verify:config/verify:i18n 22 语言 × 259 键 0 死键）、`npm run test:ui`
>    options 16/16 + popup 12/12、`npm run test:e2e` **29/29**（含 7 个用户验收场景
>    + 3 个动态重扫场景 + 3 个动态页差分场景）、
>    真浏览器全页截图比对用户 7 张截图；另在**装载 `dist/` 的真实浏览器 SW 里**
>    对 4 个菜单 id 逐个 `chrome.contextMenus.update` 验证 `lastError` 为空
>    ⇒ 4 条菜单确实注册成功、扩展版本读回 `0.0.8`。
>    **回滚基线 `3298632`**（阶段 0 全量入库；阶段 1 另有一笔提交；本地、无远端）。
> ⑤ ⚠️ **方法论铁律**（用户 2026-11-14 批评后写入长期记忆）：
>    **先读规格 + 走读原版源码取证 → 照抄结构与文案 → 测试只用于验证**；
>    禁止「自己设计 + 贴原版元素」；动手前先出「依据 + 复刻清单 + 取舍」。
>    **不实现的绝不出现空壳**；用户授权的第二优先级开关必须标注「开发中」。
> ⑥ **仍需人做 / 未完成（2026-11-17 更新）**：
>    - `git remote -v` 为空（需仓库 URL 才能配置并推送）；
>    - ⚠️ **现行指针（2026-12-20）**：本条是 2026-11-17 历史快照。现在只剩
>      `git remote` 为空（连带 CI / git hooks 待有远端后落地）；真实站点用户路径已由
>      `tests/e2e/real-site-user-flow.test.ts` 覆盖（三站点 × 翻译/悬停/划词 9/9），
>      不再把「全面手工测试」列为遗留待办；其余逐项以下方历史记录为准。
>    - 22 语言中 19 种为英文回退文案（等价 `default_locale=en`，符合 SPEC §3.1）；
>    - ~~More 抽屉 4 开关逻辑~~ ⇒ **已由 F-055 全量接线**（B3/B4/B5/B6，原版键 + 真实运行时）；
>    - **划词 / 鼠标悬停翻译**：用户 2026-11-16 定夺「暂不实现，保留按钮标注开发中」，
>      `SECOND-PRIORITY-REPLICA-PLAN.md` 的 A1–A15 口径已定，不再待核对。
>    **原生右键菜单浮层外观**无法被自动化截图覆盖 ⇒ 需用户装载 `dist/` 人工验收
>    （自动门禁与后台任务通知**都不冒充用户确认**）；
>    ~~`paragraphStableWindow` 的队列接线~~：**阶段 3 已真正接线生效**，
>    不再是缺口；正式核对件见 **`docs/process/archive/DYNAMIC-QUEUE-REPLICA-PLAN.md`**
>    （`vge()` 全文 `W:25403-25817` 逐项复刻清单 + 三条禁止项 + 5 阶段 +
>    32/32 验收口径 + 回滚点 `3298632`）。**阶段 0 / 1 已完成**：判定内核补齐
>    `mWe=12` 历史上限 / `imtParagraphStats` / `vge().h()`（17 → 26/26）；
>    `src/content/dynamic-queue.ts` 逐行复刻 8 状态 + 12 子函数可控时钟队列，
>    新增 `tests/content/dynamic-queue.test.ts` **18/18**；
>    **阶段 2 已完成**：`src/content/common-ancestor.ts` 逐字复刻原版 `GC()`
>    （`mK_2.js:11488`）+ `Paragraph.commonAncestorContainer` **只读**字段
>    + `ScanOptions.shouldParseParagraph/onParsed/shouldContinue` 可选门禁回调
>    （对应 `Y9()` W:21704-21713），新增 2 个测试文件 **24/24**。
>    取证更正两条：`GC()` 上界 `t` **在**链内；原版 `flatNodes` 存**元素节点**。
>    **阶段 3 已完成**：`src/content/dynamic-rescan.ts` 把队列接到真实 DOM
>    （`foldRecord`/`findDirtyRoot`/`splitRoot`/`cleanRoot`/`Z9` 等价物），
>    `setupDynamicRescan()` 换成原版 `vge()` 队列（原简化重扫已删）；
>    `paragraphStableWindow` **已真正接线**（`x()` 等价体里判定）。
>    真机调试挖出 5 个坑并修复（首轮译文被清零 / 每段 3–10 份译文 /
>    整页重翻 / 动态段落不补翻 / root 落到 body），详见方案 §10.2。
>    新增 `tests/e2e/dynamic-rescan.test.ts` **3/3**（动态补翻 / 不多译 /
>    自译文忽略）。**阶段 4 进展**：动态页差分 `tests/e2e/dynamic-diff.test.ts`
>    **3/3**（稳定段落不重翻 / 流式追加不误译中间态 / 开关关闭只停跳过判定）；
>    `FORCE=1` 重采时发现 **P2 真实回归**（落点 0.5% → 3.1%，同一段落插两份
>    相同译文），经两轮判据修正 + `insertTranslation()` 幂等插入兜底后
>    **P2-C1 回到基线 0.5% / 多译 0.0% / 重复落点 0**，完整取证见方案 §12。
>    ⚠️ ~~**16 组全量重采进行中**~~ **已完成**（edge 16 组两侧均 2026-11-15；
>    chrome 16 组按 F-038 不同源、不可计入分母）；`--report` 只汇总不采集；
>    **采集期间禁止 build**（前后半段产物会混杂）。
>    ⚠️ 更正：开关关掉的是「稳定窗口跳过判定」，**队列照常运行**；
>    `enableObserver=false` 时原版只清理、无退化重扫。
>    2026-11-14 已完成 `vge()` 纯取证（`.workbuddy/memory/2026-11-14.md` 末节）：
>    `W:25403-25817` 的 8 个队列状态 + 12 个子函数 + 50ms tick + `Vp` 1100ms 重试，
>    `paragraphStableWindow` 全文唯一读取点 `W:25577`。⚠️ 更正：开关关掉的是
>    **稳定窗口跳过判定**，不是队列；`enableObserver=false` 时 `C9()` 只清理、
>    无退化扫描。（2026-11-15 状态更正：此处「接线须先出方案核对」的
>    前置要求**已由阶段 3 完成** —— 方案 §10 / §12 + 真浏览器 E2E 3/3 +
>    动态页差分 3/3；本行保留 2026-11-14 的原始取证记录。）
>    ⚠️ **不要沿用旧笔记**：`sameLangCheck` toast **已落地**（`src/content/index.ts`
>    `onSameLanguage` 分支），D-019 Readability 属**铁律不实现**，两者都不是缺口
>    （`SPEC.md` 功能欠账销账表）。另 `verify:parity` 报的 36 个「schema 声明但零消费」
>    多为 SPEC §3.2 排除子系统字段，按门禁口径如实登记，不擅自删改。

## 要点 —— 先读这段（第十四～十七轮）

0. **第十七轮：改造期四项交付**（本轮新增，详见 CHANGELOG / ALIGNMENT §4）
   - `tests/comparison/compare.ts` + `run.ts`：`median()` / `judgeRates()` /
     `aggregateSamples()` / `--repeat=N`；报告新增「原/我段落」「采样」列。
   - `tests/e2e/performance.spec.ts` + `perf-{50,1000}.html` +
     `npm run test:performance` → `docs/process/reports/PERFORMANCE-REPORT.md`。
   - `tests/content/rich-html.test.ts` 新增 D-026 请求体空格单测（定案证据）。
   - `src/content/loading.ts` + `src/styles/inject.css` + `src/content/index.ts`
     接入逐批 loading；`tests/content/loading.test.ts` 8 条。
   - ⚠️ **仍未定位/未做**：D-021 标题 `¶` 降级机制；F-029 的「两侧真实
     请求体 + 引擎响应」抓包（工具硬编码 Linux 路径、黄金样本缺失、
     需外网引擎）；对比矩阵仍是单次采样（P4 等波动组建议 `--repeat=3`）。
   - ⚠️ **评估后明确不做**：E-002 服务端规则集（本机 805 条，但「原版运行时
     用哪份」未证实、F-030 定案不重采矩阵 ⇒ 无法验证效果，且会破坏 801 条
     配置保真度校验）。完整理由见 ALIGNMENT §4 末表。

0bis. **第十六轮：配置与 UI 闭环**
   - `options.html` / `src/ui/options/index.ts` 完整重写：Tab 一第三方模型
     提供商（下拉 / 密钥 / 自定义设置折叠 / 模型目录行内编辑 / 恢复默认 /
     获取可用模型 / 取消保存）、Tab 二自定义模型 API（创建/编辑/删除且
     **持久化**）、AI 通用设置 8 字段、翻译偏好（术语库 / 主题 / 语言对 /
     站点规则查询）。
   - `popup.html` / `src/ui/popup/index.ts`：5 个动作与快捷键等价、
     源语言、页面状态（每 2 秒刷新）、设置页入口。
   - 后台新增 `provider:*` / `ai-settings:*` 共 7 类消息、
     `customProviders` / `aiCommonSettings` 两个存储键；
     `chrome.commands` 分支改为与 popup 共用 `handleMessage()`。
   - `translate:page` 支持 `area` / `toPageEnd`；content 的
     `toPageEnd` 跳过视口观察器一次性入队。
   - `applyAiCommonSettings()`（仅 AI 服务，免费引擎零回归）、
     `buildTermsPrompt()`、提示词占位符清理接入翻译链路。
   - 真浏览器验证：`tests/e2e/config-ui.test.ts` **6/6**（含「创建后
     刷新仍在」这个原 bug 的回归保护）。

1. **纠正了一个挂了多轮的错误前提（F-028）**：之前写「本机缺
   `wakaru-unpack/` 源码层 ⇒ 拿不到 `uqe()` ⇒ D-019 第二步按铁律不做」。
   **错。** 本机 `~/translator-agent-original-plugin/content_main.js`
   = 4.0MB / 19549 行的**完整原版 v1.34.4 内容脚本 bundle**，
   从商店 CRX 解包而来，证据一直在。已逆出 `Si()` / `Vce()` /
   `uqe()` / `dqe()` / `F()` / `xce()` / `DQe()` / 段落队列的完整机制链
   （逐条带字符偏移，见 ALIGNMENT D-019）。
2. **F-024 已修并双浏览器验证**：上一轮只改扫描阶段所以无效；
   真因是 `<option>` / 隐藏 `<select>` 的 rect 恒 0×0，
   `IntersectionObserver` 永不触发 ⇒ 段落进不了翻译队列。
   按原版 `skipIgnoreSelectors=["select","option"]` 补了三处对齐
   （扫描放行 / schema 字段 / 渲染阶段立即入队）。
   P1-C1 漏译 **12.8% / 14.6% → 1.9%**、P1-C2 **12.9% → 0%** ✅。
3. **D-019「多译」不是采集污染 —— 上一轮的结论已撤回（2026-11-07 更正）**：
   上一轮据「干净探针 507 段 vs 采集器 421 段」断定采集环境压低了原版
   译文数，并给报告加了「多译指标不可信」警告、登记了「改造采集器」待办。
   **今天用同一个探针原样复跑只得到 418 段**（参考 span 译文 32，
   昨天 115）；新建的 `tools/probe-engine-effect.mjs` 连跑两次得 421 / 420。
   ⇒ 507 是深夜端点状态的**偶发高值，不是可复现基线**；采集器的 421
   落在正常区间，**采集器没有压低原版译文数**。
   ✅ **真实噪声源**：两阶段预置 profile（先写配置并关浏览器、再用同一
   profile 重启，全程不 reload）把「引擎」与「reload / patch」分离后，
   同一时段实测原版译文段落数 **google 326 / bing 396 /
   内置默认 418～421**（参考 span 译文 0 / 10 / 32～36）
   ⇒ 覆盖度在 **326～507** 间随引擎与时段大幅波动，这才是多译/漏译
   指标漂移的原因；也解释了 C1（google）组普遍比 C2（bing）组差。
   ⇒ 已撤回报告警告（改为「覆盖度会波动」提示）、**撤销「让采集器
   复现 507 段 / 全量重采矩阵」待办**、关闭任务 #16；
   **不改 `src/`，不改采集架构，不需要重采矩阵**。
   后续方向：同组多采几次取稳定值/中位数，或在报告标注原版段落数；
   落点/回声/措辞按配对段落计算，不受波动影响（详见 ALIGNMENT F-030）。
4. **D-026 / P4 措辞**：82%（Chrome 75%）的措辞差异只是空白位置；
   原版 `t1()` 在 variable token 前主动补空格，我们 `buildTextEntries()`
   已复刻 ⇒ 差异在 HTML 形态或引擎返回。**禁止改比较器**（DESIGN §8.3
   明确去空白不用于措辞判定）。抓请求体逐字符比对可定案。
5. 新增 4 个取证工具（见 `tools/probe-*.mjs` / `verify-f024.mjs`），
   其中 `verify-f024.mjs` 用**全新进程**加载 dist —— 接管实例的
   content script 缓存会让人误判「改动无效」，以后验证一律用它。

验证：`npm run check` **411/411**、双 tsconfig、`verify:config`（801 条）、
`npm run build`、真浏览器 e2e **15/15**、性能 **4/4**、夹具 **9/9**、semgrep **0 findings**。
（第十七轮：+25 条单测 / 新增性能脚本；性能实测见 `docs/process/reports/PERFORMANCE-REPORT.md`）

---

**上一轮（第十三轮，2026-11-06）**：洗掉采集噪声（质量门 95%、
双侧未译判定、我们侧降级重采、仅译文模式误判修复），Chrome 5/16 达标；
Edge 非接管模式全自动跑通 16 组（2h20m 零失败、4/16 达标）。

**更早（第十二轮，2026-11-05）**：把 D-019 拆出的**第一步**落地 ——
站点规则的 `bodySelector` / `articleSelector` 现在真正决定 `"main"` 口径的
扫描根（`findRuleBodyNode()` + `resolveScanRoot()`，首轮与动态重扫共用），
闭合 F-004；顺带修掉 F-015（`translate:start` 丢 `area`）。
**`"body"`（整页）口径刻意保持不变** —— 实采证据显示原版整页口径也译页头 UI，
收敛会造成漏译；对比矩阵的整页口径零回归。

**本轮（第十三轮，2026-11-06）不改翻译行为**，全部改动在
`tests/comparison/*` 工具链与取证脚本里（唯一碰过 `src/content/scanner.ts`
的局部对齐尝试**已回滚**）：
1. **洗掉矩阵噪声**：质量门阈值 80% → 95%（F-022）、新增「两侧都没翻」
   无效判定（F-023）、「我们侧降级」自动重采（F-025）；重采 9 组异常数据后
   Chrome 矩阵 **5 / 16 达标**（P2-C1/C3/C4、P3-C3/C4），0 组 ⚠️。
2. **D-019 第二步取证完成但按铁律不实现**：多译块全是可见页脚/导航/参考文献，
   排除两个「待验」候选；本机缺 `wakaru-unpack/` 源码层，拿不到 `uqe()` 原文。
   新增 `tools/probe-select-options.mjs` 把 P1-C1 的 23 条稳定漏译定位到
   `div.mobile-nav {display:none}` 里的 `<option>`（F-024）；局部对齐两次实采
   无效 ⇒ 回滚，只留证据。
3. **Edge 非接管模式在 macOS 上全自动跑通**（`--load-extension` 有效，
   无需人工加载/CDP 端口）：单组冒烟 P2-C1 全指标达标；全量 16 组
   2h20m 零失败完成、**4 组达标**，与 Chrome 5 组中 4 组重合（见 §0）。

验证：`npm run check` **251/251**、双 tsconfig、`verify:config`（801 条）、
Edge 真浏览器 e2e **15/15**、夹具 **9/9**、`npm run build`、semgrep **0 findings** 全绿。

---

## 0. 状态

> ⚠️ **历史快照（v0.0.6 时代 · 2026-11-07 记录）** —— **不是现状**。
> **当前现状见本文件顶部的「⚑ 当前状态」块**（v0.0.429 · 13 步门禁 ·
> 单测 2734/2734 · 808 条规则）。下面这段保留原样只为可追溯；
> 其中「版本 0.0.6」「基线 v1.34.4」「801 条规则」「411/411」等数字**均已过时**。

```
仓库    /home/yanbaoliang/work/translator-agent
分支    main（未 push）
版本    0.0.6（SPEC §5.1：只递增 patch；CHANGELOG.md）
基线    Immersive Translate v1.34.4（原插件自动升级，已重基线）
```

**验证现状**（全部绿）：

| 检查 | 结果 |
|---|---|
| `npm test` | **411 / 411**（2026-11-07，macOS + Node 22.22.2 实测；0 失败 / 0 cancelled）。第十六轮 +40 条配置闭环单测；第十七轮 +25 条（多次采样中位数判据 14、D-026 请求体空格 3、D-027 loading 8）。e2e 由 `MT_E2E=1` 显式开启（F-016 修掉了此前「7 条 cancelled 却显示 `# fail 0`」的假全绿） |
| e2e（真浏览器） | ✅ **Edge 15 / 15**（含 config-ui 6 项、M-011 main/body 口径 2 项；macOS 156.0.4314.50，`MT_E2E=1 NO_SANDBOX=1`）；⚠️ 品牌版 Chrome 156 加载不了未打包扩展，需人工加载 + 采集器 `--attach` |
| 性能门槛（第十七轮） | ✅ **4 / 4**（`npm run test:performance`）：50 段 214 ms / 1000 段 322 ms / 滚动 259 ms，三项全绿 + D-027 loading 回归 |
| Chrome 153 接管模式 | ✅ 已修（HTTP 发现端点 404 / SW 休眠 / 翻译发到旧标签页），见 §5.1 |
| `npm run typecheck` + `typecheck:worker` | ✅（上一版的 `typecheck:worker` 是失败的，本轮修好，见 §2.0.8） |
| `npm run verify:config` | ✅（801 条规则） |
| `npm run build` | ✅ |
| e2e（真浏览器，`MT_E2E=1 xvfb-run -a node --test --test-concurrency=1 "tests/e2e/*.test.ts"`） | **15 / 15** |
| 夹具断言 `npm run test:comparison:fixtures` | **9 / 9** |
| `npm run security:scan`（semgrep） | **0 findings**（2026-11-05 在 macOS 补装 semgrep 1.183.0 后复跑：212 规则 / 41 文件） |
| 对比矩阵（**Chrome**，16 组） | ✅ **2026-11-07 报告**（`docs/process/reports/COMPARISON-REPORT.md` 的 `2026-11-07 · chrome` 节；节名随生成日期走）：**5 组达标**（P2-C1/C3/C4、P3-C3/C4）、11 组未达标、**0 组 ⚠️ 无效**。第十二轮全量（2h23m）后，第十三轮用质量门重采 9 个受时序污染的组：P2-C1 漏译 42.9%→1.5% ✅、P4-C4 漏译 29.5%/落点 70.1%→**0/0**；P4-C2 措辞 30.2% 重采一致 ⇒ 稳定差异。剩余未达标主因仍是 **多译（D-019 正文范围）** 与 **措辞（D-021/D-023/D-026）**，P1 的 C1/C2 漏译见 **F-024**（隐藏下拉 option）。**本轮只动采集工具链，不改翻译行为 ⇒ 零回归** |
| 对比矩阵（**Edge**，16 组） | ✅ **2026-11-06 同轮全量重采完成**（macOS Edge 156.0.4314.50，非接管模式全自动，2h20m、**零采集失败 / 零 ⚠️ 无效 / 零手动触发 / 零快捷键失败**；后又重采 P1 四组 + P2/P3/P4 C1 回归抽查，报告现为 `2026-11-07 · edge` 节）：**5 组达标**（P2-C1、P2-C3、P3-C1、P3-C3、P3-C4），与 Chrome 的 5 组**有 4 组重合**（P2-C1/C3、P3-C3/C4；Chrome 多 P2-C4、Edge 多 P3-C1）⇒ 两侧指向同一批稳定差异，旧结论「Edge 数据不可信」彻底作废。命令：`ORIGINAL_PLUGIN_PATH=~/translator-agent-original-plugin NO_SANDBOX=1 FORCE=1 npm run test:comparison -- --browser=edge`，见 §5.1.0 |
| 原版翻译触发 | ✅ **主路径是从原版 SW 发 `translateTheWholePage` 指令**（F-020 修后 SW 优先、popup 只兜底且用完即关）；Linux 接管模式的 X11 真实按键（`xdotool` 发 Alt+W / Alt+A）只作兜底 —— macOS 没有 xdotool，2026-11-06 实测 Chrome / Edge 双侧都是**第 1 轮第 1～2 条 SW 指令就触发成功**。见 §5.3 / §5.1.0 |
| **翻译请求超时** | ✅ **本轮修好**：原版 `qn.js:91-93` 的 `requestTimeout` 我们只读不接 → 引擎挂起时 fetch 永不返回 → **整页翻译永久卡住**（实测卡住 > 30 分钟，Chrome 空闲 0% CPU）。六个服务的 fetch 全部接上，新增 2 条单测 |
| Chrome 的「允许远程调试」气泡 | ⚠️ **必须处理，否则连不上**：Chrome 153 用 `--remote-debugging-port` 启动会弹这个确认框，**不点「允许」则 WebSocket 握手一直挂起**（2026-11-02 实测：TCP 能连上、握手无响应）。`tools/chrome-allow-remote-debugging.sh` 用 xdotool 自动点（**注意：初始焦点在「在"设置"中关闭」，要按 2 次 Tab 才到「允许」**；1 次 Tab 会点到「取消」） |
| 抓包请求体逐字符比对 | python 文档站（google）：抽样段落**逐字符相同**（`the operators <code id=0><span id=1>+</span></code>…`）；P2 维基：两侧的 HTML 形态**同形**（`<span><span>…</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>`），见 §2.0.6 |
| **Bing 两侧形态一致** | ✅ 2026-11-01 同轮重采：原版 `<c0><c1>%3E%3E%3E</c1></c0>` ／ 我们 `<c0><c1>%3E%3E%3E</c1></c0>`（**都是 HTML 形态**，见 §2.0.8） |
| 抓包工具的请求体上限 | 从 4000 提到 **40000** 字符（原来大请求被截断 → 没法逐条比对） |
| **段落切分粒度（D-022）** | ✅ **本轮改**：原版块级判定走**计算样式**（`al()`，`mK_2.js:10728-10762`），标签白名单只兜底；我们此前一律按标签名判 → 白名单外的块级元素两边分叉（我们 802 段 vs 原版 486 段）。已按原版顺序重写（`src/content/scanner.ts` 的 `createBlockJudge()`）+ 4 条单测。**待 Chrome 复测** |
| **Chrome 侧原版触发** | ✅ **已全自动**（2026-11-02 查实根因后改的）：从**原版的 service worker** 给目标页的 content script 发 `{to:'content:main', payload:{method:'translateTheWholePage'}}` → content 回 `{ok:true}` → 翻译真的发生（实测 example.com / docs.python.org 均成功）。配套三件事：**刷新页面** + **清原版「已翻译 URL」缓存** + **触发页=采集页**。根因见 §5.1.1 |
| **轮次组成（U-005）** | ✅ **已改并复测**：原版批次窗口 = 「攒够 **250 ms 且 ≥6 段**才发、等不到 **1500 ms** 强制发」（`entry.js:21220-21225` + `XWe` `entry.js:22978-23019`）；我们此前是「固定 120 ms 合并」→ 首批常只含一两段 → 同句落入不同批次 → 措辞差异。已改（`src/content/index.ts` 的 `scheduleFlush`）。**Chrome 复测：P1-C4 措辞 52.7% → 11.3%，P1-C3 措辞 15.6%、漏/多/落点/回声全 0** |

### 本轮提交（2026-11-04 · 第十一轮 · 动态重扫收尾 + 修掉两处「假差异」）

| 提交 | 内容 |
|---|---|
| `89d83bb` | **D-024 动态重扫的两个回归修复**：① 重扫的新段落改走「滚动到才翻」（原先直接翻 ⇒ 多译 71.7%）；② 加**源文本级去重** `translatedTexts`（原先只靠容器标记 ⇒ 同一段翻两遍 ⇒ 多译 27.3%）。复测：探针页「后插入的段落被补翻 ✓、没翻两遍 ✓」；Chrome P2-C1 **196 段 = 原版 196，多译 1.0% ✅** |
| `e95001c` `33f001a` | **F-013 状态上报的 `running` 恒为 false** ⇒ 采集器提前收工 ⇒ **假的漏译**（MDN 第 6～8 节 / 第 10～12 节整段没译，换个时段就不一样）。改：`state.pending` 真正写入 + 新增 `state.inFlight`；采集器额外等我们 SW 报 `running === false` ⇒ **MDN 漏译 21.9% → 0%** |
| `d5c2866` `0f104f0` | **D-025**（译文外壳形态行内/块级两侧不同）、**D-026**（维基引用标记 `[N]` 前原版有空格）、**D-027**（原版有 loading 指示器、我们没有 ⇒ 采集竞态）；D-021 补证据（Google 端点同样是纯文本 `¶`；原版把同一 H1 发了两次 ⇒ 改过 DOM）；D-019 逐条排除候选机制 |
| `0a8246b` | **F-014 请求的 `from` 用错了语言** ⇒ 整页被拆成 N 个语言组 ⇒ 请求数暴增 ⇒ **被引擎限流** ⇒ 整批不译（实测 P1-C2 有 12 批 Bing `httpError`）。改：分组键改用**页面语言**，逐段检测只用于「同语言不译」判定（原版 `s2()` 口径，`generalRule.detectParagraphLanguage` 默认 false） |
| `5c9234c` | **页面语言码归一**（`en-US` → `en`）—— 引擎只认主语言码；中文保留地区（`zh-CN`/`zh-TW` 译文不同） |

### 上一轮提交（2026-11-03 · 第十轮 · 采集隔离 + 两个复刻缺陷）

| 提交 | 内容 |
|---|---|
| `bfb49dc` `272ab78` `7407c35` | **F-010 采集器禁用对侧扩展**（两侧不再互相污染；触发改走 SW→content；修 4 处模板串 bug、SW 存活探测、认原版的判据要比对按键值 Alt+W）+ **F-009 语言检测的 `und` 兜底**（`?from=und` → Bing 400 → 整批不译）+ **F-011 排除标签让位「保留原文」**（`<kbd>` 的文字原先被丢掉 → 译文里「按住 键的同时按下 键」）+ `generalRule.additionalStayOriginalSelectors` / `additionalStayOriginalTags` 两个字段 + **6 条单测**（**233/233**）+ **D-024 动态重扫实现**（`bfb49dc`）+ **U-007 / F-012 登记**、闭合 D-010 / D-022 |

### 上一轮提交（2026-11-02 · 第九轮 · 段落切分 + 分轮）

| 提交 | 内容 |
|---|---|
| `076fee7` `7a7ec67` | **D-022 块级判定改为计算样式优先**（原版 `al()`）+ **U-005 批次窗口按原版改写**（250 ms / ≥6 段 / 1500 ms 上限）+ 补 `additionalInlineSelectors` / `atomicBlockSelectors` 配置字段 + 4 条单测（**227/227**）+ 登记 Chrome 的 9222 端口坑 |

### 上一轮提交（2026-11-01）

| 提交 | 内容 |
|---|---|
| `c5a94f0` | **撤回 D-020**（Bing 双语走文本形态 → 结论错误，实为 HTML 形态）+ 修 `typecheck:worker` + 采集器 null body 崩溃 + 文档更正（§2.0.8） |
| `1521089` `8d91244` | 采集器另两处 `documentElement` null 兜底 + **对比报告改为重写整个文件**（此前每组追加一节 → 几十节碎片） |
| `21e99da` | 登记 **D-021**（标题的「¶」在译文里丢了）+ D-018 影响面更正 |
| `14764e3` | 2026-11-01 同轮矩阵（**0 组达标**）+ D-021 线索 |

### 第七轮提交（2026-11-01 · Chrome 矩阵）

| 提交 | 内容 |
|---|---|
| （本次） | **Chrome 16 组矩阵跑通**（7 组达标）+ 采集器改用 **xdotool 真实按键**触发原版 + 扩展识别改用原版专有 command 判据 + 报告按浏览器分节 + 登记「Edge 侧数据不可信」 |

### 上一轮（2026-10-31）

| 提交 | 内容 |
|---|---|
| `90e92d8` | **四个复刻缺陷**（F-005 `M9()` 排除项优先级 / F-006 in-place 源节点口径 / F-007 采集器快捷键判据 / F-008 零面积容器不译）+ 对比矩阵换页 + D-018 / D-019 登记 |
| `f76631d` `78443d1` `dbba20e` | Chrome 153 接管模式三处修复 + 采集器取窗口内最新标签页 + 错误信息可读 |
| `8c62f24` `9bb5f23` | ⚠️ **D-020（Bing 双语走文本形态）—— 本轮已撤回**，见 §2.0.8 |

### 上一轮 11 个提交（2026-10-30）

| 提交 | 内容 |
|---|---|
| `cedce37` | **D-012：富文本 HTML 形态按原版算法重做**（`Ore`/`Bre`/`Fre`/`Ure`/`Hre`/`zre` 逐条实现；新增 `src/content/html-sanitize.ts` = DOMPurify 等价的属性白名单；Bing 的 `<c0>` 形态） |
| `55430ec` | **段落门槛按「含 token 的文本」判**（原版 `F0` 的口径；门槛判定从扫描器挪到内容脚本） |
| `774712f` | **「保留原文」的元素被重复并入段落**（扫描器 pending 没清空 → 多发一个 token） |
| `0a38d9b` | **站点规则三处偏差**：版本门槛按原版基线 `1.34.4` 比、`wc()` 忠实实现、占位符分隔符始终取服务配置 |
| `b506b9d` | 登记 D-015 + 对比矩阵（2026-10-30） |
| `3e2b2cb` | **同语言段落跳过**（原版 `Yr()`）+ 汉字判定改按占比 |
| `9d2aa4b` | **短代码保持内联**（原版 `smallCodeLength`）+ **翻译页面标题**（U-004） |
| `17823a2` | **e2e 的翻译拦截改在 service worker 里 patch `fetch`**（原先从未生效 → 测试在打真网络 → 随机失败） |
| `161b4d5` | 交接文档（本文件）+ 2026-10-30 的矩阵结论 |

### 上一轮（2026-10-29）12 个提交

| 提交 | 内容 |
|---|---|
| `chore(reverse)` | **重基线到 v1.34.4**：重跑解包、迁移 20 处证据指针、规则 797→801 条、产出版本差异报告（原文已归档，结论见 `docs/process/BASELINE-HISTORY.md`） |
| `533c02f` | **仅译文 in-place mapping** + **富文本占位符** + **首屏优先** + **首字下沉**（DESIGN §15 的四个剩余缺口） |
| `446a16f` `83455b8` | 模式切换时撤掉「仅译文」标记与主题类；文本形态不做 HTML 实体转义 |
| `4a7a0f4` | 对比器：仅译文模式的源文本回退到「按序号」查找（DOM 路径错位时整页被误判为 100% 漏译） |
| `95138d2` | **夹具页 + 从原插件实采的黄金样本** + 9 条断言；顺带修掉三处行为差异（见 §2.2） |
| `a713336` `60ef79d` | 对比报告（`2026-10-28 · edge`）+ 交接文档 |
| `412c79a` | Chrome 侧的 **「接管已有浏览器」** 模式（`--attach`） |

---

## 1. 重基线到 v1.34.4（重要）

原插件在 Edge 侧**自动升级**到 `1.34.4_0`，`1.34.3_0` 安装目录被覆盖删除且**无法取回**
（Chrome Web Store 只发最新版；Web Archive 无该 CRX 快照；第三方归档站网络不可达）。
按决策以 **1.34.4** 为新的复刻基线与对比测试的「原版」侧。

- `recovery-v1.34.4-unpack/` 已重建（解包 + 精选证据）；`recovery-v1.34.3/` 留作 diff 基准
  （大产物层 `wakaru-unpack/` 已 gitignore，重跑命令见 `recovery-v1.34.4-unpack/README.md`）
- 1.34.3 → 1.34.4 差异结论（现行版 `docs/process/BASELINE-HISTORY.md` §2.2，原报告已归档）：
  配置 4 处差异、规则 ±1（**均为排除项规则**）、
  **13 个行为锚点逐条比对无变化**（仅变量改名与打包重排）
- `src/` 内 20 处证据指针已迁移（`EP.js→DP.js`、`k6.js→I6.js`、`gK_2.js→mK_2.js`、
  `chunk_*.js→entry.js` 等）

**结论**：1.34.4 对本项目是「结构变化、行为不变」的补丁版本，实现逻辑无需跟进。

> ⚠️ **证据指针不能跨版本照抄**：产物里的模块名（`EP.js` 之类）是构建期生成的，
> 每次构建都会漂移。重新定位的方法是「拿被引用的那一行代码内容去搜」，
> 而不是按文件名找。

---

## 2. 本轮做完的事

### 2.0 「批次组成」对齐（2026-10-29 · 本轮重点）

**背景**：对比指标「措辞差异」长期在 17%～96%，远超阈值（≤10%）。
本轮用**抓包**（新增工具 `tools/capture-original-network.mjs`）把原版的真实
请求录下来（`tests/comparison/results/network/original-google.json`），
定位到三个叠加的偏差：

| # | 我方（改前） | 原版（抓包实测） |
|---|---|---|
| 1 | 固定 **8 段**一批 | 按**逐段源语言分组**，组内 **1800 字符 / ≤50 段**贪心切 |
| 2 | 整页一次发完 | 只译**可见**段落（视口下方 2 屏），随滚动增量补齐 |
| 3 | 整页一个源语言 | **每段**检测，检测不出 = `auto`（同页可同时出现 `sl=auto` 与 `sl=en` 的请求） |

**改法**（登记见 `docs/process/ALIGNMENT-ORIGINAL.md` §2.3 F-001）：

- 新增 `src/shared/batching.ts`：切分（`Y$` 口径）+ 分组，纯函数；
- 内容脚本：逐段判定源语言 → 按源语言分组 → 组内按服务限额切批 → 逐批发送；
- 改为 IntersectionObserver 增量翻译（rootMargin `0px 0px 200% 0px`），
  删除 `src/content/viewport.ts`（按视口重排 —— 原版不重排）；
- background：按同一限额再切一次（幂等兜底），限额经 `config:get` 下发。

**效果**（P2 = 维基，双语×Google，双方重采）：

| 指标 | 本轮起点 | 现在 | 阈值 |
|---|---|---|---|
| 措辞差异 | 67.7% | **18.8%** | ≤ 10% |
| 漏译 | 38.9% | **8.1%** | ≤ 2% |
| 多译 | 32.2% | **1.1%** ✅ | ≤ 2% |
| 落点差异 | 4.0% | **0.6%** ✅ | ≤ 2% |
| 回声 | 0% | 0% | 记录 |

> **指标噪声下限**：原版自己连跑两次 P2/C1，措辞差异 **1.5%**、
> 漏译/多译/落点全 0%（`tools/compare-runs.mjs`）——
> 说明 ≤10% 的措辞阈值是有意义的，剩下的 18.8% 是真实差距，不是噪声。

### 2.0.0 中英空格后处理（原版 `Mb`）

引擎返回「Claude开发者平台」，原版渲染成「Claude 开发者平台」。
抓包实测（`tools/probe-original-dom.mjs`）：引擎响应 `"IPA转录"` →
原版页面呈现 `"IPA 转录"`。**差一个空格，每个中英混排段落都会被判成措辞差异。**

- 证据：`mK_2.js:10204`（`Mb`）、`mK_2.js:10242`（`UNe`）、`mK_2.js:17591`（服务层调用点）；
- 实现：`src/shared/spacing.ts` 的 `insertCjkSpacing()`，
  在 `src/background/services/base.ts` 的 `translateWithRetry()` 里对每句译文应用
  （与原版同在服务层）。

> 措辞那一半来自**批次组成**（本节），漏译 / 多译 / 落点那一半来自
> **段落扫描的四条口径**（见下 §2.0.1）。

**措辞残差的根因（已定位，未修）**：抓包补记**响应体**后发现 ——
同一个引擎端点对同一段文本，**输出会随批次上下文变化**：
原版一轮 26 段里 `IPA transcription` 的引擎响应是 `IPA转录`，
但原版页面呈现的是 `IPA 转录`（多一个空格；DOM 样本见
`tools/probe-original-dom.mjs`）。
⇒ 剩下的 ~20% 来自**轮次组成**：原版按**增量 DOM 扫描**分轮
（轮次小、随加载时序变化），本项目按**一次扫描 + 120 ms 合并**分轮。
这是时序相关，精确复刻要复刻原版的增量扫描节奏 —— 下一步可做。
另一块差距 **D-012（HTML 富文本形态）** 已于 2026-10-30 按原版算法重做
（见 §2.0.2）。

### 2.0.2 D-012：HTML 富文本形态（**已被 §2.0.3 取代**，留档）

原版把段落的 **HTML** 发给引擎（`<b id=0>Wikipedi</b> be a free-content …`），
2026-10-29 的第一版实现与原版的**拼法**不同（标签编号、属性剥离规则、
token 的前后空格都对不上）—— 2026-10-30 按原版算法重做：

- 实现：`src/content/rich-text.ts` 的 `buildRichHtml()`（原版 `Ore`/`Bre`/`Fre`/`Ure`）
  与 `restoreRichTags()`（原版 `Hre`/`zre`）；
  `src/content/html-sanitize.ts` 是 DOMPurify 等价的**属性白名单**；
  走不走 HTML 形态由 `getServiceRichConfig()` 按原版 `wc()`（mK_2.js:18904）
  的口径算（Google / Bing 走；AI / DeepL 仅在「仅译文」模式走）；
- **回归**：抓包黄金样本（`original-google.json` 里 47 条 HTML 形态请求体）
  **47 条逐字符相同**（例：
  `<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>`）；
  余下 2 条是**段落门槛**（原版按含 token 的文本判）与**隐藏元素**的问题；
- 效果（P2 维基，双方重采）：
  | 指标 | 实现前 | 实现后 | 阈值 |
  |---|---|---|---|
  | 措辞（双语×Google） | 18.8% | **9.9%** | ≤10% ✅ |
  | 措辞（仅译文×Google） | 7.8% | **5.8%** | ≤5% |
  | 漏译 / 多译 / 落点 / 回声 | 7.1% / 0.5% / 0.5% / 0% | 7.6% / 0.5% / 0.5% / 0% | |
- **顺带发现并修掉的两个偏差**：
  1. **段落门槛按整段判**（原版 `$d()` 过滤整段文本）—— 此前逐个文本节点判，
     维基信息框里 "Jimmy Wales**、**Larry Sanger" 的分隔符节点（1 个字符）被丢弃，
     发给引擎的 HTML 少分隔符 → 译文也少分隔符；
  2. **「保留原文」的元素不再切断段落**（原版同一段落内的节点是一个整体）。
- **仍未做**：Bing 的 `<b0>` rich tag 形态；HTML 结构细节（分隔符落点）；
  信息框里**只有链接的单元格**（9 个 URL 段）我们没译 ——
  原版把 URL 文本变量化（不发引擎）因而照常产生译文元素。

### 2.0.1 段落扫描的四条口径（F-003）

读原版代码 + 抓包后修正（详见 `docs/delivery/DESIGN.md` §12.4.1）：

1. **段落门槛是 `F0`**（`mK_2.js:11568`）：ASCII 文本只看长度，
   非 ASCII 才用 `minWordCount`；此前多加了「词数」条件 → 误杀
   "Search" / "Donate" 这类一个词的 UI 标签（维基页 60+ 段）。
2. **整页翻译时清空白名单与 `excludeSelectors`**（`entry.js:19090`）：
   原版整页翻译时页头页脚导航都照译；新增 `translationArea` 设置（默认 `body`）。
3. **隐藏元素与「又扁又窄」（宽或高 < 4px）不译**（`entry.js:16712` / `16687`）：
   维基的 `.mw-jump-link` 是 1×1 元素，原版不译；此前它成了容器为 `<body>`
   的怪段落 → 多译 + 整页文本被算成它的源文本。
4. **空白文本节点只有「全是 `&nbsp;`」与 pre 语境进段落**（`entry.js:17386`）：
   否则段落公共祖先被撑大（`<li><a>Donate</a></li>` 的落点从 `<a>` 掉到 `<li>`）。

**剩余差距已定位**：按「原版该段是否发 HTML」拆开看 ——
原版发**纯文本**的 31 段，我方措辞一致率 **90%**（差异 9%）；
原版发 **HTML** 的 4 段，一致率 25%（差异 **75%**）。
→ **D-012 已按原版算法重做**（2026-10-30，见 §2.0.2）：HTML 形态的请求体
  与原版逐字符一致（黄金样本 47 条里 45 条相同）。

**逐段语言判定的现实约束**：原版自带 `google-model` 候选（`Tt()`），
本机浏览器内置 `LanguageDetector` **没有模型**（Edge 155：
`NotSupportedError: Model not available`，且 `new LanguageDetector()` 抛
`Illegal constructor`，隔离世界与页面主世界都不行）。
因此退化为**脚本判定**（`guessLanguage()`）：非拉丁文字按字符集判，
拉丁文字用页面声明的语言。
⚠️ 页面声明的语言**必须**在引擎支持表里 —— `gpe.wikipedia.org` 声明
`lang="gpe"`，直接发给引擎会 400、整页 0 译文（已加白名单兜底）。

**顺带修掉的工具 BUG**（F-002）：原版侧的引擎设置此前**没生效** ——
2026-10-27 那批采集里「双语×Google」与「双语×Bing」输出完全相同
（两次都是原版默认的 bing）。原因是原版 service worker 启动时把配置读进内存，
只写 `chrome.storage.local` 不生效；现在写完配置会 `chrome.runtime.reload()`
再重新取 worker。另外 Edge 155 下 puppeteer 的 `installExtension` 会另起一个
很快销毁的实例（`No target with given id found`），改为按 manifest 的 `name` 识别。

> ⚠️ **2026-10-27 那批原版侧结果全部作废**（引擎没切换）——
> **已于 2026-10-29 重采全部 16 组**（两侧都是新数据），报告见
> `docs/process/reports/COMPARISON-REPORT.md` 最后一节「2026-10-29 · edge」。

### 2026-10-29 重采后的矩阵（16 组）

| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 |
|---|---|---|---|---|---|---|
| P1 | C1 双语×Google | 29.6% | 9.1% | **0%** | 0% | 26.0% |
| P1 | C2 双语×Bing | 41.6% | 6.9% | **0%** | 0% | 19.1% |
| P1 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 18.3% |
| P1 | C4 仅译文×Bing | **0%** | **0%** | **0%** | 0% | 18.3% |
| P2 | C1 双语×Google | 8.1% | 1.1% | 0.6% | 0% | 18.8% |
| P2 | C2 双语×Bing | 4.3% | 0.6% | 0.6% | 0% | 19.0% |
| P2 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 7.8% |
| P2 | C4 仅译文×Bing | 0.2% | 0.2% | 1.7% | 0% | 22.8% |
| P3 | C1 双语×Google | 4.8% | 1.7% | **0%** | 0% | 33.9% |
| P3 | C2 双语×Bing | 100%（原版只产出 1 段） | 100% | — | 0% | — |
| P3 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 8.8% |
| P3 | C4 仅译文×Bing | 32.5% | 0.8% | 4.6% | 0% | 94.7% |
| P4 | C1 双语×Google | 16.7% | 67.4% | **0%** | 0% | 20.0% |
| P4 | C2 双语×Bing | 14.3% | 84.6% | 100% | 2.6% | — |
| P4 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 12.4% |
| P4 | C4 仅译文×Bing | **0%** | **0%** | **0%** | 0% | 10.7% |

**读法**：
- **落点差异基本清零**（多数组合 0%，最多 1.7%）—— 段落范围那四条口径修对了；
- **回声全 0%**；
- 措辞差异 7.8%～33.9%，主体是 D-012（HTML 形态）与轮次组成；
- P3-C2 / P4-C2 是**原版侧采集异常**（原版在 GitHub / Chrome 文档站的 Bing 轮
  几乎没产出译文：P3-C2 原版只译出 1 段、P4-C2 只译出 7 段）——
  这几行不能当复刻缺陷看，要换引擎或换页面重采；
- P1（code.claude.com）DOM 不稳（cookie 弹窗 / 动态导航），指标失真。

### 2.0.3 富文本 HTML 形态按原版算法重做 + 六个偏差（2026-10-30 · 本轮重点）

**背景**：上一轮实现了 HTML 形态，但**拼法**与原版不同 —— 标签编号、属性剥离规则、
token 的前后空格都对不上 ⇒ 请求体与原版不同 ⇒ 引擎输出不同 ⇒ 措辞差异下不来。

**做法**：把原版的五个函数逐条实现（证据：entry.js:17891 `t1`、mK_2.js:18583 `Ore`、
18649 `Bre`、18663 `Fre`、18683 `Ure`、18790 `zre`、18809 `Hre`、18823 `Vre`、
18904 `wc`）：

| 步骤 | 原版 | 本项目 |
|---|---|---|
| 按「块」拼 HTML | `Ore`：块 = 公共祖先下的直接子节点；块的全文与本段一致才用块的 HTML | `buildBlockHtml()` |
| 「保留原文」→ token | `Bre`：token **带前后空格** | `buildRichHtml()` |
| 标签编号 + 属性 | `Fre`/`Ure`：所有标签按出现顺序编号；净化后**还有属性**的才补 `id=N` | `Fre`/`Ure` 等价实现 |
| 属性净化 | DOMPurify | **新增 `src/content/html-sanitize.ts`**（DOMPurify 等价的属性白名单，不引依赖） |
| 实体转义 | `Fre` 尾部：`&&`→`%26%26`、`<`→`%3C`、`>`→`%3E` | `escapeForEngine()` |
| 译后还原 | `Hre` / `zre` | `restoreRichTags()`（`richTag` / `richIdName` 两种形态） |
| 走不走 HTML 形态 | `wc`（服务 + 模式 + **站点规则**） | `getServiceRichConfig()` |

**顺带修掉的六个偏差**（每个都是「原版发 HTML / 我方发纯文本」类根因）：

1. **「保留原文」的元素被重复并入段落**（`774712f`）：扫描器新建段落时把 pending
   拷进段落却没清空 → 同一元素出现两次 → 多发一个 token。
2. **段落门槛按「含 token 的文本」判**（`55430ec`）：原版 `F0` 算的是 `t1()` 拼出来的
   文本（含 `{0}`）→ 门槛判定挪到内容脚本（构造完富文本之后）。
3. **版本门槛用错版本号**（`0a38d9b`）：`CURRENT_VERSION` 之前是本项目包版本 `0.0.1`
   → 门槛永不达标 → **所有版本化规则字段全部没生效**（17 条规则的
   `enableRichTranslate.add_v.[1.12.1]` 等）→ 改按原版基线 `1.34.4`。
4. **`wc()` 没忠实实现**（`0a38d9b`）：`a`（站点规则的 `enableRichTranslate`）没参与判定，
   且用 `=== true` 判真假（github 规则合并出的是数组 `[true]`）→ 我方在 github 上
   走文本形态、原版走 HTML 形态。
5. **短代码被变量化**（`9d2aa4b`）：原版 `smallCodeLength`（默认 30）→ 短 `<code>`
   在 HTML 形态里保持内联。
6. **同语言段落没跳过**（`3e2b2cb`）：原版 `Yr()` → 中文页面只译非中文段落。

**验证**（抓包黄金样本 = 原版 v1.34.4 的真实请求体）：

- P2（维基）47 条 HTML 形态请求体 → **47/47 逐字符相同**（真浏览器实测）；
- P3（github）82 条 → **78/82 逐字符相同**（余下 4 条是页面 UI 变了：标题、commit 头）。

**顺带补齐**：翻译页面标题（U-004，原版 `SN()` entry.js:16327，写成「译文 --- 原文」）。

### 2.0.4 e2e 的翻译拦截从未生效（`17823a2`）

e2e 把 CDP `Fetch` 挂在**页面**上，但翻译请求是 **background 的 service worker** 发的
→ 页面会话拦不到 → 拦截从未生效 → 测试实际在打真网络 → 端点限流时随机失败
（本轮 e2e 反复失败就是这个原因，**不是代码回归**）。

改成在 SW 里 patch `fetch`（与 `tools/capture-original-network.mjs` 同法）：

- 假译文的**条数必须与请求一致**（`parseBingResponse` 校验条数，条数不符 → 整批判失败
  → 译文全空 → 一条都渲染不出来）；
- service worker 是懒启动的 → 用 `waitForTarget` 等它出现；
- 加 `waitForContentScript()`：等 `imt-state` 写入再触发翻译。

修后 e2e 连续 4 次全绿。

### 2.0.5 对比矩阵换页（2026-10-30 · 本轮重点）

**背景**：上一轮的对比矩阵里 **P1 / P3 / P4 三页的指标全部不可用** ——
页面在「我方采集」与「原版采集」之间变了（GitHub 的 DOM 每次会话都不同、
code.claude.com 有 cookie 弹窗与动态导航、developer.chrome.google.cn 采集时半加载），
两边量到的是不同的页面 → 漏译/多译/措辞全是噪声。

**做法**：新增探针 `tools/probe-page-stability.mjs` —— 对同一个 URL 开**多个独立会话**
（各自的临时 profile）抓可见文本块集合，比较会话间的 **Jaccard 相似度**。
只有 3 会话 100% 相同的页面才进矩阵：

| 编号 | 旧 URL | 新 URL | 3 会话 Jaccard | 文本块 |
|---|---|---|---|---|
| P1 | `code.claude.com/docs/en/desktop-linux` | `docs.python.org/3/tutorial/introduction.html` | 100% | 242 |
| P2 | `gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2` | 不变 | 100% | 537 |
| P3 | `github.com/…/README.md` | `developer.mozilla.org/…/JavaScript/Guide/Introduction` | 100% | 150 |
| P4 | `developer.chrome.google.cn/docs/…` | `en.wikipedia.org/wiki/Translation` | 100% | 688 |

- 候选里 `www.gnu.org/philosophy/free-sw.html` **Edge 侧 TLS 失败**
  （`ERR_SSL_VERSION_OR_CIPHER_MISMATCH`，curl 能通、浏览器不行）→ 弃用；
- `www.rfc-editor.org/rfc/rfc9110.html` 稳定但 4659 个文本块（翻译量太大）→ 弃用；
- **代码托管（GitHub README）的覆盖点**改由本地夹具页承担
  （`tests/comparison/fixtures/rich.html`：行内代码、长 URL、嵌套 inline）；
- 新页里 `docs.python.org` / `developer.mozilla.org` **没有站点规则**
  （维基有 `*.wikipedia.org` 规则）→ 三页覆盖「无规则页面」+「有规则页面」两种情形；
- 同步改了 `tests/comparison/run.ts` 的 `PAGES`、docs/delivery/DESIGN.md §8.6。

### 2.0.6 换页后暴露的三个真缺陷（2026-10-30 · 已修）

换页（P1 = python 文档站）后，抓包对照原版真实请求体，暴露出**三处复刻缺陷**
（登记见 `docs/process/ALIGNMENT-ORIGINAL.md` F-005 / F-006 / F-007）：

| # | 缺陷 | 原版 | 我们（改前） | 证据 |
|---|---|---|---|---|
| F-005 | 命中排除项的「保留原文」元素被**整块排除** | 排除项命中时，「保留原文」的元素**不排除**（→ 变占位符） | 整块丢掉（连文字一起） | 原版 `M9()` entry.js:16700 |
| F-006 | in-place 配对的源节点口径不对 | 源节点只取**有内容的**文本节点（`nde()`） | 取全部（含空白）→ 节点数对不上 → **in-place 全部退路** | 原版 `nde()` 19590、`Cqe()` 19673 |
| F-007 | 采集器把「`imt-state` 变了」当翻译启动信号 | 该属性 = **配置里的模式**，与是否正在翻译无关 | 判「未生效」→ 再按一次 → **把刚起来的翻译取消了** | 原版侧 4 组采到 0 段译文 |

**F-005 的实测证据**（python 文档站，抓包）：

| | 发给引擎的字符串 |
|---|---|
| 原版 | `the operators @0# , @1# , @2# and @3# can be used to perform arithmetic; parentheses ( @4# )` |
| 我们（改前） | `the operators , ,  and  can be used to perform arithmetic; parentheses ()` |
| 我们（改后） | `the operators <code id=0><span id=1>+</span></code>, …`（HTML 形态，与原版同形） |

`<code class="docutils literal notranslate">` 同时命中
`generalRule.additionalExcludeSelectors` 的 `.notranslate`
与 `generalRule.stayOriginalTags` 的 `code` → 原版按 `M9()` **不排除**它。

**F-006 的实测证据**（仅译文模式，python 文档站）：

| | 译文元素个数（我们 vs 原版） |
|---|---|
| 改前 | 113 vs 15（我们几乎每段都插元素 → in-place 全退路） |
| 改后 | 待重采（预期与原版同量级） |

**F-007 的实测证据**（`en.wikipedia.org`，2026-10-30 采集）：
原版侧 4 个组合全部 **0 段译文**，我方侧 508～725 段 —— 判据改成
「`mode === 'original'` → 再按一次 / 有译文元素 → 成功 / 仅译文模式用可见文本指纹」。

### 2.0.7 换页后暴露的两个新缺陷 + 一个默认值偏差（2026-10-31）

| # | 缺陷 | 原版 | 我们（改前） | 证据 |
|---|---|---|---|---|
| **F-008** | **零面积**的段落容器永远等不到「相交」→ 整段不译 | `<option>` 属于 `<select>`（有面积）→ 一并译（22 个） | `<option>` 的 rect 是 0×0 → IntersectionObserver 永不报相交 → **整段不译** | 原版按「容器分组」遍历（`buildContainerSelectors`）；我们 `src/content/index.ts` 逐容器观察 |
| **D-019** | 翻译范围（`translationArea`）的**默认值**与原版相反 | 默认 **`"main"`**（保留规则排除项 + 正文范围） | 默认 `"body"`（清空白名单与排除项）→ 整页照译 | 原版 `MG.js:71`；`entry.js:111119` / `111125` |
| **D-018** | 仅译文模式的 in-place 成功率低于原版 | 原版：22 段里只剩 15 个译文元素（其余 in-place） | 我们：113 个译文元素（几乎全退路） | 原版 `ode()` 19768 / `Cqe()` 19673 |

**F-008 的改法**：观察目标取「容器没有面积时，**向上最多 3 层**找第一个有面积的祖先」。
- 3 层刚好覆盖「`<option>` → `<select>`」这种**控件内部**的情况；
- 不能一路找到页面级祖先 —— MDN 侧边栏（折叠态）整条链都是 0×0，
  一路往上会找到页面主容器 → 侧边栏几十个链接被一起译（实测多译 94 段）。

**D-019 的改法（部分）**：
- 默认值改成 `"main"` → 站点规则的 `excludeSelectors` 重新生效
  （en.wikipedia 多译 **18.5% → 9.0%**）；
- `bodyRule` 加进 `CONSUMED_RULE_FIELDS`（站点规则的 `bodyRule.add` 现在会合并）；
- **正文范围收敛没做**：原版按 `bodyNode` 遍历（`entry.js:18849` 的正文识别算法），
  我们只有近似启发式 —— 实测在 MDN 上**少译 40 段** → 宁可整页扫描
  （多译 17.8% = 页脚）也不冒漏译的风险。F-004 仍是前置。

### 2.0.8 撤回 D-020：Bing 的双语模式**本来就是 HTML 形态**（2026-11-01 · 本轮重点）

上一轮（`8c62f24` / `9bb5f23`）登记的 **D-020** 说「原版 Bing 双语模式走
**文本形态 + `@N#` 占位符**」，据此改了服务配置。**本轮实测推翻**。

**证据三条**：

1. **抓包侧别标错**（根因）——那句 `the operators @0# , @1# , @2# and @3# can be used …`
   出自**我们自己的**请求，不是原版的。
   2026-11-01 08:27 **同轮、同页面、两侧同时抓**：
   | | 请求体 |
   |---|---|
   | 原版 | **HTML 形态**：`<c0><c1>%3E%3E%3E</c1></c0>` |
   | 我们（改后） | **文本形态**：`the operators @0# , @1# , @2# and @3# can be used …` |

   → 改成了**偏离原版**。

2. **前提不成立** —— 实拉服务端配置
   `https://config.immersivetranslate.com/default_config.json`：
   `translationServices.bing` 与**内置配置逐字段相同**
   （`placeholderDelimiters: ["<code>","</code>","b"]`、`enableRichTranslate: true`、
   `richTag: "c"`，**没有** `dualEnableRichTranslate`）。
   六个服务（google/bing/deepl/openai/claude/gemini）**全部**与服务端一致。

3. **原版代码支持 HTML 形态** —— 按 `wc()`（`mK_2.js:18904`），双语模式命中
   `o.dualEnableRichTranslate == null` 分支 → 返回 `o.enableRichTranslate && a`
   → **true** → 走 HTML 形态。

**处置**：
- 移除 `RUNTIME_SERVICE_OVERRIDES`；`getServiceConfig()` 回到纯内置配置；
- bing 保持 `placeholderDelimiters: ['<code>','</code>','b']`、`richTag: 'c'`、
  `enableRichTranslate: true`、**无** `dualEnableRichTranslate`；
- `docs/process/ALIGNMENT-ORIGINAL.md` D-020 标为**已撤回**，E-002 补上「范围仅限站点规则」；
- `docs/delivery/DESIGN.md` §4.4 补上「服务端服务定义与内置逐字段相同」的实测结论。

**回滚后验证**（2026-11-01，python 文档站，Bing 端点，两侧同轮）：
我们与原版**同为 HTML 形态**，请求体形态逐条可比
（原版 `<c0><c1>%3E%3E%3E</c1></c0>` ／ 我们 `<c0><c1>%3E%3E%3E</c1></c0>`）。

**顺带修掉**：HEAD 上 `npm run typecheck:worker` 是**失败**的 ——
`src/background/index.ts` 从 `registry.ts` 导入 `ServiceConfig`（那里没再导出），
改为从 `services/base.ts` 导入。

### 2.0.9 采集污染 + 语言检测 `und`（2026-11-03 · 本轮重点 · 两条真缺陷）

2026-11-02 那版 Chrome 矩阵里 **P4 漏译 26.0%（C1）/ 38.3%（C2）** 看着像实现缺陷，
本轮定位到**两个不同来源**的问题，其中一条是**采集工具自己的 bug**。

#### ① 采集器从不禁用「对侧扩展」→ 两侧在同一页面上互相污染

`tests/comparison/collect.ts` 里 **`setExtensionEnabled()` 定义了却从来没有被调用**
（全仓库只有定义处一个命中）→ 采「我们」这一侧时，**原版扩展仍然开着**，
它在同一个页面上翻译（`imt-state=translation` / 双语）：

- 原版把英文**原地换成中文**（仅译文模式）→ 我们扫到的段落已经是中文
  → 逐段源语言判定判成 `zh` → **同语言跳过** → 我们几乎不译；
- 原版是双语模式时，它的译文是**兄弟节点** → 我们的扫描器把它并进段落
  → 段落变成中英混排 → 同样被同语言规则跳过。

**实测（2026-11-03，Chrome 接管模式，en.wikipedia.org/wiki/Translation）**：

| 条件 | 我们翻出的段数 |
|---|---|
| 原版扩展**开着**（= 现在的采集行为） | **266** |
| 原版扩展**禁用**（干净页） | **483** |

⇒ **2026-11-02 Chrome 矩阵的「我们」侧数据全部作废**（漏译/多译都被污染）。
⇒ 修法：采集每一侧前**禁用对侧扩展**（`setExtensionEnabled` 本来就是干这个的）。

**修完的实测（P4-C2 双语×Bing，Chrome，2026-11-03）**：

| 指标 | 污染时（2026-11-02） | 隔离后（2026-11-03） |
|---|---|---|
| 我们翻出的段数 | 266 | **448** |
| 漏译 | 38.3% | **3.2%** |
| 多译 | 0.0% | 6.9% |
| 落点 | 0.0% | 0.0% |
| 措辞 | 33.1% | 31.2% |

剩余两处的性质（已用 `/tmp/an3.mjs` 逐条看过）：
- **多译 31 段** ≈ 全是**参考文献列表**（`OL > LI > SPAN`）+「References[edit]」标题 ——
  原版不译它们（原版用的是**服务端站点规则**，内置 801 条里没有这条排除）→ **E-002**；
- **漏译 14 段** ≈ 原版**自己注入的悬浮面板**（字号 小/标准/大、宽度、颜色……）
  被采集成「译文段落」—— 原版把自己的 UI 也扫进来了 → **不是我们的锅**；
- **措辞 31%** 仍是最大的一块 → 批次组成（P4 是长页）。

#### ② 逐段语言检测返回 `und` → Bing 端点 400 → 整批段落不译

Chrome 自带的 `LanguageDetector`（本机有模型）对部分段落返回 **`und`**（undetermined）。
我们把它当源语言原样发出 → 请求变成
`https://edge.microsoft.com/translate/translatetext?from=und&to=zh-Hans` → **400**
→ background 把整批填空串 → **该批段落一个都没译**。

干净页实测：**104 个请求里 9 个 400**（全是 `from=und`），
未译的长段（`Compounding the demands…` / `Traditions of translating…` 等）正是这些批里的段落。

⇒ 修法：`und`（以及空串）视同 `auto` → 回退脚本判定 `guessLanguage()`。

#### ③ 采集器触发「我们」这一侧的方式也要改（**用户要求**：popup 别开成标签页）

现状：`triggerTranslation()` 的 ours 分支**把 `popup.html` 开成独立标签页**再发消息
（用户 2026-11-03 指出这样**不工作**：作为标签页打开的 popup 没有 activeTab 权限，
且用户要求 popup 要**按正常方式**打开）。
改法：从**我们自己的 service worker 上下文**直接
`chrome.tabs.sendMessage(tabId, {type:'translate:start', payload:{to}})`
（内容脚本监听的就是 `translate:start`，见 `src/content/index.ts:3397`）。

> **仍会用扩展页唤醒 SW**（`wakeUpExtension()` / 抓包工具）：那只是为了让懒启动的
> service worker 醒过来，**优先用 `options.html`**，popup 页只作兜底 ——
> 触发翻译**一律不走 popup**。

#### 本轮已改（代码层面）

| 位置 | 改动 |
|---|---|
| `tests/comparison/collect.ts` | ① 采集时**禁用对侧扩展**（我们侧=禁原版，且在**开页之前**；原版侧=禁我们，查完 tabId 后禁，随后原版分支的 `page.reload()` 清干净）；采完在 `finally` **恢复成启用** ② ours 侧触发改成 **SW → content 的 `translate:start`**，不再开 popup 标签页 ③ 修 `evaluateInTarget` 模板串 bug：`${'${tabId ?? null}'}` 会把占位符**原样**注入浏览器 → 运行时 `ReferenceError`（四个 helper 全中） ④ **`serviceWorker()` 加存活探测**：扩展重启后旧 SW target 还在列表里但上下文已拆掉 → 对它 evaluate 会挂到 protocolTimeout（180s）→ 整轮采集卡死。改成逐个试 `1 + 1`（⚠️ 探测超时的**不要拉黑**，刚重启的 SW 需要时间起来）⑤ `wakeUpExtension()` 优先用 `options.html`（不再优先开 popup 页），且**重启扩展后要再叫醒一次** ⑥ 采集开始时**确保本侧扩展是启用的**（上一轮挂掉会把它留在「禁用」→ 扩展页 `ERR_BLOCKED_BY_CLIENT` → SW 起不来 → 报「未找到 service worker」）⑦ **「对侧」不能取 `myExtensionId`**（那是**本侧**的 id → 采原版时会把原版自己禁用掉）；⑧ **认原版的判据要比对按键值**（`toggleTranslateTheWholePage` 的 `suggested_key.default === 'Alt+W'`）——我们也有同名命令（`Alt+Shift+W`），只判「有没有绑键」会把**我们自己**认成原版 |
| `src/content/source-language.ts` | `und` / `unknown` / 空串视同 `auto` → 回退 `guessLanguage()`（**新增 4 条单测**） |
| `src/background/index.ts` | 发请求前 `normalizeLangCode(from)`（`und` → `auto`），引擎侧兜底 |

> ⚠️ **「禁用了对侧扩展」与快捷键**：禁用/启用扩展会让 Chrome 重算全局快捷键分配
> → 当年因此放弃了隔离。**现在原版侧的主触发路径是「从原版 SW 发消息」**（不依赖快捷键），
> 快捷键只是兜底 → 隔离重新可行。实测原版侧仍能触发。

#### ④ 排除标签没有让位「保留原文」→ `<kbd>` 的文字被丢掉（F-011）

2026-11-03 的矩阵里 P3-C1/C2 有两条措辞差异是「如果按住 **键**的同时按下 **键**」
（原版：「如果按住 **Shift** 的同时按下 **Enter**」）—— **键名没了**。

**根因**（原版证据）：
- 原版把 `excludeTags` **折进** `excludeSelectors`（`entry.js:595565`）；
- 排除判定 `M9()`（`entry.js:522454`）的顺序是「命中排除项 → 再看是否命中
  **保留原文** → 命中就不排除」；
- `<kbd>` **既在 `excludeTags` 里、又在 `generalRule.additionalStayOriginalSelectors` 里**
  → 按原版口径它**不被排除**，而是当「保留原文」（占位符 → 译后还原）。

我们：(a) 没实现 `additionalStayOriginalSelectors`（原版 31 条，含 `kbd`）；
(b) 排除标签的判定**没给「保留原文」让位** → `<kbd>` 整棵被跳过。

**已改**：`user-settings.ts`（新增两个字段 + 原版默认值）、
`content/index.ts`（保留原文选择器 = `stayOriginalSelectors ∪ additionalStayOriginalSelectors`）、
`content/scanner.ts`（排除标签让位保留原文）+ 2 条单测（**233/233**）。

### 2.0.10 动态重扫（D-024）：实现 + 两个回归修复（2026-11-04）

**背景**：原版有整套「动态重扫」配置（`generalRule.enableDynamicIgnore` /
`mutationConfig` / `mutationObserverLimitTargetSelectors` / `mutationChangeDelay` …），
页面 DOM 变化后会把新增段落**再翻一次**。我们此前**只在触发时扫一次**。

**实现**（2026-11-03 已提交 `bfb49dc`）：`src/content/scanner.ts` 加
`skipOwnTranslations`（跳过 `data-imt-agent` 的译文元素）与 `idOffset`；
`src/content/index.ts` 加 `rescanDynamicContent()` / `setupDynamicRescan()`
（MutationObserver + 去抖重扫）。

**2026-11-04 修了两个把矩阵打坏的回归**（都是「实现忠实度」与「延迟渲染」打架）：

| 回归 | 现象 | 根因 | 修法 |
|---|---|---|---|
| R1 | P2 多译 **0.5% → 71.7%** | 重扫把新段落**直接翻译** ⇒ 整页都被翻一遍 | 首轮只翻「视口 + 2 屏」（原版的**延迟渲染**）⇒ 重扫的新段落也要走**同一套 IntersectionObserver**，进视口才翻（`enqueueForVisibility`） |
| R2 | P2 多译 **0.5% → 27.3%**、多出 70 条重复 anchorPath | 去重只靠 `translatedContainers`（容器弱引用集合）——但**译文插入后 DOM 结构变了** ⇒ 同一段算出来的**公共祖先容器不同** ⇒ 拦不住 ⇒ 同一段翻两遍 | 加**源文本级去重** `translatedTexts`（归一化去空白）：登记进观察器时、入队时都记一次；重扫时同文本跳过 |

**复测（2026-11-04）**：
- 探针 `tools/probe-dynamic-rescan.mjs`（本地页：首段立刻存在 + 首轮翻完后手动插入第二段）：
  内容脚本日志 `[content] 动态重扫：1 段新内容`，插入的段落**被补翻 ✓**，
  首段译文份数 = 1（**没翻两遍 ✓**）；
- Chrome **P2-C1** 重采：**译文段落 196 = 原版 196**，
  漏译 1.0% / 多译 1.0% / 落点 0.5% / 回声 6.1% / 措辞 6.2% ⇒ **✅ 达标**。

> ⚠️ **探针踩过的坑**（别再踩）：
> - MV3 的 SW 是**休眠**的 ⇒ `browser.targets()` 里**没有**我们的扩展 ⇒
>   扩展 id 要从 `chrome://extensions` 的 shadow DOM 读（`tools/chrome-ext-state.mjs` 同款）；
> - `file://` 页面连不上内容脚本（**「允许访问文件网址」没开**）⇒ 探针页走本地 http；
> - 译文是段落的**后代**（不是祖先）⇒ 查译文要用 `querySelector`，**不能用 `closest`**；
> - 页面会被 Chrome 缓存 ⇒ 探针 URL 带 `?t=<时间戳>`。

### 2.0.11 「多译」的根因定位：不在规则数据，在**正文范围 / 容器**（2026-11-04）

动态重扫收尾后重采整轮 Chrome 矩阵（16 组），
逐组把「我们多译出来的段」按文本和路径列出来：

| 页面 | 我们多译的到底是什么 | 原版为什么不译 |
|---|---|---|
| P1（python 文档） | 页脚整块（`index/modules/next/previous`、语言与版本下拉框、主题选择器）、`© Copyright…`、**脚注区**（`Footnotes` 标题 + 两个 `<aside>` 脚注） | 这些都不在原版发请求的段落里 |
| P3（MDN） | **页脚区**（`Help improve MDN` / `Learn how to contribute` / `This page was last modified…` / `View this page on GitHub…`）+ 「See also」里的 2 条 | 同上 |
| P4（en.wikipedia） | **Notes 与 References 两个 `<ol>` 里的 50+ 条参考文献条目**（`Cf. a supposed comment by Winston Churchill…` 等） | 同上 |

**先排除「规则数据」这条线**（2026-11-04 实测，结论与早前不同）：
- 用新探针 `tools/probe-original-context.mjs` 从**原版的 service worker** 里
  读出它**运行时**的服务端配置（`chrome.storage.local` 的 `buildinConfig`），
  落盘为 `recovery-v1.34.4-unpack/original-server-config-2026-11-04.json`。
- 与我们内置的 `recovery-v1.34.4-unpack/original-default-config.json` **逐字段深比较**（键序无关）：
  站点规则 **805 vs 801**（新增 4 条；真正内容不同的只有 10 条：
  `windhawk` / `twitter` / `common-vtt` / `github` / `toonily` / `poipiku` /
  `unity-learn` / `hbomax` / `zdf.de` / `atcoder`），
  **维基 / MDN / python 文档的规则完全一致**；
  `generalRule` 167 个字段**只有 1 个**真的不同（`advanceMergeConfig`）。
- 且**整页口径下原版会清空** `selectors` / `excludeSelectors` /
  `excludeSelectorsRegexes` ⇒ 排除项**不可能**来自规则。
- ⇒ **E-002 不是主因**（早前判断已修正，见 ALIGNMENT E-002 / D-019）。

**⇒ 差异只能在「扫描范围 / 容器」这一层**：
原版在整页口径下**也不是整页都扫** —— 它仍然用
`bodyNode` / `articleNode` 圈范围（`Vce()` + `jp()` 的容器登记），
我们却是整页扫描（`src/content/index.ts` 的 `translatePage()`）。
⇒ **D-019「正文范围收敛」从「搁置」重新变成头号待办**。

**同时定位到的三个新差异**（已登记 ALIGNMENT）：
- **D-025 译文外壳形态（行内 / 块级）两侧不同**：P2 31 处、P4 33 处、P1 6 处、P3 2 处。
  例：`<td>` 里只有链接的单元格，原版用**块级**外壳、我们用行内；
  `<th>` 里的短标题，原版用**行内**、我们用块级。判据未定位，暂不改实现。
- **D-026 维基引用标记 `[N]` 前原版有空格、我们没有**：
  已排除「中英空格后处理」（我们的 `insertCjkSpacing()` 与原版 `Mb()` 逐条等价，
  且 `Mb()` 产不出这个空格 —— `。` 不在原版的 CJK 判定区间 `[一-龥]` 里）
  ⇒ 差异在**请求形态**。
- **D-027 原版有 loading 指示器、我们没有** —— 副作用是**采集竞态**：
  采集器「等译文数量不变」在原版那边可靠（有 loading 元素顶着），
  在我们这边会在「等下一批」的间隙里**提前收工** ⇒ 采到半张页面
  ⇒ **报出假的漏译**（MDN 第 6～8 节 / 第 10～12 节整段没译，换个时段就不一样）。
  ⇒ 已修**采集器**：我们这一侧额外等**我们自己的 SW** 报 `status.running === false`。
  loading 指示器本身**未实现**（形态未取证，按铁律先不动）。

### 2.1 四个功能缺口（DESIGN §15 剩余项）

| 项 | 实现 | 证据 |
|---|---|---|
| **仅译文 in-place mapping** | `src/content/in-place.ts` + `index.ts` 的 `renderParagraph()`/`switchMode()` | 原版 `ode()` 19768、`Cqe()` 19673、`zN()` 19641、`ide()` 19589、`Tqe()` 19551、`tde()` 19543、`Z3()` 19890、`wqe()` 19859 |
| **富文本占位符** | `src/content/rich-text.ts`（`buildRichText`/`restoreRichVariables`）+ 扫描器把「保留原文」的行内元素收进 `Paragraph.parts` | 原版 `Rce()` 18046、`t1()` 17890、`jre()` mK_2.js:18773；`stayOriginalSelectors` 的合成见 entry.js:19126 |
| **首屏优先** | ⚠️ 2026-10-29 更正：改为 IntersectionObserver **增量**翻译（原版不按视口重排，见 §2.0） | `visibleObserverScreens` = `[0,0,2,0]` |
| **首字下沉** | `src/content/scanner.ts` 的 `isDropCapLetter()` | entry.js:17305 |

**仅译文模式此前是错的**：此前是「插入译文元素 + 原文照旧显示」→
页面上同时出现原文和译文。现在按原版：译文**写回原文的文本节点**
（原文位置变成译文）、不插入译文元素；配对失败（源/目标文本节点数不等）
才退回「插入译文 + 清空原文」。模式切换回双语时按 `Z3()` 语义还原。

**富文本的 HTML 形态**已按原版算法实现（2026-10-30，登记在
`docs/process/ALIGNMENT-ORIGINAL.md` D-012）：Google / Bing 走 HTML 形态，
Bing 的 `<c0>` rich tag 形态也实现了。

### 2.2 夹具页抓出的三处行为差异（都已修）

夹具断言是拿**原插件实采的黄金样本**比对的，因此能发现「读代码读不出来」的差异：

1. **`noTranslateRegexp` 从未接线** —— `matchesNoTranslate()` 定义了但没人调用，
   于是 `•••` / `A` 这类段落我们照译、原版不译。
   已按原版的段落级过滤接上（`entry.js:23181` / `$d`，`mK_2.js:10919`）。
2. **译文与原文相同 → 原版不产生译文元素** —— 实测 `GitHub` / `Python 3` / `北京` /
   `JavaScript` / `ABCD` / `123` / 一个超长单词：引擎原样返回，原版直接丢弃。
   这也是对比测试「回声」指标的来源（我们曾经有 108～153 条回声）。
3. **译文类名缺主题类** —— 原版恒带
   `immersive-translate-target-translation-theme-none-*`
   （配置里 `translationTheme` 是 `null`，运行时取 `none`）。已接入 `translationTheme`。

### 2.3 新增的夹具资产

| 文件 | 作用 |
|---|---|
| `tests/comparison/fixtures/edge-cases.html` | 边界用例：空段落、纯符号、单字符、超长行、嵌套 inline、深层嵌套 block、`<pre>`、数学公式 |
| `tests/comparison/fixtures/rich.html` | 富文本：`<b>`/`<i>`/`<a>`/`<code>`/`<img>` 混排与落点边界 |
| `tests/comparison/fixtures/expected.json` | **黄金样本**：从原插件 v1.34.4 实采（段落数、落点路径、类名、形态、译文） |
| `tests/comparison/fixtures/capture.ts` | 黄金样本采集器（把夹具页挂到 `127.0.0.1`，用原插件翻一遍） |
| `tests/comparison/fixtures.test.ts` | 9 条精确断言（jsdom，进 CI） |

---

## 3. 对比矩阵

> ⚠️ **2026-10-27 那批原版侧结果作废**：原版侧的引擎设置没生效
> （「双语×Google」与「双语×Bing」输出完全相同，都是原版默认的 bing），
> 措辞指标失真。修好后已重采 P2/C1 验证（措辞 68.1% → 30.7%），
> 其余 15 组需要重采。

完整结果见 `docs/process/reports/COMPARISON-REPORT.md` 最后一节（`2026-10-28 · edge`，16 组）。

**采集**（两侧各 16 组，Edge）：

```bash
npm run build
npm run test:comparison -- --browser=edge --side=ours      # 我们侧
npm run test:comparison -- --browser=edge --side=original  # 原版侧（1.34.4）
npm run test:comparison -- --browser=edge --report           # 比对并追加报告
```

> ⚠️ **`--side` 是本轮新增的参数**：原版侧要装原插件、耗时约 40 分钟，
> 两侧可以分开跑、互不覆盖。
> ⚠️ **不要 `rm -rf tests/comparison/results/edge`**：那会连原版侧的结果一起删掉
> （本轮已犯过一次，白跑 40 分钟）。要重采某一侧就只删那一侧的文件。

### 3.1 矩阵（edge，16 组）

页面：**P1** python 教程 / **P2** gpe 维基 / **P3** MDN / **P4** en.wikipedia
（全部经 `tools/probe-page-stability.mjs` 实测 3 会话 Jaccard 100%）。

最新矩阵见 `docs/process/reports/COMPARISON-REPORT.md`（**只保留最后一次运行**，报告已改为重写而非追加）。

> ⚠️ **两侧必须是同一轮采集**。上一版矩阵（2026-10-30 采原版侧、
> 2026-11-01 采我们侧）**两侧构建不同**（我们这边修过 F-005～F-008），
> 措辞数字会失真 → 本轮两侧都重采。

#### 3.1.1 Chrome（2026-11-03 · 隔离后重采 + kbd 修复 · **当前基准**）

> ✅ **采集器修好「两侧互相污染」后重采**（§2.0.9）+ **F-011（`<kbd>` 文字丢失）**修完重采
> → **16 组全跑完，6 组达标**（此前 0～1 组）。
> ⚠️ 采集器新增「**原版侧数据降级**」检测（仅译文模式：原版侧未译块明显偏多
> → 端点限流 → 该组标 **⚠️ 不可信**，需重采原版侧）。
> （P3-C3 的 10.5% 就是这么来的 —— 重采后 **0.8% ✅**。）

| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 | 判定 |
|---|---|---|---|---|---|---|---|
| P1 | C1 双语×Google | 0.0% | 22.9% | 0.8% | 0.0% | 22.0% | ❌ |
| P1 | C2 双语×Bing | 1.7% | 13.4% | 1.7% | 0.0% | 14.7% | ❌ |
| P1 | C3 仅译文×Google | 0.0% | 0.0% | 0.0% | 0.0% | 12.9% | ❌ |
| P1 | C4 仅译文×Bing | 0.0% | 0.0% | 0.0% | 0.0% | 9.1% | ❌ |
| P2 | C1 双语×Google | 1.0% | 1.0% | 0.5% | 6.1% | 6.2% | ✅ |
| P2 | C2 双语×Bing | 2.7% | 3.7% | 0.5% | 6.3% | 4.9% | ❌ |
| P2 | C3 仅译文×Google | 0.0% | 0.0% | 0.0% | 0.0% | 2.6% | ✅ |
| P2 | C4 仅译文×Bing | 0.0% | 0.0% | 0.0% | 0.0% | 3.7% | ✅ |
| P3 | C1 双语×Google | 0.0% | 9.9% | 0.0% | 0.0% | 2.7% | ❌ |
| P3 | C2 双语×Bing | 1.4% | 0.0% | 0.0% | 0.0% | 5.5% | ✅ |
| P3 | C3 仅译文×Google | 0.0% | 0.0% | 0.0% | 0.0% | 0.8% | ✅ |
| P3 | C4 仅译文×Bing | 0.0% | 0.0% | 0.0% | 0.0% | 1.1% | ✅ |
| P4 | C1 双语×Google | 0.0% | 11.9% | 0.0% | 0.0% | 15.5% | ❌ |
| P4 | C2 双语×Bing | 0.0% | 15.0% | 0.0% | 0.0% | 30.3% | ❌ |
| P4 | C3 仅译文×Google | 0.0% | 3.1% | 0.2% | 0.0% | 13.4% | ❌ |
| P4 | C4 仅译文×Bing | 0.1% | 3.0% | 0.1% | 0.0% | 20.8% | ❌ |

**四个可读信号**：
- **漏译基本清零**（0.0%～2.7%）→ 之前 P4 的 26%/38% 是**采集污染**，不是实现缺陷；
- **落点 ~0%、回声 ~0%** → 这两项已对齐；
- **仅译文模式（P1/P2/P3）漏译/多译/落点/回声全 0** → 只剩措辞；
- **多译集中在「双语」模式**（P1 13%～23%、P3 10%、P4 12%～15%）→ **正文范围**（D-019）：
  原版只译**正文容器**（`bodyRule` → `bodyNode`，靠 **Readability** 识别），我们译整页。
  ⇒ 要收敛得引入 Readability（SPEC §3.2 已排除）→ 暂留为已知差异。

**本轮修复带来的变化**（对照 2026-11-02 那版）：

| 组合 | 之前 | 现在 |
|---|---|---|
| P3-C1 措辞 | 5.5% | **2.7%**（F-011：`<kbd>` 的 Shift/Enter 回来了） |
| P3-C2 | 多译 10.8% / 措辞 5.4% | **多译 0.0%** / 措辞 5.5% → **达标** |
| P4-C1 漏译 | 26.0% | **0.0%** |
| P4-C2 漏译 | 38.3% | **0.0%** |

**逐条定位（2026-11-03 复核）**：

| 现象 | 性质 | 依据 |
|---|---|---|
| P1 多译 35 段 = 20 个 `<option>`（语言下拉，两个 select）+ 脚注 `<aside>` + 页头导航 | **D-019 正文范围**（原版用服务端规则 + `bodyNode` 收敛） | 逐条看过 `tests/comparison/results/chrome/P1-C1.*.json` |
| P4 多译 76 段 ≈ **参考文献列表**（`OL>LI>SPAN`） | **E-002**（服务端站点规则比我们内置的多一条排除） | 同上 |
| P4-C1 多译 65.5% | ⚠️ **原版侧那组只采到 164 段**（正常 429～431）→ **原版侧这组数据不可信**，需重采 | `matrix3.log` |
| **P4-C3/C4 仅译文模式的残留差异** | ✅ **已修（对比器层）**：不是实现差异，是**源文本对位**的问题 —— 仅译文模式下两侧可见块数量不同（我们多 34～35 段参考文献列表），而**按序号回退**的源文本会**整体错位一格** → 后面所有块配错 → 报出「1 段漏译 + 2 处落点差异」的假差异。改成**按文档顺序对齐**（`compare.ts` 的 `buildSourceLookup`）后：**P4-C3 落点 2 → 0**、**P4-C4 漏译 1 → 0** | 顺带发现第二个 bug：**两侧共用了「我们」那一份双语采集**当源文本 → 原版侧的源文本全是错的 → 已改成**两侧各用各的** |
| P3 措辞 4 处：「如果按住 **键**的同时按下 **键**」 | **真缺陷（已修，F-011）**：`<kbd>` 的文字我们**丢掉了**（`excludeTags` 含 KBD → 我们整棵子树跳过），原版把它当「保留原文」token 还原 | `P3-C1` 两侧 DOM 对照：原版译文里有 Shift/Enter，我们没有 |
| P2-C2 漏译 5 段（`Log in` / `FAST` / `France` / `Definitions from Wiktionary` / `Data from Wikidata`） | **不是我们的锅**：这 5 段我们**扫到了**（本地用 scanner 跑 navbox 片段验证过：`FAST` 正常成段），但**引擎返回的译文与原文相同** → 按原版口径「译文==原文 → 不产生译文元素」→ 被跳过；原版那边引擎给了不同结果 | `tmp-scan-fast.mjs`（已删）+ 两侧 DOM 对照 |
| P1 措辞 26 处：7 处是**语言下拉**（引擎对同一输入两次给不同结果）、5 处是 **D-021（标题的 ¶ 丢了）**、其余是引擎的上下文敏感性 | 混合 | `P1-C1` 逐条看过 |

#### 3.1.5 采集器的一处关键缺陷（2026-11-02 修正）

仅译文模式 in-place 成功后，**原版与我们**都给**段落的公共祖先**加
`immersive-translate-target-inner` + `data-imt-translation-only="1"`
（原版证据：`recovery-v1.34.4-unpack/deobfuscated/content_main/T.js:4286` 的主题 CSS 选择器
`[data-imt-translation-only="1"].immersive-translate-target-inner.…`；
原版页面实测：`<span data-imt-translation-only="1" class="immersive-translate-target-inner">捐</span>`）。

那个元素**不是译文元素**，只是被标记的原文容器 ——
旧采集脚本按 inner 类名全局取 → **两侧都被污染**：
实测 Chrome P4 仅译文×Google：我们「802 条译文段落」里 **287 条是这种假元素**
（`wrapperPath` 为 null）。修正为「**只取 wrapper 内的 inner**」。

⇒ **2026-11-01 那版矩阵（7/16 达标）作废** —— 那些「多译 0%」「措辞 0%」
是被假元素掩盖出来的。**先让尺子准，再修被测物**。

#### 3.1.2 Edge（2026-11-01 同轮 · **数据不可信**）

| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 | 判定 |
|---|---|---|---|---|---|---|---|
| P1 | C1 双语×Google | 16.3% | 2.6% | 0% | 0% | 38.9% | ❌ |
| P1 | C2 双语×Bing | 0.8% | 22.9% | 0% | 0% | 10.2% | ❌ |
| P1 | C3 仅译文×Google | 0% | 0% | 0% | 0% | 65.1% | ❌ |
| P1 | C4 仅译文×Bing | 0% | 0% | 0% | 0% | 65.1% | ❌ |
| P2 | C1 双语×Google | 2.0% | 0.5% | 0.5% | 6.2% | 54.4% | ❌ |
| P2 | C2 双语×Bing | 0% | 3.6% | 0.5% | 6.2% | 6.4% | ❌ |
| P2 | C3 仅译文×Google | 0% | 0% | 0% | 0% | 34.1% | ❌ |
| P2 | C4 仅译文×Bing | 0% | 0% | 0% | 0% | 33.1% | ❌ |
| P3 | C1 双语×Google | 0% | 18.5% | 0% | 0% | 72.6% | ❌ |
| P3 | C2 双语×Bing | 5.4% | 1.9% | 0% | 0% | 3.8% | ❌ |
| P3 | C3 仅译文×Google | 0% | 0% | 0% | 0% | 19.2% | ❌ |
| P3 | C4 仅译文×Bing | 0% | 0% | 0% | 0% | 19.2% | ❌ |
| P4 | C1 双语×Google | 0.7% | 22.5% | 0% | 0% | 68.4% | ❌ |
| P4 | C2 双语×Bing | 0.2% | 22.5% | 0% | 0% | 30.8% | ❌ |
| P4 | C3 仅译文×Google | 0% | 0% | 0% | 0% | 60.3% | ❌ |
| P4 | C4 仅译文×Bing | 0% | 0% | 0% | 0% | 60.2% | ❌ |

⚠️ **Edge 侧不可信**：原版在**仅译文模式**下的引擎切换没生效 ——
「仅译文×Google」与「仅译文×Bing」的措辞**完全相同**
（P1 121/186 = 121/186、P3 126/656 = 126/656、P4 668 ≈ 667），
说明两组用的是**同一个引擎**；Chrome 侧同样两组**不同**。
原因与排查见 docs/delivery/DESIGN.md §8.6

| 现象 | 根因 | 证据 |
|---|---|---|
| **仅译文模式措辞 0.9%～14.4%**（P1-C3 8.6%、P4 13.8%～14.4%） | **D-018：in-place 还原未做** —— 原版把译文**写回原文文本节点**（页面上只剩译文），我们多数段落退路成「插入译文元素 + 清空原文」→ 页面上**原文与译文并存** | ALIGNMENT D-018；原版 `ode()` 19768 / `Cqe()` 19673 |
| **双语模式措辞：Chrome 侧 P1/P2/P3 全 0%，但 P4-C1 31.0%** | 小页的**轮次组成已对齐**（同批同上下文 → 同一句译文）；**大页（en.wikipedia，1108 块）**批次仍不同 → 同一句话在两侧落入不同批次，译文自然不同 | §5.2 轮次组成 |
| P1-C1/C2 漏译多译 2.7%～4.1% | 段落切分与正文范围的边界差（原版 148 段 / 我们 146 段） | F-003 / D-019 |
| P3-C2 漏译 7.6%、多译 11.0% | MDN 的**页脚/侧边导航** —— 原版只译正文容器 `bodyNode`，我们译整页 | ALIGNMENT D-019 / F-004 |
| P4-C1/C2 漏译 10%～17.2%、多译 9.2%～10.3%、**落点 4.0%～9.6%** | 大页 + 页头页脚 + 参考文献列表：原版按 `bodyNode` 收敛正文范围；维基规则的 `excludeSelectors` 只在原版运行时（服务端规则）生效 | E-002 / D-019 |
| 回声 P2-C2 5.7%、P4-C2 2.0% | 双语模式的回声是**有意差异**（原版同时保留原文），按 DESIGN §8.5 不判定 | DESIGN §8.5 |

> **Bing 的请求形态已不是差异来源**（2026-11-01 实测）：
> 两侧同为 **HTML 形态**（原版 `<c0><c1>%3E%3E%3E</c1></c0>` ／
> 我们 `<c0><c1>%3E%3E%3E</c1></c0>`）。见 §2.0.8。

#### 3.1.4 已确认的原版侧「怪行为」（不是我们的锅）

- **原版 + Bing 少译 42 个 `<option>`**：同一页，原版 Google 双语译了 63 个
  `<option>`，原版 Bing 双语只译了 21 个 —— 而那批语言列表**确实发给了 Bing**
  （32 段请求、32 条响应、`"German | Deutsch"` → `"德语 |德语"`），
  但原版**没把它们插成译文元素**。原版 Bing 的 `<option>` 处理与 Google 不同。
- **原版 + Bing 的译文字面不同**：同一句 `Python »`，
  Google 译成 `Python »`（不译），Bing 译成 `蟒蛇 »` —— 引擎差异，不是我们的。

### 3.2 仍未达标的原因

| 编号 | 现象 | 性质 | 状态 |
|---|---|---|---|
| **D-018** | 仅译文模式的 in-place 成功率低 → 页面上原文与译文并存 → **仅译文模式的措辞指标被它主导** | **复刻缺陷**（不是外部差异） | 待修：还原标签时要保留「代码元素前后文字的分段」（§5.2 第 5 项） |
| **D-021** | 标题的「¶」（headerlink 锚点）在译文里丢了 | **复刻缺陷** | 未定位（原版不把这个 `<a>` 编号） |
| U-003 | 原版没译那几个「只有链接」的单元格（`https://…`、`PHP`），我们译了 | 待查 | 原版 Bing 的 html 形态（`<c0>` 标签）可能让端点失败 → 原版静默丢弃 |
| U-005 | 残余措辞差异 | 引擎的上下文敏感性 | → 指向「轮次组成」（§5.2 第 3 项）。**2026-11-01 Chrome 侧**：小页双语措辞已 0%（P1/P2/P3），只剩**大页 P4**（31.0% / 11.8%） |
| E-002 | 页头页脚、GitHub README、Chrome 文档站：原版译的段落比我们多（或反之） | **规则数据错位**：原版运行时用**服务端下发的规则**（服务端 803 条 vs 内置 801 条，285 条有差异） | 已登记，不可消除（需取原版服务端规则版本，离线不可得） |
| U-004 | P1（code.claude.com）两侧 DOM 路径整体错位（`nth-child(5)` vs `nth-child(111)`） | **页面不稳定**（cookie 弹窗、动态导航、401/403） | 已加序号回退；页面本身建议换成稳定站点 |
| **采集口径** | Edge 侧 16 组数据不可信：原版在仅译文模式下**引擎切换没生效**（两组措辞完全相同） | **采集问题**（不是对齐差异） | 待查（§5.2 第 7 项）；**基准改用 Chrome 侧** |

---

## 4. 验证命令

> ⚠️ **本节命令清单为 v0.0.6～v0.0.26 时代整理** —— 命令本身都还有效，
> 但**注释里的数字（条规则 / 用例数 / 门禁步数）已过时**。
> 当前口径（v0.0.468 · 2026-12-18）：
> **808 条站点规则**、单测 **3184/3184**、`check` **13 步**（含 audit:doc-facts 等）、
> 文案键 **709**（中英 1418 条）。

```bash
npm run build                                              # 构建 dist/ 产物
npm run check                                              # 13 步门禁（lint/format/tsc×2/test/verify:config/audit:manifest/verify:i18n/audit:text/verify:parity/audit:ui-controls/verify:snapshot/audit:doc-facts）
npm test                                                   # 3184/3184（e2e 由 MT_E2E=1 显式开启）
npm run typecheck && npm run typecheck:worker              # 类型门禁
npm run verify:config                                      # 配置保真度（808 条规则）
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"  # macOS：Edge CFT 真浏览器
npm run security:scan                                     # semgrep 0 findings（macOS 用 `uv tool install semgrep` 补装）

# 对比矩阵（两侧必须同轮采完再比）
npm run test:comparison -- --browser=edge --side=ours      # 我们侧
npm run test:comparison -- --browser=edge --side=original  # 原版侧（1.34.4，约 40 分钟）
npm run test:comparison -- --browser=edge --report          # 比对并**重写该浏览器那一节**

# Chrome 侧（接管已运行的 Chrome；原版侧走 xdotool 真实按键 → 需要 DISPLAY）
ORIGINAL_PLUGIN_PATH=/tmp/original-plugin-1.34.4 \
npm run test:comparison -- --browser=chrome --attach=http://127.0.0.1:9222 --no-report
npm run test:comparison -- --browser=chrome --report

# 抓包（对比黄金样本的来源）：把原版/我方的真实请求体录下来
node tools/capture-original-network.mjs --side=original --engine=bing \
  --url="https://docs.python.org/3/tutorial/introduction.html"  # → tests/comparison/results/network/original-bing.json
node tools/capture-original-network.mjs --side=ours --engine=bing --url="…"  # → ours-bing.json
```

> **e2e 必须限并发**：每个用例都开一个真浏览器，机器内存 15G 会被吃光。

> **抓包黄金样本是最快的回归手段**：改完富文本/规则相关的逻辑后，
> 跑上面的两条命令，再逐字符比对两边的请求体
> （python 文档站：Bing 两侧应**同为 HTML 形态**且逐条可比 ——
> 原版 `<c0><c1>%3E%3E%3E</c1></c0>` ／ 我们 `<c0><c1>%3E%3E%3E</c1></c0>`）。
> ⚠️ 抓包工具的请求体上限已从 4000 提到 40000 —— 否则大请求被截断，没法逐条比对。
> 比对比矩阵快得多，也不受页面不稳定影响。
>
> ⚠️ **抓「原版」侧时确认流量里有原版自己的域名**
> （`config.immersivetranslate.com` / `ai.immersivetranslate.com` 等），
> ours 侧没有 —— 侧别标错会得出全盘皆错的结论（见 §5.3 的坑）。

---

## 5. 下一步

### 5.1 【进行中】Chrome 矩阵：需要人工操作一次

> **2026-10-31 更新**：Chrome 153 的接管模式有三处失效，已修
> （`tests/comparison/collect.ts`）：
> 1. **HTTP 发现端点没了** —— `/json/version` 返回 **404**
>    → puppeteer 的 `browserURL` 连不上。
>    改读浏览器 profile 的 `DevToolsActivePort`（端口 + `/devtools/browser/<id>`）
>    → 用 **WebSocket 端点**连接（`resolveAttachEndpoint()`）。
> 2. **扩展的 service worker 睡着** —— unpacked 扩展加载后没点过弹窗时，
>    它根本没有 target → 采集器拿不到 worker。
>    改为先打开一次扩展页（popup 会发 `config:get`）把 SW 唤醒（`wakeUpExtension()`）。
> 3. **翻译发到了旧标签页** —— 采集按 URL 找目标标签页 → 之前几轮留在浏览器里的
>    同 URL 页会被选中 → 采到的页面 **0 段译文**。
>    采集前先关掉**带我们扩展痕迹**（`imt-state`）的残留页（用户自己开的同 URL 页不动）。
>
> 另：**按扩展 id 取 service worker**（否则会抓到别的扩展的 worker →
> 打开它的 `popup.html` → `ERR_FILE_NOT_FOUND`）；
> 接管模式给 `evaluate` 设 `protocolTimeout`（残留页卡住时不无限等）。
>
> ⚠️ **CDP 端口在 `127.0.0.1:9222`（IPv4，不是 IPv6）**；
> 本机 Chrome 的 profile 是默认的 `~/.config/google-chrome`
> （`DevToolsActivePort` 在 `~/.config/google-chrome/DevToolsActivePort`）。

**Chrome 侧跑不了的原因**（2026-10-28 查实）：本机 **Google Chrome 153.0.8010.36
是品牌版**，二进制里明确写着 `load-extension is not allowed in Google Chrome, ignoring`，
即**无条件禁止**加载未打包扩展。四条路实测全部不通：

| 路线 | 结果 |
|---|---|
| 命令行 `--load-extension` | 被忽略（Edge 仍认这个参数，所以 Edge 一切正常） |
| `--disable-features=DisableLoadExtensionCommandLineSwitch` | 该 feature 名在 153 的二进制里**已不存在**，开关无效 |
| `--enable-unsafe-extension-debugging` | 同样**不存在**于 153 |
| CDP `Extensions.loadUnpacked`（puppeteer `installExtension`） | 返回了扩展 id，但扩展**没真装上**（访问自己的 popup 得到 `ERR_BLOCKED_BY_CLIENT`） |
| BiDi `webExtension.install`（Chrome 142+ 官方替代方案） | 同样只是返回 id；**实测最小扩展（一个 content script）也不运行** |

**已选定的路线：人工加载扩展 + 采集器接管已有 Chrome**（`--attach` 模式已实现并验证连通）。

> ⚠️ **2026-11-02 实测的坑**：Chrome **必须带 `--remote-debugging-port=9222` 启动**。
> 无参数启动的 Chrome 也会有 `DevToolsActivePort` 文件、端口也可能是 9222 ——
> 但那是 **Chrome 自用的内部 DevTools 端口**，外部客户端的 WebSocket 握手
> 会**一直挂起**（TCP 连上、无响应、无 `open` 事件）。
> 判据：`ps -o args -p <chrome 主进程 pid>` 里能看到 `--remote-debugging-port` 才算对。
> （本机 Chrome 无权被我 kill —— 关用户的浏览器要用户自己来。）

```bash
# 1) 用独立 profile 启动 Chrome，开 CDP 端口
/usr/bin/google-chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-matrix-profile \
  --no-first-run --no-default-browser-check &

# 1b) Chrome 153 会弹「要允许远程调试吗？」（WebUI 气泡）→ 自动点「允许」
tools/chrome-allow-remote-debugging.sh
#    原理：气泡的初始焦点在**「在"设置"中关闭」**（第一个按钮）→
#    Tab 两次到「允许」（最后一个）→ Enter。
#    ⚠️ 只按 1 次 Tab 会点到「取消」= 等于拒绝，握手照样挂起。
#    ⚠️ 采集运行期间别跑（会抢焦点）。
#    注：点过「允许」后 Chrome 会写 Local State 的
#    devtools.remote_debugging.user-enabled=true（已是 true），
#    但 153 **冷启动仍会再问** —— 这是 Chrome 的行为，不是不记住。
#    ⚠️ **不点「允许」= 外部连不上**（2026-11-02 实测：TCP 能连、
#    WebSocket 握手无响应、puppeteer connect 无限等待）。

# 2) 在这个 Chrome 里打开 chrome://extensions
#    → 右上角开「开发者模式」→「加载已解压的扩展程序」，分别选：
#      我们的：/home/yanbaoliang/work/translator-agent/dist
#      原版  ：/tmp/original-plugin-1.34.4
#              （原插件安装目录的副本，已去掉 _metadata —— Chrome 不接受
#                带 _metadata 的目录作为「已解压的扩展程序」；
#                副本在 /tmp，重启机器后可能没了，缺失时按下面重建）
#    → 加载后**点一次两个插件的弹窗**（让 service worker 起来；
#      2026-10-31 起采集器会自己唤醒，但点一下更稳）

# 3) 采集（本机 CDP 绑在 IPv4：127.0.0.1）
npm run test:comparison -- --browser=chrome --attach=http://127.0.0.1:9222 --side=ours
npm run test:comparison -- --browser=chrome --attach=http://127.0.0.1:9222 --side=original
npm run test:comparison -- --browser=chrome --report
```

需要时重建原版副本：

```bash
cp -r "/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0" \
      /tmp/original-plugin-1.34.4
rm -rf /tmp/original-plugin-1.34.4/_metadata
```

- 接管模式**不会关闭**用户的浏览器（只 `disconnect`）。
- 采集器区分两侧扩展：**我们**看 `manifest.name` 含 `translator-agent`；
  **原版**看 `manifest.commands` 含 `toggleTranslateTheWholePage`
  （⚠️ 不能只看 name —— 本机 profile 里还有 TraeWork / Claude / Google 自带扩展）。
- 备选路线（未采用）：下载 Chrome for Testing（Chromium 构建，允许 `--load-extension`）——
  与品牌版 Chrome 的行为差异需登记。
- **2026-11-01 状态：已跑通** —— 用户手工加载了两个扩展
  （原版 `/tmp/original-plugin-1.34.4`、我们 `dist/`），
  Chrome 带 `--remote-debugging-port=9222` 运行，
  **Chrome 侧 16 组全部采完**（7 组达标，见 §3.1.1）。
  采集时需要 `DISPLAY`（`xdotool` 用）且**采集期间别操作别的窗口**
  （`xdotool` 会抢焦点）。
  实际用的命令：
  ```bash
  ORIGINAL_PLUGIN_PATH=/tmp/original-plugin-1.34.4 \
  npm run test:comparison -- --browser=chrome --attach=http://127.0.0.1:9222 --no-report
  npm run test:comparison -- --browser=chrome --report
  ```
  ⚠️ **原版侧必须用 `xdotool` 发真实 Alt+W**（见 §5.3）——
  CDP 合成键在品牌版 Chrome 上**永远不触发** `chrome.commands`。

### 5.1.0 macOS / Chrome 156 路线（2026-11-05 实测）

**结论先说**：**商店版原插件可以直接用** —— 采集器按
`manifest.commands.toggleTranslateTheWholePage` 是否绑 `Alt+W` 认原版，
与安装来源（商店 / 解包）无关。要不要切本地安装只看一件事：
**版本是不是复刻基线 v1.34.4**。商店版会自动升级，版本一漂，
对比矩阵就失去基准；且独立 profile 里还得重新装一次。
本地副本能固定版本、不会自动升级，所以**推荐**用本地副本。

- **Chrome 136+ 的硬限制**：默认 profile 上 `--remote-debugging-port`
  被忽略（Google 官方安全变更）⇒ 必须用非默认 `--user-data-dir` 另起实例。
  用户日常 Chrome 里装的两个扩展**不会**自动出现在采集实例里。
  （`chrome://inspect/#remote-debugging` 的 opt-in 路线能连默认 profile，
  但每次 WS 连接都要点一次「允许？」——16 组 × 2 侧要点几十次，不实用。）
- **本机实测可用的启动命令**（macOS / Chrome 156；`--no-sandbox`、
  `--disable-gpu` 是 WorkBuddy 执行环境的沙箱限制所需，用户自己的终端可省略）：
  ```bash
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    --remote-debugging-port=9222 --remote-debugging-address=127.0.0.1 \
    --user-data-dir=/tmp/chrome-matrix-profile \
    --no-first-run --no-default-browser-check --no-sandbox --disable-gpu
  ```
  ⚠️ **别关这个窗口**：它就是采集用的实例（不是日常 Chrome）。
  ⚠️ Agent 用后台任务启动的 Chrome 会在自动化会话结束时被回收 ⇒
  更稳的是在用户自己的终端跑 `bash tools/chrome-matrix-start.sh`
  （窗口占着终端，不会被回收）。**人工加载的扩展会写进 profile**，
  浏览器重开后仍在，不用重新加载。
- ⚠️ **端口绑在 IPv6**：日志是 `DevTools listening on ws://[::1]:9222/...`，
  IPv4 `127.0.0.1:9222` 被占用时不响应 ⇒ 采集器要用
  `--attach=http://[::1]:9222`。本机已实测
  `puppeteer.connect({ browserURL: 'http://[::1]:9222' })` 成功
  （Chrome/156.0.8078.80）；Chrome 156 的 `/json/version` **没有**返回 404
  （Linux Chrome 153 才有那个坑）。
- **采集器本轮已修 macOS 适配**（F-017）：浏览器可执行文件路径、
  profile 候选目录，以及「接管模式仍强制 `ORIGINAL_PATH` 目录存在」的门槛
  —— 后者此前会让商店版原版在 `connect` 之前就抛「扩展不存在」。
- **原版本地副本已备好**：`~/translator-agent-original-plugin`（家目录，Finder 可见）。
  商店版 id 是 **`bpoadfkcbjbfhfodiogcnhhhpibjhbnh`**（与 Linux/Edge 安装目录里的
  `amkbmndfnliijdhojkpoglbnaaahippg` **不是同一个**，别按旧 id 找）；
  从商店更新端点取 CRX 解包，跳过 `_metadata`，实测
  **manifest.version = 1.34.4**、`toggleTranslateTheWholePage` 绑 `Alt+W` ✓。
  - `tools/prepare-original-plugin.mjs`：从已安装 profile 复制原版（默认产出到
    `~/translator-agent-original-plugin`），支持 `--source` / `--dest`，
    会**打印每个 profile 目录的诊断**（macOS TCC 常返回 `EPERM`，不再静默跳过）。
  - `tools/chrome-matrix-setup.mjs`：副本缺失时自动下载 CRX 解包、校验版本，
    并检查两个扩展是否已加载、打印采集命令。
- ⚠️ **CDP 自动装载不可靠（实测结论）**：`Browser.installExtension` 在 Chrome 156
  上返回 id、SW 也曾出现，但它是**会话级**的 —— 浏览器重启后扩展列表为空；
  采集器为隔离两侧而切换启用开关时会把它标成 `DISABLED`，随后报
  「未找到扩展的 service worker」，`popup.html` 变成 `ERR_BLOCKED_BY_CLIENT`。
  `chrome.developerPrivate.loadUnpacked` 也没有路径参数（`useDraggedPath` 是 boolean）。
  ⇒ 与 Chrome 153 的记录一致：**必须人工加载**。
- **仍需人工（只剩这一步）**：在已打开、开发者模式已开的 `chrome://extensions` 页
  点「加载未打包的扩展程序」两次，依次选：
  1. `~/translator-agent-original-plugin`
  2. `/Users/yanbl/work/translator-agent/dist`
  
  文件选择框里按 **`Cmd+Shift+G`** 可直接粘绝对路径。
  若弹「允许远程调试」气泡点「允许」；加载完用
  `node tools/chrome-matrix-setup.mjs` 自检（应打印两个 ✅）。
- **采集命令**（macOS 必须把 `CHROME_PROFILE` 指向独立 profile，
  供 `findUnpackedExtensionIdByProfile()` 兜底）：
  ```bash
  CHROME_PROFILE=/tmp/chrome-matrix-profile \
    npm run test:comparison -- --browser=chrome --attach=http://[::1]:9222 --side=ours
  ```
  2026-11-05 实测：修掉 F-019 后 **P2-C1 双侧冒烟通过**；
  同日 **16 组全量矩阵跑完**（2h23m、零采集失败），报告见
  `docs/process/reports/COMPARISON-REPORT.md` 的 `2026-11-05 · chrome` 节。
  2026-11-06 又用新质量门重采了 6 + 3 个异常组（见 §0 状态表）。

- **macOS / Edge 16 组（非接管模式）**：Edge 认 `--load-extension`，
  **不需要人工加载扩展、不需要 CDP 端口**。实测 Edge/156.0.4314.50
  headless 启动时 `chrome-extension://<原版 id>/background.js` target 正常注册。
  ```bash
  ORIGINAL_PLUGIN_PATH="$HOME/translator-agent-original-plugin" \
  NO_SANDBOX=1 FORCE=1 \
    npm run test:comparison -- --browser=edge
  ```
  - `ORIGINAL_PLUGIN_PATH`：`ORIGINAL_PATH` 默认是 Linux 上的原版安装目录，
    非接管模式**会**校验目录存在 ⇒ 必须覆盖成本地副本。
  - `NO_SANDBOX=1`：注入 `--no-sandbox --disable-gpu`，规避 macOS 上
    Agent 执行环境的 sandbox / GPU 初始化失败（F-017 ④）；Linux 不用设。
  - 每侧各启动一个临时 profile 的 Edge 实例（`--disable-extensions-except` +
    `--load-extension` 只装当前侧扩展），天然隔离，无需 `--attach`。

### 5.1.1 Chrome 侧采集：原版翻译触发（2026-11-02 全部重查）

**先说结论**：原版在这个 profile 里有**两个**同名/近名扩展，之前一直在跟错的
那个较劲。查清之后，原版触发已经**全自动**，不再需要人工点。

#### ① 认准原版扩展（id / 判据）

| 扩展 id | 是什么 | 判据 |
|---|---|---|
| `amkbmndfnliijdhojkpoglbnaaahippg` | **原版**沉浸式翻译 v1.34.4 | `manifest.commands` 含 `toggleTranslateTheWholePage`（且带 `suggested_key`） |
| `nbmnklcgnddbjafigmlhfjhefcfcggnn` | 另一个 v0.8.1 的翻译扩展（**图标是粉红色**） | `popup/popup.html`、无 `commands` |

⇒ 之前 `tools/chrome-popup-translate.mjs` 用「找粉红色图标」定位，
**点的是另一个扩展** → 所以「popup 已点但原版未开始翻译」。
**该工具已删除**（`tools/chrome-popup-translate.mjs`）。

#### ② 可行的触发路径（现已进采集器）

**从原版的扩展上下文直接给目标标签页的 content script 发消息**：

```js
// 在原版扩展上下文（service worker 或 popup 页）的主世界里执行（CDP Runtime.evaluate）
chrome.tabs.sendMessage(tabId, {
  to: 'content:main',
  from: 'popup:main',
  payload: { method: 'translateTheWholePage', data: { trigger: 'popup', startedAt: Date.now() } },
}, { frameId: 0 })
```

证据：原版 content 的 onMessage 监听按 `to` 的 channel 分发，
channel `main` 由 `DO()` 处理，`method === 'translateTheWholePage'` →
`Ft.translateTheWholePage(data)`
（`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js:26358-26361`；
content 侧监听见 `content_main.js` 的 `GLe()`）。
实测 2026-11-02 在 example.com 上**翻译成功**
（真发 `edge.microsoft.com/translate/translatetext?from=en&to=zh-Hans`，200）。

**必须配套的几件事**（缺一即失败，都是 2026-11-02 实测踩出来的）：

| # | 做法 | 不做会怎样 |
|---|---|---|
| 1 | **触发前刷新页面**（`page.reload()`） | 扩展重启后旧页面的 content script 已失效 → `Could not establish connection. Receiving end does not exist.`；用户实测「手工刷新一下，popup 的翻译按钮就正常了」 |
| 2 | **清掉原版「已翻译 URL」缓存键**（`immersiveTranslateCacheKey_activeTabTranslatedUrl` / `…MangaUrl`） | 原版认为该 URL「已经翻过了」→ 直接跳过：`getPageStatus` 返回 `Translated`，页面却没有任何译文 |
| 3 | **触发页 = 采集页**（同一个 tab） | 之前触发自己 `newPage()`、采集读另一个 tab → 采到的页面根本没有译文 |
| 4 | **先发 `updateContextState`** | 原版 `DO()` 里 `if (i && !o) return false` —— 全局上下文没建好时翻译指令**静默失败**，消息却回 `{ok:true}`（像成功了） |
| 5 | **只发顶层 frame**（`{frameId: 0}`）+ **选最新开的那个标签页** | 不带 frameId 会发给所有 frame → iframe 的监听器先回响应；同 URL 的**残留标签页**会抢走消息（原版那边没人应） |
| 6 | **发信方优先用原版的 popup 页**（当标签页打开） | 扩展 reload 后原版的 SW 可能几十秒不响应（`chrome.tabs.query` 直接超时）→ popup 页是全新上下文。用**显式 tabId** 发消息，所以不需要 activeTab |
| 7 | **别用 `wrappers > 0` 判「翻译已开始」** | 原版**只翻标题**时也会产生 1 个 wrapper → 误判成整页翻译。判据用 `wrappers > 2` / `inPlace > 0` / 中文字符数变多 |

**相关脚本**：

| 脚本 | 作用 |
|---|---|
| `tools/run-collect.sh <页> <组>` | 采一组（Chrome 接管模式，`--attach=http://127.0.0.1:9222`） |
| `tools/run-matrix.sh [页] [组]` | 跑整个 16 组矩阵 |
| `tools/probe-original-trigger.mjs` | 单独诊断原版（读配置、清缓存、触发、抓引擎请求）—— 原版又不翻译时先跑它 |

#### ③ 已排除的路线（别再试）

| 尝试 | 结果 |
|---|---|
| xdotool 按 `Alt+W` / `Alt+A`（键位归属已确认正确） | 无响应（**手动按也一样无响应**） |
| 像素点「真 popup」的「翻译」按钮 | 点的是**另一个扩展**（见 ①） |
| 原版 popup 页**作为标签页**打开后点「翻译」 | popup 自己显示「**暂无权限翻译当前页面**」→ 无 activeTab 权限，点了无效 |
| 在 popup 标签页里改写 `chrome.tabs.query` / `tabs.sendMessage` 再点按钮 | 消息发得出去、按钮状态在「翻译」↔「显示原文」间切换，但**页面不翻译** |
| 页面里找悬浮球 | 没有（原版默认不注入悬浮球） |

> ⚠️ **Edge 侧仍不行**：无头 Edge 下 CDP 合成键**能触发**原版
> （`loading=40`），但**译文是空的**，且原版**没发出任何引擎请求** → 原因未定位
> （下一步：抓包看原版请求打到哪、返回什么）。⇒ 基准暂时用不了 Edge 侧。

### 5.2 其余待办（按优先级）

0. **中英空格已补**（`feat(engine)`，原版 `Mb`）—— 见 §2.0。
1. ~~**富文本 HTML 形态（D-012）**~~ —— **2026-10-30 已按原版算法重做**
   （Google / Bing 都走 HTML 形态；Bing 的 `<c0>` 形态也实现了）。
   回归：抓包黄金样本（`original-google.json` 里 47 条 HTML 形态请求体）
   **47 条逐字符相同**（真浏览器实测）；段落门槛也改成按
   **含 token 的文本**判（同日修，§5.2 第 2 项）。
   证据：原版 `t1()` 17891 / `Ore()` mK_2.js:18583 / `Fre()` 18663 /
   `Ure()` 18683 / `wc()` 18904。
2. ~~**段落门槛按「含 token 的文本」判**~~ —— **2026-10-30 已修**：
   门槛判定从扫描器挪到内容脚本（构造完富文本之后），
   判的是原版 `t1()` 拼出来的、含 `{0}` token 的文本
   （`$d()` mK_2.js:10919 → `F0(text.trim())`）。
   抓包黄金样本因此从 46/47 变成 **47/47 逐字符相同**。
   同日又补了**翻译页面标题**（原版 `SN()` entry.js:16327）→ 纯文本段落也齐了。
3. **轮次组成（U-005）+ 段落切分粒度（D-022）** —— **2026-11-02 两个都已按
   原版口径改写，待 Chrome 复测**（这是措辞指标的两个根因）：
   - **轮次组成**：原版的分轮口径已查实（**不是**「增量 DOM 扫描」）——
     **视口外段落不入队**（`entry.js:23203-23222`），进视口才入队；
     队列**攒够 250 ms 且 ≥6 段**才发，等不到则 **1500 ms** 强制发
     （常量 `entry.js:21220-21225`，判据 `XWe` `entry.js:22978-23019`）。
     我们此前是「一次扫描 + **固定 120 ms** 合并」→ 首批常只含一两段 →
     同一句话在两侧落入不同批次 → 引擎选词不同。
     已改写（`src/content/index.ts` 的 `scheduleFlush`）。
   - **段落切分粒度**：原版的块级判定走**计算样式**
     （`al()`，`mK_2.js:10728-10762`；行内 display 名单 13 项，`st.js:68-83`），
     标签白名单只兜底；我们此前一律按标签名判 →
     「白名单外的块级元素」（`<figure>` / `<figcaption>` / `<dd>` …）两边分叉
     → 同一块里出现两份译文（我们 802 段 vs 原版 486 段）。
     已改写（`src/content/scanner.ts` 的 `createBlockJudge()`）+ 4 条单测。
   —— 旧数字（2026-11-02 Chrome 侧，采集器修正后）：措辞差异 **11%～76%**
   （P1-C4 52.7%、P2-C4 19.6%、P3-C4 11.4%、P4-C4 28.9%；
   双语组更高：P1-C2 76.2%、P3-C2 73.2%）。
   ⇒ 改后**必须重采**才能看到数字变化（见第 6 项）。
   —— 旧的判断：原版按**增量 DOM 扫描**分轮，
   我们按一次扫描 + 120 ms 合并分轮；实测同一句在不同批次里引擎输出不同
   （`IPA转录` vs `IPA 转录`）。
   —— 2026-10-30 定位：剩下的措辞差异基本都是**引擎的上下文敏感性**
   （同句在不同批次里引擎选词不同：`对应` vs `需要`、`软件源` vs `仓库`、
   `Ag` → `在` vs `农业`；以及引擎输出里中英标点的空格
   `qemu-system-x86 、 ovmf` vs `qemu-system-x86、ovmf`）。
   请求体已逐字符对齐（P2 抓包黄金样本 47/47），差的就是**同批的其它段落**。
   —— **2026-11-02 Chrome 侧（采集器修正后）**：措辞差异 **11%～76%**
   （P1-C4 52.7%、P2-C4 19.6%、P3-C4 11.4%、P4-C4 28.9%；
   双语组更高：P1-C2 76.2%、P3-C2 73.2%）。
   ⇒ **这就是当前最大的一块**。
4. **正文范围收敛（`translationArea = "main"`，F-004 / D-019）** ——
   **多译指标的主因**：原版默认是 `"main"`（只译正文容器），
   我们默认已改成 `"main"`（站点规则的排除项重新生效），
   但**扫描根仍是整页** —— 原版按 `bodyNode`（`entry.js:18849` 的正文识别算法 `uqe()`）遍历，
   我们只有近似启发式。
   —— **2026-11-01 实测**：P3 多译 18.5% 全部是**页脚**
   （19 个 `FOOTER>DL>DD>UL>LI>A`）；P4 多译 22.5% 里 **110 个在正文里**
   （参考文献列表的 `<SPAN>` / `<CITE>`）+ 10 个页头/导航。
   → 要么实现原版的正文识别，要么找到一个两者都不吃亏的折中。
5. **仅译文模式的 in-place 成功率（D-018）—— 已降级为次要项**：
   —— **2026-11-02 Chrome 侧复核**：原版与我们**行为一致**
   （in-place 成功给公共祖先加 inner 类 + `data-imt-translation-only`；
   失败则「清空原文 + 插入译文元素」，原版 DOM 实测同此）；
   P1-C4 的 98 个差异块里，64 个是**纯中文措辞差异**、
   30 个「中英混」实为**原页面本身就是双语对照**
   （python 文档站的语言列表 `German | Deutsch`）、3 个是我们漏译
   → **「原文与译文并存」在 Chrome 侧未复现**。
   原证据（P2-C4 的 159/178）来自**已判定不可信的 Edge 数据**。
   —— 我们的 in-place 失败率（P1 仅译文×Google）6 段 / 188 块（3.2%），
   失败形态全是**译文文本节点数比源少**（引擎合并相邻文本）。
   ⇒ 想再提升，可做「还原标签时保留代码元素前后文字的分段」，
   但**收益远小于**第 3 项与 D-022。
6. **重采对比矩阵**：**当前基准见 §3.1.1（Chrome，2026-11-01 两侧同轮，7 组达标）**。
   ⚠️ **两侧必须同一轮采** —— 上一版（原版侧 10-30、我们侧 11-01）两侧构建不同，
   措辞数字失真 50 个百分点。
   ⚠️ **Edge 侧要重采**：现有 Edge 数据不可信（原版在仅译文模式下引擎切换没生效，
   见 §3.1.2）。重跑：
   ```bash
   npm run build
   npm run test:comparison -- --browser=edge --side=ours      # 我们侧
   npm run test:comparison -- --browser=edge --side=original  # 原版侧（1.34.4，约 40 分钟）
   npm run test:comparison -- --browser=edge --report          # 比对并**重写**该浏览器那一节
   ```
   ⚠️ **原版侧要先换引擎**（F-002 已修：写配置 → 重启扩展 → 重新取 worker）；
   ⚠️ 换页后旧结果作废（文件名不带 URL）→ 先挪走旧文件；
   ⚠️ **两侧都跑完再比对** —— 中途比会拿到跨轮的数字。
7. **Edge 侧原版「仅译文模式引擎切换不生效」**（新，优先级高）：
   `configureOriginal` 写 `fullLocalUserConfig.translationService` + `chrome.runtime.reload()`，
   **Chrome 侧生效、Edge 侧不生效**（Edge 的 P1-C3 与 P1-C4 措辞完全相同）。
   要查：Edge 上原版 SW 重启后读的 `translationService` 来自哪个键
   （`fullLocalUserConfig`？`localConfig`？），以及 `translationMode` 是否也读了另一个键。
   查清前 Edge 矩阵都不可信。
7. ~~**把 P1/P3/P4 换成稳定页面**~~ —— **2026-10-30 已换**
   （见 §2.0.5：python 教程 / MDN / en.wikipedia，3 会话 Jaccard 100%）。
   ⚠️ 换页后**旧结果全部作废**（URL 变了）—— 本轮把旧的 P1/P3/P4 结果
   移到 `tests/comparison/results/edge-stale-2026-10-30/`（没删，便于回溯）。
8. **原版 + Bing 少译 42 个 `<option>`**（原版侧行为，我们没复刻）：
   同一页原版 Google 双语译 63 个 `<option>`、Bing 双语只译 21 个 ——
   那批语言列表**确实发给了 Bing**（32 段请求、32 条响应、`"German | Deutsch"`
   → `"德语 |德语"`），但原版**没把它们插成译文元素**。
   → 抓原版 Bing 的请求体 + DOM 对照（`--engine=bing`）。
9. **原版服务端规则**：E-002 的根因。**服务端配置现在可以拉到了**
   （`https://config.immersivetranslate.com/default_config.json`，
   2026-11-01 实测：**服务定义与内置逐字段相同**；**站点规则 803 条 vs 内置 801 条，
   285 条有差异**）→ 若把服务端的规则集接进来，漏译/多译指标会大幅收敛。
   ⚠️ 但原版运行时用的规则**不落盘**（local storage 里没有 rules），
   要确认「服务端那份」就是它实际用的那份。
   ⚠️ **注意**：接入服务端规则 = 「用厂商当前的数据」，与复刻口径（照抄内置）冲突 ——
   要先想清楚这是不是「复刻期零改进」允许的（**大概率不允许**，
   得先在 ALIGNMENT 里作为外部差异登记）。
10. ~~**D-021**：标题的「¶」在译文里丢了~~ —— **2026-11-08 第二十二轮已定案并修复（✅）**。
    根因是 `Ore()` 的**入参边界**：原版 `t1()` @2251236 里 `Ore(i,e,o,...)`
    传的是 `o = t.original||t`（**未上提**的原始节点数组），上提 `(h=b)` 只作用于
    随后构造 `g` 的循环。本项目把上提后的 `flat` 同时喂给 `buildBlockHtml()`
    ⇒ 隐藏 `<a class=headerlink>`（`innerText=""`）的 `p(s)` 与 `l` 同源皆空
    ⇒ 误判相等 ⇒ 发 `<a>¶</a>` 编号 `<c1>¶</c1>`。修复：`buildRichHtml` 另取
    `originalNodes` 交给 `buildBlockHtml`，`flat` 只供文本形态与 `Bre`。
    真浏览器实测 `visibility:hidden` 的 `<a>` `innerText=""` / `textContent="¶"`；
    5 条回归测试（`tests/content/d021-headerlink.test.ts`）含可见锚点反例。
    详见 `docs/process/ALIGNMENT-ORIGINAL.md` D-021 与 `docs/process/archive/CODE-PARITY.md` §6。
11. ~~**Chrome 矩阵**：见 §5.1，需人工操作一次~~ —— **2026-11-01 已跑通**（16 组，7 组达标，见 §3.1.1）

### 5.2.1 下一轮做什么（2026-11-03 定 · 按收益排序）

> **2026-11-05 进度更新（第十二轮）**：下表第 1 项的**① 站点规则容器已落地**
> （ALIGNMENT F-004 ✅）：`main` 口径按 `articleSelector` > `bodySelector`
> 收敛扫描根，首轮与动态重扫共用；**整页口径不改**（实采：原版整页口径也译
> 页头 UI，收敛会造成漏译）。→ **② 正文识别算法（`uqe()`）仍是下一步的头号项**，
> 且整页口径的「多译」还需先在原版环境用 §5.2.1.1 的两个探针排除
> 「隐藏元素缓存」与「『保留原文』块级跳过」这两个候选。
> 本轮只动了 `main` 口径与内部消息字段，对比矩阵（整页口径）**零回归**。
>
> **2026-11-06 进度更新（第十三轮）**（⚠️ 其中 `uqe()` 的判断已被第十四轮推翻）：
> - ① 站点规则容器（第十二轮）已完成；② 当时写「`uqe()` 仍不能做，
>   本机缺 `wakaru-unpack/` 源码层」—— **第十四轮证实这是错的**：
>   本机 `~/translator-agent-original-plugin/content_main.js` 就是完整
>   内容脚本 bundle，已逆出 `uqe()` / `dqe()` / `Vce()` / `Si()` 全文
>   （见 ALIGNMENT D-019 与 F-028）。不用再回 Linux 原环境。
> - §5.2.1.1 第 1 项的**两个「待验」候选已离线排除**：逐条导出多译块的
>   `anchorPath` + 源文本，全是**可见**的页脚 / 导航 / 参考文献
>   （P4-C1 Notes/References、P3-C1 HEADER/FOOTER、P1-C1 脚注与页脚导航等），
>   不是 `display:none` / `opacity:0`，也不命中 `additionalStayOriginalSelectors`
>   ⇒ 差异仍指向「原版按 `bodyNode` / `articleNode` 圈正文范围」。
> - **新差异 F-024**：P1-C1 的 23 条稳定漏译全是 `div.mobile-nav {display:none}`
>   里的一组 `<select><option>`；当时「局部对齐两次实采无效已回滚」。
>   ⚠️ **第十四轮已修好**：真因是漏了渲染阶段（0×0 元素永不触发
>   IntersectionObserver），补三处对齐后 P1 漏译降到 0～1.9%（见 F-024）。
> - 本轮把矩阵里的时序噪声洗掉：质量门 95%、双侧未译判 ⚠️、我们侧降级自动重采；
>   Chrome 最终 **5/16 达标**，剩余未达标仍集中在多译（D-019）与措辞。
>
> **2026-11-06 晚进度更新（第十四轮）**：
> - **F-024 已闭合**，P1 的 C1/C2 漏译由 12.8%/12.9%/14.6% 降到
>   1.9%/0%/1.9%，双浏览器双引擎验证通过。
> - **D-019 下表第 1 行的旧结论已作废**：从完整 bundle 确认
>   `bodyIsRoot` 在整页口径恒 `false`、段落队列两拨都翻译 ⇒
>   **原版并没有在整页口径用 `bodyNode`/`articleNode` 圈掉页脚**。
>   同时用 +30 秒等待与 A/B 回顶实验排除了「采集器提前收工」。
> - ❌ **2026-11-07 更正：上面两段深夜结论已撤回**。
>   同一个 `probe-original-reference-marks.mjs` **原样复跑**，今天只得
>   **418 段**（参考 span 译文 32，昨天 115）；新探针连跑两次 421 / 420。
>   ⇒ 507 是深夜端点状态的**偶发高值，不是可复现基线**；采集器 421
>   落在正常区间，**没有压低原版译文数**。之前「所有单因素都到不了 507」
>   的推断建立在一个不可复现的目标值上，不成立（F-030 已撤回）。
> - ✅ **真实噪声源**（`tools/probe-engine-effect.mjs`，两阶段预置 profile、
>   全程不 reload，把引擎与 reload 分离）：同一时段 google **326** /
>   bing **396** / 内置默认 **418～421** 个原版译文段落，跨时段最高 507。
>   ⇒ 覆盖度在 **326～507** 间随引擎与时段波动，这才是多译/漏译指标
>   漂移的原因；也解释了 C1（google）组普遍比 C2（bing）组差。
> - **下一步头号项（已改）**：**不改采集架构、不重采矩阵、不动 `src/`**；
>   改为对同一组**多采几次取稳定值/中位数**，或在报告标注「原版段落数」
>   辅助判读。报告里的 F-030 警告已改成「覆盖度会波动」提示。
>   （`default-translate` 仍别补排除：整页口径不生效。）

| 优先 | 事项 | 依据 | 备注 |
|---|---|---|---|
| 1 | **多译**（P3 footer、P4 Notes/References、P1 页脚导航） | **D-019**（2026-11-07 更正） | ❌ **「采集环境假差异 / 报告数字不可信」结论已撤回**：同一探针昨天 507 段、今天 **418 段** ⇒ 507 是深夜端点状态的偶发高值，**采集器 421 属正常区间，不是采集污染**；**无需重采矩阵、无需改采集架构、任务 #16 已关闭**。✅ **真实噪声源**（`tools/probe-engine-effect.mjs`，两阶段预置 profile 全程不 reload）：原版译文覆盖度随引擎/时段在 **326～507** 间波动 —— 同一时段 google **326** / bing **396** / 内置默认 **418～421**；这同时解释了 C1（google）组普遍差于 C2（bing）。**下一步**：同组多次重采取稳定值/中位数，或在报告标注「原版段落数」辅助判读；**不动 `src/`**。规则数据已排除（E-002 801 条一致）、「bodyNode 圈页脚」已证伪（整页口径 `bodyIsRoot=false`、队列两拨都翻译）、`default-translate` 仅 main 口径生效。站点规则容器第一步已完成，启发式 `uqe()` 不启用（MDN 少译 40 段） |
| 2 | **措辞**（P1 15%～24%、P4 15%～30%） | U-005 批次组成 + D-021 + **D-023** + **D-026** | ① **D-023**：含「保留原文」行内元素的段落，原版发 3 个 item、我们发 1 个 → 引擎上下文不同；「为什么只拆前一个文本节点」仍未解释；② **D-026（新增）**：维基引用标记 `[N]` 前原版有空格、我们没有 ⇒ 差异在**请求形态**（已排除中英空格后处理这条线）；③ D-021（标题的 `¶`）：原版发纯文本、我们发 `<a id=1>¶</a>`，且原版**把同一个 H1 发了两次**（一次带 `¶` 一次不带）⇒ 原版在请求前改过 DOM，机制未定位；④ 其余是引擎对同句的上下文敏感性 |
| 2.5 | **D-025 译文外壳形态**（行内/块级）两侧不同 | ALIGNMENT D-025 | P2 31 处、P4 33 处。判据未定位（已核对 `isInlineText` 与 `al()` 两条规则，都解释不了一对一的样本） |

### 5.2.1.1 下一轮可以直接开工的三件事（2026-11-04 收尾）

1. ~~**D-019「多译」根因的最后两个候选**（用探针验，别再猜）~~
   → **2026-11-06 已离线排除**（见 §5.2.1 的第十三轮进度更新：多译块全部可见、
   不命中「保留原文」）。下面两条探针留作存档，不用再跑：
   - `tools/probe-hidden-blocks.mjs` —— 查「我们多译、原版不译」的块
     （MDN 的 `section.article-footer`、维基的 `ol.mw-references`、
     python 文档的页脚与脚注）是不是 **`display:none` / `opacity:0`**
     （原版 `xce()`，`entry.js:525623`；**计算样式是缓存在元素上的**，
     `immersiveTranslateComputedStyle` ⇒ 页面刚加载时的隐藏状态可能被永久记住）；
   - 或命中 **「保留原文」且块级 → 整块跳过**
     （`entry.js:544234` 附近的 `Sr(j, stayOriginalSelectors) && q`）——
     generalRule 的 31 条 `additionalStayOriginalSelectors` 里有 **`.reference-citations`**。
2. **D-026 引用标记空格**：抓两侧在**同一张维基页**上的请求体逐字符比对
   （`tools/capture-original-network.mjs --url=https://en.wikipedia.org/wiki/Translation`，
   两侧各跑一次）⇒ 定位「`[N]` 前那个空格」到底差在哪。
3. **D-021 的 `¶`**：原版把同一个 H1 **发了两次**（一次带 `¶`、一次不带）
   ⇒ 原版在请求前**改过 DOM** ⇒ 抓原版的 DOM 变更（`MutationObserver` 或
   `probe-original-dom.mjs`）就能看到它把 `<a class="headerlink">` 怎么处理的。
| 3 | ~~P3-C3 措辞 10.5%~~ | **已解决** | 那是**原版侧 Google 端点被限流**（原版 252/656 块没译，我们 208/656）→ 重采原版侧后 **措辞 0.8% ✅ 达标**。⇒ 采集器已加「原版侧未译块偏多 → 该组标 ⚠️ 不可信」的检测（`compare.ts` 的 `isOriginalDegraded`） |
| 4 | ~~Edge 侧重采~~ | §3.1.2 / §0 | **2026-11-06 已同轮重采 16 组**（macOS Edge 156 非接管模式全自动）；「原版数据不可信」是 2026-11-01 的历史结论，早已作废 |

| 4 | **动态重扫**（页面内容变化后补翻） | ✅ **已实现并复测**（2026-11-03 实现，2026-11-04 修回归）：原版实测会翻译「加载后才出现」的段落；我们此前只扫一次。已加 MutationObserver + 去抖重扫（跳过自己的译文、只翻没翻过的）。**2026-11-04 修了两个回归**：① 新段落不能直接翻（要走「滚动到才翻」，否则多译 0.5%→71.7%）；② 去重不能只靠容器标记（译文插入后容器会变→同一段翻两遍，多译 0.5%→27.3%）→ 加**源文本级去重** `translatedTexts`。复测：探针页「后插入的段落被补翻 ✓、首段没翻两遍 ✓」；Chrome P2-C1 **196 段 = 原版 196，多译 1.0% ✅**。见 ALIGNMENT D-024 |
**已排除的方向**（别再花时间）：
- 「P4 漏译 26%/38%」→ **采集污染**，不是实现缺陷（§2.0.9）；
- 「`<kbd>` 的键名丢了」→ 已修（F-011）；
- 「`from=und` 导致整批不译」→ 已修（F-009）。

### 5.2.2 Edge 侧重采（2026-11-03 起）

- **Edge（自启动浏览器）里只装了原版、没装我们** → 采集器查 tabId 的那条路
  （用**我们**的 SW 查）查不到 → 报「未找到目标标签页」→ **整组采集失败**。
  ⇒ 已修：`collect.ts` 新增 `resolveTabIdInTarget()` —— 查不到时改用
  **原版自己的扩展上下文**查 `chrome.tabs.query`（慢但能拿到）。
- 原版在**无头 Edge** 里：SW 发消息那条路不生效（页面 `imt-state` 停在 `original`），
  但 **CDP 合成快捷键**第 2 次能触发 ✓（`Alt+W`/`Alt+A` 轮流试）。
  ⇒ 无头 Edge 可以采，**不需要人工点 popup**。
- 重采命令：
  ```bash
  FORCE=1 node tests/comparison/run.ts --browser=edge            # 采 + 比 + 写报告
  node tests/comparison/run.ts --browser=edge --report           # 只比对（不采集）
  ```
- **重采后的 Edge 数据与 Chrome 对得上**（说明「隔离对侧扩展」的修复在 Edge 也生效）：
  | 组合 | Edge | Chrome |
  |---|---|---|
  | P1-C1 | 漏译 0.0% · 多译 23.9% · 落点 0.0% · 措辞 20.3% | 0.0% · 22.9% · 0.0% · 22.0% |
  | P1-C2 | 0.0% · 22.2% · 0.0% · 10.1% | 1.7% · 13.4% · 1.7% · 14.7% |
  | P1-C3 | 0.0% · 0.0% · 0.0% · 12.4% | 0.0% · 0.0% · 0.0% · 12.9% |
  | P2-C1 | 0.5% · 0.5% · 0.5% · 3.1% ✅ | 1.0% · 1.0% · 0.5% · 6.2% ✅ |
  | P2-C3 | 0.0% · 0.0% · 0.0% · 1.9% ✅ | 0.0% · 0.0% · 0.0% · 2.6% ✅ |
  | P3-C3 | 0.0% · 0.0% · 0.0% · 0.8% ✅ | 0.0% · 0.0% · 0.0% · 0.8% ✅ |
  | P3-C4 | 0.0% · 0.0% · 0.0% · 2.7% ✅ | 0.0% · 0.0% · 0.0% · 1.1% ✅ |
  ⇒ **旧 Edge 数据「引擎切换没生效」的结论作废** —— 那是采集污染的另一个症状。
  ⇒ **Edge 侧 5 组达标**（Chrome 6 组）；两边指向**同一批差异**。
- ⚠️ **Edge 的 P4-C2 仍不可信**：原版侧在 Edge 上译了 **655** 段、Chrome 上只有 **429** 段
  → 漏译 22.7% 全是「原版多译的」→ 是**原版在两个浏览器上的行为差异**（不是我们的）。
  同组重采两次结果一致 ⇒ 稳定复现，不是随机噪声。

### 5.3 本轮踩过的坑（别再踩）

| 坑 | 说明 |
|---|---|
| 删结果目录 | `rm -rf tests/comparison/results/edge` 会连原版侧结果一起删（白跑 40 分钟） |
| 采集中途取值 | 原文翻译没收敛就采 DOM，会得到忽多忽少的段落数 —— 采集器现在会等「数量稳定且无 loading」 |
| 证据指针照抄 | 产物模块名每次构建都漂移（`EP.js`→`DP.js`），必须按**代码内容**重新定位 |
| 混淆函数名当证据 | `mae()` 在 1.34.3 是 in-place 映射、在 1.34.4 成了性能会话函数 —— 混淆名每版都变 |
| Chrome 加载扩展 | 品牌版 Chrome 153 全堵，见 §5.1 |
| 子代理遗留 | 临时脚本（`probe*.ts`/`tmp-*.ts`）会被 `git add -A` 带进提交，提交前先看 `git status` |
| e2e 依赖真网络 | e2e 原先用**页面**的 CDP `Fetch` 拦翻译端点 —— 但翻译请求是 **background 的 service worker** 发的，页面会话拦不到 → 拦截从未生效，测试实际在打真网络，端点限流时随机失败（2026-10-30 修：改成在 SW 里 patch `fetch`，与 `tools/capture-original-network.mjs` 同法；假译文的**条数必须与请求一致**，否则 `parseBingResponse` 判失败 → 译文全空） |
| 原版配置不生效 | 原版 SW 启动时把配置读进内存 —— 只写 `chrome.storage.local` 不够，要 `chrome.runtime.reload()` 再重新取 worker（否则 C1/C2 输出相同） |
| Edge 155 的 `installExtension` | puppeteer 的 `installExtension` 会另起一个很快销毁的实例 → `No target with given id found`；改为按 manifest 的 `name` 识别已加载的实例 |
| 版本门槛用错版本号 | 站点规则的 `*_v.[x.y.z]` 要按**原版基线 v1.34.4** 比，不是本项目的包版本 —— 用错会让**所有版本化规则字段静默失效**（本轮踩过：`BASELINE_VERSION`，见 `src/shared/schema/site-rules.ts`） |
| 站点规则的消费清单 | `CONSUMED_RULE_FIELDS` 漏一个字段 = 该规则字段**整条不生效**（本轮漏过 `stayOriginalSelectors` → 维基规则的 `.nowrap` 不生效 → 富文本 token 形态不一致）。加字段前先确认**我们确实消费它** |
| 页面不稳定 = 指标不可用 | 旧矩阵的 P1/P3/P4 在两侧采集之间会变 → **已换页**（§2.0.5）。换页前先用 `tools/probe-page-stability.mjs` 量一量 |
| `imt-state` 不是「正在翻译」的信号 | 它 = **配置里的模式**（`dual` / `translation`），页面加载时就写好了 → 拿它判「翻译是否启动」会误判 → 采集器再按一次快捷键 → **把翻译取消**（F-007） |
| **残留标签页把渲染进程卡死** | 2026-11-04：采集/探针留下的标签页（MDN、维基、python 文档、`imt-dynamic.html`）堆到 20+ 个 ⇒ 某个渲染进程不响应 ⇒ puppeteer 报 **`Network.enable timed out`** / `Runtime.callFunctionOn timed out` ⇒ 整轮采集连续失败。**排查**：用 `http://127.0.0.1:9222/json/list` 列出 target，用 `/json/close/<id>` 关掉残留页（**不需要 CDP 会话**，浏览器进程仍能响应）⇒ 立刻恢复 |
| **浏览器卡死后怎么救** | 关页不够时（渲染进程彻底不响应），用 CDP 的 **`chrome://restart`** 优雅重启（保留 profile 与扩展）：`curl -X PUT "http://127.0.0.1:9222/json/new?chrome://restart"` ⇒ 几秒后 9222 恢复，**不用杀进程**（杀用户进程会被权限拦） |
| **采集器的等待判据要问「我们自己的 SW」** | 原版有 loading 指示器顶着，「译文数量不变」= 译完了；我们没有 ⇒ 数量在**两批之间的间隙**里也不变 ⇒ 采集器提前收工 ⇒ **假的漏译**（F-013 / D-027） |
| 零面积元素不参与相交判定 | IntersectionObserver 的 0×0 目标永不报「相交」→ `<option>` 里的段落永远不译（F-008）。观察目标要向上找有面积的祖先，但**最多 3 层**（MDN 侧边栏整条链都是 0×0，一路往上会误判） |
| 换页后旧结果不作数 | 结果文件名只带页面编号（P1-C1.ours.json），**不带 URL** → 换 URL 后必须把旧文件挪走，否则会拿旧数据当新页面的结果。本轮挪到 `results/edge-stale-2026-10-30/` |
| 选页要先量稳定性 | `tools/probe-page-stability.mjs` 开多个独立会话比 Jaccard；「肉眼看着稳定」的页面（GitHub、文档站）其实每次会话都不一样 |
| 别把「引擎的上下文敏感性」当成 bug | 同一句在不同批次里引擎选词不同（`对应` vs `需要`）→ 先用**抓包黄金样本**逐字符比对请求体（能对上就不是我们的锅） |
| **抓包侧别标错 = 全盘皆错** | 2026-11-01 撤回 D-020 的教训：一次抓包把**我们自己的**请求当成了原版的（`@N#` 文本形态是我们改出来的，不是原版的），据此改了服务配置 → 反而偏离原版。<br>⇒ 每次对比**两侧同轮同页面**采，抓完立刻逐条比对请求体形态；<br>⇒ 抓「原版」侧时确认 service worker 的流量里有原版自己的域名（`config.immersivetranslate.com` 等），ours 侧没有 |
| **别把服务端配置想当然当成与内置不同** | 实拉 `https://config.immersivetranslate.com/default_config.json`（2026-11-01）：**服务定义**与内置**逐字段相同**（google/bing/deepl/openai/claude/gemini 六个）；差异只在**站点规则**（803 vs 801 条）。E-002 的范围仅限规则，不涉及请求形态 |
| **CDP 合成键触发不了 `chrome.commands`** | 原版整页翻译的入口是 `chrome.commands` 的 `toggleTranslateTheWholePage`（Alt+W）；**CDP 的 `Input.dispatchKeyEvent` 只到渲染器**，浏览器级 command 收不到 → 品牌版 Chrome 侧按 6 次全无效（`imt-state` 始终 `dual`、译文元素始终 0）。Edge 无头时同一条路径却生效。<br>⇒ 有头接管模式改用 **X11 真实按键**：`xdotool search --name "Google Chrome"` → `windowactivate` → `key alt+w`（采集器 `pressShortcutViaX11()`）。<br>⇒ 副作用：**会抢 X 焦点**，采集期间别操作别的窗口 |
| **别用扩展 `name` 认原版** | 本机 profile 里还装着 TraeWork / Claude / Gemini in Chrome 等 → 「name 不含 translator-agent 即原版」会挑错。改用原版专有判据：`manifest.commands` 含 `toggleTranslateTheWholePage` |
| **Edge 侧数据可能整体失真** | 判据：**同一页面「仅译文×Google」与「仅译文×Bing」的措辞完全相同** → 原版的引擎切换没生效 → 两组用的是同一个引擎。Chrome 侧同样两组不同 → Chrome 可信。发现指标「两组合一模一样」先怀疑采集配置 |
| **限流会伪装成「我们漏译 95%」** | 2026-11-02：原版侧的 Google 端点（`translate-pa.googleapis.com`）被限流 → 原版只译出 6～12 段（正常 140～500）→ 矩阵里出现「多译 94%」「匹配对只有 6 个」。**先看两侧各自的段落数**，别急着改实现。我们侧用的是另一个端点（`translate_a/t`）→ 不受影响 |
| **采集器的选择器会骗人** | 仅译文模式 in-place 成功后，原版与我们都给公共祖先加 `immersive-translate-target-inner` 类 → 按该类名全局取 inner 会把**被标记的原文容器**当成译文元素（实测 802 条里 287 条是假的）→ 两侧都被污染 → 指标失真（2026-11-01 那版「7/16 达标」作废）。**采集器只认 wrapper 内的 inner** |
| **工具栏的粉色图标不是原版** | 本机 Chrome 里装着**两个**翻译扩展：原版 = `amkb…`（沉浸式翻译 1.34.4，命令 `toggleTranslateTheWholePage`）；那个**粉红色图标**属于另一个 v0.8.1 的扩展（`nbmn…`）→ 像素点 popup 点的是它 → 「点了没反应」。**认原版只能靠 `manifest.commands` 判据** |
| **popup 当标签页打开 = 没有 activeTab** | 原版 popup 自己会显示「暂无权限翻译当前页面」→ 里面点「翻译」只会作用于 popup 那个标签页 → 无效。别再开 popup 标签页 |
| **puppeteer 的 evaluate 跑在隔离世界** | 扩展页 / 扩展 SW 里 `chrome` 未定义（`chrome.storage` → undefined）→ 必须用 CDP 的 `Runtime.evaluate`（主世界）。扩展重启后**旧 SW target 还在列表里**但上下文已拆掉 → `Runtime.evaluate` 挂到 protocolTimeout → 要自己加超时并逐个试 target |
| **原版把翻过的 URL 记在 storage** | `immersiveTranslateCacheKey_activeTabTranslatedUrl` → 第二次采同一页时原版认为「已经翻过了」直接跳过（`getPageStatus` 返回 `Translated`，页面却没有任何译文）。**每次采集前清掉** |
| **扩展重启后旧页面的 content script 失效** | 报 `Could not establish connection. Receiving end does not exist.`；用户实测「手工刷新一下页面，popup 的翻译按钮就正常了」⇒ 触发前先 `page.reload()` |
| **触发页 ≠ 采集页 = 白跑** | 触发自己 `newPage()`、采集读另一个 tab → 采到的页面根本没有译文。**触发与采集必须是同一个 tab** |
| **扩展被 Chrome 禁用了** | 2026-11-03 实测：原版（`amkb…`）在 `chrome://extensions` 里是**禁用**状态、且两个扩展都带「错误」标记 → 原版没有 content script → 采集全灭且报「未找到扩展的 service worker」。⇒ 采集前先跑 `node tools/chrome-ext-state.mjs` 看一眼（列出所有扩展的启用状态），必要时 `--enable=<id>` + `node tools/chrome-reload-extensions.mjs`（重载两个扩展并把 SW 叫醒） |
| **MV3 的 service worker 是懒启动的** | `chrome.runtime.reload()` 之后新 SW **没人叫就不醒** → 采集器在「等 SW」上白转好几分钟。⇒ 用 CDP 的 `ServiceWorker.enable` + `ServiceWorker.startWorker({scopeURL:'chrome-extension://<id>/'})` **显式叫醒**；另外扩展重启后**旧 SW target 还在 target 列表里**（上下文已拆掉）→ 取 SW 时要逐个试「能回一句 `1+1`」才算活的 |
| **另一个翻译扩展会抢答消息** | 同一个 profile 里还有 v0.8.1 的翻译扩展，它的 content script 也监听 `runtime.onMessage` → 我们的指令会先被它回掉（`null`），看起来「发出去了」其实原版没处理。⇒ 发翻译指令前先发探活消息，**看到原版的 `{ok:...}` 才算原版 content script 在场** |
| **原版翻译指令会「静默失败」** | 原版 `DO()`（`entry.js:26348-26356`）：`let i = cYe(method); let o = i ? getPureGlobalContext() : ...; if (i && !o) return false;` ⇒ **全局上下文没建好时，翻译指令直接 return false**，但消息照样回 `{ok:true}`（像成功了）。⇒ 翻译前先发 `updateContextState` 把上下文建起来 |
| **Chrome 的 console 会丢日志** | 849 次渲染只留下 493 条 console → 不能用日志条数当「渲染次数」。取证要靠页面 DOM 或落盘数据，别靠 console 计数 |
| **9222 在监听 ≠ 能连上** | Chrome **无参数启动**时也有 `DevToolsActivePort`、端口也可能正好是 9222 —— 但那是 Chrome **自用的内部 DevTools 端口**：外部 WebSocket 握手**一直挂起**（TCP 连上、无 `open` 事件、puppeteer connect 无限等），HTTP `/json/version` 与 `/json/list` 全 404。<br>⇒ 采集前查 `ps -o args -p <主进程 pid>`：没有 `--remote-debugging-port` 就得**重启** Chrome（无头/有头都一样） |
| **气泡的 Tab 焦点在第一个按钮** | Chrome 153 的「要允许远程调试吗？」气泡，初始焦点在**「在"设置"中关闭」**，按 1 次 Tab 落到「取消」= 等于拒绝。按 **2 次** Tab 才到「允许」 |
| **复制 profile 后扩展的 SW 起不来** | 2026-11-02：把默认 profile rsync 到 `/tmp/chrome-matrix-profile` 再启动 Chrome → 两个扩展的 background service worker **启动失败**（`DidStartWorkerFail`）→ content script 报 `Could not establish connection` → 原版快捷键完全失效、译文一个都不出。<br>⇒ 跑 `node tools/chrome-reload-extensions.mjs --attach=http://127.0.0.1:9222`（在 `chrome://extensions` 点一次「重新加载」并确认 SW 起来）。每次重启 Chrome 后都要跑 |
| **同 profile 里两个扩展别抢同一个全局键** | 原版与我们的扩展都声明 `toggleTranslateTheWholePage`(Alt+W) → **只有一个生效**（我们抢到了）→ 原版的整页翻译快捷键失效，采集时「按 Alt+W 我们的响应、原版毫无反应」。<br>⇒ 我们的 manifest **让出** `Alt+A` / `Alt+W`（命令保留，用户自选键）；且**改 manifest 后必须重启 Chrome** —— 浏览器进程的键位表不随扩展重载刷新 |
| **原版的快捷键可能只认一个** | 2026-11-02 实测：原版 `Alt+W`（`toggleTranslateTheWholePage`「翻译页面全部区域」）**无响应**，而 `Alt+A`（`toggleTranslatePage`「翻译网页」）能启动整页翻译 → 采集器改为**两个键轮流试**（`tests/comparison/collect.ts` 的 `pressShortcutViaX11(key)`） |
| **Chrome 153 拒绝在默认 profile 上开远程调试** | 报 `DevTools remote debugging requires a non-default data directory` → 端口**根本没开**（`DevToolsActivePort` 文件是旧的，WS 握手 404 / 挂起）。<br>⇒ 必须 `--user-data-dir=<非默认目录>`；想要保住已装扩展就 rsync 整个 profile 过去，再跑 `tools/chrome-reload-extensions.mjs` |
| **同一个 profile 里装了两个沉浸式翻译** | 商店版 + 本地 unpacked 版同时装 → **两个都注册 `Alt+W`** → 键被顶掉，快捷键谁都不响应；而且两个 content script 都注入页面 → 采集到的「译文元素」是两份混合。<br>⇒ 采集环境**只留一个原版**（卸载商店版）；枚举扩展时**不能只按 `manifest.name` 过滤** —— 商店安装的扩展 `name=null`，会被漏掉（要读 `chrome://extensions` 的完整列表：名字 + 来源 + 启用状态） |
| **作为标签页打开的扩展 popup 没有 activeTab 权限** | 想「用 popup 触发翻译」时把 `chrome-extension://<id>/popup.html` 当普通标签打开 → 它 `tabs.query({active:true})` 拿到的是**它自己**，`tabs.sendMessage` 也发不到网页 → 点击后页面毫无反应（而且 popup 会显示「暂无权限翻译当前页面」）。<br>⇒ 只能点**工具栏图标弹出的真 popup**；作为标签页打开的 popup 最多只能读状态 |
| **别用「可见文本变了」当原版翻译成功的判据** | 原版侧采集时**我们的扩展也在同一个页面**（它写 `imt-state`、改文本）→ 指纹变化是**我们**造成的 → 采集器误判「原版已翻译」→ 提前采到未翻译的页面。<br>⇒ 判据只用**按归属过滤**的译文元素计数（`data-imt-agent`） |
| **原版的 `userTranslationServices` 会覆盖 `translationService`** | 原版默认 `userTranslationServices = {translationService: "free-model"}`（沉浸式自己的免费模型）→ 覆盖掉你写的 `translationService: "bing"` → 实际打到 free-model 端点（本机不可用 → 原版只译出 2 段）。采集器现在把它清空 |
| **别把翻译请求的「超时」只读不接** | 原版每个服务都有 `requestTimeout`（`qn.js:91-93`），只读不接 → 引擎挂起时 `fetch` 永不返回 → 整页翻译**永久卡住**（实测 > 30 分钟，Chrome 空闲 0% CPU）。复刻任何「原版有的保护」都要确认我们**真的用上了** |

---

## 6. 文件索引

| 用途 | 文件 |
|---|---|
| 要求与验收 | `docs/delivery/SPEC.md` |
| 具体规格（协议、落点、规则、指标） | `docs/delivery/DESIGN.md`（本轮新增 §12.8 in-place、§12.9 首屏/首字、§12.10 占位符、§12.11 两种「无译文元素」情形） |
| 差异账本（有意差异 / BUG 修复 / 未对齐项） | `docs/process/ALIGNMENT-ORIGINAL.md`（D-012 富文本 HTML 形态已对齐、D-013 in-place、D-015 站点规则三处偏差、D-016 同语言段落、D-017 短代码） |
| 对比测试规范与状态 | `docs/process/archive/COMPARISON.md`（§6 夹具页已补完） |
| 对比报告（常规远端口径，**非达标依据**） | `docs/process/reports/COMPARISON-REPORT.md`（旧数据已归档，脚本运行后在此重建） |
| 版本基线沿革（1.33.3 → 1.34.3 → 1.34.4） | `docs/process/BASELINE-HISTORY.md`（两份 DELTA 原文归档于 `~/translator-agent-docs-archive/`） |
| 文档索引（交付件 / 过程性 / 报告分类） | `docs/INDEX.md` |
| 对比报告（**达标依据**，快照口径） | `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`（Chrome 16/16、Edge 16/16 = **32/32**） |
| 段落扫描（白名单 / inline-block 判定 / 公共祖先 / 首字下沉 / noTranslate 过滤） | `src/content/scanner.ts` |
| **正文容器 / 扫描根**（D-019 第一步：`bodySelector` / `articleSelector`） | `src/content/scanner.ts` 的 `findRuleBodyNode()`、`src/content/index.ts` 的 `resolveScanRoot()` |
| **批次切分与分组**（§2.7） | `src/shared/batching.ts` |
| **抓包工具**（还原原版真实请求） | `tools/capture-original-network.mjs` |
| **动态重扫探针**（D-024：后插入的段落有没有被补翻） | `tools/probe-dynamic-rescan.mjs` |
| **原版运行时上下文探针**（拿原版生效的 rule / state / 服务端配置） | `tools/probe-original-context.mjs` |
| **隐藏块探针**（查「我们多译、原版不译」的块是不是 `display:none`/`opacity:0`/命中保留原文） | `tools/probe-hidden-blocks.mjs` |
| 原版**运行时**的服务端配置（证据快照，E-002） | `recovery-v1.34.4-unpack/original-server-config-2026-11-04.json` |
| **页面稳定性探针**（对比矩阵选页） | `tools/probe-page-stability.mjs` |
| 译文 DOM 三层构造 | `src/content/renderer.ts`、`src/content/index.ts` |
| **仅译文 in-place mapping** | `src/content/in-place.ts` |
| **富文本占位符**（文本形态 + HTML 形态） | `src/content/rich-text.ts`、`src/content/html-sanitize.ts` |
| 语言码归一 / 同语言判定（原版 `We()` / `Yr()`） | `src/shared/lang.ts` |
| 逐段源语言判定（脚本兜底） | `src/content/source-language.ts` |
| **首屏优先（增量翻译）** | `src/content/index.ts` 的 IntersectionObserver |
| 源语言判定 | `src/content/source-language.ts` |
| 站点规则加载与合并 | `src/background/site-rules.ts`、`src/shared/schema/site-rules.ts` |
| 站点规则注入的 CSS | `src/content/style-inject.ts` |
| 服务协议（Google / Bing / AI） | `src/background/services/` |
| 协议契约测试 | `tests/background/services/protocol.test.ts` |
| 对比工具链（采集 / 比对 / 夹具） | `tests/comparison/`（`collect.ts`、`compare.ts`、`run.ts`、`capture.ts`、`fixtures.test.ts`） |
| 夹具页与黄金样本 | `tests/comparison/fixtures/` |

原插件安装目录（逆向来源，不作再分发）：
`/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0`
