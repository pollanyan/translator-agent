# CLAUDE.md

## 🔴🔴 用户强制规约（2026-11-17 置顶 · 每会话第一必读 · 最高优先级）

> 这是用户反复强调、AI 多次违反后**写死的长期规约**。违反任意一条即为不合格交付。
> 用户原话：「把我的要求记到长期记忆，我已经说了无数次了，你总是忘记。」

0. **（最高铁律，2026-11-19 用户多次怒斥后写死）代码是一切源头：先彻底读代码，
   再搞测试。修改每一个问题/需求，第一步永远是「打开原插件源码，看它怎么处理」，
   照着原版做。** 用户原话：「请记入长期记忆，代码是一切源头，先搞代码，再搞测试」/
   「问题真多，你不能参考一下原插件是如何处理的？」/「说了一百遍了，还是记不住，修改每个问题都从原插件找答案。」
   - **禁止**先想当然给方案（如「保守默认并发6避免打爆API」）、禁止自己发明参数值、
     禁止用「规格这么写」当挡箭牌而不去核对原版实际值。
   - **禁止**没读透原版对应代码就下结论（如抓到几个 stream:true 碎片就说「原版用流式」，
     实际翻译主链路是 stream:false —— 必须读完整调用链再判断）。
   - 正确流程：**读原版对应函数/配置（读完整，不读碎片）→ 抄它的确切值/算法 →
     贴源码行号证据 → 再改 → 最后才做测试**。
   - 个性化「保守起见」「避免风险」的擅自调整 = 失信，必须回退到原版值。
   - 这条适用于**所有**领域：UI、默认值、并发、限流、批大小、流式/非流式、文案……无一例外。

1. **唯一目标：完整复刻原插件 Immersive Translate v1.34.4 的 UI。**
   **除非规格（SPEC/DESIGN/UI-REPLICA-PLAN）另有明确说明或明确删除，一律以原版为准。**
   不许凭自己理解 extrapolate、不许发明原版没有的结构/命名。每个 UI 决策必须能给出
   **原版源码行号/函数名证据**；拿不出证据的就是自作主张，必须回退重做。

2. **有歧义才问，无歧义直接做。** 能从原版源码+规格读出答案的，不许反问用户细节。
   只有规格与源码互相矛盾、或规格未覆盖且源码也有歧义时才向用户提问，且一次问清。

3. **按部就班，一次一件，做完即验。** 一次只处理一个明确问题：取证 → 给用户看证据 →
   改 → 完整验证 → 再下一件。严禁边做边插新需求、严禁一批改动里混三四件事、
   严禁没验证就往下走。

4. **验证 ≠ 门禁全绿。** 门禁（check/e2e/ui/lint/build）只是底线。交付前**必须做覆盖测试：
   把每个界面都实际打开来看**，逐项与原插件对照找差距。**AI 自己有看图能力，必须自己
   截图、自己看图比对，不许让用户一个一个截图发过来**——用户明确拒绝这种工作方式。
   判定「做完」看是否真正复刻，不看测试打勾、不看门禁数字。

5. **每轮三类回归测试必做**（用户原话）：单元测试 + 集成测试（界面与翻译联动）+
   用户场景实测（模仿真实使用、真浏览器点开验证）。缺一类不算完成。

6. **版本只递增 patch**（如 0.0.16→0.0.17），保持 package.json / public/manifest.json /
   dist/manifest.json / package-lock.json 四处一致。

7. **禁止"口头说一套做一套"**：嘴上说对齐原版、实际凭想象改，是最严重的失信。
   任何"对齐原版"的主张必须有源码证据支撑。

8. **最高铁律：新插件翻译质量/效果/效率不得低于原插件**（2026-11-18 用户强调）。
   当"照搬规格"会导致新插件明显比原版差（如翻译效率低下到不可用）时，
   **说明规格错了 —— 必须按原插件的实际行为修改代码，并同步刷新规格文档**，
   不许拿"规格就这么写"当挡箭牌、也不许等用户裁决。
   除非新插件有**比原版更优**的方案（效率更高/质量更好），才可保留差异并说明理由。
   一句话：**以原插件的实际效果为准，规格为其服务，不反过来。**

9. **（2026-12-11 用户再次强调，写入长期规约）每次修改完代码，必须同步更新文档。**
   用户原话：「以后每次修改完代码，请同步更新文档」。
   **文档同步是交付的一部分**，不是可选项，也不是「顺手补一条 CHANGELOG」——
   改了代码不改正文档，等于把错误的说明书交给下一个人。
   - **不止补新内容**：还要**扫掉被本轮改动淘汰的旧描述**（删掉的控件 / 改名的词条 /
     换形态的容器 / 过时的数字 / 漂移的行号引用），否则读者会照着旧文档做出错误结论。
   - **「文档写过了」≠「文档写对了」**：每一条都要**回代码验证**再落笔。
     实测 2026-12-11（F-352）：同一轮查出 **10 处失实声明**、**4 份计划文档状态标注错误**、
     `general-layout.ts` 的 **12 处行号引用全部漂移** —— 而当时门禁**全绿**。
   - 完整流程见 skill **`doc-drift-audit`**（四类漂移的判别、测量命令、
     「把新发现的一类问题变成门禁的一维」的加法）。
     位置：`~/work/translator-agent-skills/doc-drift-audit`；
     `~/.omp/agent/managed-skills/doc-drift-audit` 与
     `~/.trae-cn/skills/doc-drift-audit` 都是指向它的软链 ⇒ OMP / TRAE 都能加载。
     本项目沉淀的其余经验 skill 同样放在 `~/work/translator-agent-skills/`
     （清单见本文件「技能」一节）。

本文件是给 AI 编码助手的**仓库协作约定**（Claude Code / WorkBuddy 等通用）。
面向人的安装 / 使用 / 开发说明在根目录 [`README.md`](README.md)；
文档分类索引在 [`docs/INDEX.md`](docs/INDEX.md)。

> 最近一次全面更新：**2026-12-11**（新增第 9 条「每次修改完代码必须同步更新文档」；
> 覆盖率口径统一到 c8；测试 / i18n / 规则数等数字全部按实测值刷新；
> `audit:doc-facts` 加「行号未越界」D2 维；**2026-12-15 再加 F/G「文案键数 / 中英合计」
> 两维**）。下面的数字与路径均以当前仓库为准。
> 历史沿革：**2026-11-12**（单工作线收敛、recovery 统一命名、docs 分目录、
> 文档索引改名、根目录 README 按通用规范重写、MIT 开源准备、ESLint + Prettier、
> UI 无障碍与对比度整改）。

## 项目

`translator-agent` —— Chromium 扩展形态的网页翻译插件（Manifest V3，Edge / Chrome）。

**目标（唯一判定标准）**：按 Immersive Translate **v1.36.5**（商店最新实际拉取到
**v1.36.5**，1.36.5 之后仅补丁差异）的代码逻辑完整复刻可观察行为、代码逻辑与配置，
除 SPEC 明确删减外，**翻译质量/效果不得低于原插件**。
（v1.34.4 与旧基线均已是历史，旧取证坐标仅作追溯见 `recovery-*-unpack/`；
**现行一切新增/变更/复验一律以 v1.36.5 取证**，见 BASELINE-HISTORY.md。）
实现代码是全新重写，不搬运原插件的构建产物与源码文本。

**当前状态（2026-12-16）**：`npm run check` **13 步全绿**（单测 **3049/3049**）；版本 **0.0.459**。
**本轮（v0.0.459 · D-192）**：基本设置对齐 v1.36.5 —— 重置文案去账户同步、
通用偏好三下拉改 compact 风格（目标语言/界面语言/插件外观）、补「译文换行设置」
（`blockMinTextCount`/`blockMinWordCount`，smart 24/4 · always 0/0）、设置页全部下拉
按视口自动上下翻（`src/ui/components/dropdown-position.ts`）、修复 `#general` 直达时
阅读方式等 7 张卡被 locale 重建隐藏（`webpagePage.hidden` 跟随当前路由）。
**翻译链路结论（2026-12-11 · F-353 按旧基线原版重采，历史记录；v1.36.5 复证待做）**：**Chrome 16/16 全 ✅**
（漏译 / 多译 / 落点三列，32 个结果文件同日同源、快照 HTML 未变）。
Edge 侧沿用 2026-11-13 的 16/16（本机无 Edge 采集数据）。
⚠️ **别把矩阵达标当成 UI 已达标的证据** —— 矩阵只跑翻译链路，UI 侧改动不走快照矩阵。

**站点 chrome / 模式切换 / popup 连通性三组对齐**（2026-12-15 · v0.0.458 · D-185～D-187）：
① 「菜单既保留又翻译」—— 主扫描仍排除 `header` / `nav`，新增独立通道
`translateSiteChrome()`（叶子文本节点 → 按文本去重 → 直接写回 `node.nodeValue`，
不插 wrapper；`data-imt-chrome` + `MutationObserver` 补译动态菜单）；
② 模式切换对齐原版 `switchTranslationMode()` —— 遍历 `state.renders` 时跳过
chrome 的合成段落记录（负数 id、无 `parts`），未翻译切模式直接开翻、已翻译用
缓存重渲染（真机 4～8ms、零请求），popup 发完即关；**关闭不等重渲染**：
popup 不 `await toggle:mode`，content 用 `scheduleModeSwitch()` 把整页重渲染
延后到下一任务（220 段页面往返 8.9～25.7ms，修复前要等渲染结束）；
主按钮状态由 content `page:status` 实时回答（`status:query` 以它为唯一真源）；
③ 「未能连接当前页面」假死 —— background 的 `ensureContentScript()`
（探活 → 按需注入 → 3×100ms 重试）被 `status:query` / `translate:page` /
`toggle:mode` 共用，内容脚本的消息监听器提前到模块顶部注册。
⚠️ **不要让 chrome 记录进入正文渲染链**（模式切换 / 重译 / 动态重扫）：它没有
`parts`，`renderParagraph()` 会抛 `parts is not iterable`，整轮循环中断。

**翻译完成后 popup 主按钮 / 右键菜单保持「显示原文」**（2026-12-13 · v0.0.450 · F-369）：
用户报告 workbuddy 三语分享页翻译后按钮先显示「显示原文」再回退「翻译」。
根因是 `status:changed` 的 `translated` 用**已译段数**判定，而该页顶层 body 为空
（文章在跨域子帧）⇒ 0 段 ⇒ 报 `translated: false`。原版 `getPageStatus()` 是
**页面状态机**：`Xv()`（`content_main/entry.js:25876-25890`）启动时**无条件**
`Mo("Translated")`，还原 `$d()`（`@26230`）才 `Mo("Original")`。
修法：content 新增 `state.sessionActive`（`translatePage()` 启动置 true、
`resetSessionState()` 置 false），`reportStatus()` 的 `translated` 读它；
蒙层切换分叉同改（原版 `toggleTranslationMask()` @115932 直接读 `getPageStatus()`）。
新增 `tests/entry/content-empty-page-status.test.ts` **3 例**；真机（Edge）
主按钮与原生右键菜单（`screencapture`）均稳定「显示原文」，`en.wikipedia.org` 无回归。

**快捷键页已清理「明确不做的功能」的残留**（2026-12-12 · F-356）：
`translateInputBox`（输入框翻译，§3.2）的**假控件行**、manifest command、
搜索条目、两处死映射一并清除 ⇒ **保留命令由 8 条降为 7 条**；
两张卡的说明文案随实现范围收窄。**卡标题保持原版字面**（「页面与字幕」）
—— ⚠️ **2026-12-12 F-357 订正理由**：`shortcutGroup` 是**代码常量对象**
（`options_v2/ve.js:10901`），**不是 locale 键**；原版 locale 里的
`shortcutGroup.<name>` 4 个文案键消费点**只有一个** —— **legacy** 页
（`options/entry.js:4324294`）；我们复刻的**现代页**用另一套
`settingsV2.shortcuts.*`（`pageSubtitle` = 「页面与字幕」逐字等于原版）。
详见 ALIGNMENT F-356 / F-357。

**「AI 专家」页已全量复刻到 v0.0.429**（F-349 界面+功能 → F-350 抽屉外壳 →
F-351 提示词编辑器 `E7` + 文案/样式缺口归零）：原版 10 张设置页里
「AI 专家」是最后一张未收口的 ⇒ **设置页 10/10 页全部复刻完毕**。

**文档校准（2026-12-11 · F-352）**：本轮把全仓文档的过期声明按代码实测逐条改正
（10 处失实声明 + 4 份计划文档的状态标注 + 全部数字类漂移），
并给 `audit:doc-facts` 加了「**行号越界**」维度（D2）——
原有的 D 维只查「文件是否存在」，**查不出行号漂移**
（实测 `general-layout.ts` 的 12 处行号引用全部漂移而门禁全绿）。
⚠️ D2 **只能查越界**；行号仍在范围内但指错内容的，静态查不出，仍需人工复核。

**文案键数纳入门禁（2026-12-15）**：`verify:i18n` 早已输出「22 语言 × 663 UI 键」，
但 README / SPEC / DESIGN / docs/INDEX 一直写 **635** —— 因为 `audit:doc-facts`
**不查这一项**，且单测/门禁全绿。现已补 **F 维**（文档里的「N 个文案键」对
`tools/i18n-source.json`）与 **G 维**（「中 / 英两套 = N 条文案」必须是键数 2 倍），
四份文档同步改为 **663 / 1326**。⇒ 以后同类数字漂移由门禁直接抓。

**设置页搜索的死条目已清零**（2026-12-12 · F-357）：
原版搜索索引 `_Pe(e)` @4547104 有**两道过滤**（`itemAvailability` + 导航页存在），
我们此前只实现了第二道 ⇒ **13 条「搜得到但点了没反应」**的死条目。
现已补齐第一道（`src/ui/options-modern/item-availability.ts`），
并按原版结构给 AI 专家页 / 术语库页的 **panel 根**挂 target
（`ai-assistant.catalog` / `terms.catalog`）。
⚠️ **静态扫 HTML 不够**（快捷键页分组是运行时重建的）⇒ 以**真机运行时 DOM** 为准
（`tools/audit-search-registry-runtime.mjs`）。详见 ALIGNMENT F-357。

**快捷键页已整页对齐原版**（2026-12-12 · F-358）：
逐页全量对账（11 页）发现 5 处结构差异并修掉 —— copy 应是裸 `<div>`；
`<p>` 里的「此快捷键必须在**按钮**页面中更改。」曾被 `applyI18n()` 抹掉
（它对带 `data-i18n` 的节点执行 `textContent = message`）；
「按住按键翻译」行多标了 target（原版该行**无**）；
下拉形态与**值口径**都错（原版快捷键页用 `mouseHoverHoldKey` **原值**，
与「鼠标悬停」页的 `k8e().displayedKey` **口径不同**）；
空图标位多占一个 `gap`。
⚠️ **逐页 diff 抓不到行内结构差异** ⇒ 必须真机 dump DOM 逐项对。
详见 ALIGNMENT F-358。

**「翻译服务」页已与原版对齐**（2026-12-12 · F-363）：
免费组**只有 2 行**（谷歌 / 微软）——「免费翻译服务」聚合行**已删除**
（原版 `Fa()` 的 `Qv()` 把 `free-model` 过滤出列表；我方那行本就重复 bing/google）；
免费引擎「配置」改回原版**右侧抽屉**（`e7e()` @4282900 的 `Kn()` @2379374），
内容 = 服务名 + 描述 +「点此测试服务」+「恢复为默认设置」+「启用富文本翻译」开关；
新增**服务级 `serviceRichTranslate`** ⇒ **关闭后翻译请求改走文本形态**。

**「配置模型」的五项表单约束已落地**（2026-12-12 · F-362）：
Provider ID 唯一（前端预检 + 后端 `duplicate_provider`，⚠️ 编辑态排除自己）/
显示名称唯一（跨「自定义 + 内置目录」，⚠️ 内置 AI 服务因无密钥界面**永不出现在列表**
⇒ 不参与）/ 删除那句「目录为空时仍可直接发送目录外的模型 ID」（**已被 F-360 作废**的死提示，
原版也没有）/ 删除服务前**两键确认框**（原版 `lK()` @4253644 的 `zo()`）/
模型 ID 变化 ⇒ 显示名称自动同步（手填过则不覆盖）。

**列表行测速测的是「该行自己」的已存配置**（2026-12-12 · F-361）：
「配置模型」弹窗内的测速 与 大模型列表里的测速 —— **底层功能一致**（同一条 `service:test`
⇒ 同一 background handler ⇒ 同一条最小翻译请求），**差别只在输入**：
弹窗内用**表单当前值**（未落盘），列表行用**已落盘值**。
⚠️ 此前列表行传 `currentFormOverride(row.id)` ⇒ 它读**共享表单 DOM**
（`cUrl`/`cKey`/`cModels` 全局唯一）⇒ **点 A 行测速读到 B 的编辑态表单值**
（真机实测：点 PY 的测速打到了 PX 的未保存地址）。
⇒ `currentFormOverride()` 的自定义分支判据必须是 **`editingId === serviceId`**。

**「配置模型」两个 Tab 的保存流程已改**（2026-12-12 · F-360）：
**校验参数 → 测速 → 测通了才落盘并退出**（用户 2026-12-12 要求）。
校验口径 = 原版必填字段（`background/ei.js`：`apiKey` / `model` 均 `required: true`）
⇒ **模型目录非空 + API 密钥非空**（编辑态留空 = 沿用已保存的密钥）。
⚠️ 此前 `testService()` 返回 `void` ⇒ **测速失败也关闭弹窗**；
第三方 Tab **零校验**；自定义 Tab 不校验模型 ⇒ 存出「空白的服务」。
⚠️ `currentFormOverride()` 读 `[data-model-row]` 的 `data-model-id`
（**该属性根本不存在**）⇒ 测速永远用不到用户刚填的模型。

**基本设置的卡不再泄漏到其它路由**（2026-12-12 · F-359）：
`buildGeneralSections()` 新建的 `webpage-page` panel
是 `display: contents !important`（F-150），而**新建节点 `hidden` 默认 false**
⇒ 它的 7 张卡直接参与页面顶层布局 ⇒ 切到「快捷键」页也能看到「通用偏好」。
`activate()` 只在切换路由时显隐 ⇒ 拦不住「从未 hidden」的节点
⇒ 已给 `hidden = true` 初值。
⚠️ **DOM 探针显示 panel 内容完全正确** ⇒ 只查 DOM 会漏掉，**必须截图复核**。

**「翻译服务」页 F-363 的剩余两项差异已收口**（2026-12-12 · v0.0.442）：
用户裁决「大模型的『恢复为默认设置』必要性不大，暂时不做；F-363 另外两个差异做了」。

- **富文本开关按翻译模式分叉**：⚠️ **存储结构变更** ——
  `settings.serviceRichTranslate` 的值从 `boolean` 改为**三态对象**
  `{enableRichTranslate?, dualEnableRichTranslate?, translationEnableRichTranslate?}`
  （各键缺省 = 不覆盖 ⇒ 用服务出厂值）。
  原版证据：写入 `NDe()`（@4247526）**同时写**基础键 + 当前模式专属键
  （`wSt()` @4256829 是键名映射）；显示 `HDe()`（@4254326）模式专属键优先；
  判定 `Ap()`（@1613423）三态语义（⚠️ **缺失 ≠ false**）。
  ⚠️ **判定侧未改**：`computeRichConfig()` 早已是 `Ap()` 的等价移植。
  类型在 `src/shared/schema/service-rich-translate.ts`（UI 与 background 共用）。
- **服务配置抽屉可拖拽调宽**：原版 `Kn()`（@2379374）的 `resizable:!0` +
  `FSt = "settings-v2-service-editor-width"`（@4282855）；
  钳制 `[480, 视口宽-48]`（`hk()`/`yk()`）；键盘 `←/→` ±24、`Home`/`End`；
  窄屏（`max-width: 600px`）不启用。
  实现 = `src/ui/options/drawer-resize.ts`（新文件）+ `options-modern.css`
  （逐条照抄 `options-v2.css:476-480`）。
- ⚠️ 仍是未对齐项：**大模型服务的「恢复为默认设置」**（按钮隐藏）。
- ✅ **loading 重复插入的噪声已修**（2026-12-12 · v0.0.446 · F-365）：
  用户报告控制台反复出现 `[imt-insert-skip] duplicate wrapper detected`。
  ⚠️ **先排除误判**：把原版 `Ih()` / `Tc()` / `SE()` / `db()` **逐字移植**进 jsdom
  与本仓实现**对拍 12 个场景/序列** ⇒ 判定逻辑与 DOM 结果**逐字一致**
  ⇒ **不是判定 bug**，是**调用架构差异**：
  - 原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
    在**请求分批之前**每段插一次 loading ⇒ 每段**一辈子只插一次**；
  - 我方在**批次循环内**插 ⇒ 段落按**分片**进批次（同一段落的分片可落不同批次），
    视口增量 / 动态重扫还会再进轮次 ⇒ 第二次进 `showLoadingFor()` 时，
    批次 1 的 loading 已被 `clearLoadingByIds()` 摘掉，页面上只剩**译文 wrapper**
    （同样带 `TARGET_WRAPPER_CLASS`）⇒ `zp()` 的 `o=true` **必然命中** ⇒ 打警告。
    ⚠️ 警告本身不是错（原版同一 DOM 状态下也会打），**是噪声**。
    **修法**：`src/content/loading.ts` 按段落 id 记住「已插过 loading」
  * `resetLoadingServed()`（轮次开始 / 取消 / abort 三处清）
    ⇒ 对齐原版「一次性」语义；告警载荷字段名也**对齐原版**
    （不再显示成 `[object Object]`）。
- ✅ **富文本开关旧布尔值不再导致整份配置回退出厂值**（2026-12-12 · v0.0.447 · F-366）：
  v0.0.442 把 `serviceRichTranslate` 从 `boolean` 改成三态对象，读取侧没迁移旧值
  ⇒ `parseUserSettings({serviceRichTranslate:{bing:false}})` 校验失败 ⇒
  走 F-311 的「配置损坏」路径，**整份设置回退出厂值**（其余字段一并丢失）。
  修法：`serviceRichTranslateOverrideSchema` 加 `z.preprocess`，旧 `boolean`
  折叠成 `{enableRichTranslate: value}`，新写入仍三态对象，非法字符串仍报错。
  单测 `tests/shared/schema/service-rich-translate.test.ts` **5 例**；
  ⚠️ 回退 `z.preprocess` ⇒ 3 例失败。详见 ALIGNMENT F-366。
- ✅ **加载中的子帧不再抛 `[content] 翻译失败`**（2026-12-12 · v0.0.448 · F-367）：
  `translate:start` 会广播到**所有帧**；GitHub 仓库页的 mermaid 子帧
  （`viewscreen.githubusercontent.com`，`readyState=loading`）`document.body`
  为 null ⇒ `resolveScanRoot()` 返回 null ⇒ `bodyAreaExcludeSelectors()` 读
  `root.ownerDocument` 抛 `TypeError`。原版 `r4e()`（`content_main.js` @2581555）
  首句 `if (rm(!1), !document.body) return;` ⇒ 补同一守卫。
  单测 `tests/entry/content-null-body.test.ts` **2 例**；
  ⚠️ 去掉守卫 ⇒ 第 1 例失败。
  ⚠️ 用户截图里的 `[imt-insert-skip] duplicate wrapper detected` 是**旧构建**
  （堆栈 `:4841/:4910`，当前构建 `:4879/:4942`）⇒ 重载扩展后消失；
  真机探针 `tools/probe-duplicate-wrapper.mjs` 在同网址实测 0 告警。
- ✅ **子帧状态不再覆盖顶层 ⇒ popup 源语言保持「自动检测」**（2026-12-13 · v0.0.449 · F-368）：
  用户报告 workbuddy 三语分享页点「翻译」后源语言变成「阿拉伯语 (العربية) (自动检测)」，
  原版保持「自动检测」。真机抓帧：顶层 `body.innerText` 长度 **0**，文章在跨域子帧
  （`workbuddy-space-static.codebuddy.work`，正文 3996 阿拉伯字母 / 1235 汉字）。
  `translate:start` 广播到所有帧，子帧 `status:changed` 原先把 `ar` 写进 tab session
  ⇒ popup 取到子帧页面语言。原版 popup 的 `getPageStatus` / `getCurrentPageLanguage`
  只问顶层 frame（`Jt()` @106446-106459 `topFrame:true`，调用点 @106095 / @106149；
  内容脚本 `popup_res` 只在顶层注册，`content_main/entry.js:28275-28281`）⇒
  `status:changed` 只接受 `sender.frameId === 0`（`src/background/index.ts:445-472`）。
  单测 `tests/entry/background-entry.test.ts` **1 例**；探针
  `tools/probe-popup-source-lang.mjs`：workbuddy 页前后均「自动检测」，
  `ar.wikipedia.org` 仍「阿拉伯语 (العربية) (自动检测)」。
- ✅ **「导入 / 导出」两行的多余控件已去掉**（2026-12-12 · v0.0.445 · F-364）：
  用户截图指认「红框标出的是个明显是多余了？」（红框 = 导入行里那个
  **可见的原生 `<input type="file">`**，真机 **295px**）。
  原版结构（`options_v2.js` 旧基线）：行组件 `Xr`（@4164004）的 `children`
  **只有按钮** ⇒ **行内 0 个 `<input>`**；文件输入是 `.settings-v2-form-section`
  的**兄弟节点**（**卡片外面**）且 `hidden:!0`（@4182228），按钮 `onClick` 走
  `r.current?.click()`（@4182765）；导出行**也没有**文件名文本框
  （导出走 `Dy.saveAs(blob, filename)`）。
  ⚠️ 顺带查出另外两处：开关文案「包含术语库」→「**导出时包含术语库**」
  （原版 `exportIncludesTerms`）、开关**默认勾选**（原版 `useState(!0)`）。
  探针 `tools/probe-import-export.mjs`（双侧）实测：行内 input **0/0**、
  文件输入 `hidden`/宽 0/在卡片外、卡片几何 **732×205** / 行 **x17 w698 h41** /
  标题 **x17 w500 h21 14px/500** / 按钮 **x633 w82 h40** ⇒ **与原版相同**。
- ✅ **设置页服务图标已补齐**（2026-12-12 · v0.0.443 / v0.0.444）：
  用户质疑 ALIGNMENT 登记「原版图标来自远程 CDN」⇒ **登记是错的，已更正** ——
  原版内置图标表 `TNe`（@304921）**38 个条目全部是内联 base64 data URI**
  （37 PNG + 1 SVG，**表内 http 出现 0 次** ⇒ 无远程引用）。
  ⚠️ **v0.0.444 规格再修正**（用户裁决「第三方品牌图标本来就是公开的，
  不应该是禁区，规格有问题」）：**禁区的判据是「素材归属」** ——
  第三方服务方的公开商标图形（Google / Bing / OpenAI / Claude / DeepL / 豆包 …）
  **不是禁区** ⇒ 已落库 `public/icons/services/`（**37 个文件**：36 PNG + 1 SVG），
  界面改用**真图标**（扩展内 URL，DOM 结构与原版同型）；
  **原插件自身的「LA」粉色 logo**（`TNe.free`）⇒ 仍属禁区 ⇒ **自绘**。
  渲染点：服务列表行 32×32 圆形（原版 @4223572 / `options-v2.css:441`）、
  配置抽屉头 48×48（原版 @4262223 / `:586`）——
  ⚠️ 后者的 HTML 槽位与 CSS **早就有**，但**从未被赋 `src`** ⇒ 图标恒不显示。
  无官方图标的服务（目录提供商 / 自定义）⇒ 自绘首字母圆底兜底。

**当前待办：无**（上一条「`ai-assistant-rules.ts` / `ai-assistant-prompt.ts`
补单测」已于 v0.0.433 结清，见下方）。

✅ **`ai-assistant-rules.ts` / `ai-assistant-prompt.ts` 已补单测**（v0.0.433）：
c8 行覆盖 **65.33 → 98.67** / **78.66 → 99.48**，两个文件从「全仓最低」变成
「≥95%」⇒ 低覆盖清单从 12 个降到 10 个。
新单测：`tests/ui/ai-assistant-rules.test.ts`（51 例）+ `tests/ui/ai-assistant-prompt.test.ts`（34 例），
共用 `tests/ui/async-helpers.ts`（**可控定时器** ⇒ 零真实延时，不靠 sleep 猜）。
⚠️ 补测过程中**发现并修掉一个真 bug**：规则行的失焦提交监听用的是原生 `blur`，
而原生 `blur` **不冒泡** ⇒ 挂在行上永远不触发 ⇒ 失焦提交是死代码。
原版 `yu()` 用的是 **React 的 `onBlur`**（React 映射到原生 `focusout`，会冒泡）
⇒ 已改成 `focusout`（证据：原版 `options_v2.js` @4167904）。

✅ **`k-mask` 运行时切换已实现**（v0.0.432 · F-354）：原版 `eI()`（@4539567）的
两条路径都实现了 —— `Original` 态改 `translationTheme` 后重译、
`Translated` 态直接改根元素的 `data-immersive-translate-root-translation-theme`。
⚠️ 记住 dataset 键是 **`immersiveTranslateRootTranslationTheme`**（原版 `Lp`），
只写 `RootTranslationTheme` 会映射成 `data--root-translation-theme`
⇒ 原版 CSS 一条都命中不了。
真机探针 `tools/verify-mask-toggle.mjs` 实测 `mask` ⇒ `blur(5px)`、
`opacity` ⇒ `opacity(0.1)`、`none` ⇒ `filter: none` ⇒ 那 6 条根属性规则
不再是死规则。

当前工作重心已从「翻译链路」转到**设置页 UI 逐页复刻**：现行基线为 **v1.36.5**，
用 `tools/audit-options-vs-original.mjs` 逐页导出「卡片 → 行(标题/顺序/值)」自动 diff，
差异逐条归零或定性入账（见 `docs/process/ALIGNMENT-ORIGINAL.md` F-1xx）。

- **F-033 已修**（唯一真实产品缺陷）：仅译文 `collectSourceTextNodes(parts, container)`
  遍历真实 root 子树，收进 editsection 行内包装文本；P4-C3 ✅、Chrome 8 组仅译文 ours 重采全 ✅。
- **Edge P4-C4 旧 ❌ 定案翻转**：双语 C2 证明争议 4 个标题两侧都译了（仅措辞不同），
  旧「标题覆盖差异 / 原版未译」定性作废。真因是**原版侧采集态波动**（F-034）：
  原版 Edge 仅译文×Bing 随机进入 classic-replacement 降级态，摘掉 32 个标题元素
  （可见块 1110→1076、标题 37→3），违反 DESIGN §8.1 ⇒ 该组数字不可比，重采到
  可比态后四维度全 0。旧「重采不可消除」结论作废。
- **采集侧防线（非口径变更）**：`run.ts::runCombo()` 对称结构可比性重采门
  （`structurallyDeviantSide()`，最多 2 次，仍不等即抛错）、`npm run verify:snapshot`
  复核落盘数据；报告生成器固化说明。**阈值 / 归一化 / 比较器一律未改（F-029）**。
- **2026-11-13 晚遗留项收尾（不改翻译行为）**：① SPEC §4.1 行级 `aria-invalid`
  （`collectModels()` 增量返回 `invalidRows` + `markModelRowErrors()`，4 条集成单测）；
  ② UI 全量 i18n：**635 个 UI 文案键**（中英各一份 = 1270 条文案）→
  `tools/i18n-source.json` → 22 份 `_locales/*/messages.json`
  （`scripts/sync-locales.mjs` 派生），`src/ui/i18n.ts` 的 `t()` / `applyI18n()` 驱动；
  `npm run verify:i18n` 进 `check`（22 语言 × 635 键，0 死键 / 0 残留）。
  其中 **455 键已与原版 key 精确对上**（`docs/process/i18n-key-mapping.json`，
  覆盖率 72%），180 键是我方自有文案。原版 4.18 MB `locales.json` 按
  SPEC §A.1 / §A.5 **不搬运**。③ **仍需人做**：`git remote`（当前仍为空，
  没有仓库 URL 就无法推送）、全面手工测试。
- 措辞按用户口径不判达标；coverageGap / pageAsymmetry 已按语义剔除。
  覆盖率**以 c8 口径为准**（最新实测见下文「覆盖率口径」表；128 个 `src` 文件进分母）。
  判定「做完」看目标本身，**不看任务清单打勾、不看门禁全绿、不看单轮采集通过**。

**工作线（重要）**：唯一工作目录 `/Users/yanbl/work/translator-agent`，唯一分支 `main`。
两个 linked worktree（`main-526856eb` / `main-d4f60a2c`）及其目录已全部删除，
续接一律在主目录，**不要再引用旧 worktree 路径**。`git remote -v` 仍为空，
需要仓库 URL 才能配置并推送。

## 开工前必读

先读 [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)（要求与验收，顶部有「三条不可协商的前提」）
和 [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md)（具体规格），再按需查
[`docs/process/HANDOFF.md`](docs/process/HANDOFF.md)。

**文档布局**（分类与旧路径映射见 [`docs/INDEX.md`](docs/INDEX.md)）：

| 目录                    | 定位                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `docs/delivery/`        | SPEC / DESIGN，**唯一判定依据**，不要用过程文档的中间结论覆盖                              |
| `docs/process/`         | 活跃过程账本：差异登记、逐函数对照、对比规范、交接、版本基线沿革                           |
| `docs/process/reports/` | 脚本自动生成报告（现存 4 份 + 1 份远端口径矩阵运行后重建），**勿手工编辑**，重跑会整份覆盖 |

达标证据**只读** `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`
（**最新一节 `## 2026-12-11 · chrome`** = 旧基线原版下的 16/16，属历史记录；v1.36.5 复证待做）；
`COMPARISON-REPORT.md` 是远端口径、DOM 不对称，不用于达标判定。
⚠️ 报告里**更早的节**（如 `## 2026-11-24 · edge`）是历史轮次，
**别把跨节数字相加** —— 只有最新一节对应其采集时的基线（历史旧基线，非现行 v1.36.5）。

三条铁律：

1. **SPEC = 要求与验收，DESIGN = 具体规格。** 具体规格不要写进 SPEC。
2. **实现依据 = 原插件 v1.36.5 的逆向证据**（现行基线；临时 CRX 解包 +
   真机 dump）。`recovery-*-unpack/` 为历史存档，仅作追溯，不再作为现行基线。
   无证据不实现；代码注释必须标注证据指针。
3. **`translator-agent-backup2` 不是实现依据**，不得复用其 `src/` 实现代码。

阶段制（SPEC §3.3）：**复刻期零改进** → **改造期**按验收阈值收敛（当前处改造期）。
对比矩阵达标口径见 DESIGN §8.4 / §8.5。

## 硬性工作方式

- **有遗留问题就不要停，没搞定不要等用户指令。** 自主推进到目标达成；限流 / 网络错误 /
  后台任务失败恢复后自动续上同一主线，不用「已完成 / 需要我继续吗」收尾。
- **先通读两边实现、摸清原版逻辑再改**；采集对比只作验证，不能当发现问题的唯一手段。
- 保真度门禁先问「**分母是什么**」：只遍历已声明字段证明不了「该声明的都声明了」。
- 判断字段是否生效，必须追踪打包产物里的**解构别名 / 短变量**到使用点，不能数字面量次数。
- **禁止改归一化 / 比较器 / 阈值去「刷」矩阵达标**（F-029）；不得用「已结案」粉饰未达标结果。
- 能自己做的（打包、校验、部署、查文档、改配置）别推给用户。
- **浏览器原生 UI 可以自己截图验证**：macOS 屏幕录制权限已开启（用户 2026-11-17
  确认）。原生右键菜单浮层、popup / options 真实渲染等**非 DOM** 内容，用
  headed 浏览器（Puppeteer `headless:false`）+ CDP `Input.dispatchMouseEvent`
  触发后，系统 `screencapture -x <path>` 截屏即可自查，不再需要用户人工确认。
  （Puppeteer 的 `page.screenshot()` 只能拍网页 DOM，拍不到浏览器外壳的原生菜单。）
- **每一轮改完代码，交付前必须做「版本三件套」**（SPEC §5.1 / §4.5，血泪教训 2026-11-17）：
  ① 按 patch **只递增最后一位**升版本 —— `package.json` / `public/manifest.json`
  两处源文件先改，`package-lock.json` 同步；② **`npm run build`** 让 `dist/manifest.json`
  跟着更新（build 只从 public 拷贝，不自动升号 —— 只 build 不改源文件 = 版本不变）；
  ③ 在 `CHANGELOG.md` 顶部补版本记录。**提交前核对四处版本号一致**
  （`grep '"version"' package.json public/manifest.json dist/manifest.json package-lock.json`）。
  ⚠️ 不要等用户提醒版本号才补 —— 这是交付的一部分，不是可选项。
- **🔴 铁律：每次修改完代码，必须同步更新文档**（2026-11-29 用户首次提出；
  **2026-12-11 用户再次明确「以后每次修改完代码，请同步更新文档」，写入长期规约**）。
  **文档同步是交付的一部分，不是可选项，也不是「顺手补一条 CHANGELOG」** ——
  改了代码不改正文档，等于把错误的说明书交给下一个人。
  交付前**必须**逐项做完：
  ① `ALIGNMENT-ORIGINAL.md` 登记本条差异（D-* 有意差异 / F-* BUG 修复）；
  ② `DESIGN.md` 更新对应规格章节（改行为就改规格，**不许规格与代码脱节**）；
  ③ **主动扫描并修正被本轮改动淘汰的旧描述**——例如删掉的控件 / 改名的词条 /
  换形态的容器，必须在旧章节加「现状（vX.Y.Z 起）」指针或直接改写，
  绝不能让读者照着旧文档做出错误结论；历史流水（CHANGELOG / F-* 条目）保留原文
  但要在明显过时处补一行指针；
  ④ `docs/process/HANDOFF.md` 顶部的「现状」与「最新状态指针」必须反映当前版本；
  ⑤ **数字类同步**：本轮改动了测试 / 覆盖率 / i18n 键数 / 规则数 / 产物文件数，
  则 `CLAUDE.md` / `README.md` / `SPEC.md` / `DESIGN.md` / `docs/INDEX.md` 里的
  对应数字**全部**按实测值更新（覆盖率一律用 **c8 口径**）；
  ⑥ **行号引用同步**：本轮动过的源文件，其在文档里的 `src/x.ts:123` 行号引用
  **全部重算**（改文件必然让行号漂移）；`npm run audit:doc-facts --strict` 的
  **D2 维**会抓「越界」，但「行号在范围内却指错内容」静态查不出 ⇒ 仍需人工核。
  > **完整流程见 skill `doc-drift-audit`**（四类漂移的判别、测量命令、
  > 「怎么把新发现的一类问题变成门禁的一维」的加法）。
  > 位置：`~/work/translator-agent-skills/doc-drift-audit`（`~/.omp/agent/managed-skills/`
  > 与 `~/.trae-cn/skills/` 下均为软链，指向同一目录）。
  > ⚠️ **「文档写过了」不等于「文档写对了」** —— 实测 2026-12-11（F-352）：
  > 同一轮里查出了 **10 处失实声明**（文档说「未实现」而代码早已实现）、
  > **4 份计划文档状态标注错误**、以及 `general-layout.ts` 的 **12 处行号引用全部漂移**
  > —— 而当时门禁**全绿**。⇒ 同步文档时必须**回代码验证**每一条，别凭印象改。

## 命令

| 命令                                             | 作用                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build` / `npm run watch`                | esbuild 打包到 `dist/`                                                                                                                                                                                                                                                                                                  |
| `npm run typecheck` / `npm run typecheck:worker` | DOM / Service Worker 两套上下文 `tsc --noEmit`                                                                                                                                                                                                                                                                          |
| `npm test`                                       | `node --test "tests/**/*.test.ts"`（3001 个单测，含真实浏览器 e2e）                                                                                                                                                                                                                                                     |
| `npm run verify:config`                          | 配置保真度校验（181 项声明、808 条规则、未登记 0）                                                                                                                                                                                                                                                                      |
| `npm run verify:parity`                          | 代码保真度诊断（零出现 / 死配置 / 未接线 / 白名单分母审计）                                                                                                                                                                                                                                                             |
| **`npm run check`**                              | **十三步门禁**：lint + format:check + typecheck + typecheck:worker + test + verify:config + audit:manifest --strict + verify:i18n + audit:text --strict + verify:parity + audit:ui-controls --strict + verify:snapshot + audit:doc-facts --strict（后几步依赖本机取证资产，干净 clone 会失败 —— 见 CONTRIBUTING §依赖） |
| `npm run lint` / `npm run lint:fix`              | ESLint 9（flat config）静态检查 / 自动修复                                                                                                                                                                                                                                                                              |
| `npm run format` / `npm run format:check`        | Prettier 3 全量格式化 / 只校验不写入                                                                                                                                                                                                                                                                                    |
| `npm run coverage`                               | 带覆盖率的单测（口径见下文，勿直接把百分比当达标结论）                                                                                                                                                                                                                                                                  |
| `npm run coverage:src`                           | 只统计 `src/**/*.ts`：过滤掉测试/工具/脚本与运行时 shim，是**最干净**的可比口径                                                                                                                                                                                                                                         |
| `npm run security:scan`                          | semgrep 安全扫描（缺命令时 `uv tool install semgrep`）                                                                                                                                                                                                                                                                  |
| `npm run test:comparison`                        | 对比采集 / 报告；`--repeat=N` 多次采样取中位数（F-030）                                                                                                                                                                                                                                                                 |
| `npm run test:comparison:fixtures`               | 夹具页精确断言（对原插件实采的黄金样本）                                                                                                                                                                                                                                                                                |
| `npm run test:performance`                       | DESIGN §9 三项性能门槛 + D-027 loading 回归                                                                                                                                                                                                                                                                             |
| `npm run test:ui`                                | popup / options 截图冒烟                                                                                                                                                                                                                                                                                                |
| `npm run test:e2e`                               | 真浏览器交互回归（配置闭环 / 扩展 / 翻译链路；需先 `npm run build`）                                                                                                                                                                                                                                                    |
| `npm run capture:network`                        | 采集原插件网络请求（离线请求体比对的前置步骤）                                                                                                                                                                                                                                                                          |
| `npm run clean`                                  | 清理 `dist/`                                                                                                                                                                                                                                                                                                            |

真浏览器 e2e 默认不进 `npm test`，需显式开启：

```sh
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
# Linux 改用 xvfb-run -a；可执行文件可用 BROWSER_PATH / CHROME_PATH / EDGE_PATH 覆盖
```

单文件与单用例：

```sh
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"
node tools/walk-original-source.mjs --fn=NAME        # 原版源码走读（6929 函数带偏移）
node tools/walk-original-source.mjs --map            # 重建函数分类地图
node tools/compare-request-bodies.mjs --engine=bing  # 双侧离线请求体逐字符比对
```

装依赖走国内镜像（本机到 registry.npmjs.org 慢）：

```sh
npm i --registry=https://registry.npmmirror.com
```

**测试命名约定**：`*.test.ts`（**258 个文件**，其中 e2e 14 个）进 `npm test`，当前 **3001 个用例**；
e2e 用 `MT_E2E` guard 自动 skip（`npm test` 口径下 e2e 14 个文件全部 skip）。
`*.spec.ts` 只有 `tests/e2e/performance.spec.ts` 一个，是需真浏览器的性能测量，
靠后缀避开默认门禁的 glob、由 `test:performance`（`MT_PERF=1`）显式运行。
**不要把它改名成 `.test.ts`**，那会让默认门禁真起浏览器并改变单测统计口径。

**代码风格与静态检查（2026-11-12 引入）**：ESLint 9 flat config（`eslint.config.js`）+ Prettier 3
（`.prettierrc.json`：`singleQuote` / `semi: false` / `printWidth: 100` / `endOfLine: lf`）。
提交前跑 `npm run lint && npm run format:check && npm run check && npm run build`。
`.prettierignore` 与 `eslint.config.js` 的 `ignores` 排除了 `recovery-*/`、`.cache/`、
`tests/comparison/{results,snapshots,fixtures}/`、`docs/process/reports/` 等**逐字节取证资产与生成器产物**，
不要把这些目录纳入格式化或 lint。CJK 组合字符 / NBSP / 全角空格 / 控制字符相关的正则属于复刻行为，
已在 6 个文件上精确豁免 `no-control-regex` 等规则，**不要为过 lint 而改写这些正则**。

**覆盖率口径（重要，2026-11-12 定案，2026-11-12 补测后更新）**：Node 原生覆盖率的
`--test-coverage-include` **只过滤「已被测试加载到的文件」，不会把未加载文件强行算进分母**
（已用最小工程受控实验证实）。因此必须区分两种口径，切勿混用数字：

| 口径                                    | 行 / 分支 / 函数  | 说明                                                      |
| --------------------------------------- | ----------------- | --------------------------------------------------------- |
| `npm run coverage`（仅 `exclude`）      | 82.00/82.28/68.76 | 仍把运行时注入的 `*.cjs` shim 算进分母，数字被压低        |
| `npm run coverage:src`（`include=src`） | 87.93/80.95/75.18 | node 原生口径：**同名模块只保留一个加载实例**，数字被压低 |

> ⚠️ **2026-12-11 复验：三项已不再是 ≥90%。** node 原生口径实测 **87.93 / 80.95 / 75.18**。
> 主因是 `src/ui/options/index.ts`（最大的 legacy 文件，约 7000 行）只有 **60.66%**
> 行覆盖 —— 该文件的大部分 `init()` 分支要真实浏览器才跑到。
> 旧记录「三项均 ≥90%、55/55 进分母」是 **55 个文件时代**的结论，规模翻倍后已不适用。
> ⇒ **以下面 c8 口径为准**，node 原生只作参考。

⚠️ **2026-12-13 复验（v0.0.450）**：c8 跨进程合并实测（`src/**/*.ts` 进分母）：

| 指标 | 值         |
| ---- | ---------- |
| 行   | **94.28%** |
| 分支 | **83.60%** |
| 函数 | **89.05%** |

（v0.0.449 时是 94.22 / 83.56 / 88.91；本轮新增 F-369 单测 3 例后略升。）

`npm run coverage:src`（node 原生）与 c8 的差异来自**同名模块只保留一个加载实例**
—— `src/ui/options/index.ts` 被 20+ 个测试文件各自 import 时，node 原生只保留最后
一个进程的数据（实测该文件 node 原生 60.67% vs c8 **84.03%**）。

⇒ **要拿真实覆盖率，用 c8**：

```sh
npx c8 --reporter=json-summary --reporter=text-summary \
  --include='src/**/*.ts' --exclude='tests/**' --exclude='tools/**' --exclude='scripts/**' \
  node --test $(rg --files tests | rg '\.test\.ts$' | rg -v '^tests/e2e/')
```

2026-12-13（v0.0.450）仍 < 95% 的 **10 个**文件（共 128 个 `src` 文件进分母）：
`ui/options/index.ts` 84.03、`background/index.ts` 88.67、
`ui/options-modern/index.ts` 88.96、`content/index.ts` 89.61、
`content/touch-shortcuts.ts` 90.45、`ui/components/confirm-dialog.ts` 90.76、
`ui/popup/index.ts` 94.48、`content/paragraph-grouping.ts` 94.57、
`shared/assistant-projection.ts` 94.79、`content/long-break.ts` 94.85。
其余 **118 / 128** 个文件已达 95%+（`content/dynamic-rescan.ts` 本轮升到 95%+，移出清单）。

✅ **原 v0.0.429 那两个新低覆盖文件已补齐**（v0.0.433）：
`ai-assistant-rules.ts` 65.33 → **98.67**、`ai-assistant-prompt.ts` 78.66 → **99.48**，
已从低覆盖清单移除 ⇒ 「补单测」那条待办结清。
新单测见 `tests/ui/ai-assistant-rules.test.ts`（51 例）与
`tests/ui/ai-assistant-prompt.test.ts`（34 例），
共用 `tests/ui/async-helpers.ts` 的**可控定时器**（零真实延时）。

五个入口型大文件（`background` / `options` / `options-modern` / `content` / `popup`）
剩余行集中在「真实浏览器才发生的时序 / 样式」分支。

⚠️ `--test-coverage-include` 名字有误导性：它不是「强制纳入全部源码」。
2026-11-12 补测的实质突破是**让 8 个 MV3 浏览器入口真正被单测加载** ——
用 `tests/entry/mock-env.ts` 的 chrome + jsdom 桩捕获 `onMessage` 监听器，
用真实消息 / 点击事件驱动入口，于是 `content/index.ts`(1690 行)、
`ui/options/index.ts`(1003 行)、`background/index.ts`(669 行) 等全部进入分母。
**全仓 54 个 `src` 文件现在都在分母里，三项指标均 ≥90%。**

⚠️ **覆盖率合并的坑（务必知道）**：Node 原生覆盖率对**不同 URL 的同名模块只保留其中一条**
（不合并），带 `?scenario=N` 的 query 变体会把其它实例的覆盖数据丢掉
（实测：同 URL 跨进程正确合并，query 变体不合并）。
因此：**不要用 query 后缀造模块实例**，需要独立实例时**拆成独立测试文件**
（各自独立进程 ⇒ 各自独立模块实例，且同 URL ⇒ 覆盖率正确合并）。

低覆盖模块已全部补齐：`services/ai.ts`、`deepl.ts`、`gemini.ts` 均达 100% 行覆盖。
当前分支 <90% 的只剩 5 个入口文件（最近一次复验：`ui/options` 75.57%、
`content` 79.46%、`background` 83.78%、`scanner` 87.31%、`in-place` 89.84%；
单文件百分比同样有约 ±1pp 的运行波动）——
它们的剩余分支多在「真实浏览器才可能发生的时序 / 样式」上，
**整体指标已达标**，但**勿引用单文件百分比宣称「全覆盖」**。

## 架构（规划见 DESIGN §1）

```text
src/
  shared/      跨上下文共享：zod schema、消息协议、提供商目录、常量、语言/URL 工具
  background/  Service Worker：翻译请求、调度、限流、降级、配置持久化
    services/  服务基类 + Google / Bing / DeepL / OpenAI / Claude / Gemini
  content/     内容脚本：DOM 扫描、段落切分、预过滤、译文 DOM 构造、视口延迟渲染
  ui/popup/    工具栏弹窗
  ui/options/  设置页（含 AI 引擎配置界面）
  styles/      注入样式
```

依赖单向，禁止环。`src/background` 只允许依赖 `src/shared`。

MV3 硬约束：content script 与 service worker 必须产出为**单文件、无 import**（esbuild bundle）；
`tsc` 只做类型门禁，不产出运行代码。

**双 tsconfig** —— DOM 与 WebWorker 的 lib 不能放进同一个 program：

- `tsconfig.json` → lib `ES2022 + DOM + DOM.Iterable`，types `chrome + node`，include `src`（排除 `src/background`）与 `tests`
- `tsconfig.worker.json` → lib `ES2022 + WebWorker`，types `chrome`，include `src/background`

`erasableSyntaxOnly` 禁止 enum / namespace / 参数属性 / 装饰器 —— 保证 Node 类型剥离与 esbuild 一致。
相对导入必须带 **`.ts`** 后缀（`import { x } from './base.ts'`），配合 `allowImportingTsExtensions`。
配置 schema 一律用 **zod**（运行时校验 + `z.infer` 反推类型），放在 `src/shared/schema/`，是配置的单一事实来源。

## 环境

- **Node**：项目基线 **24.21**（原生类型剥离，`.ts` 测试可直接 `node --test`，**不要引入 ts-node / ts-jest**）。
  本机 macOS + **22.22.2** 实测 `npm run check` / 真浏览器 e2e / `npm run build` 全绿，
  22.x 维保到 2027-04-30，**不因此上调或下调项目基线**。WorkBuddy 非交互 shell 会把
  `~/.workbuddy/binaries/node/versions/22.22.2-6/bin` 放在 PATH 最前，交互式 zsh 走 nvm ——
  只是 PATH 差异，不是版本要求变更。
- **浏览器验证**：Edge 为主，Chrome 收尾一起验；无头用 `xvfb-run`（Linux）或
  `/Applications/*.app/Contents/MacOS/*`（macOS）。真浏览器 e2e 23/23（含 7 个用户验收场景）、性能门槛 4/4。
  - Chrome 136+ 默认 profile 不能开调试端口，对比矩阵要另起独立 `--user-data-dir` 实例；
    CDP 可能绑在 IPv6 `[::1]:9222`（`--attach` 要写 `[::1]`）。
  - ⚠️ **品牌版 Chrome 禁止加载未打包扩展**（命令行 / CDP / BiDi 三条路实测不通，
    旧记录里的 153 与 156 都是同一限制的不同版本实测）—— Chrome 侧需「人工加载扩展 +
    采集器 `--attach` 接管」，步骤见 `docs/process/HANDOFF.md` §5.1。
- **逆向解包**：`wakaru` 1.14.0 已全局安装（`wakaru unpack --help`）。
- **原插件副本 = 仓库内 `recovery-*-unpack/original-*/`**（旧基线，52M）。
  ⚠️ **2026-12-11（F-353）**：家目录副本 `~/translator-agent-original-plugin/` 实为
  **v1.34.4**，而基线早已升到 旧基线 ⇒ 采集器 / 走读 / 抓包 / A-B 对比各读各的版本、
  结论不可比。该副本**已删除**，并由 `tools/lib/original-plugin.mjs` 统一解析
  （版本不符直接抛错，显式指定的路径不静默回退）。
  历史记录里的 Linux 路径 `/home/yanbaoliang/.config/microsoft-edge/.../1.34.4_0` 是原始逆向来源，
  已不在本机，**不作再分发**。
- ⚠️ **macOS 需 `@esbuild/darwin-arm64` 原生包**：`node_modules/` 曾只带 `@esbuild/linux-x64`，
  缺包时 `npm run build` 直接失败。补齐：
  `npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12`（2026-11-11 已装）。
  且 `scripts/build.mjs:146` **先 `rm -r dist/` 再打包** ⇒ 构建失败会留下空 `dist/`；
  失败后立即重跑成功 build 恢复（已验证 **85 个文件 / 808 条规则**）。

## 历史取证目录（已归档） —— 逆向资产（历史存档；现行基线 v1.36.5）

| 目录                                                       | 内容                                                                                                       | 入库                      |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- | :------------------------ |
| `recovery-*-unpack/original-*/`                            | 旧基线完整安装副本（52M，`options-modern.html` / `options_v2.js` / `styles/options-v2*.css` / `locales/`） | ❌ 忽略                   |
| `recovery-*-unpack/wakaru-unpack/`                         | strict 解包 ESM 模块树（83M）                                                                              | ❌ 忽略                   |
| `recovery-*-unpack/original-*/default_config.json`         | 出厂配置（含 808 条站点规则）                                                                              | ✅ **入库**（构建输入）   |
| `recovery-*-unpack/original-*/default_config.content.json` | content 侧出厂真值                                                                                         | ❌ 不入库（本机取证资产） |
| `recovery-*-functions/`                                    | 函数走读副本目录（当前为空；v1.34.4 时代产物，当前门禁不读）                                               | ❌ 忽略（整目录）         |

- **UI 取证一律用 `历史副本/`**：`options-modern.html` 是目标页面，
  `options_v2.js` 是它的渲染源，`styles/options-v2*.css` 是样式源，`locales/<lang>.json` 是文案真值。
- 本机同一份副本在 **`历史临时解包目录`**（临时，重启即失）；仓库内那份才是长期依据。
- ⚠️ **`recovery-*/` 下的文件一律不入库**（历史存档，非现行基线）（2026-12-02 定案）：构建与门禁**直接读
  `历史副本/default_config*.json` 与 `wakaru-unpack/` 里的原版文件本身**。
  取证目录缺失时 `build` / `verify:config` **直接抛错并打印恢复路径**
  （`~/translator-agent-recovery-archive/`），不再「跳过比对」——静默降级会产出
  没有 808 条站点规则的残缺扩展。唯一例外是 `language-detect` 的 CLD golden：
  它是采集产物，缺失时整组 skip，其余断言照跑。

## recovery-v1.34.4-* —— **已归档，不在工作区**（2026-12-02）

`recovery-v1.34.4-unpack/` 与 `recovery-v1.34.4-functions/` 已整体移出仓库，备份在：

```
~/translator-agent-recovery-archive/recovery-v1.34.4-unpack.tar.gz     (14M)
~/translator-agent-recovery-archive/recovery-v1.34.4-functions.tar.gz  (1.3M)
~/translator-agent-recovery-archive/trigram-golden/                    (CLD golden 解包副本)
```

两份 tar 均经 `gzip -t` + 解包后 `diff -r` **逐字节核对**。需要 v1.34.4 对照时：

```sh
tar -xzf ~/translator-agent-recovery-archive/recovery-v1.34.4-unpack.tar.gz -C .
```

**为什么归档**：旧基线已提供全部等价证据（语言码表 128/128、6 套语言名、出厂配置 808 条规则、
函数走读可经 `walk-original-source.mjs --export` 从 `recovery-*-unpack/original-*/` 重建），
留着 v1.34.4 只会让证据源出现两个版本、易混淆。

⚠️ **2026-12-11（F-353）：家目录那份 v1.34.4 副本已删除。** 它是「证据源出现两个版本」
的最后一处实体 —— 工具默认路径指向它，而基线早已是 旧基线。现在**唯一**原版副本是
`recovery-*-unpack/original-*/`，且**只能**经 `tools/lib/original-plugin.mjs`
解析（版本不符抛错）。需要 v1.34.4 对照时用上面的 `tar -xzf`，**别把它解到家目录**。

⚠️ **函数名随版本漂移**（同一次事故的第二个面）：混淆后的函数名在两个版本里指向
**完全不相干**的实现。例：旧基线的 `Pee` 是 `new Error` 构造器、`Nee` 是 `matchMedia`
包装，而段落预过滤的对应实现叫 `Ene`/`Sne`/`c1`。⇒ 任何「按函数名去原版取实现」的
对账（如 `tests/content/prefilter-parity.test.ts`）**必须用对应版本基线的名字（现行 v1.36.5 取证用该版解包）**，
且每个特征片段要对**该函数自己的实现**成立，否则会「比对到错误的函数却通过」。

**三件必须知道的事**：

1. **源码注释里的 `recovery-v1.34.4-*` 坐标是旧基线、不是活路径**。旧基线的模块名
   （`mK_2.js` / `st.js` / `Se.js` / `Qi.js` 等）已全部漂移，行号也对不上；保留原坐标只为
   可追溯。要查 旧基线实现请用 `recovery-*-unpack/`。
2. **历史文档里的旧路径一律指归档**：`CHANGELOG.md`、`ALIGNMENT-ORIGINAL.md`、
   `docs/process/` 下的大量 `recovery-v1.34.4-*` 指针是当时写下的取证记录，
   恢复方式就是上面那条 `tar -xzf`，不要以为它们指向工作区。
3. **旧名解读**：`recovery/`（无版本号）指 `recovery-v1.34.4-unpack/`，
   `recovery-v1.34.4/`（带版本号）指 `recovery-v1.34.4-functions/`；
   `docs/README.md` 指 `docs/INDEX.md`。映射表见 `docs/INDEX.md` §4。

更早的旧基线（v1.34.3 / v1.33.3）同样在 `~/translator-agent-recovery-archive/`，
含已校验 `*.tar.gz` 快照（6749 / 3652 文件、`gzip -t` 通过、全量逐文件 diff 零差异）。
两份 DELTA 原文与远端口径旧矩阵归档在 `~/translator-agent-docs-archive/`。

⚠️ **别对归档目录做 `git checkout --`**：它们已不在工作区，`git status` 里可能残留历史
`D` 记录，那是预期结果、不是数据丢失；要同步从版本库移除就用 `git add -A` 后提交。

## 技能（skills）

**位置约定**：本项目沉淀的经验/教训 skill 统一放在
`~/work/translator-agent-skills/<name>/SKILL.md`；`~/.omp/agent/managed-skills/`
与 `~/.trae-cn/skills/` 下均为**同名软链**（OMP 与 TRAE 都能加载）。
新增/改名 skill 时三处一起改，避免「文档引用了、工具加载不到」。

| skill                                         | 用途（一句话）                                                         |
| :-------------------------------------------- | :--------------------------------------------------------------------- |
| `doc-drift-audit`                             | 文档与代码漂移审计（五类漂移 + 给门禁加维度），**每轮文档同步必读**    |
| `audit-evidence-integrity`                    | 证据完整性审计：门禁静默降级、死引用、过时统计、归档规范               |
| `align-diff-reason-audit`                     | 登记 ALIGNMENT「差异」前先自证**原因**（素材归属 / 传输方式）          |
| `commit-round-translator-agent`               | 用 eval commit 命名空间提交一轮工作（多 F 轮合并、树完整性核验）       |
| `replica-feature-from-original-bundle`        | 复刻界面：读规格 → 自动对比取证 → 照原版调用链抄                       |
| `original-ui-parity`                          | 原版 UI 结构/文案对齐的系统流程（基线、dump、逐项 diff）               |
| `compare-ui-with-original`                    | 与原版旧基线逐项比 UI（三层骨架 → 控件/行级/浮层数值）                 |
| `verify-ui-against-original-chrome-extension` | 验证复刻 UI 的五类静态对账抓不到的缺陷                                 |
| `verify-chrome-extension-popup`               | 真机验证 MV3 action popup（CDP 打开原生外壳）与设置页                  |
| `user-role-audit-chrome-extension`            | 按用户角色全界面实测审计（空壳控件 / 竖排 / 点了没反应）               |
| `replica-page-parity-audit`                   | 逐页核对复刻 UI（含布局稳定、持久化行为、测速口径）                    |
| `replica-search-target-audit`                 | 搜索/深链条目**运行时**可达性审计（静态源码不够）                      |
| `jsdom-replica-unit-tests`                    | 给复刻模块补 jsdom 单测（取证→断言、可控定时器）                       |
| `original-mask-command-reversal`              | 从混淆 bundle 解出原版运行时命令并端到端验证（如 `k-mask`）            |
| `debug-selfdrawn-select-and-icon-badge`       | 排查扩展隐形 UI bug（CDP attach、打桩判定真实成败）                    |
| `glyph-icon-identification`                   | 从码位 / 参考图确定字形并取矢量路径（2026-11-29 图标设计轮产生，通用） |
| `translator-agent-matrix-rerun`               | 重采 16 组对比矩阵并判定达标（命令 / 环境变量 / 口径）                 |
| `recover-interrupted-omp-session`             | 会话中断后从 `~/.omp` 记录还原「干到哪了」                             |

⚠️ 这些 skill **不在仓库内**（不进 git）；仓库里只保留本清单与 `doc-drift-audit`
的位置说明。引用 skill 时写**名字 + 上面路径**，不要只写名字。

## 文档约定

- 根目录 `README.md` = 项目入口（安装 / 使用 / 开发 / 贡献 / 许可），按通用 README 规范组织；
  `docs/INDEX.md` = 文档分类索引，**两者不要混用、不要再命名为 `docs/README.md`**。
- `docs/delivery/` 两份是交付件，`docs/process/` 是过程性账本，
  `docs/process/reports/` 全部由脚本生成（`verify:parity` / `--map` / `test:comparison` /
  `test:performance`），改生成器时同步改输出路径，勿手改报告正文。
- `CHANGELOG.md` 是按轮次的流水，历史路径写法不回改，统一按 `docs/INDEX.md` §4 解读。
- 门禁跑完 `docs/process/reports/PARITY-WIRING-REPORT.md` 的时间戳会被刷新，
  若不打算提交该改动记得还原，避免混入无关 diff。

## 禁区

- 不得复用 `translator-agent-backup2/src/` —— 上一版边复刻边改造，BUG 太多而放弃
- 不得搬运原插件的**构建产物、混淆源码文本、原插件自身品牌资产**
  （**品牌名 / 商标 / 自身 logo（如 `TNe.free` 的「LA」粉色 logo）/ `icons/` 下的扩展图标 /
  `_locales` 会员文案**）
- ⚠️ **禁区不覆盖第三方服务品牌图标**（2026-12-12 用户裁决 + 规格修正）：
  **判据是素材归属，不是「原版里有没有」也不是「怎么传来」** ——
  - **第三方服务方**的公开商标图形（Google / Bing / OpenAI / Claude / DeepL /
    豆包 / Kimi / 智谱 / MiniMax …）⇒ **可用**，随仓库以 MIT 分发
    （`public/icons/services/`，来源与许可说明见该目录 `README.md`）；
  - **原插件运营方**的资产 ⇒ **不搬**，一律自绘；
  - ⚠️ **传输方式与禁区无关**：原版服务图标是**内联 base64**（不是 CDN，
    ALIGNMENT §5.1）—— 但也不因「内联」就自动可搬；**唯一判据是素材归属**。
- 配置复刻 = **我们支持的字段逐字段对齐**（映射表见 DESIGN §10.1），不是整体搬运 `default_config.json`
- 差异必须登记到 `docs/process/ALIGNMENT-ORIGINAL.md`（有意差异 D-* / 原版 BUG 修复 F-* / 未对齐项），
  不允许只在代码里改、不落账
- 项目以 **MIT** 开源（根目录 `LICENSE`；贡献流程见 `CONTRIBUTING.md`），
  `package.json` 不再是 `private` / `UNLICENSED`。但 `recovery-*-unpack/`、
  `recovery-*-functions/` 是第三方解包 / 反混淆取证副本，**不在 MIT 范围内、不作再分发**
  （发布边界见 `docs/delivery/SPEC.md` 附录 A.5）；`tests/comparison/results/` 采集产物不入库。
  ⚠️ `public/icons/services/` 的**第三方服务品牌图标**按 §A.5 例外 ② **随仓库以 MIT 分发**
  （素材归属第三方商标权人，非原插件资产）；**原插件自身品牌资产**（`LA` logo /
  扩展图标 / 品牌名 / 会员文案）不搬运。
