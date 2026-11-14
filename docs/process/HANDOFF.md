# 交接（2026-11-07 · 第二十轮 · 改为「先走读两边代码」）

> 新会话先读本文件，再读 `docs/delivery/SPEC.md`（要求与验收）与 `docs/delivery/DESIGN.md`（具体规格）。
> 本文件只讲：**现在到哪了、怎么验证、还差什么、下一步做什么**。
>
> 🟢 **最新状态指针（2026-11-13 深夜 · 用户实测反馈轮：UI 对齐原插件 + 服务链路打通 + 三层测试；优先于下方所有指针）**：
> ① 🔴 **F-036 已修（核心断链）**：此前 options 配置的服务**只存不用** ——
>    `services:list` 只返回免费引擎、`translate:with-service` 对未知服务**静默降级**
>    到 bing、AI 服务类**从不注入 API 密钥**、content 侧 `translate:start` **不带 service**。
>    四条断链全部修复（详见 CHANGELOG 补充八 / DESIGN §16.3）：新增
>    `src/background/services/resolver.ts` 作为唯一解析入口；解析不到**显式报错**；
>    凭据按协议注入请求头；服务随请求透传到 content。
> ② **UI 按原插件 v1.34.4 对齐**（DESIGN §16.4 有逐项对照表）：
>    右键菜单 = **单条动态翻转**（翻译网页 / 显示原文）；popup = 主按钮「翻译此页」
>    + 独立「显示原文」+ **AI 精翻开关** + 「翻译服务设置」深链；options =
>    **翻译服务列表**（设为默认 / 测试 / 编辑 / 删除）+ **译文显示样式**
>    （24 主题全集 + 预览 + 字体 + loading 动画）+ **配置全盘搜索**；
>    保留用户认可的「左侧导航 + 右侧可滚动通览」。
> ③ **三层测试已补齐**（用户明确要求）：单元 29 条（resolver / ai-headers /
>    options 新能力）+ 集成 10 条（service-pipeline / display-style）+
>    **用户验收 6 个真浏览器场景**（`tests/e2e/user-acceptance.test.ts` +
>    带鉴权校验的 `provider-mock-server.ts`）；`npm run test:e2e` 一键入口，
>    e2e 16 → **20** 个用例。
> ④ **验收口径教训（勿再犯）**：此前「UI 已对齐」的结论**没有分母** ——
>    拿自造冒烟断言当证据。现在 UI 的分母 = **原插件逐块对照表**
>    （DESIGN §16.4）+ 用户验收场景；改动 UI 后除 `verify:snapshot` 外
>    **必须**跑 `npm run test:e2e`（含用户验收）。
> ⑤ **仍需人做**：`git remote -v` 为空、用户计划的全面手工测试（可自动化部分
>    已由 E2E 20/20 覆盖）、22 语言中 19 种为英文回退文案的逐语言本地化。
>
> 🟢 **最新状态指针（2026-11-13 晚 · 遗留项收尾，优先于下方所有指针；32/32 结论不变）**：
> ① **行级 `aria-invalid` 已落地**（SPEC §4.1「错误定位到具体条目」）：
>   `collectModels()` 增量返回 `invalidRows`（DOM 引用，不随 `.empty` 占位行错位），
>   新增 `markModelRowErrors(tbody, rows, errorId)`，给缺模型 ID 的 `.m-id` 设
>   `aria-invalid="true"` + `aria-describedby` 指向 `#b-error` / `#c-error`，
>   每次提交开头全量清除。新增 4 条集成单测（标记 / 清除 / 两个面板 / 前置校验）。
> ② **UI 全量 i18n 已落地**（原「828 中文字符硬编码」遗留销账）：
>   精确盘点 **177 条**真实可见文案（HTML 解析器 + TS 字面量，代码注释不算），
>   新增 `src/ui/i18n.ts`（`t()` 的 `{1}..{9}` 占位符，见下方 ⑥ F-035 + `applyI18n()` 五种
>   `data-i18n*` 属性）；文案源 `tools/i18n-source.json` 是**自有中/英两套**，
>   `scripts/sync-locales.mjs` 派生 22 份 `_locales/*/messages.json`
>   （zh_CN/TW/HK 中文、其余 19 种英文，等价 `default_locale=en` 回退但行为确定）。
>   **原版 4.18 MB `locales.json` 按 SPEC §A.1 / §A.5 不搬运**。
>   `npm run verify:i18n` 已进 `check` 门禁：22 语言 × 177 键、代码引用 177、
>   0 死键 / 0 残留。`mock-env.ts` 的 i18n 桩默认读 zh_CN（既有中文断言不变）；
>   background 菜单的空串 fallback 分支拆独立测试文件保覆盖。
> ③ 门禁：`check` **1224/1224**、lint 0、`format:check` 0、build ✅、
>   `coverage:src` **99.26 / 91.16 / 97.69**、`verify:snapshot` 0 组不可比、
>   真浏览器 UI 冒烟 options **13/13** + popup **6/6**（CFT 157 zh-CN，i18n 生效、
>   无 `ui_` 键名泄漏）、交互回归 **`npm run test:e2e` 16/16（F-035 修复后复验）**。
>   **32/32 快照矩阵不受影响**（改动只在 popup / options，
>   内容脚本未变；Edge P4-C3 重采复验四维度全 0）。
> ③′ **i18n 驱动方式的两条实测结论**（2026-11-13 晚，补记）：
>   `tools/ui-smoke.mjs` 新增 `--lang=<BCP47>` 与 `[data-i18n]` 文本断言
>   （共 13 条）。实测 **`--lang=en-US` 不会改变 Chrome 扩展的 UI locale**
>   （`chrome.i18n.getUILanguage()` 仍为 zh-CN）——扩展 locale 由浏览器 UI 语言决定，
>   命令行 `--lang` 只影响网页 `navigator.language`，**不能**用它做语言切换回归。
>   改用**哨兵值法**：临时把 `dist/_locales/zh_CN/messages.json` 的
>   `ui_ee2b31a3` 改成 `__I18N_SENTINEL__`，页面标题随之变成该值且
>   `uiLocalized.match=true`，证明静态文案确实由 `applyI18n()` /
>   `chrome.i18n.getMessage()` 驱动，而非 HTML 里的中文 fallback；验证后
>   dist 已逐字节还原（全仓无哨兵残留）。
> ④ 发布准备：`git add -A` 已暂存（**未提交**），11 个文档 rename 被识别；
>   `.gitignore` 正确屏蔽第三方 recovery 资产，只白名单两个出厂配置真值 JSON；
>   `results/` / `dist/` / `node_modules/` 均未入库。
> ⑤ **仍需人做**：`git remote -v` 为空（需提供仓库地址）、用户计划的全面手工测试
>   （其可自动化部分已由 `npm run test:e2e` 16/16 + UI 冒烟覆盖）。
>   另：22 语言中 19 种是英文回退文案（非人工翻译），逐语言本地化属后续独立工作。
> ⑥ 🔴 **F-035（本轮新发现的真实产品缺陷，已修，优先于上方 ①～⑤ 的 i18n 表述）**：
>   跑真浏览器交互回归 `npm run test:e2e` 时 `config-ui.test.ts` 报
>   「内置规则共  条」—— **801 丢了**，而 `npm run check` 与 UI 冒烟全绿
>   ⇒ 桩与真实浏览器行为不一致。
>   **根因**：Chrome `i18n.getMessage(key)` 会把 message 里的 `$1..$9` 当原生
>   substitutions 消费（未传参即替换为空串），而 `t()` 也用 `$N` 作自定义占位符
>   ⇒ 文案源 17 条动态插值在真浏览器全部丢参数。**修法**：文案源仍以 `$N`
>   为唯一真值（键名 hash / 代码引用零改动），`sync-locales.mjs` 写
>   `messages.json` 时转成 Chrome 不处理的 `{N}`，`t()` 正则改 `/\{([1-9])\}/g`。
>   **防线**：`tests/ui/i18n.test.ts` +2 条（22 语言不得含 `$[1-9]`、801 插值）、
>   E2E 既有 `/规则共 801 条/` 断言、新增 `npm run test:e2e` 一键入口。
>   修复后 E2E **16/16**、UI 冒烟 13/13 + 6/6、build ✅，**32/32 结论不变**。
>   ⚠️ **教训**：`chrome.i18n` 的 `$N` 由浏览器消费，别在 message 里用 `$N`
>   再自己做插值；单测桩必须模拟真实 API 语义，否则会给出假全绿。
>
> 🔴 **上一条状态指针（2026-11-13 · 32/32 达标，硬目标 #29 结案；成因以此为准）**：
> ① **F-033 已修（唯一真实产品缺陷）**：仅译文分支 `collectSourceTextNodes(parts)`
>   从 scanner `parts` 重建源节点，漏掉维基 editsection 的 `[` `]` 行内包装文本
>   ⇒ 源节点数偏少 → `node count mismatch` → 降级 classic replacement → 标题被解包。
>   这是 **P4-C3 ❌ 漏译 6/1110 与 P4-C4 旧 31 段标题多译的共同根因**。改写为
>   `collectSourceTextNodes(parts, container)`：先反推 container 直接子节点当
>   rootNodes、再遍历真实 root 子树（`collectTextNodesInto`）；调用点传
>   `paragraph.container`。修复后 **P4-C3 ✅ 全 0/1110**、Edge P1～P3 六组 ✅、
>   **Chrome 侧 8 组仅译文 ours 全量重采 8/8 ✅**。
> ② **Edge P4-C4 旧 ❌ 定案翻转（旧「标题覆盖差异 / FONT wrapper 结构差异 /
>   重采不可消除」全部作废）**：双语 C2 取证证明 4 个争议标题两侧**都译了**（仅措辞
>   不同：原版 忠实度与透明度 / 书籍书名 / 宗教文献，我方 保真度与透明度 /
>   书籍标题 / 宗教文本）。真因是**原版侧的采集态波动 F-034**：原版 Edge
>   仅译文×Bing 随机进入 classic-replacement 降级态，把 32 个标题元素从 DOM 摘掉
>   —— P4 可见块 **1110 → 1076~1078**、标题 **37 → 3~5**、wrapper **140 → 418~436**；
>   这违反 DESIGN §8.1「两侧 DOM 不变」⇒ **该组数字不可比**。可比态（Edge 11-13
>   10:49 / 11:13 两次、Chrome 11-09 一次）下原版 1110/37/140 与我方一致，
>   **四维度全 0 ⇒ P4-C4 ✅**。旧 F-034「重采不可消除」结论被两次重采直接证伪。
> ③ **采集侧防线（不是口径变更，F-029 未动阈值 / 归一化 / 比较器）**：
>   `run.ts::runCombo()` 新增「结构可比性重采门」—— 仅译文 + 快照模式下双侧
>   可见块数必须相等（纯函数 `structurallyDeviantSide()`，对两侧对称），不等就重采
>   块数少的降级侧，最多 2 次，仍不等即抛错；`npm run verify:snapshot`
>   （`tools/verify-snapshot-structure.mjs`）复核落盘 16 组，当前 **0 组不可比**；
>   报告生成器已固化该说明。判据与五维指标无关，不影响 `judge()`。
> ④ **最终结果**：`docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 两节各 16 行，
>   **Chrome 16/16 + Edge 16/16 = 32/32 ✅ / 0 ❌**（2026-11-13 重建）。
>   门禁 `npm run check` **1204/1204**、`lint` / `format:check` 0、
>   `coverage:src` **99.23 / 90.97 / 97.67**（54/54 进分母）、build 全绿。
>   **硬目标 #29 结案**；⚠️ 复跑时若原版侧落到降级态，重采门会自动处理，
>   判达标前先跑 `npm run verify:snapshot`。
>
> ⚠️ **旧状态指针（2026-11-12 · 收尾轮次，成因已被上方续轮收窄，仅供追溯）**：
> ① **门禁复验**：修掉 `tests/shared/pure-functions-coverage.test.ts:317` 的 TS18049
>    （`merged.aiBatch` 可能为 null）后 `npm run check` **1185/1185**；
>    lint / format:check / build 全绿；`coverage:src` **99.23 / 90.97 / 97.65**
>    （分支在 90.93～90.97 微幅波动，54/54 个 `src` 文件进分母）。
> ② **硬目标 #29 复核（Edge P4-C4 单组重采，仍 ❌）**：多译 35/1145 (3.1%)、
>    落点 1/1072 (0.1%)；措辞 28.4% 按 DESIGN §8.5 **不判达标**。
>    下钻 35 段多译 = **31 段 `innerText` 为空的 H2/H3/H4 章节标题 +
>    4 段带 `FONT` wrapper 的译文副本**；唯一落点差异是源文本哈希回退把同名文本
>    匹配到导航目录 `LI:nth-child(45)` 而非章节标题。
>    ⇒ 成因是「仅译文模式：原版把译文 in-place 写回文本节点，我方 `Cqe()`
>    节点数不匹配时降级为 FONT wrapper」的**稳定可复现结构差异**，
>    叠加采集器用 `innerText` 取可见文本；原版 `nde()` / `bqe()` / `Cqe()`
>    已走读确认它同样会在节点数不等时降级，**不是我方漏实现**。
>    旧「纯原版采集波动 F-034」表述应据此收窄为重采不可消除的结构差异。
>    **未改阈值 / 归一化 / 比较器（F-029），未调视口参数（已定案作废）**，
>    按既定口径 **31/32 仍不判达标**，`Task #29` 保持 pending。
> ③ **发布前检查**：`git add -A --dry-run` 286 项（188 add / 98 remove），
>    无异常大文件、无硬编码密钥、无 `/Users/yanbl` 个人绝对路径；
>    32 个文档相对链接零死链；`git remote -v` 仍为空。
>
> ⚠️ **最新状态指针（2026-11-12 · 覆盖率补测轮次，优先于下方 11-12 指针）**：
> 本轮**只补测试、不改翻译行为**；主线 31/32 结论不变。
> 突破是**让 8 个 MV3 浏览器入口真正被单测加载**：`tests/entry/mock-env.ts` 提供
> chrome + jsdom 桩，捕获 `onMessage` 监听器后用真实消息 / 点击事件驱动入口。
> 于是 `content/index.ts`(1690 行)、`ui/options/index.ts`(1003 行)、
> `background/index.ts`(669 行) 全部进入覆盖率分母。
> **覆盖率 `coverage:src` 口径：99.23 / 90.97 / 97.65（行 / 分支 / 函数），
> 54/54 个 `src` 文件全部分母，三项均 ≥90%**。
> `npm run check` **1185 / 1185**、`npm run build` 36 文件 / 801 规则、
> `lint` 与 `format:check` 零问题。
>
> 📋 **手工测试关注点（2026-11-12 收尾轮次整理，供全面手工测试使用）**：
> ① popup：状态可见区不再每 2 秒重写 DOM，仅「开始 / 完成 / 出错」跃迁时由
>   sr-only `#page-status-announcer` 播报 —— 用键盘 / 读屏确认不刷屏；
> ② options：两个 Tab 支持 ←/→/Home/End 且 `aria-selected` 同步；密码框
>   `autocomplete=new-password`；表格 `th scope` / `aria-label`；
> ③ 动态表单（模型行、自定义提供商）输入框与按钮均有名称，错误由
>   `role="status" aria-live` 播报（行级 `aria-invalid` 尚未接线）；
> ④ 亮/暗主题控件对比度、`prefers-reduced-motion` 下 spinner 与过渡应停止；
> ⑤ 双语 / 仅译文 × Google / Bing 四组合，重点看 P4 长页面尾部参考文献的
>   渲染与还原（F-034 波动区）；⑥ 取消翻译 / 切换模式 / 重译
>   （曾修 `AGENT_MARK_ATTR` 残留导致重译被跳过）；⑦ 加载 `dist/` 后在
>   Chrome 与 Edge 分别确认 MV3 CSP 无报错。
>
> 🔴 **本轮两条实证结论（勿重复排查）**：
> 1. **Node 覆盖率只合并「同 URL」的模块**：带 `?scenario=N` 的 query 变体
>    **不合并**（同名只保留一条）⇒ 会静默丢掉其它实例的覆盖数据。
>    要独立模块实例时**拆成独立测试文件**（各自独立进程 + 同 URL），
>    **不要用 query 后缀**。`site-rules.ts` 曾因此在 91.67% 与 52.63% 之间反复跳动，
>    拆成 4 个文件后稳定 **100 / 100 / 100**。
> 2. **整批翻译失败不是整体报错**：`translate:with-service` 在批次失败时用
>    **空串占位**保持下标对齐（空串 = 该段未翻译），并计入 `errorCount`；
>    只有 `texts.length === 0` 才返回 `all_engines_failed`。
>    此前按「整体失败」写断言是错的，已按源码语义更正。
>
> ⚠️ **更早的 11-12 指针（工程规范 / 开源准备轮次）**：
> 本轮是**工程规范 / 开源准备 / 全盘检查**，不改翻译行为；主线 31/32 结论不变。
> 已落地：MIT `LICENSE` + `CONTRIBUTING.md`、`package.json` 去 `private` 改 MIT、
> README 淡化复刻描述（依据迁入 `SPEC.md` 附录 A / `DESIGN.md` §0.1）、
> ESLint 9 + Prettier 3（22 个 lint 问题清零、162 文件格式化、行号迁移表见 `SPEC.md` §A.3.1）、
> popup/options 无障碍与 WCAG 对比度整改、`coverage:src` 口径定案。
> 门禁 `npm run check` 618/618、`npm run build` 36 文件 / 801 规则、
> `lint` 与 `format:check` 零问题、11 份文档 23 个相对链接零死链。
>
> 🔴 **11-12 指针的实证结论与剩余缺口（覆盖率一项已被上一条指针覆盖）**：
> 1. ~~**覆盖率未达 90%**~~ → **已在本轮补测后达标**（99.23 / 90.97 / 97.65）。
>    仍成立的部分：`--test-coverage-include` **只过滤已加载文件、不会强制纳入
>    未加载文件**（受控实验已证，旧记录里的 68.68% 来自一次 `exit 1` 的失败运行，作废）。
>    `coverage`（仅 exclude）口径 82.00/82.28/68.76 仍偏低，因为运行时注入的
>    `*.cjs` shim 进了分母 —— **以 `coverage:src` 为准**。
> 2. **UI 全量 i18n 未做**：`_locales` 仅 14 个 manifest 级键，popup/options 约 828 个
>    中文字符硬编码；需 22 语言文案，属独立工作量，本轮只登记。
> 3. **行级 `aria-invalid` 未接线**：错误已由 `role="status" aria-live` 播报；精确到表格行的
>    `aria-invalid` 需改 `collectModels()` 契约，临近手工测试不宜引入行为变化，本轮只登记。
> 4. **三个 >1000 行文件决定不拆**：`src/content/index.ts`(1690)、`scanner.ts`(1197)、
>    `tests/comparison/collect.ts`(2166) 的行号被 CHANGELOG / HANDOFF / CODE-PARITY
>    与 e2e 注释硬引用，拆分收益低于证据链断裂风险。
> 5. `package.json` `version 0.0.6` 与「第四十轮」无映射，`CHANGELOG.md` 头部已明确说明，
>    不要按轮次推算版本号。
> 6. **`git remote -v` 仍为空**；`docs/` 与两个 `recovery-v1.34.4-*/` 目前 untracked，
>    上传前需 `git add -A` 并确认 rename 识别、复核 SPEC §A.5 的第三方资产发布边界。
>
> ⚠️ **GitHub 不支持「公开仓库中某目录仅 owner 可读」**：`CODEOWNERS` 只控制
> review / 审批，不控制读取可见性。要隐藏 `docs/` 只能不放进公开仓库、拆私有仓库或
> 从发布分支移出（详见本轮结论）。
>
> ⚠️ **最新状态指针（2026-11-11 文档整理轮次）**：下方「第三十九轮」及更早段落是
> **历史轮次快照**，不是当前状态。当前以 `docs/delivery/SPEC.md` §8 的 DoD 状态表
> （第四十轮：31/32 达标、`npm run check` 618/618）与
> `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 为准；
> 文档已按 `docs/INDEX.md` 分目录，两份 DELTA 与远端口径旧矩阵已归档到仓库外。
>
> 🔴 **第三十九轮（2026-11-10 22:00，历史快照）**：**该轮目标未达成**，详见
> `CHANGELOG.md` §20-35。本轮围绕「多译/措辞达标口径」做完主线，达标 5→14/16：
> - **E/F/G/H 四欠账定案**：仅 G（content_guard 隐藏 iframe 守卫）是真欠账
>   已落地；F（badge，图标素材不搬运）、H（offscreen，§3.2 排除）、E（设置页，
>   已覆盖 SPEC 收敛范围）均非欠账。
> - **五项 PENDING_REVIEW 定案排除**（verify:parity 候选 109→104）。
> - **sameLangCheck toast 落地**（`same-lang-toast.ts`，同语言不译提示）。
> - **批次流水线 a2/Zi/hO 定案**：核心（XWe 收敛判据 + 入队顺序）已复刻，
>   唯一剩「单段落 310ms 延迟」可忽略 ⇒ 从「需 A/B」降级「已消化」。
> - **多译语义修正**（§27/§32/§35，用户拍板「原版缺陷不能照搬」）：
>   coverageGap 分离 + 对称前缀判据 + 仅译文去 FONT wrapper 归一化。
>   P4-C1 多译 17.8%→0.4%、P4-C3 3.1%→0%。
> - **措辞不判达标**（§30/§31，用户拍板「回文内容偏差不用关注」）：
>   措辞=引擎同义漂移，不是格式/质量问题，从达标判定移除。硬证据：Bing
>   原版自比漂移 19.6%、Google 自比 0% 但「我方 vs 原版」差异主体是原版
>   token 错位 bug（我方更正确）。
> - **达标 5/16 → 14/16**（Edge 快照）。剩余 2 组 ❌：P4-C2 漏译 7.5%（F-034
>   覆盖率波动）、P4-C4 多译 6.4%（原版 Bing 仅译文标题 in-place 后未进
>   visible 采集口径）。
>
> 🔴 **仍欠账（按优先级）**：
> 1. **Chrome 16 组未复验** + **全量 32 组稳定化快照重采未跑**（完成条件第
>    2/4 条，本轮只反复用现有快照结果做 `--report` 汇总，未做双侧同口径重采）。
> 2. **M-010 第三层**（`immediateTranslateCapacity` + `containerVisibleObserver`，
>    容器级 `QQe()`/`Y9()` 增量入队）未落地。
> 3. **paragraphStableWindow dirty-root 队列接线**未做（内核已复刻 17 条单测，
>    需先有 `vge()` 批处理队列）。
> 4. **D-021/D-025/D-023/D-018** 机制未定位/需抓包证据（D-018/D-022 已收敛但
>    汇总表标签未全更新）。
> 5. **s2() 降级链发送语义**回退待定案。
> 6. **50+ 文件未提交**（多轮成果未固化）。
>
> 🔴 **第三十七轮（2026-11-09 11:05）**：**目标仍未达成**，详见
> `CHANGELOG.md` 第三十七轮。承接「还有哪些大块遗漏」，
> 本轮做了三件事（**都不是翻译质量主线，主线数字未变**）：
> ① **J 门禁分母修正**：`verify-code-parity.mjs` 的 70+ 词排除大正则
> 注释谎称「SPEC §3.2 排除」，但 §3.2 没有 `glossary` / `selection` /
> `mouseHover` / `interfaceLanguage` 等，§3.1 反而要求术语库。定量审计：
> 白名单遮住 **49** 个字段（152→103）。已拆成 7 组带依据的
> `EXCLUSION_GROUPS`、移出 8 个无依据词、报告新增 E 节（分母/遮住数/
> 等价实现/待定案），每个词无依据即报错。当前候选 **109**。
> ⚠️ **自我纠错**：术语库其实已实现（`buildTermsPrompt` / `glossaries`
> schema / options 表格 / 后台消费），初查是 shell grep 写法返回空导致的
> 误判，已登记为「字段名零出现但命名不同」，**别当成缺口重复补**。
> ② **B 扩展级 i18n**：新建 `public/_locales/` **22 语言 × 14 键**
> （`tools/generate-locales.mjs` 生成，借原版标准功能名译文、品牌自定），
> manifest 加 `default_locale=en` 并把 name/description/5 条命令描述改
> `__MSG_*__`，`src/shared/i18n.ts` + 8 项右键菜单走 `chrome.i18n`，
> build 新增 `verifyLocaleKeys()` 静态校验，ui-smoke 新增 4 条断言。
> ③ **semgrep 3 blocking 回归修复**（第二十六轮 `paragraph-prefilter.ts`
> 绕过了 `.semgrep.yml` 约定）：占位符正则加长度上限+行内豁免，
> `noTranslateRegexps` 改走 `safeTestWithFlags()`；1800 组逐字差分 13/13
> 全过、离线请求体 4 条 URL+body **逐字符零回归**。
> 验证：`check` **587/587**、build ✅（22×14）、`security:scan`
> **0 findings**、`test:ui` options **12/12** / popup **6/6**、真机
> `chrome.i18n` 在 `zh-CN` 下返回中文品牌与菜单文案。
> **仍欠账**：P4 多译 15.9~17.8% / C2 措辞 45.7~46.2% / `Tt()` 复刻；
> options 129 条 + popup 27 条界面文案仍硬编码中文（B 只做扩展级）；
> E/F/G/H、`FIELD_WAIVERS` 里同样口径的「伪 §3.2 排除」待逐条回查。
> `Task #29` pending、Ralph active·iteration 14、**未结案**。
>
> **第三十七轮续（11:45，主线取证 + ⚠️ 自我纠错，勿重复挖）**：
> `langTrace.text` 与 `tNe().clean` 精确匹配 **102/102**、`result` 与
> `oQe().languageByLocal` **零不一致** ⇒ 逐段 `from` 就是 `tNe()` 返回值。
> ❌ **初稿「`c[0]`=`xG()` trigram」已证伪**：后台抽出的完整 `xG()`
> 闭包（177KB 自包含 ESM 可跑）对 519 条 `c[0]` 仅 41.62%/46.44% 命中，
> 且 `c[0]` 有 42 行 / 14 种码超出 `xG` 的 `vG` 值域 ⇒ 结构上不可能。
> ✅ **正确定案（`Tt()` @1322324 + `yb()` @1321739 +
> `background.js` @1110560 逐字走读）**：`c = [CLD(eNe(text)), auto, en]`，
> `CLD` = SW 侧 `chrome.i18n.detectLanguage(text)` 取
> `languages[0].language` 经 `wr()`；`xG()` 只属 `js-lib` 备用分支，
> 本次离线采集未触发。`tNe()` @1323847 精确规则
> **519/519 零例外**：排除 auto 计票、`i` 初值 `e[0]`、平票先插入者赢，
> 返回 `(单候选 && n.length>20) || strict || 最高票>1 ? i : "auto"`。
> `rG=["caiyun","cai"]` ⇒ bing 的 `l=="auto"` 兜底恒 `auto`，
> 故 `local = tNe([CLD(eNe(text)),auto,en], false, text)`。
> 102 段 `en 32 / auto 70` 由 CLD 是否返回 en 决定。
> **已派后台 `cld-probe`** 在真实扩展环境逐条验 CLD 一致率并用
> `tNe()` 重算 519/102 条；收完再复刻 `eNe/m0/tNe` + 逐段 `from`
> 接线 → 独立产物 A/B 验分批 `1/50/50/2 → 1/50/20/32`。
> `xG.reference.mjs` 保留作备用分支资产，但**别再按 trigram 主线接线**。
> **第三十五轮前置条件 ① 已落地**：`src/content/language-vote.ts`
> 逐字复刻 `eNe()`/`tNe()`，`tests/content/language-vote.test.ts`
> 对 519 条 `tneTrace.result` **519/519**、102 段 `langTrace.local`
> **102/102** 差分通过，`npm run check` **591/591**。
>
> 🔴 **第三十七轮续 2（12:10，CLD 探针定案，勿重复挖）**：
> 后台 `cld-probe` 在 CFT 157 真实扩展环境逐条调用
> `chrome.i18n.detectLanguage`（759 次、零超时零失败），交付
> `recovery-v1.34.4-functions/trigram/cld-probe.mjs` / `.json` / `CLD-PROBE.md`。
> 分层一致率（519 条 `c[0]`）：原始 top1 **495/519 = 95.38%**、
> 仅 `wr()` **506/519 = 97.50%**、**完整 handler 518/519 = 99.81%**
> （`wr` 修正 11 条：zh→zh-CN 6 / jv→jw 5；空结果兜底 12 条）。
> 端到端 `tNe([normalized,'auto','en'], false, clean)` 对 519 条
> `result` **518/519**、对 102 段 `langTrace.local` **102/102 = 100%**
> （用 `text` 作 clean；`pure` 101/102 ⇒ `text` 才是 `eNe()` 口径）。
> 决定性反证：前一轮认定「`xG()` 结构上不可能输出」的 14 种码
> 42 行，CLD **42/42 = 100% 复现**。唯一失配 i=249 是 golden 把
> `clean` 截到前 220 字（真实 258 字）导致 en→cs，**数据限制非能力
> 缺陷，不刷 519/519**。走读补齐 `wr()` @45032（128 码 `Xi`）、
> `hK()` @1115199（1500ms **软超时**、不 reject 不 abort）、
> `eNe()` @1322028（7 步 replace + trim）。
> ⇒ **第三十五轮三条件 ①② 已满足；③ 独立产物 A/B 尚未开始**。
> 已派后台 `lang-wiring` 做产品接线（SW handler 改
> `chrome.i18n.detectLanguage` + `wr()` + 1500ms 软超时、`m0()`
> 本地中文检测、逐段 `from` 分组），**只构建到 `/tmp/dist-ab3`**，
> 不碰主 `dist/`／采集基线／比较器／阈值／judge。
> ⚠️ 逐段 `from` **仍未接线，接线未验证，不预写达标**。
>
> 🔴 **第三十七轮续 3（12:35，真多译定案纠错，优先级最高）**：：`$d()`／`s2()` 预过滤层**已证伪** —— 用项目逐字
> 复刻的 `shouldTranslateByDollarD()` 对快照真多译段落做纯计算差分，
> P4-C1 **75** 条／P3-C1 **10** 条／P1-C1 **15** 条，六判定命中
> **0/0/0**、门槛 0/0 与 2/1 两档 reject **0/0/0** ⇒ 这些段按原版
> 预过滤语义**本就该送引擎**，第二十六轮接线不是多译根因，
> **别再调六个硬编码判定或 `noTranslateRegexp`**。
> ⚠️ 账本里「P4 真多译＝页脚短链接／版权行」**对 P4 不成立**：
> 75 条里含 `FOOTER` **0 条**，末级 `A:22/SPAN:43/CITE:8/DIV:2`，
> 实为维基 `SECTION:nth-child(10)>DIV:nth-child(3)>UL>LI>A` 的
> 「See also 术语链接」（`Diglossia` 9 字、`Dummy pronoun` 13、
> `Equivalence (translation)` 25 …）与 8 条 `CITE` 参考文献；
> P3 才 **9/10 在 FOOTER**，P1 是 `Footnotes`/`[1]`/`[2]` 脚注与
> `ASIDE` 长说明 ⇒ **三组不是同一机制，逐组定案，别混成一个结论**。
> 已派后台只读取证扫描层合并／出厂 `excludeSelectorsRegexes` 真值／
> `Y9()` 入队分支／`imtExpectedVersion` @2348954；判据是「离线请求体
> 有 token 但 DOM 无译文 ⇒ 渲染层，无 token ⇒ 扫描层」。
> **视口 rootMargin 已证伪，不重挖**。详见 `CHANGELOG.md` §10。
> **A/B 前置已就绪**（§11）：`wr()` **519/519**、`Tt()` 组合器
> **102/102** 独立差分、SW 内 CLD **10/10** 真实可用、门禁
> **597/597**、接线前基线 **4/4 条 URL+body 逐字符锁死**
> （必须用 `--paragraphs=12`；我方 `1/26/1/8` vs 原版 `1/20/6/10`）、
> `/tmp/ab3-results-backup/` 69M 结果备份完成。
> 判据：接线后收敛到 `1/20/6/10` 且 5 组措辞无回归；有回归即回退。
> ⚠️ 已定位并派修 `detected` 与 `localLangs` 共用 CLD 的漏译风险
> （统一成原版 `languageByLocal` 单一来源）。**目标仍未达成，不结案**。
>
> 🔴 **第三十八轮（15:00，续接「开干」，两件大事已闭环）**：
> ① **逐段 `from` 接线已合并主 `dist/`**：真 CLD + `Tt()` 投票
> （`language-detect.ts` / `language-vote.ts` / SW CLD handler /
> `detected=localLangs` 统一 / `froms` 按 `oQe()` 逐段分组），
> A/B 5 组**零回归 + 两处收益**（P1-C1 9.5%→7.5%、P4-C4 31.2%→28.2%、
> P2-C1 回正达标），第三十五轮「整页 from=en」负结果作废。门禁
> 598/598、build、test:ui 全绿。**但逐段 from 不改善措辞**，措辞
> 主矛盾是真措辞 91 条（Bing 引擎漂移，非代码缺陷）。
> ② **多译定案 = F-034 采集覆盖度，非代码欠账**：原版侧
> `COLLECT_DEBUG_TAIL=1` 取证 `scrollY=0 / docHeight=56054 /
> markedTotal=848 / wrapperTotal=421`，尾部 See also（578→138 wrapper）
> 与参考文献（226→10）在 `top≈43500px` 处**戛然而止**，段落被扫描
> 标记但没进请求体（§15）⇒ 原版侧采集没滚完尾部，不是原版故意不译、
> 不是 `imtExpectedVersion` 欠账（该链我方虽零复刻但非多译根因）。
> **勿再为消多译去补 `imtExpectedVersion` 或调视口参数**。
> 下一步：采集端「滚底后停留更久 / `COLLECT_EXTRA_SETTLE_MS`」验证
> 多译是否归零。详见 `CHANGELOG.md` §15/§16。
>
> 🔴 **第三十八轮续（15:30，多译最终定性）**：
> 双口径对照探针（真实翻译 75s）**推翻 §17 的「采集环境状态差异」**：
> 只装原版 423 wrapper / 双扩展 424 wrapper ⇒ 我方扩展不压低原版；
> 参考 span 165 条里只译 17-18 条、cite 61 条只译 1 条，`withMark=105`
> 但 `withWrapper=17` ⇒ **原版对参考文献是「部分译」的固有行为**
> （扫描标记了 105 条，只渲染前面 17 条），不是环境、不是时序。
> ⇒ **多译（我方多译参考文献）= 我方译得更全，原版视口门禁有覆盖度
> 缺陷**。复刻「只译首屏参考文献」会降低我方质量，与「质量不得低于
> 原版」冲突，**不作为欠账销、不默认复刻**。
> ⚠️ 达标判定里「多译」的口径（我方更全 vs 原版缺译）需在 SPEC 层面
> 单独确认，**不许改阈值/归一化刷达标（F-029）**。未定案不结案。
>
> 🔴 **第三十六轮（2026-11-09 10:15）**：**目标仍未达成**，详见
> `CHANGELOG.md` 第三十六轮。用户实际打开设置页发现「惨不忍睹」，追问
> 「是否还有别的大块遗漏」⇒ 做了原插件能力面**五层全扫**，结论：
> **除 UI 外还有多处大块遗漏**，且根因是前几十轮验证 100% 集中在翻译质量
> 矩阵，从没渲染过 options/popup、没测过右键菜单/快捷键/界面多语言。
> - 真遗漏：① `styles/` 13 个 CSS 我方 0 个扩展页样式（`popup.html` 还引用
>   不存在的 `styles/common.css`）；② 界面多语言（原 22 语言 `_locales` +
>   `locales.json` 4.2MB）我方 0；③ 右键菜单原体系 vs 我方仅 1 项；
>   ④ 快捷键：我方 5 条 / 4 个默认键，与 Chrome 平台上限（最多 4 个
>   `suggested_key`）一致，原版 21 条命令也只有 4 条带默认键 ⇒ 不是缺口
>   （初判「第 5 条不可触发」已证伪并更正，见 CHANGELOG 第三十六轮 §5）；
>   ⑤ 设置页功能结构（原 options.js 4MB vs 我方 960 行）；⑥ 工具栏 badge
>   状态行为；⑦ 独立 `content_guard.js` 守卫层；⑧ UI 零冒烟测试。
> - **口径警报**：`verify-code-parity.mjs:90` 的 EXCLUDED 正则把
>   `selection|glossary|mouseHover|inputTranslation` 一律排除，注释称
>   「SPEC §3.2 排除」，但 SPEC §3.2 **没有**这些项，§3.1 反而**明确要求
>   术语库** ⇒ 门禁「未登记 0」是缩小分母换来的，必须逐条回查。
>   原版配置分母：顶层 162 key / 13517 叶子，我方门禁报的 124 是自我声明数。
> - SPEC 允许删减（**别当遗漏去补**）：登录会员、AI Write、视频字幕、
>   漫画/图片、输入框翻译、悬浮球、价格/教程/反馈、PDF、Side Panel、
>   图标素材与品牌名；快捷键 5 条、UI 仅 popup+options、引擎范围也由
>   SPEC §3.1 明确收敛。
> - **本轮动作**：先入账 → 立即重做 A（共享设计系统 + options/popup），
>   补 UI 冒烟 → 逐块销 B~G。翻译质量主线（第三十五轮 `Tt()` 复刻、
>   P4 多译 15.9~17.8% / C2 46.2%）**并行保留，不因 UI 停工**。
> `Task #29` pending、Ralph active·iteration 12、未结案。
>
> 🔴 **第三十五轮（2026-11-09 09:50，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十五轮。
> ① 第三十四轮接线的「逐段 `from`（`oQe()` 语义）」经独立产物 `/tmp/dist-ab2`
> 真浏览器 A/B 判为**负结果并已回退**：5 组里 4 组措辞明显回归
> （P1-C1 9.5→18.6%、P1-C2 28.2→37.4%、P4-C4 31.2→36.7%、P2-C1 0→1.5%），
> P4-C2 无收益（46.2→46.4%）。根因是**我方缺原版 `Tt()`/`tNe()` 投票链**，
> 把本该 `auto` 的短段落一律兜底成 `en` ⇒ 整页 `from=en`。
> 原版语义仍成立、注释保留在 `src/content/index.ts`，**但 `Tt()` 复刻完成前
> 不要重新接线**。5 组结果主文件与 `runs/r1` 已恢复为基线（哈希校验一致），
> ab2 副本存 `/tmp/ab2-runs-evidence/`，不进达标统计。
> ② **P4 快照双侧请求体 103 条逐字符零差异**（`--page=p4snapshot`，原版连跑
> 2 次分批稳定）：原版 `1/50/20/32`（`from=en` 32 段）、我方 `1/50/50/2`（1 段）
> ⇒ 扫描/富文本/预过滤已逐字符对齐，**剩余差异只有 `Y$()` 语言分组**。
> ③ P4-C2 措辞 208 条拆开 = 118 纯空白（**115 条我方多插 257 个 ASCII 空格**）
> + 90 真措辞；Google 组 0 个多余空格、Bing 仅译文组 111 个 ⇒ **Bing 特有**。
> 原版 `Mb()` 我方已复刻在 `src/shared/spacing.ts`，**别再按「缺 Mb」去修**。
> **下一步**：插桩原版 `tNe()` 拿候选投票 golden → 差分复刻 `Tt()` →
> 独立产物验分批收敛 → 再重新接线逐段 `from`。P4 多译 15.9~17.8%、
> C2 45.7~46.2% 仍未达标；`Task #29` pending、Ralph active·iteration 12、未结案。
>
> 🔴 **第三十四轮（2026-11-09 09:10）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十四轮。
> Chrome 32 组（`cYfZPt` 08:47 收尾）与两份全量报告已齐，Chrome 与 Edge
> 同版数字一致 ⇒ 环境可信；主阻塞仍是 P4 多译 15.9~17.8%、C2 45.7~46.2%。
> **本轮用原版插桩把「分批根因」彻底定案，并推翻前两轮假设**：
> `a2()` 插桩得 `bodyNode=BODY / article=36 / nonArticle=0`（H1 证伪）、
> `a2Trace`/`o2Trace` 各 1 次且三批同刻 284/284/286ms（H2 证伪）、
> `oQe()` 插桩得 `local` = **en 26 / auto 10**，与批 3 的 10 段逐条一致
> ⇒ `Y$()` 按 `${from}->${to}` 分组才是 `20/6/10` 的真因。
> 我方缺口：`index.ts:1181` 整页统一 `requestFrom`（注释里「from 恒同值」
> 来自旧副本，与 v1.34.4 矛盾）、`source-language.ts` 把 unknown 一律兜底
> 成 `en`。golden data 与三次插桩证据在
> `results/network/original-bing-offline-{a2trace,a2trace2,langtrace}.json`；
> 取证工具 `capture-original-network.mjs` 新增三个可选 trace 字段。
> **下一步**：按 `oQe()` 接线逐段 `from` + 差分复刻原版 trigram 检测器
> （`xG`/`fG`+`j7`/`ix`，bundle 内 175KB），用独立产物 A/B 验证分批收敛
> 与 P4-C2/C4 措辞，无收益/有回归就回退。M-010 第三层仍是独立欠账，
> **但不再是分批根因**。`Task #29` pending、Ralph active·iteration 10、未结案。
>
> 🔴 **第三十三轮（2026-11-09 07:40，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十三轮。
> 两条 Edge 长任务已全部正常收尾（`HPQURR` 快照 12 组 05:12、
> `2HFOan` 常规 16 组 07:26）；两份全量报告已补生成
> （`COMPARISON-REPORT.md` / `COMPARISON-REPORT-SNAPSHOT.md`），
> 快照 ✅7/❌13、常规 ✅14/❌26（含旧 Chrome 章节），主阻塞仍是
> P4 多译 15.9% 与 C2/C4 真措辞。修了 `run.ts` 的
> `--snapshot --report` 入口漏洞（报告汇总不该要求 `--page`）。
> **Chrome 环境真打通**：`gcoREm` 冒烟失败根因是 CFT 157 上
> `chrome.runtime.reload()` 不可逆停用命令行加载的 unpacked 扩展
> （WebUI `checked:false`、扩展页 `ERR_BLOCKED_BY_CLIENT`、SW evaluate 超时；
> 点开关与 CDP 重装都救不回）。`collect.ts` 新增默认关闭的
> `COLLECT_RESTART_AFTER_CONFIG=1` 路径：写 storage → 关闭实例 →
> 同一 `userDataDir` 重启，实测新 SW 读到干净配置且保持启用。
> 后台 `cYfZPt` = Chrome 冒烟 + 常规 16 组 + 快照 16 组 + 两份报告，
> 结果未出。**未改 `src/`、未重新 build**，`dist/` 保持 03:36 版；
> `flush()` 去排序已接线但未 build、未 A/B，等采集收尾再验证。
> `Task #29` pending、Ralph active·iteration 8、未结案。
>
> 🔴 **第三十二轮（2026-11-09，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十二轮。
> 本轮未改 `src/`、未动比较器/归一化/阈值；把第 30 轮 8 组同口径复采数字**全部回填**：
> 空格还原修复确证生效 —— snapshot P4-C1 措辞 **14.8% → 1.0%**、P3-C1 0.9%→**0%**、
> P2-C1 2.0%→**0%**（该组 **✅ 达标**）、matrix P4-C3 13.8%→6.0%；
> P4-C2 46.2% / C4 31.6% 属真措辞，未达标。**多译仍是主阻塞**：
> snapshot P1 8.7% / P3 4.5% / P4 15.9%，matrix P4-C1 15.9%。
> 逐条取证把 75 条多译定案为**原版侧波动/入队竞态**（22 See also 链接 + 2 小节标题 +
> 51 Notes/References 文本，带 `data-imt-p` 无 wrapper、`insertFailed` 仅 2 条 same_text，
> 另一次同页 wrapper 398→421、refsWithWrapper 0→10）⇒ 不许删我方译文凑指标。
> 源码新登记 **M-010 第三层** `immediateTranslateCapacity` + `containerVisibleObserver`
> 功能欠账（`CODE-PARITY.md` §6 P1），`Qr()/cX` 已排除。
> 又按「先走读两边代码」把 **`fO→Zde→a2→o2→Cr` 批次流水线**全链对齐：
> 原版 `a2()` 有「首段再延迟 310ms」+「article/nonArticle 拆两次 `o2()`」，
> `fO()` 走 `Zi(fn,300)` throttle，`hO()` 首批直通，`Np()` 16ms 时间分片；
> 本项目只复刻了 `XWe` 普通分支（250ms×6/1500ms）。离线 Bing 请求体验证：
> 原版 probe→首批 284ms、同刻 20/6/10；我方 257ms、26/1/8 ⇒ 分批边界不同，
> 是 C2/C4 真措辞的上游可控差异（**尚需 A/B，未接线**）。
> ⚠️ **04:15 纠错**：逐条打印 36 段后**证伪**「由 `a2()` 的
> article/nonArticle 拆分造成」——原版批 3 的 10 段全在 `<main>` 内、
> `<footer>` 段反在批 2，该页分组退化为单组。真实差异是**入队顺序**
> （原版视口回调增量入队、顺序打乱；我方一次性全扫 + `sort(a.id-b.id)`
> 强制 DOM 顺序）⇒ 与 **M-010 第三层** / P4 入队竞态同族。
> **接线顺序改为先做容器级增量遍历，再评估 `a2()` 时序**，都要 A/B。
> `XWe` 术语分支 / `articleTerminology*` 因 `Ec().effective` 需 `isPro` 而
> 默认恒 false ⇒ **属「原版无此行为」，不要补实现**。
> **Chrome 16 组环境阻塞已于 04:07 解决**：根因不是 provenance，而是
> `~/.cache/puppeteer` 里那份 CFT 131 只有 **164KB stub**（无 Info.plist /
> Frameworks，下载中断的残缺包）。重下完整 CFT 131 可运行但 CDP 与
> puppeteer-core 25 不兼容（`worker.evaluate` 超时）；换 **CFT 157**
> （370MB）后双侧扩展 SW + `evaluate` 全通。走**非接管模式**
> （`--load-extension` + `CHROME_PATH`），绕开此前禁用原版的 WebUI 开关。
> 已排队 `gcoREm`：等 Edge 常规 16 组 → 冒烟 → Chrome 常规 16 组 + 快照 16 组。
> 另清掉历史重复队列 `rSArfW`（`r31-snapshot-matrix.sh`，与 `HPQURR`
> 并发写同一结果目录、互相归档 runs）；**03:31–04:03 的 P1-C2/C3/C4
> 属并发窗口**，最终报告须注明，不包装成串行干净数据。
> 后台 `HPQURR` = Edge 快照 12 组，`2HFOan` = 其后 Edge 常规矩阵 16 组；
> `gcoREm` = 再其后的 Chrome 双矩阵。收完再生成四份报告。
> ⚠️ **判定局限**：快照 P2-C3 的 `✅ 全维度 0/538` 是「双方都没怎么翻」
> 的空比对（两侧 visible 逐块完全相同、paragraphs 都只有 8 段、
> 512/538 是短块），比较器 60% 防护因短块排除而漏判 ⇒ **不计入实质达标**，
> 按用户约束不改比较器，只在报告人工标注。
> 另：`src/content/index.ts::flush()` 已删去非原版的
> `sort(a.id-b.id)`（门禁 583/583 全绿），但**未 build、未真浏览器 A/B**，
> `dist/` 仍 03:36 版，所有采集组仍是同一版实现 ⇒ 不算达标、不计入指标结论。
> `Task #29` pending、Ralph 循环 active 未结案。
>
> 🔴 **第三十一轮（2026-11-09，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十一轮。
> 本轮修了两个**采集/报告产物的真错误**（不动比较器 / 归一化 / 阈值 / `judge()`）：
> ① F-030 中位数把「上一轮代码、另一套 DOM 口径」的 `runs/*.r2/r3.json` 与
> 本轮 r1 混算 —— 新增 `tests/comparison/run-sessions.ts`，每次新采集会话前
> 把该组合旧采样**归档**到 `results/<browser>/runs-archive/<时间戳>/`；
> P4-C1 伪「漏译 3.8% / 措辞 8.2%」消失，中位数回归真实的
> **漏译 0.0% · 多译 15.9% · 措辞 1.0%**。7 条新单测、门禁 **583/583**。
> ② `--snapshot --report` 原先会覆盖常规矩阵报告 ⇒ 改写到
> `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`。
> **第 30 轮复采（后台 `Llv27y`）仍在跑**，已回填的部分：snapshot P4-C1
> 措辞 14.8% → **1.0%**（空格修复生效）、matrix P4-C2 措辞 49.1% → **46.2%**
> （117 纯空白 + 90 真措辞，未达标）。**8 组未收完，不许预写已达标**。
> **多译根因取证（新）**：固定 DOM 快照下 75 条多译**逐条全在尾段**
> （See also 22 + 章节标题 2 + Notes/References 51）；原版最后一个含中文
> 可见块 index **572**、我方 **663**，573 之后原版**零中文译文**
> ⇒ 是「原版尾部批次没渲染」，不是我方多翻，也不许删我方译文凑指标。
> 下一步：等 `Llv27y` 收完 → 回填 → 启动 Edge 全量 16 组 `--snapshot`
> 稳定化重采（Chrome 16 组需 `--attach`，9222 当前无监听）；
> 同时定案原版尾部为何停渲染。`Task #29` pending、Ralph 循环 active 未结案。
>
> 🔴 **第三十轮（2026-11-09，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第三十轮。
> Edge 全量 16 组双侧重采落地（日志 `/tmp/matrix-edge-recollect.log`）。
> 措辞差异拆开后定案根因：原版 `Lce()` @2247950 / `WGe()` @2255771 把占位符
> 还原成原元素时**无条件补两侧空格**，我方 `restoreRichVariables()` 只做纯替换
> ⇒ P4-C1 措辞 59 条里 55 条、P4-C2 212 条里 125 条是这一个空格。已逐字复刻
> + 800 组原版 JS 差分单测，门禁 576/576、build ✅。
> **真浏览器同口径复采在后台跑**（`/tmp/parity-r30-recapture.log`），
> 结果未回填前不许写「已改善 / 已达标」。
> 另：长句切分 `_Ne()/RNe()` 在本矩阵不触发（最长 1391 < 1800）；
> C3/C4 的「原版没译文」大半是空文本块/页面不对称（P4-C4 原 485 空块 / 我 316），
> 应靠全量稳定化快照重采收敛，**不能改比较器口径**。
> 第二十六轮回退的「`s2()` 降级改发送形态」需 A/B 重查（原版 `x()` @2349602
> 同样有 `same_text` 跳过渲染，那 4 段可能本来就是真多译）。
>
> 🔴 **第二十九轮（2026-11-08，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第二十九轮。
> 走读定案 `bO()/t2()/YQe()/QQe()/EO()/i2()/b()` 全链；
> **`imtExpectedVersion` 假设证伪**（`i2()` 只读不递增、静态页无版本号可写）；
> 采样竞态证伪（900px/900ms + 底部停留实验 wrapper 恒 421）；
> **F-030 A/B 早已定案撤回，不要再挖采集配置**。
> P1 三条漏译定案为 M-010 分批组成差异（双方请求体都发了，我方引擎返回原样
> ⇒ 命中原版同款「译文==原文不插入」）。四组基线：P1 多译 8.7% / 漏译 1.9%，
> P2 ✅ 达标，P3 4.5%，P4 14.8% / 措辞 15.3%；`Task #29` 仍 pending。
> **Ralph 闭环已启动并处于 active**：`~/.workbuddy/skills/ralph-loop/`
> （WorkBuddy 技能 + 驱动器）+ 原生 Claude Code 插件 v1.0.1；
> 状态 `.workbuddy/ralph-loop.local.md`，`max_iterations=0`、
> `completion_promise=PARITY_CLOSED`，**未输出完成承诺 ⇒ 不许收工**。
> 心跳低频：只在阶段切换 / 长任务起止报一句，长时间无刷新会被认为停工。
>
> 🔴 **第二十八轮（2026-11-08，上一轮）**：**目标仍未达成**，详见 `CHANGELOG.md` 第二十八轮。
> 真浏览器 DOM 取证把 P3 多译根因收敛到「原版标记通过但没渲染」：
> 原版 P3 `marked([data-imt-p]) 243 / wrappers 213 / unwrapped 29`，
> 我方 9 条真多译逐条落在 `unwrapped`；P4 `848 / 421 / 50`，
> 差额是 `span.mw-reference-text`。**三条假设已证伪，别再重复查**：
> `default-translate` 属性排除（原版 P3 `initialAttrTotal=0`）、
> 隐藏元素 / 0×0 祖先提升（9 条全部 visible 且有面积，与对照段同 `<ul>`）、
> rootMargin 单位与 W9。顺带确认 `translationArea:'body'` 默认值正确。
> 机制**尚未定案**（别当结论用）：唯一未排除的候选是
> `EO()`/`i2()`/`b()` 的 `imtExpectedVersion` 渲染过期
> （@2349150 `version outdated, skip render`）。定向探针读版本全为 `null`
> **不构成证伪**：content script 在 isolated world，主页面读不到它挂在
> 元素上的 JS 属性（`data-imt-p` 能读只因它是 attribute）。
> **已证伪**：段落聚合粒度 —— 父容器差分 P3/P4/P1 全是「我 1 / 原 0」，
> 没有任何 `N:1`，P2 净差 0。
> 取证结果：P3 `insertFailedTotal 18`、P4 `2`，**全是 `same_text`**
> （专有名词译文=原文不插 wrapper）。但它**不是多译来源**：这些词我方
> 也没渲染，我方 9 条真多译无一命中。P3 `29 − 18 = 11` 条仍未解释。
> 后台正取全量名单算精确差集，再对差集查 `YQe()` 入队状态。
> W9 零回归：P2 197/197 达标，P1 8.7% 是长期基线、非 W9 引入。
>
> 🟢 **第二十七轮（2026-11-08）**：按原版函数体把 **M-010 从
> 「一句视口延迟渲染未复刻」拆成两层**并全部落地：① `YQe()` 段落入队
> 的 rootMargin 由 `yge()` 用 `innerHeight` 算 **px**（我方误写成
> `200%`，IO 按 root **宽度**解析）；② `W9()` 译文 / loading 的
> `display:none` 延迟显示（`deferredRenderRootMargin` 35%）。新增
> `viewport-margin.ts` / `deferred-render.ts` + 21 条差分单测，接线到
> wrapper / loading / 还原 / 取消 / abort。门禁 **564/564** 全绿。
> ⚠️ **但矩阵没达标，不许当已完成**：Edge `--snapshot` 同口径复采
> P3 多译 4.1% → 4.5%、P4 多译 15.1% → 15.9%（均在 F-034 波动内），
> 说明**视口不是多译主因**。进一步按 `anchorPath` 归属拆分：
> P3 我方独有 11 条里 **9 条原版完全没有译文元素**（页脚 / 侧栏短链接
> 与版权行）、2 条措辞差异；P4 130 条里 **71 条真多译**、59 条措辞差异。
> 采集器 `paragraphs` 用 `querySelectorAll` + `innerText`，隐藏的 wrapper
> 仍会被计入 ⇒ W9 只是功能忠实度，不改指标。
> **下一步主线（勿再调视口）**：查这 9 / 71 条为什么没进原版渲染 ——
> `s2()` 过滤、`Y9()` 入队分支、`imtExpectedVersion` 版本过期跳过
> （@2348954）；旧 HANDOFF ③「因未进视口永不入队」的定案需按此收窄。
> P1 / P2 的 W9 零回归复采在后台进行中。详见 `CHANGELOG.md` 第二十七轮。
>
> 🟢 **第二十六轮（2026-11-08，上一轮）**：**U-007 冲突已定案并修复**。
> 第二十五轮留下的 P2 漏译 5.1%（10 条裸 URL）不是「请求体与 DOM 矛盾」，
> 而是两个观测面：原版只对**单文本节点**的纯 URL 不成段，对
> 「`<a class="external free">URL</a>` + `&nbsp;` + 编辑图片」的**富文本段落**
> 照常富文本化成 `<cN>` token 送进引擎并产生译文元素。真因是本项目扫描器
> 拼接 `paragraph.text` 时丢弃 NBSP-only 文本节点，段落文本退化成纯 URL，
> 被 `isBareLinkParagraph()` 在扫描级误删。
> 修法：`scanner.ts` 过滤条件收窄为
> `paragraph.nodes.length > 1 || !isBareLinkParagraph(paragraph.text)`；
> `isBareLinkParagraph()` 的 `trim()` 换成 ASCII 空白剥离。**U-007 未删除**。
> 定案工具：`capture-original-network.mjs --page=u007 --offline`（同页三种
> URL 形态，同时看请求体与 DOM 译文元素，结果落 `*-u007.json`）。
> 验证：门禁 **530/530**；双侧探针译文元素 20→21 与原版一致、请求体逐字符
> 相同；**P2-C1 漏译 5.1%→0%、段落 197/197、多译 0%、五维达标**；
> P1 173 段 / P4 473 段逐字符零回归；第十八轮请求体基线 36 段逐字符一致。
> 证据见 `CHANGELOG.md` 第二十六轮。
> **顺源码走读又发现一个更根本的缺口（待修，勿当成已修）**：原版 `$d()`
> @1367206 在段落预过滤里除 `F0()` 外还跑 6 个**硬编码**「无需翻译」判定
> （`kee` URL / `Pee` @mention / `Lee` hashtag / `Iee` email / `Dee` 纯数字标点 /
> `$Ne` 纯 emoji），都不在 `default_config.json`；本项目
> `content/index.ts:1080` 只有 `meetsParagraphThreshold()`，**零复刻**。
> `kee()` 就是第十八轮「U-007 机制未定位」的答案，且判的是含 `<cN>` token
> 的 html ⇒ 统一解释 P2。详见 `CHANGELOG.md` 第二十六轮 §4。
> **P3 快照首采**：可见块 660/660 对称，原版 213 / 我方 223 段，
> 漏译 0%、落点 0%、措辞 0.9%，唯一未达标是页脚多译 4.5%（10 条全在
> `<footer>`）。`COLLECT_EXTRA_SETTLE_MS=20000` 重采原版侧后仍是 213 段 /
> 多译 4.5% 不变 ⇒ **F-034 采集竞态假设已证伪**，原版是稳定排除这批
> 页脚内容（多为 `class="external"` + `target="_blank"` 外链），机制待走读
> `M9()` / `excludeSelectorsRegexes` / MDN 站点规则定案。结论出来前不改实现。
>
> 🟢 **第二十六轮续（同日）**：① **P4 取证**——`COLLECT_EXTRA_SETTLE_MS=20000`
> 重采原版侧后 398→421 段，但逐条比对是**丢 41 / 增 64**（可见块 1141→1110），
> 不是「补上 23 段」⇒ F-034 在 P4 仍成立；那组「漏译 7.6%」是单侧重采与
> 我方旧基准混算的**伪指标**，不进达标统计，证据另存
> `P4-C1.original.extra-settle.probe.json`，基准已恢复 398 段。
> **P3（稳定排除）与 P4（采集不稳）机制不同，别用同一开关解释。**
> ② **`$d()` 主链路已接线（只接 reject）**：`prepared` 改 `flatMap` +
> `decideParagraphPrefilter()`，`reject` 丢弃。⚠️ **「降级改发送形态」已回退**
> （`CHANGELOG.md` §5e）：P4 有 4 段长文本参考文献因此消失（473→469），
> 根因是退化到纯文本分支后命中「译文 = 原文不渲染」判定。发送形态仍由
> `htmlForm.html` 决定；`s2()` 降级链的发送语义待差分探针单独定案。
> 验证：差分单测 **13/13**、门禁 **543/543**、typecheck、`build`、
> **第十八轮请求体基线 36 段逐字符零回归**；P1/P2/P3 快照零回归
> （P1 173 段 / 186 块与历史基准逐字符相同），P4/P2 回退后重采进行中。
> 走读更正两处旧登记：段落预过滤 `noTranslateRegexp` **非空**（body 口径
> 清的是另一张表 `excludeSelectorsRegexes`）；`$d(html)` 判不过**先降级
> `g=text` 再判第二次**。`buildPlaceholderRegexp()` 另加空 delimiters 保护。
> **⚠️ 快照结论未出前不宣称「缺口已修」，也不许改比较器/阈值。**
> ③ **P3 页脚 4.5% 真因已定位（M-010）**：`data-imt-p` 是 `s2()` 通过后
> 打的标记，原版 `marked:243 / wrappers:213` ⇒ 30 段在
> `YQe()` @2372538 的 `paragraphVisibleObserver`（IntersectionObserver，
> `rootMargin "0% 0px 35% 0px"`）里因**未进视口**而永不 `t2()` 入队。
> 我方多译 10 条与这些节点逐条对应 ⇒ **视口延迟渲染未复刻**，
> 不是「稳定排除」、不是抽取漏拿、不是采集竞态。
> **已定位但未实现**（会改变可见块集合，需单独评估）。
> ④ **area 口径复核**：`translateTheWholePage` → `yH()` @4229848 显式
> `{translationArea:"body"}` ⇒ 我方默认 `body` 与原版一致，**不改默认值**；
> schema 注释里「采集靠 Alt+W」已过时但结论成立，措辞已更新。
>
> 🟢 **第二十五轮（2026-11-08）**：继续按原版函数体走读，修掉两处
> 采集矩阵发现不了的**功能缺口**：① `translate:cancel` 只在 background
> `abort()`、content 无消息分支 ⇒ popup「取消翻译」后页面译文 / 标题译文 /
> loading 全部残留（原版 `Uc()` @2368435 会全清）；② `urlChangeUpdateRule` /
> `enableSiteAutoTranslate` 出厂生效但 schema 零出现 ⇒ SPA 换页后仍套用旧页
> 站点规则（`KQe()` @2373028 → `Tge()` @2373352 → `rYe()` @2383492 →
> `zC()` @1373240）。已接线 + **36 条单测**；门禁 **528/528**、124 项出厂
> 默认值、未登记 0、`build` ✅、semgrep 0 findings。证据见 `CHANGELOG.md`
> 第二十五轮、`CODE-PARITY.md` §8。
> **真浏览器零回归**：Edge · P1 · C1 · `--snapshot` 只重采我方，五维指标与
> 改动前完全一致（漏译 1.9% / 多译 8.7% / 落点 0% / 回声 0% / 措辞 9.5%）；
> 与重采前备份逐字符比对，173 段源文本 / 173 段译文 / 186 个可见块**差异 0**。
> 不因此宣称矩阵达标（多译 8.7% 仍超阈值）。
> **账本更正**：原版 v1.34.4 的 8 个打包 JS 中 `buildTimeout` /
> `consumeTimeout` 字面量零出现（只在配置 JSON）⇒ **死配置，不是缺口**；
> `paragraphStableWindow` 判定内核已逐字复刻（17 条单测，常量
> `Dde=3,pWe=3,Bde=1000,Lde=3,重试1100ms`），但**队列接线未做** ——
> 需要先有 `vge()` 的 dirty-root 批处理队列，否则简化重扫会误伤稳定段落。
> **端到端**：E2E **5/5**（新增「取消翻译还原」用例，真浏览器验证
> popup → background → content 全链路）。**快照覆盖已补齐 P1–P4**（新增
> P2/P3，未重生成 P1/P4 基准），为全量稳定化重采铺路。
> ✅ **P2 定案已收口**（见第二十六轮）：漏译 5.1% → 0%，`CHANGELOG.md`
> 第二十五轮 §6 的「未定案、未改代码」旧结论已作废。
> **仍差（勿当成已完成）**：`$d()` 主链路**已接线（只接 reject）**，
> P1/P2/P3 零回归，P4 回退验证进行中；**`s2()` 降级链发送语义待定案**；
> **单侧取证口径混用已修**（`run.ts` 的 `primaryOnly`：单侧单次跳过
> `runs/` 旧采样，读同目录双侧主文件；全量 `--report` 中位数逻辑不变），
> P4 同口径复验**已验证**：日志从「原 421（混合口径）」变成
> 「**原 398 / 我 440**」，**漏译伪 7.6% → 0%、多译 17.8% → 9.5%**，
> 但本次我方 440 段（前次 473）属 P4 波动，两次复采进行中；
> 多译 9.5% / 措辞 14.8% **仍未达标**；
> P4 采集口径不稳（F-034 仍成立，需双侧同步重采而非单侧取证）；
> `paragraphStableWindow` 的 dirty-root 队列接线、`sameLangCheck` toast、
> D-019 第二步 Readability 正文识别；D-021/D-025/D-023/D-018 未对齐、
> M-010 分批组成、`Ure()` 嵌套还原、IMG 宽高、`k9()` 主题分支；
> **全量 32 组快照重采尚未跑完**（报告仍是远端口径，P1–P4 各只有 C1）；
> 对比矩阵 Chrome / Edge 各 5/16；P1 多译 8.7%、P4 多译 15.9% /
> 措辞 14.8% 仍未达标。
>
> 🟢 **第二十轮（本轮重点，方法转向）**：用户指出「不要只依赖采集对比发现问题，
> 先走读两边代码实现差异，从源头解决，采集只作验证」，并怀疑以前没仔细参考
> 原插件代码。核查属实：`deobfuscated/` 是 **v1.33.3** 副本、`wakaru-unpack/`
> 不在 worktree、语义笔记只有 9 行且内容过时、wakaru CLI 装不上。
> ⇒ **重建 1.34.4 自己的源码副本**：`tools/walk-original-source.mjs` 切出
> **6929 个函数**（`recovery-v1.34.4-functions/deobfuscated/content_main/` + 9 类分组
> + 全量副本 + `docs/process/reports/ORIGINAL-SOURCE-MAP.md`），新建
> **`docs/process/CODE-PARITY.md` 原版函数 ↔ 本项目实现逐条对照表**。
> 按代码修掉两个采集对比发现不了的缺陷：
> - `hce()` @2233109 漏「纯标点 / pre 语境」两个例外 → `rejectsThinElement()`；
> - `Tce()` @2234257 + `v()` @2245437 排除块不切段 → `rejectElement()`。
> **闭环验证**：JSDOM 修复前 1 段合并 → 修复后 2 段；我方抓包 35→36 段；
> 原版 AI 网关 `payload.segments` 里两段**逐字符一致**。
> 又由「801 条规则字段全量对账」补了两项配置缺陷：7 个代码已消费字段被
> `CONSUMED_RULE_FIELDS` 静默丢弃（39 处规则覆盖）、动态重扫缺
> `mutationExcludeSelectors`（**126 处覆盖**）与 `excludeSelectors` 过滤 ——
> 后者会让被排除容器里的动态内容被重扫翻译，是多译的一类来源。
> `npm test` **411/411**（+27）。详见 `CHANGELOG.md` 第二十轮。
> **下一步**：按 `CODE-PARITY.md` §6 继续走读（`hasFloatElement` /
> `translationBlockStyle` 接线、IMG 宽高、AI 服务口径的 `filterRule` 差异），
> 每修一条都用「原版函数体 + 可控探针」验证；采集矩阵仍只作最终回归。
>
> 🔴 **硬目标仍未达成验收**：用户要求「除规格删减外，翻译质量与配置
> **不能低于原插件**」。当前 `npm run check` 411/411、e2e 15/15、
> 性能 4/4、801 条配置全绿，但对比矩阵仍 Chrome/Edge 各 **5/16**。
> 关键更正：F-034 已证明**这个数字在页面不稳定时不可比**，
> 不能拿它直接判定「质量低于原版」，也不能反过来宣布达标。
> 已达成的硬证据是**输入层请求体逐字符一致 / 结构维度持平 /
> 配置保真度 801 条 + 新增两项**。
>
> 🟢 **第十九轮（2026-11-07 晚，本轮重点）**：
> - **F-033**：差分探针（7 条 see-also / breadcrumbs / nav / 纯 `<a>` 变体）
>   双侧请求体 **33/33 逐字符一致** ⇒ 原版**不内建**「短链接不译」；
>   整页口径下 `Si()` 清空正则表、`DQe()` 不打标，
>   F-032 猜的 `[default-translate] a` 在 P4 上不生效。
> - **F-034**：`COLLECT_EXTRA_SETTLE_MS=20000` 重采原版 P4-C1，
>   段落数 **398 → 421**，尾部推进到 Notes ⇒ `waitForTranslation()`
>   的「稳定 2 次」判据在原版尾部批次启动前就收工，**采到半张页面**；
>   但多译反升 15.1%，因两侧独立会话的页面本身也在变。
> - **F-035**：59 条措辞差异 **55 条（93.2%）去空白后完全相同**，
>   空格来自**引擎返回**（`insertCjkSpacing` 实测不吞空格），
>   不是我方可修的译后处理缺陷。
> - **M-011 实修配置缺口**：补齐原版 `excludeSelectorsRegexes` +
>   `initialSelectorGlobalAttributes`（`DQe/Cce/M9/OGe/HC` 契约），
>   新增 `src/content/exclude-regexps.ts` + 18 条单测；
>   整页 `body` 口径零变化，修的是原版默认 `main` 口径的行为。
> - **M-012**：修 `run.ts` 子集采集覆盖整份报告的 bug（报告已恢复 32 行）。
> - **M-013**：报告新增「页面差异」**取证列**（不参与判定）。
>   32 组全景：**15 组**页面差异非零，累计 **272/609 段「多译」（44.7%）
>   是页面 DOM 不对称**；P4 双语最严重（Chrome 75/85、60/69）。
>   该列让「这组数据不可比」一眼可见，但 ❌ 一行没改、5/16 未动。
> - 详见 `CHANGELOG.md` 第十九轮、`ALIGNMENT-ORIGINAL.md`
>   §4 M-011/M-012 与 F-033～F-035。
> - **下一步**（按目标，不是按任务）：① 采集端页面稳定化
>   （同一 DOM 快照回放或 DOM 指纹标注无效组）→ 恢复 DESIGN §8.1 前提；
>   ② 稳定化后全量重采 32 组；③ 真实 P4 + 外网引擎响应抓包
>   （验证 F-035 的「空格来自引擎」）；④ M-010 分批组成评估。
>
> 🟢 **第十八轮（2026-11-07 晚）**：用户明确「按目标干活，不是按
> 任务干活；除规格删减外，翻译质量与配置不能低于原插件；没摸清的再摸清楚」。
> ⇒ 不再只做工具/文档，**真抓两侧请求体 → 定案 → 修实现 → 重抓验证**：
> - 工具：`capture-original-network.mjs` 支持 macOS 原版路径 / `--offline`
>   / 结构化探针页；新增 `tools/compare-request-bodies.mjs`。
> - 抓出并修掉 3 个真缺陷：短 CODE 占用变量编号（`<b1>`→`<b0>`）、
>   表格裸 URL 照译（U-007）、服务层 `Mb()` 用裸 `enableRichTranslate`。
> - ✅ **修复后重抓：原版 25 段 / 我方 25 段，逐字符相同 25，
>   真实内容差异 0、仅空白差异 0、两侧各多出 0 段**。
> - 已定位未实现：原版 `enableDeferredRender` 导致分批不同（1+16+3+5 vs
>   1+20+4）；临时隐藏 DOM 风险大于收益，登记 M-010。
> - `npm run check` **331/331**；详见 `CHANGELOG.md` 第十八轮、
>   `ALIGNMENT-ORIGINAL.md` §4 M-006～M-010。
> - ⚠️ **修复后重采 P4-C1：多译仍 13.1%、措辞 14.8% ⇒ 达标率没有实质提升**
>   （Chrome / Edge 仍各 5/16）。导出 60 条多译逐条定案（F-032）：
>   **44 段是维基当天动态插入的募捐横幅**，原版那次页面可见块里 0 处、
>   我方有，两次会话相隔 26 分钟 ⇒ **页面 DOM 不对称**，不是插件多翻正文。
>   `tools/diagnose-page-asymmetry.mjs` 量化 37 段（61.7%）为页面差异，
>   扣除后真实多译 23 段（5.0%，仍超 2% 阈值，机制未定位）。
> - 本轮**没有**降阈值 / 改归一化 / 改比较器 / 删报告行；DoD 仍是 🟡。
>   ⚠️ 该「23 段机制」已由**第十九轮 F-033/F-034 定案**：原版无通用
>   短链接排除，主因是原版侧采集未完成 + 页面 DOM 不对称，见头部。
>
> 🟢 **第十七轮（2026-11-07）**：用户确认第一阶段结案，显式切换到
> **阶段二（改造期）**（SPEC §3.3 阶段状态注：对比矩阵未自动达阈值，
> 本轮目标是把未达标项按证据收敛/定案，不是宣布通过）。逐项改动与证据
> 见 `docs/process/ALIGNMENT-ORIGINAL.md` §4（M-001～M-005）与 `CHANGELOG.md` 第十七轮。
> **所有已跟踪任务（#1～#28）全部结案** —— 但「任务结案」不等于
> 「复刻完成」：对比矩阵仍是 Chrome / Edge 各 **5/16 达标（31.3%）**、
> 10/16 组双浏览器稳定未达、8 条 D-xxx 未对齐（详见 §3.1 与
> `docs/process/reports/COMPARISON-REPORT.md`）。按 SPEC §3.3 的「逐项对齐」口径，
> **阶段一并未达标**，第十七轮的改造期是带例外的阶段切换。
>
> - **文档状态更正**：第十六轮把 DoD 的「首屏性能门槛」误写成「未定义阈值」
>   （DESIGN §9 早已定义）；ALIGNMENT §5 配置保真度表七行虚假「待实现」、
>   且把 801 条规则写成 798 —— 两处均已按实测更正。
> - **M-001** 对比判据稳健化：`--repeat=N` 多次采样取五维中位数 +
>   报告标注原版段落数（F-030 落地）。**不降阈值、不改归一化**。
> - **M-002** 补齐 DESIGN §9 指定但**从未存在**的性能脚本，真浏览器实测
>   **214 ms / 322 ms / 259 ms** 三项全绿，报告 `docs/process/reports/PERFORMANCE-REPORT.md`。
> - **M-003** F-029 定案：原版 `t1()` / `Bre()` 逐分支核对 ⇒ 我们的请求体
>   **不缺空格**，差异在引擎返回/渲染；新增 3 条请求体单测，未改比较器。
> - **M-004** D-027 loading 指示器逆全并实现（8 单测 + 真浏览器回归）；
>   D-021 仍无证据，如实登记未定位。
>
> 🔴 **第十五轮的重要更正（仍有效）**：「D-019 多译是采集环境假差异」
> **已撤回** —— 原版译文覆盖度本身在 326～507 间波动，采集器没有 bug，
> 不用重采矩阵。详见下方第 3 点与 ALIGNMENT F-030。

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
- 同步改了 `tests/comparison/run.ts` 的 `PAGES`、`docs/process/COMPARISON.md` §2、
  `docs/delivery/SPEC.md` §7.3（SPEC 是要求页 —— 换页理由写在那里）。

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
（内容脚本监听的就是 `translate:start`，见 `src/content/index.ts:889`）。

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
原因与排查见 `docs/process/COMPARISON.md` §9「Edge 侧数据为什么不可信」。

#### 3.1.3 Chrome 侧未达标的原因（逐条有据）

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

```bash
npm test                                                   # 411/411（e2e 由 MT_E2E=1 显式开启）
npm run test:performance                                # DESIGN §9 三项门槛 + loading 回归（4/4）
npm run typecheck && npm run typecheck:worker              # 类型门禁
npm run verify:config                                      # 配置保真度（801 条规则）
npm run build                                              # 产物
MT_E2E=1 xvfb-run -a node --test --test-concurrency=1 "tests/e2e/*.test.ts"   # Linux：13/13
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"  # macOS：Edge 13/13（浏览器路径见 F-016）
npm run test:comparison:fixtures                          # 夹具断言 9/9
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
    详见 `docs/process/ALIGNMENT-ORIGINAL.md` D-021 与 `docs/process/CODE-PARITY.md` §6。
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
| 对比测试规范与状态 | `docs/process/COMPARISON.md`（§6 夹具页已补完） |
| 对比报告（常规远端口径，**非达标依据**） | `docs/process/reports/COMPARISON-REPORT.md`（旧数据已归档，脚本运行后在此重建） |
| 版本基线沿革（1.33.3 → 1.34.3 → 1.34.4） | `docs/process/BASELINE-HISTORY.md`（两份 DELTA 原文归档于 `~/translator-agent-docs-archive/`） |
| 文档索引（交付件 / 过程性 / 报告分类） | `docs/INDEX.md` |
| 对比报告（**达标依据**，快照口径） | `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`（Chrome 16/16、Edge 15/16） |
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
| 站点规则注入的 CSS | `src/content/sitecss.ts` |
| 服务协议（Google / Bing / AI） | `src/background/services/` |
| 协议契约测试 | `tests/background/services/protocol.test.ts` |
| 对比工具链（采集 / 比对 / 夹具） | `tests/comparison/`（`collect.ts`、`compare.ts`、`run.ts`、`capture.ts`、`fixtures.test.ts`） |
| 夹具页与黄金样本 | `tests/comparison/fixtures/` |

原插件安装目录（逆向来源，不作再分发）：
`/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0`
