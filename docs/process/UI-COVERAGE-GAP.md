# UI 覆盖测试差距清单（2026-11-18 · 原版逐界面截图比对）

> 按用户强制规约（CLAUDE.md 顶部）：完整复刻原版 v1.34.4 UI，除非规格另有说明/明确删除。
> 本文件是**覆盖测试产物**：把原插件与本项目每个界面都点开截图、逐张肉眼比对后的差距登记。
> 原插件 MV3 可直接加载（`/Users/yanbl/translator-agent-original-plugin`）。
> 截图：原版 `/tmp/orig-shots/*` + `/tmp/orig-popup.png`；本项目 `/tmp/ours-shots2/*` + `/tmp/ours-popup.png`。

## 判定原则

- **规格排除/改造的，不算差距**（UI-REPLICA-PLAN §1 / SPEC §3.2）：
  登录/会员/促销 banner、文档/文本翻译、界面语言（按 Chrome i18n）、导航 10 项
  （原版 16+）、通览模式（原版 hash 聚焦）、无品牌顶栏、服务列表用户改造形态。
- **真差距**：无规格依据、原版有而本项目无（或形态不符）。

## 已处理（逐件取证→改→验证→提交）

| v | 项目 | 证据 | 状态 |
|---|------|------|------|
| 0.0.17 | general 标题「通用」→「基本设置」 | 原版 `general` 键左右同用 L123844/L36389 | ✅ |
| 0.0.17 | 翻译服务下拉 more + 删上下级措辞 | 原版 Zd() more L35268→#services L35164 | ✅ |
| 0.0.17 | 分区标题蓝色（用户要求，覆盖原版无颜色） | 用户明确需求 | ✅ |
| 0.0.18 | 目标语言下拉+友好名 | 原版 defaultCase L36985 `y=label` | ✅ |
| 0.0.19 | 删「设置」统领页头 | 原版 header 是品牌名(规格不做) L120006 | ✅ |
| 0.0.20 | popup AI 专家去内部 id 后缀「通用（common）」→「通用」 | 原版 `aiAssistant.common`=通用 | ✅ |
| 0.0.21 | popup 主按钮快捷键标注不依赖状态查询 | 原版 oie() 主按钮带快捷键；真 bug：currentTabId=null 时不显示 | ✅ |
| 0.0.22 | general 删多余「源语言」字段 | 原版 general 无、规格 §1.4 未列；配置入口在 popup | ✅ |
| 0.0.23 | general 补「清除缓存」操作 | 原版 general entry.js:36403 cleanCache；规格未排除 | ✅ |
| 0.0.24 | 显示模式补原版说明文案 | 原版 translationModePreferDesc | ✅ |

## 主动覆盖测试能力（2026-11-18 · 用户要求「主动跑、主动发现」）

> 用户要求不再逐个截图等他指，AI 自建探针主动跑。新增 3 个工具（tools/）：
> - `ui-probe.mjs`：逐导航/下拉/开关/主题/弹窗点击，computed style + 截图，报无变化/报错；
> - `ui-interaction-probe.mjs`：拦截 sendMessage，验证「点击→正确消息」接线；
> - `ui-field-diff.mjs`：原版 vs 本项目字段级对比（视口内可见字段）。
>
> 实跑发现并修复：
> - 新增模型弹窗「小家子气」（输入框 260px 挤左侧）→ dialog 内表单改竖排全宽（634px），对齐原版；
> - 弹窗标题错配（ui_804f3593 显示成「AI 翻译通用设置」）→ 新键「编辑模型」；
> - 探针多数 WARN 经核实为误报（空表单前置校验、深链打开新标签、DOM-only 操作）。
>
> 覆盖范围：options 10 分区 + popup 主界面/抽屉；console 0 报错。

## v0.0.26 假阳性修复（用户实测指出）

| 问题 | 假阳性根因 | 真修复 |
|------|-----------|--------|
| 进入配置落翻译服务 | 点击导航写 hash(#services) 刷新残留；v0.0.25 只改 popup 入口 | 点击不写 hash + 无 hash 时 scrollTo(0,0) + 高亮 general。真浏览器验证重进 y:0/active:general |
| 主题预览无变化 | 只加 theme-X-inner 类，blockquote 等样式在 block-wrapper-theme-X 上 | 加全部 4 类主题类名（复刻 renderer.ts）。computed style 实测引用样式左边框/highlight 黄底/dashed 纹理 |

## 用户 4 大阻塞点（2026-11-18 · v0.0.25 修复）

> 用户反馈「配置项没对齐、动态表现差距大」。按 diagnosing-bugs 建红→绿复现脚本
> `tools/repro-options-4bugs.mjs`（6/6），modern-web-guidance native dialog。逐件：
> 1. 服务配置了但配置页没列 + 显示名称空 → 统一 services:list 数据源 + 创建/删除后刷新；
>    cName 空兜底为 ID（去掉 input 自动填避免拼接 bug）。✅
> 2. 新增模型改原生 `<dialog>` 弹窗（showModal + closedby=any + ::backdrop + Esc/关闭按钮）。✅
> 3. popup 设置入口带 #general 打开，落基本设置。✅
> 4. 主题中文名（原版 translationTheme.* 24 项）+ 预览生效（imt-state=dual + 引入 inject.css）
>    + 翻译时生效（真浏览器验证译文 inner 带 theme 类）。✅

## 待处理（按优先级，逐件）

| # | 界面 | 差距 | 性质 | 备注 |
|---|------|------|------|------|
| ~~1~~ | ~~popup~~ | ~~AI 专家「通用(common)」内部 id 泄漏~~ | ✅ 0.0.20 已修 | 「开发中」徽标属规格(零消费显式标注)，保留 |
| ~~2~~ | ~~general~~ | ~~缺「清除缓存 / 重置设置」~~ | ✅ 0.0.23 部分 | 清除缓存已补；重置设置按规格在导入/导出分区，不重复 |
| ~~3~~ | ~~popup~~ | ~~主按钮缺快捷键标注~~ | ✅ 0.0.21 已修 | 真 bug：标注依赖 status 查询，currentTabId=null 时不显示；改为 init 同步设置 |
| ~~4~~ | ~~general~~ | ~~多余源语言字段~~ | ✅ 0.0.22 已删 | 配置入口在 popup「自动检测」下拉，不丢功能 |
| 5 | 全局 | 字段说明文案 / 间距 | 观感 | 显示模式说明已补(0.0.24)；其余多为本项目特有字段或规格裁剪，暂不改 |
| — | — | — | ✅ **已收口（2026-12-11 更正）** | 本表建立于 **2026-11-18**（v1.34.4 时代）。此后设置页 **10/10 页**已全量复刻完毕（v0.0.429 · F-349~F-351），逐页对账改用 `tools/audit-options-vs-original.mjs` 自动 diff（见 `docs/process/ALIGNMENT-ORIGINAL.md` F-1xx）。⇒ **第 5 项是「观感」类、非缺陷**，其结论（「本项目特有字段或规格裁剪」）已随复刻收口而失效 —— 保留本表仅为可追溯，**别再当活跃待办读** |

## 覆盖测试方法（可复用）

```bash
# 原插件与本项目都可直接加载为 MV3 扩展，逐界面截图后肉眼比对。
# 本项目已建 tools/ui-smoke.mjs（options/popup 结构断言）。
```
