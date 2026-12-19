# A 段 18 个候选的逐条定性（v1.36.5 基线 · 2026-12-19 更新）

> 背景：`verify:parity` A 段 = 「原版读取、本项目源码零出现」。扫描源已从旧
> wakaru 解包切到 v1.36.5 的 `recovery-v1.36.5-unpack/original-1365/content_main.js`。
> 原 v1.35.4 的 26 个候选随 bundle 更新收敛为 **22 个**；D-237 实现
> `mixedMode` / `enablePageTranslationWarmup` / `accurateConfigs` / `siteParagraphCacheFallback`
> 后，源码已真实消费这 4 个字段，A 段候选收敛为 **18 个**。
> 本文逐条定性，确认**无遗漏的真缺口**。

## 一、SPEC §3.2 排除项（不实现）

| 字段 | 归属 | 说明 |
|---|---|---|
| `translationUsageLimit` | 会员用量限制 | 无会员/服务端 |
| `enableSelfServiceReport` | 反馈客服 | 无客服后端 |
| `ignoreReportEmailRegex` | 反馈客服 | 无反馈上报 |
| `downloadAppUrl` / `downloadAppQrCode` | 推广下载 App | 无 App 推广 |
| `captionContainerSelector` | 视频字幕 | 字幕子系统排除 |
| `allowHideModeTextTrack` | 视频字幕 | TextTrack 排除 |
| `multiSetting` | 视频字幕 | 多字幕排除 |
| `generalSetting` | 视频字幕 | 通用字幕配置排除 |
| `urlRootSelector` | 视频字幕 | 字幕挂载根排除 |
| `translationOnlyPattern` | 视频字幕 | 仅译文模式判定排除 |
| `autoAdaptDash` | 视频字幕 | v1.36.5 新增：DASH WebVTT 字幕适配，随字幕排除 |
| `disableInputLongTextConfirm` | 输入框翻译 | 输入框子系统排除 |

共 **13 个**，全部落在 §3.2 明文排除的子系统内。

## 二、隐私 / 埋点配置（本项目无远端上报）

| 字段 | 语义 |
|---|---|
| `sensitiveConfig` | 遥测敏感配置开关（无上报链路） |
| `aiContextPreference` | AI 上下文可用状态上报（无上报链路） |

共 **2 个**。本项目无远端上报 ⇒ 无对应语义。

## 三、请求参数 / 运营配置

| 字段 | 语义 | 判定 |
|---|---|---|
| `alpha` | 翻译请求的 A/B 参数，出厂 `None` 不发送 | 零行为 |
| `subscriptionRenewal` | v1.36.5 新增订阅续费运营配置（出厂 `enabled:false`） | 无会员/计费系统 ⇒ 不实现 |

共 **2 个**。

## 四、原版子系统差异（已收口）

原 v1.36.5 A 段中属于本节的 4 个新特性已按用户裁决**全部实现**（D-237）：
`mixedMode` / `enablePageTranslationWarmup` / `accurateConfigs` / `siteParagraphCacheFallback`
的字段名已出现在源码并由单元测试覆盖，故不再计入 A 段候选。

| 字段 | 语义 | 现状与判定 |
|---|---|---|
| `aiBatchPolicy` | AI 批量翻译是否携带术语策略 | 依赖文章术语批量子系统（F-159 已按用户裁决禁用并登记；`[[terms]]` 协议恒截断）⇒ 不实现（用户已裁决） |

共 **1 个**（用户已裁决排除）。

## 结论

| 分类 | 数量 | 字段 |
|---|---|---|
| §3.2 排除项 | **13** | `translationUsageLimit` `enableSelfServiceReport` `ignoreReportEmailRegex` `downloadAppUrl` `downloadAppQrCode` `captionContainerSelector` `allowHideModeTextTrack` `multiSetting` `generalSetting` `urlRootSelector` `translationOnlyPattern` `autoAdaptDash` `disableInputLongTextConfirm` |
| 隐私 / 埋点 | **2** | `sensitiveConfig` `aiContextPreference` |
| 请求参数 / 运营配置 | **2** | `alpha` `subscriptionRenewal` |
| 用户裁决排除（v1.36.5） | **1** | `aiBatchPolicy` |

**合计 13 + 2 + 2 + 1 = 18**，与 v1.36.5 A 段候选数（D-237 后）完全对账（无重复、无遗漏）。
