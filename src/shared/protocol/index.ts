/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 消息协议。
 *
 * 证据：原版消息封装 recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js（`Me` / `xPe`）。
 * 本项目按 docs/delivery/DESIGN.md §11.2 改为**单对象 discriminated union**（有意差异 D-003）。
 */

import { z } from 'zod'
import { translationModeSchema } from '../schema/user-settings.ts'
import { customProviderSchema } from '../schema/custom-provider.ts'

/** 翻译模式。 */
export const translationModePayloadSchema = z.object({
  mode: translationModeSchema.optional(),
})

/** 翻译整页。 */
export const translatePagePayloadSchema = z.object({
  /** 目标语言。 */
  to: z.string().optional(),
  /** 源语言（`auto` = 自动检测）。 */
  from: z.string().optional(),
  /** 指定服务 id；省略则用当前设置。 */
  service: z.string().optional(),
  /** 是否强制整页（而非仅可见部分）。 */
  forceFullPage: z.boolean().optional(),
  /**
   * 翻译范围（本次请求的页面级覆盖，不写回用户配置）。
   * `body` = 整页 / `main` = 正文；省略时 content 使用配置里的 `translationArea`。
   */
  area: z.enum(['body', 'main']).optional(),
  /** 「立即翻译到页尾」：不等视口观察器，一次性把所有段落入队。 */
  toPageEnd: z.boolean().optional(),
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
})

/** 取消在途翻译。 */
export const cancelPayloadSchema = z.object({
  tabId: z.number().int().optional(),
})

/** 查询页面翻译状态。 */
export const statusQueryPayloadSchema = z.object({
  tabId: z.number().int().optional(),
})

/** 页面翻译状态。 */
export const pageStatusSchema = z.object({
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
  /** 是否已翻译。 */
  translated: z.boolean(),
  /** 当前模式。 */
  mode: translationModeSchema,
  /** 已翻译的段落数。 */
  translatedCount: z.number().int().nonnegative(),
  /** 检测到的源语言。 */
  sourceLanguage: z.string().optional(),
  /** 目标语言。 */
  targetLanguage: z.string().optional(),
  /** 是否正在翻译中。 */
  running: z.boolean().optional(),
  /** 累计错误数。 */
  errorCount: z.number().int().nonnegative().optional(),
  /**
   * content script 是否已在本页就绪（原版 `isContentReady`）。
   *
   * 原版 popup 用它决定**主按钮是否可用**：
   * `M = T && !!e.isContentReady && !e.isExtensionPage`（popup.js:102973）
   * ⇒ 没注入 content（扩展刚装、页面没刷新）时按钮是**禁用**的。
   */
  contentReady: z.boolean().optional(),
})

/** 配置读取。 */
export const configGetPayloadSchema = z.object({
  key: z.string().optional(),
  /**
   * 站点规则按哪个 URL 合并。SPA 页面 `history.pushState()` 之后
   * `sender.tab.url` 可能仍是旧值，内容脚本显式传 `location.href`
   * 才能保证重匹配拿到新规则（原版 `rYe()` → `Ex(e.currentUrl)`）。
   */
  url: z.string().optional(),
})

/** 配置写入。`replace: true` = 全量覆盖（导入配置，原版 `saveSettings(..., {replace:true})`）。 */
export const configSetPayloadSchema = z.object({
  patch: z.record(z.string(), z.unknown()),
  replace: z.boolean().optional(),
})

/**
 * 恢复出厂设置（设置页「导入/导出 → 重置设置」，原版 options/entry.js:46075-46083）。
 *
 * 由后台用 `userSettingsSchema.parse({})` 生成默认值，**不在 UI 侧复制一份默认值**
 * （避免两份默认值漂移）。payload 为空对象，便于以后扩展而不破坏调用方。
 */
export const configResetPayloadSchema = z.object({})

/**
 * 本地配置历史（导入/导出页「历史与高级 → 本地配置历史」）。
 *
 * 原版证据：`options_v2/entry.js:119576-119600` —— 该段有
 * 「本地配置历史 / 查看、恢复或删除保存在此设备上的配置快照。」
 * 与「恢复这份历史配置？当前配置会先被保存为新的历史记录。」
 * （`settingsV2.importExport.historyConfirm`）。
 *
 * 原版快照走它自己的 backup 子系统（打包产物里 `historyEntries` 零命中），
 * 本项目用 `STORAGE_KEYS.configHistory` 保存有限条数。
 */
export const configHistoryListPayloadSchema = z.object({})
export const configHistoryRestorePayloadSchema = z.object({
  id: z.string().min(1),
})
export const configHistoryDeletePayloadSchema = z.object({
  id: z.string().min(1),
})

/** 清除翻译缓存（原版 general「清除缓存」；payload 空对象便于扩展）。 */
export const cacheClearPayloadSchema = z.object({})

/** 查询翻译缓存条目数（原版 More 抽屉显示「翻译缓存 (N)」）。 */
export const cacheSizePayloadSchema = z.object({})

/** 段落缓存条目（原版 v1.36.5 主段落缓存 `queryParagraphCache`）。 */
const paragraphCacheItemSchema = z.object({
  text: z.string(),
  from: z.string(),
  to: z.string(),
  service: z.string(),
})
export const paragraphCacheQueryPayloadSchema = z.object({
  items: z.array(paragraphCacheItemSchema).min(1),
})
export const paragraphCacheSetPayloadSchema = z.object({
  items: z.array(paragraphCacheItemSchema.extend({ translation: z.string() })).min(1),
})

/** 引擎列表。 */
export const servicesListPayloadSchema = z.object({
  includeHidden: z.boolean().optional(),
  /** 调用场景：selection 时附带「免费划词翻译服务」专用选项。 */
  scene: z.enum(['selection']).optional(),
})

/** 凭据写入。 */
export const credentialSetPayloadSchema = z.object({
  providerId: z.string().min(1),
  apiKey: z.string(),
})

/** 凭据删除。 */
export const credentialDeletePayloadSchema = z.object({
  providerId: z.string().min(1),
})

/** 语言检测。 */
export const detectLanguagePayloadSchema = z.object({
  texts: z.array(z.string()).min(1),
})

/** 指定引擎翻译（划词等）。 */
export const translateWithServicePayloadSchema = z.object({
  texts: z.array(z.string()).min(1),
  to: z.string(),
  from: z.string().optional(),
  service: z.string(),
  /** 当前页面 URL（站点精翻预设 `accurateConfigs` / 站点规则按它解析）。 */
  url: z.string().optional(),
  /**
   * AI 上下文（`enableAIContext` 开启时由内容脚本生成）。
   * 原版对应 `{{title_prompt}}` / `{{summary_prompt}}` 占位符的填充值。
   */
  context: z
    .object({
      titlePrompt: z.string().optional(),
      summaryPrompt: z.string().optional(),
    })
    .optional(),
  /**
   * 智能提取术语（原版 `articleTerminology` 会话）：content 在翻译前用 AI
   * 提取的本页术语，background 把它们并入 `{{terms_prompt}}`。
   */
  terms: z.array(z.object({ k: z.string(), v: z.string() })).optional(),
})

/**
 * 划词翻译请求（v0.0.82）。
 *
 * 原版证据：划词翻译的请求由 **content script** 直接发起
 * （`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js:43125`
 * 的 `translator.sendMessageStream({ systemPrompt, userPrompt, from, to,
 * selectionText, contextText, responseMode: "dictionary_or_translation" })`），
 * 请求体是 `messages: [system, user]` 形状（`content_main/rc.js:1376-1436`）。
 *
 * 本项目的分层约束（content 不直接发网络请求）⇒ 由 background 代发，
 * 但**提示词原样透传**（`promptOverride`），保持请求体与原版同构。
 */
export const translateSelectionPayloadSchema = z.object({
  /** 选中的原文。 */
  text: z.string().min(1),
  /** 上下文窗口（前一段 + 本段 + 后一段）。 */
  contextText: z.string().default(''),
  /** 源语言（由 contextText 检测得到）。 */
  from: z.string().default('auto'),
  /** 目标语言。 */
  to: z.string().min(1),
  /** 本次使用的服务 id。 */
  service: z.string().min(1),
  /** 选中内容是否为单个单词（免费划词服务据此补充词典数据）。 */
  isWord: z.boolean().optional(),
  /**
   * 自定义提示词（划词的词典式提示词）。
   * 缺省 ⇒ 走普通翻译（单词判定为「非单词」时原版也走普通翻译）。
   */
  promptOverride: z
    .object({
      systemPrompt: z.string(),
      userPrompt: z.string(),
    })
    .optional(),
})

/**
 * 智能提取术语（原版 `articleTerminology`）。
 *
 * content 在首次翻译前把正文样本发给 background；background 仅在当前服务
 * 是 AI 时调用模型，否则直接返回空列表（零网络请求）。
 */
export const termsExtractPayloadSchema = z.object({
  text: z.string().min(1).max(12000),
  from: z.string().default('auto'),
  to: z.string().min(1),
  service: z.string().min(1),
})

/**
 * 交互式翻译的转发指令（v0.0.82：鼠标悬停 / 划词翻译）。
 *
 * 原版证据：
 * - 悬停开关：`content_main/entry.js:27800-27813` —— content 侧收到
 *   `method === "toggleMouseHoverTranslateDirectly"` 后
 *   `document.dispatchEvent(new CustomEvent(documentMessageTypeToggleMouseHoverTranslateDirectly, { detail: data }))`；
 *   popup 侧命令名见 `popup/popup.js:7172`。
 * - 划词：原版 popup 的「划词翻译」按钮走 `selectionTranslate`（content 侧处理，
 *   `content_main/entry.js:117025-117045`）。
 *
 * 本项目用一条消息承载两种动作（都是「转发给 content 脚本」）。
 */
export const interactivePayloadSchema = z.object({
  /** 动作：`toggle-mouse-hover` / `selection-translate`。 */
  action: z.enum(['toggle-mouse-hover', 'selection-translate']),
  /** 触发来源（划词翻译）：`right_menu` = 浏览器右键菜单。 */
  trigger: z.string().optional(),
  /** 目标标签页；省略时用当前活动标签页。 */
  tabId: z.number().optional(),
})

/**
 * 内容脚本同步「当前选区文本」给后台，用于右键菜单标题动态翻转
 * （原版 `content_main.js` `yp`: `selectionchange` → `Qb({text})` →
 * `background.js` `Jm({text})` + `browser.translateText`）。
 */
export const contextMenuSelectionPayloadSchema = z.object({
  text: z.string(),
})

/** 切换显示模式。 */
export const toggleModePayloadSchema = z.object({
  mode: translationModeSchema,
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
})

/**
 * 切换译文蒙层（原版快捷键 `k-mask` / `toggleTranslationMask`）。
 *
 * 原版 `eI()`（`content_main.js` @4539567）按**页面状态**分两条路径：
 * - `Original`（未译）⇒ 改 `translationTheme` 配置 ⇒ **重译整页**；
 * - `Translated`（已译）⇒ **不动配置**，直接改根元素 dataset ⇒ 立即生效。
 *
 * 本消息由 background 转发给 content 执行（页面上下文才有 DOM）。
 */
export const toggleMaskPayloadSchema = z.object({
  /** 目标标签页；省略则取当前活动标签页。 */
  tabId: z.number().int().optional(),
})

/** 查询命中的站点规则。 */
export const ruleMatchPayloadSchema = z.object({
  url: z.string(),
})

// —— SPEC §4：AI 引擎配置界面的消息 ——
//
// 原先 UI 只在内存里维护自定义提供商、AI 通用设置从未被后台读写，
// 导致刷新即丢且配置不生效。以下消息把 options 页与 ConfigStore 接通。

/** 列出自定义提供商 + 已保存凭据的 id（不含密钥明文）。 */
export const providerListPayloadSchema = z.object({})

/** 覆盖写入自定义提供商（配置导入走协议，保证同步刷新请求头规则）。 */
export const providerReplacePayloadSchema = z.object({
  providers: z.array(customProviderSchema),
})

/** 创建自定义模型 API 提供商。 */
export const providerCreatePayloadSchema = z.object({
  provider: customProviderSchema,
})

/** 更新自定义模型 API 提供商。 */
export const providerUpdatePayloadSchema = z.object({
  providerId: z.string().min(1),
  provider: customProviderSchema,
})

/** 删除自定义模型 API 提供商（同时删除其凭据）。 */
export const providerDeletePayloadSchema = z.object({
  providerId: z.string().min(1),
})

/** 从提供商接口拉取可用模型（§4.1 / §4.2「获取可用模型」）。 */
export const providerFetchModelsPayloadSchema = z.object({
  /** 内置/自定义提供商 id，用于读取已存凭据。 */
  providerId: z.string().optional(),
  apiUrl: z.string().min(1),
  apiProtocol: z.string().min(1),
  /** 本次调用临时提供的密钥（优先于已存凭据）。 */
  apiKey: z.string().optional(),
  /** 覆盖端点的路径（OpenCode Zen 等）。 */
  endpointPath: z.string().optional(),
})

/** 读取 AI 翻译通用设置（§4.5）。 */
export const aiSettingsGetPayloadSchema = z.object({})

/** 写入 AI 翻译通用设置（§4.5）。 */
export const aiSettingsSetPayloadSchema = z.object({
  patch: z.record(z.string(), z.unknown()),
})

// ⚠️ 2026-11-25：「站点翻译偏好」消息（`site-preference:get/set`）已**退役**。
// 原版 popup 的「始终翻译本站 / 从不翻译本站」写的是**顶层配置**
// `translationUrlPattern`（`matches` / `excludeMatches`），
// 本项目现在完全对齐该机制 ⇒ 不再需要独立的站点偏好存储与消息。
// 证据：`popup-entry-auto/popup.js:93838-93852`（`H(he)`）、
// `src/shared/site-url-pattern.ts`（判定 + 写入语义）。

/**
 * 读取**服务级** AI 通用设置（2026-11-14 服务级改造）。
 *
 * 原版：popup 的「启用 AI 精翻」写的就是
 * `translationServices[当前服务].enableAIContext` ⇒ 每个服务各存一份。
 */
export const serviceAiSettingsGetPayloadSchema = z.object({
  serviceId: z.string().optional(),
})

/**
 * 写入**服务级** AI 通用设置。
 *
 * `patch` 用 `z.record(z.string(), z.unknown())`（与 `ai-settings:set` 同形），
 * 由后台按 `aiCommonSettingsSchema` 校验 ⇒ 非法字段被丢弃。
 */
export const serviceAiSettingsSetPayloadSchema = z.object({
  serviceId: z.string().min(1),
  patch: z.record(z.string(), z.unknown()),
})

/**
 * 消息类型 —— discriminated union（DESIGN §11.2）。
 */
export const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('translate:page'), payload: translatePagePayloadSchema }),
  z.object({ type: z.literal('translate:cancel'), payload: cancelPayloadSchema }),
  // 原版 `toggleEnableEditTranslation`（More 抽屉 B6）：持久化 + 转发 content。
  z.object({
    type: z.literal('edit:toggle'),
    payload: z.object({ enabled: z.boolean(), tabId: z.number().optional() }),
  }),
  // 图标徽标（原版 `vb(text)` ⇒ `Ee("background",{method:"setBadge",data:{text}})`
  // ⇒ `fK(tabId, text)`：`text` 非空 ⇒ 换成 `badge-icons/*`，空 ⇒ 换回 `icons/*`。
  z.object({
    type: z.literal('badge:set'),
    payload: z.object({ text: z.string(), tabId: z.number().optional() }),
  }),
  z.object({ type: z.literal('status:query'), payload: statusQueryPayloadSchema }),
  z.object({ type: z.literal('status:changed'), payload: pageStatusSchema }),
  z.object({
    type: z.literal('context-menu:selection'),
    payload: contextMenuSelectionPayloadSchema,
  }),
  z.object({ type: z.literal('config:get'), payload: configGetPayloadSchema }),
  z.object({ type: z.literal('config:set'), payload: configSetPayloadSchema }),
  z.object({ type: z.literal('config:reset'), payload: configResetPayloadSchema }),
  z.object({
    type: z.literal('config-history:list'),
    payload: configHistoryListPayloadSchema,
  }),
  z.object({
    type: z.literal('config-history:restore'),
    payload: configHistoryRestorePayloadSchema,
  }),
  z.object({
    type: z.literal('config-history:delete'),
    payload: configHistoryDeletePayloadSchema,
  }),
  z.object({ type: z.literal('cache:clear'), payload: cacheClearPayloadSchema }),
  z.object({ type: z.literal('cache:size'), payload: cacheSizePayloadSchema }),
  z.object({
    type: z.literal('paragraph-cache:query'),
    payload: paragraphCacheQueryPayloadSchema,
  }),
  z.object({ type: z.literal('paragraph-cache:set'), payload: paragraphCacheSetPayloadSchema }),
  // 划词弹窗/菜单里的「去设置」：由后台用 chrome.tabs.create 打开**本扩展**配置页。
  z.object({
    type: z.literal('ui:open-options'),
    payload: z.object({ hash: z.string().optional() }),
  }),
  z.object({ type: z.literal('services:list'), payload: servicesListPayloadSchema }),
  z.object({
    type: z.literal('service:test'),
    /**
     * 用户验收路径：配置完成后立即验证服务可用性（发送最小翻译请求）。
     *
     * ⚠️ 2026-12-08（F-327）：`override` 是**表单里的当前值**（未保存也生效）。
     *   原版测速用 `ctx.config.rawUserConfig?.translationServices?.[id]`
     *   （`options_v2/entry.js:3718698` 的 `_0()`）—— 即 UI 状态，不是落盘配置。
     *   我们此前只传 `serviceId`、background 从 storage 读 ⇒ 用户填完密钥/URL/
     *   模型后点「测速」测的仍是**旧配置**，必然报错（「之前好的、现在坏了」）。
     */
    payload: z.object({
      serviceId: z.string().min(1),
      override: z
        .object({
          apiUrl: z.string().optional(),
          apiProtocol: z.string().optional(),
          model: z.string().optional(),
          apiKey: z.string().optional(),
          endpointPath: z.string().optional(),
          /**
           * ⚠️ 2026-12-12（F-360）：**模型目录**（表单里当前的模型列表）。
           *   没有它，测速只能用**已落盘**的目录 ⇒ 新建态的表单
           *   （模型还没保存）测速必然用不到用户刚填的模型。
           *   元素形状与 `modelCatalogEntrySchema` 一致（`modelId` 必填）。
           */
          models: z.array(z.object({ modelId: z.string().min(1) }).loose()).optional(),
        })
        .optional(),
    }),
  }),
  z.object({
    type: z.literal('credential:set'),
    payload: credentialSetPayloadSchema,
  }),
  z.object({
    type: z.literal('credential:delete'),
    payload: credentialDeletePayloadSchema,
  }),
  z.object({ type: z.literal('detect:language'), payload: detectLanguagePayloadSchema }),
  z.object({
    type: z.literal('translate:with-service'),
    payload: translateWithServicePayloadSchema,
  }),
  z.object({
    type: z.literal('translate:selection'),
    payload: translateSelectionPayloadSchema,
  }),
  z.object({
    type: z.literal('terms:extract'),
    payload: termsExtractPayloadSchema,
  }),
  z.object({ type: z.literal('interactive:action'), payload: interactivePayloadSchema }),
  z.object({ type: z.literal('toggle:mode'), payload: toggleModePayloadSchema }),
  z.object({ type: z.literal('toggle:mask'), payload: toggleMaskPayloadSchema }),
  // 内容脚本 keydown 命中的录制快捷键：原版 `Ijt()` 会发给
  // `{type:"content", name:"main", topFrame:true, forwardToSubFrames:true}`
  // ⇒ 主帧 + 所有子帧都要执行一次；由 background 统一广播给所有帧。
  z.object({
    type: z.literal('shortcut:recorded'),
    payload: z
      .object({
        command: z.string().min(1).optional(),
        serviceId: z.string().min(1).optional(),
      })
      .refine((value) => Boolean(value.command || value.serviceId), {
        message: '需要 command 或 serviceId',
      }),
  }),
  z.object({ type: z.literal('rule:match'), payload: ruleMatchPayloadSchema }),
  z.object({ type: z.literal('provider:list'), payload: providerListPayloadSchema }),
  z.object({ type: z.literal('provider:replace'), payload: providerReplacePayloadSchema }),
  z.object({ type: z.literal('provider:create'), payload: providerCreatePayloadSchema }),
  z.object({ type: z.literal('provider:update'), payload: providerUpdatePayloadSchema }),
  z.object({ type: z.literal('provider:delete'), payload: providerDeletePayloadSchema }),
  z.object({
    type: z.literal('provider:fetch-models'),
    payload: providerFetchModelsPayloadSchema,
  }),
  z.object({ type: z.literal('ai-settings:get'), payload: aiSettingsGetPayloadSchema }),
  z.object({ type: z.literal('ai-settings:set'), payload: aiSettingsSetPayloadSchema }),
  z.object({
    type: z.literal('service-ai-settings:get'),
    payload: serviceAiSettingsGetPayloadSchema,
  }),
  z.object({
    type: z.literal('service-ai-settings:set'),
    payload: serviceAiSettingsSetPayloadSchema,
  }),
  // 有道公开词典 / 语音代理（内容脚本受目标站 CORS 限制，见 F-385）。
  // 仅允许白名单 URL；回传 base64 编码的音频 / JSON 文本。
  z.object({
    type: z.literal('youdao:fetch'),
    payload: z.object({
      kind: z.enum(['audio-us', 'audio-uk', 'phonetics']),
      text: z.string().min(1).max(120),
    }),
  }),
])

export type Message = z.infer<typeof messageSchema>
export type MessageType = Message['type']
export type PageStatus = z.infer<typeof pageStatusSchema>

/** 统一响应（DESIGN §11.2）。 */
export const responseSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({
    ok: z.literal(false),
    error: z.object({
      code: z.string(),
      message: z.string(),
      path: z.string().optional(),
    }),
  }),
])

// 响应工具单独成文件（无 zod 依赖），供 UI 侧引用而不引入 zod。
export * from './response.ts'
