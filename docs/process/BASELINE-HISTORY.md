# 版本基线沿革（BASELINE-HISTORY）

> **过程性文档**：只记录「逆向基线怎么从 1.33.3 走到 1.34.4、各版本差异对本项目有什么影响」。
> 它不是规格 —— 要求与验收见 `docs/delivery/SPEC.md`，具体规格见 `docs/delivery/DESIGN.md`。
>
> 本文由 2026-11-11 的文档整理轮次整合而成，替代原先两份独立的 DELTA 报告；
> 两份报告**原文完整归档**在 `~/translator-agent-docs-archive/`，需要逐条证据指针时按文末命令恢复。
> 历史文档（含 `CHANGELOG.md`）里出现的 `DELTA-*` 旧路径一律按本文解读。

---

## 1. 现行基线

| 项 | 值 |
| --- | --- |
| 复刻基线 | **Immersive Translate v1.36.5**（2026-12-16 实测商店最新；`manifest version=1.36.5`） |
| 现行取证 | 商店 CRX 临时解包（`/tmp/orig-1364`，`manifest version=1.36.5`）+ Edge 真机 dump |
| 站点规则构建真值 | `recovery-v1.36.5-unpack/original-1365/default_config.json`（**814 条**，本机取证资产、不入库；2026-12-18 从旧基线 808 条迁移） |
| 配置字段对账基线 | 同 `recovery-v1.36.5-unpack/original-1365/default_config.json`（2026-12-19 切换 v1.36.5 真值；v0.0.479 起 **213 项声明 + 30 显式豁免 + 97 前缀豁免**，v0.0.477 口径为 209 + 31 + 97，v0.0.476 口径为 191 + 31 + 100） |
| 历史资产 | `recovery-*-unpack/`（旧基线 808 条规则表等，仅作历史追溯） |
| 函数级副本 | `recovery-*-functions/` 与 v1.34.4 归档资产（历史追溯，不作为 v1.36.5 依据） |

⚠️ 2026-12-17 统一清理：文档中不再保留任何旧基线版本号；历史条目改写为「旧基线」。
新增/变更项一律按 v1.36.5 取证（`docs/process/ALIGNMENT-ORIGINAL.md` D-209 记录基线清整、D-210 记录快捷键页第二遍递归对齐、D-211 记录第三遍递归对齐、D-212 记录快捷键命令 toggle 语义端到端修复、D-213 记录快捷键命令上下文语义补对齐、D-214 记录快捷键第四轮核对、D-215 记录第五轮核对与排查方法更新、D-216 记录第六轮核对（页尾快捷键 / `translationStartMode` 的延迟渲染门禁）、D-217 记录导入/导出页间距与抽屉样式对齐、D-218 记录快捷键页标题去「字幕」与补齐「指定翻译服务」段、D-219 记录导入/导出与本地历史按原版语义收口、服务快捷键 busy/徽标与运行时细节补对齐、D-220 记录划词翻译与鼠标悬停翻译按 v1.36.5 完整复刻（触发/UI/提示词/服务回退/状态机/引擎接入））。

---

### 1.1 v1.34.4 → 旧基线（2026-11-26 重基线）

- **获取**：Chrome Web Store CRX 解包（id `bpoadfkcbjbfhfodiogcnhhhpibjhbnh`，manifest `version=旧基线`），
  163 文件；再 `wakaru --unpack=strict` 解包 7 个 bundle（含 `options_v2.js`，340 模块）。
  Edge 安装目录也有 旧基线，但 macOS TCC 阻止读取 ⇒ 走 CRX 路线。
- **配置**：新增 16 / 变更 12 / 删除 0。关键出厂值变化：`sameLangCheck` true→**false**、
  `google.retry` 1→2、`defaultTranslationServicesOrder` 22→**23**（插入 `browser-translator`）、
  新增 `settingsPageVariant`/`paragraphGroupingRules` 等。
- **站点规则**：801 → **808**（新增 7 / 变更 49）；新增字段 `paragraphGroupingRules`（2 条规则用）。
- **代码**：bundle 体积 +7~15%、函数 6929→7424；混淆器重命名函数（按**代码内容**定位，
  不能按函数名 diff）。翻译主链路按语义锚点核对为**纯重命名**，核心逻辑未变；实质新增为
  `paragraphGroupingRules` 段落二次切分。
- **UI**：新增 modern 设置页布局（默认，独立 `options_v2.js` + CSS）、popup 简洁模式。
  本项目按用户裁决完整复刻 modern、删除 legacy，未实现功能的菜单不出现。
- **逐项差异与决策**：`docs/process/archive/LEGACY-ALIGNMENT-PLAN.md`；实现记录 ALIGNMENT F-084~F-088。

---

## 2. 沿革与结论

### 2.1 v1.33.3 → v1.34.3（2026-10-25 差异分析，现已过时）

原报告 `DELTA-1.33.3-to-1.34.3.md`（347 行）逐项比对了配置、服务、规则、generalRule。
对当时实现的影响：

| 项 | 结论 |
| --- | --- |
| 翻译引擎协议 / 段落切分 / DOM 落点契约 / 消息通道前缀 | **无变化**，1.33.3 结论全部有效 |
| 站点规则 | +18 条净增（按 797 条重算迁移口径） |
| 服务清单 | +1 个（mimo），模型清单大量更新 |
| `advanceMergeConfig` | 运营侧 AB 灰度，**整节不复刻**（登记为 D-001） |
| AI 批量模式默认值 | 出厂为 `custom`（D-002，两档都实现） |

⇒ **为何判为过时**：本项目的最终基线是 1.34.4，`docs/delivery/DESIGN.md` 已按 1.34.4
证据逐条填实；该报告的 797 条规则口径、模型清单、`recovery-v1.33.3/` 证据路径
均已被取代。保留完整原文归档，工作区不再保留。

### 2.2 v1.34.3 → v1.34.4（2026-10-27 重基线，结论仍有效）

原报告 `DELTA-1.34.3-to-1.34.4.md`（139 行）。重基线原因：Edge 侧自动升级到
`1.34.4_0`，`1.34.3_0` 安装目录被覆盖删除且无法取回（Chrome Web Store 只发最新版、
Web Archive 无 CRX 快照、第三方归档站不可达）⇒ **以已安装的 1.34.4 作为新的复刻基线
与对比测试「原版」侧**。

| 维度 | 结果 | 对本项目的影响 |
| --- | --- | --- |
| 服务定义 | 仍为 **103 个**，字段级无变化 | 无 |
| 默认配置 | 4 处差异（2 处属会员/排除项功能） | 无 |
| 站点规则 | 800 → **801** 条（+1、−1，两条都属排除项规则） | 重建 `dist/site-rules.json`（801 条） |
| 打包结构 | 模块拆分粒度变粗，`content_main` 文件数 882 → 586；`chunk_*.js` 聚合块并入 `entry.js` | 证据指针需重新定位 |
| **行为锚点** | **13 个锚点逐条比对，行为无变化**（仅变量改名） | **实现无需改动** |

一句话：**1.34.4 是「结构变化、行为不变」的补丁版本**；除规则数据与证据指针外，
实现逻辑无需跟进。证据锚点迁移表（Google `EP.js`→`DP.js`、Bing `k6.js`→`I6.js`、
`gK_2.js`→`mK_2.js`、段落判定 `chunk_kce.js:120`→`entry.js:18094` 等）在原报告 §6，
需要时从归档恢复查阅；`src/` 内 20 处指针已于当轮按该表更新完毕。

⚠️ 打包产物文件名（`EP.js` → `DP.js` 等）每次构建都会漂移，**不能当稳定引用**，
跨版本取证必须按代码内容重新定位。

---

## 2.5 旧基线 → v1.36.5（2026-12-16）

原插件商店已升级到 **v1.36.5**，本轮起新变更以 v1.36.5 为准。
本机经 Chrome Web Store update 端点实际下载到的最新版本是 **v1.36.5**
（`manifest version=1.36.5`，解包于 `/tmp/orig-1364`）。基本设置新增/变更
（译文换行设置、compact 下拉、下拉上下翻）与快捷键页均按 v1.36.5 真机 dump
与源码取证，分别登记于 ALIGNMENT D-192、D-208/D-209。
本机 `recovery-*-unpack/` 保留为历史证据（本机取证目录、不入库），不全文替换旧坐标。

---

## 3. 旧路径映射（历史文档解读规则）

历史报告与 `CHANGELOG.md` 里的证据路径按现行布局解读：

| 历史写法（1.33.3 / 1.34.3 时期） | 现行位置 |
| --- | --- |
| `recovery/`（1.34.3 精选证据 + 解包层） | `recovery-v1.34.4-unpack/`（内容已重跑为 1.34.4） |
| `recovery-v1.34.3/` | `~/translator-agent-recovery-archive/originals/recovery-v1.34.3/` |
| `recovery-v1.33.3/`（含 `webpack-splits/` 28M、`wakaru-unpack/` 52M） | `~/translator-agent-recovery-archive/originals/recovery-v1.33.3/` |
| `docs/DELTA-1.33.3-to-1.34.3.md` / `docs/DELTA-1.34.3-to-1.34.4.md` | 本文；原文在 `~/translator-agent-docs-archive/` |
| `docs/SPEC.md` / `docs/DESIGN.md` | `docs/delivery/` |
| `docs/COMPARISON-REPORT.md`（常规远端口径旧数据） | 归档为 `~/translator-agent-docs-archive/COMPARISON-REPORT.remote-2026-11-09.md`；脚本运行后在 `docs/process/reports/` 重建 |

---

## 4. 归档与恢复

```bash
# 两份 DELTA 原文 + 远端口径旧报告
ls ~/translator-agent-docs-archive/

# 如需把某份历史报告临时放回工作区查阅
cp ~/translator-agent-docs-archive/DELTA-1.34.3-to-1.34.4.md /tmp/

# 历史 recovery 基线（tar 快照 + originals/ 原始目录双份）
ls ~/translator-agent-recovery-archive/
tar -xzf ~/translator-agent-recovery-archive/recovery-v1.34.3.tar.gz -C /tmp/
```

> 归档层不入 git；`DELTA-*` 原文与 `COMPARISON-REPORT.remote-2026-11-09.md`
> 是历史取证材料，**不要当作现行达标依据**。达标判定只看
> `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` 与 `docs/delivery/SPEC.md` §8。
