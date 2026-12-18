/**
 * 配置持久化（`chrome.storage.local`）。
 *
 * 证据：SPEC §5.3 —— zod parse 失败**回退默认值 + 记录诊断**，不抛错中断。
 *       DESIGN §11.4 —— 存储键只用 4 个。
 */

import { STORAGE_KEYS } from '../shared/constants.ts'
import type { ConfigHistoryEntry, ConfigHistoryReason } from '../shared/schema/config-history.ts'
import { parseUserSettings, type UserSettings } from '../shared/schema/user-settings.ts'
import {
  parseCredentials,
  parseCustomProviders,
  type Credentials,
  type CustomProvider,
} from '../shared/schema/custom-provider.ts'
import {
  aiCommonSettingsSchema,
  type AiCommonSettings,
} from '../shared/schema/ai-common-settings.ts'

/** 诊断条目。 */
export interface StoreDiagnostic {
  path: string
  code: string
  message: string
}

/**
 * 配置存储。
 *
 * 依赖注入 `chrome.storage` 便于测试（SPEC §5.2：单测中 chrome 全局不存在，需打桩）。
 */
/**
 * `setSettings()` 的校验失败（F-312）。
 *
 * ⚠️ `parseUserSettings()` 在校验失败时返回**出厂默认值** —— 若照常写入，
 * 用户全部配置会被静默覆盖。调用方必须把它变成可见的错误。
 */
export class SettingsValidationError extends Error {
  readonly diagnostics: { path: string; message: string }[]
  constructor(diagnostics: { path: string; message: string }[]) {
    super(diagnostics.map((d) => `${d.path}: ${d.message}`).join('；'))
    this.name = 'SettingsValidationError'
    this.diagnostics = diagnostics
  }
}

export class ConfigStore {
  private readonly area: chrome.storage.StorageArea
  private cached: UserSettings | null = null

  constructor(area: chrome.storage.StorageArea = chrome.storage.local) {
    this.area = area
  }

  /** 读取用户设置；解析失败回退默认值并返回诊断。 */
  /** 首次 `getSettings()` 解析出的诊断（配置损坏时非空）。 */
  private cachedDiagnostics: StoreDiagnostic[] = []

  async getSettings(): Promise<{ settings: UserSettings; diagnostics: StoreDiagnostic[] }> {
    if (this.cached) {
      // ⚠️ 2026-12-07（F-311）：缓存命中时**也要返回**首次解析产生的诊断 ——
      //   此前恒返回 `[]` ⇒「配置损坏」提示只有**第一次** `getSettings()`
      //   的调用方能拿到，UI（通常在第 N 次）永远看不到。
      return { settings: this.cached, diagnostics: this.cachedDiagnostics }
    }
    const raw = await this.area.get(STORAGE_KEYS.config)
    const { settings, diagnostics } = parseUserSettings(raw[STORAGE_KEYS.config])
    this.cached = settings
    this.cachedDiagnostics = diagnostics.map((d) => ({ ...d, code: 'settings_invalid' }))
    return {
      settings,
      diagnostics: this.cachedDiagnostics,
    }
  }

  /**
   * 写入用户设置（合并到现有值）。
   *
   * ⚠️ **`generalRule` 必须深合并**（2026-12-05 实证）：
   * 顶层是浅合并；若调用方只传 `{ generalRule: { toastErrorMinTimes: 5 } }`，
   * 其余 95 个字段会被 schema 默认值**静默重置**。实测：
   *
   * ```
   * 用户设 paragraphMinTextCount = 42
   * → patch({ generalRule: { toastErrorMinTimes: 5 } })
   * → paragraphMinTextCount 变成 2（默认值）❌
   * ```
   *
   * 当前 UI 侧 5 处调用都正确展开了 `...currentGeneralRule`，但**没有防护**——
   * 将来任何人写错就会静默丢用户数据。这里在存储层兜住。
   */
  async setSettings(patch: Record<string, unknown>): Promise<UserSettings> {
    const current = await this.getSettings()
    const merged = { ...current.settings, ...patch }
    // 深合并 `generalRule`：调用方传片段也不会冲掉其余字段。
    // （`selectionTranslation` 等嵌套对象仍按调用方传入的整体替换 —— 那些
    //  调用点已各自展开，且层级更深时「部分替换」语义本身有歧义，不做猜测。）
    if (
      patch.generalRule &&
      typeof patch.generalRule === 'object' &&
      current.settings.generalRule &&
      typeof current.settings.generalRule === 'object'
    ) {
      merged.generalRule = {
        ...current.settings.generalRule,
        ...(patch.generalRule as Record<string, unknown>),
      }
    }
    const { settings, diagnostics } = parseUserSettings(merged)
    // ⚠️ 2026-12-07（F-312）：**校验失败时绝不能写入** ——
    //   此前无论诊断是否非空都 `area.set(settings)`，而 `parseUserSettings`
    //   在校验失败时返回的是**出厂默认值** ⇒ 一次坏的 `config:set`
    //   （例如导入一份含非法字段的文件）会把用户**全部配置覆盖为出厂值**，
    //   而 `config:set` 返回 `ok`、UI 显示「导入成功」。这是数据丢失级缺陷。
    //   ⇒ 有诊断就**不写**，把诊断抛给调用方决定如何报错。
    if (diagnostics.length > 0) {
      throw new SettingsValidationError(diagnostics)
    }
    await this.writeSettings(settings)
    return settings
  }

  /** 写入并更新缓存：先更新内存缓存，避免 storage.onChanged 订阅方并发 `config:get` 读到旧值。 */
  private async writeSettings(settings: UserSettings): Promise<void> {
    const previous = this.cached
    this.cached = settings
    try {
      await this.area.set({ [STORAGE_KEYS.config]: settings })
    } catch (error) {
      this.cached = previous
      throw error
    }
  }

  /**
   * 全量覆盖配置（导入配置，原版 `saveSettings(..., {replace:true})`）。
   *
   * 与 `setSettings` 的合并语义不同：旧配置里 looseObject 保留的未知键
   * 不再残留；写入前先校验，校验失败不写入，也不产生历史快照。
   */
  async replaceSettings(input: Record<string, unknown>): Promise<UserSettings> {
    const { settings, diagnostics } = parseUserSettings(input)
    if (diagnostics.length > 0) {
      throw new SettingsValidationError(diagnostics)
    }
    // 原版导入前会把当前配置压入本地配置历史（可回退）。
    await this.pushHistory('import')
    await this.writeSettings(settings)
    return settings
  }

  /**
   * 本地配置历史（导入/导出页「历史与高级」）。
   *
   * 行为对齐原版文案语义：
   *   `resetWarning`「重置会保存当前配置历史」⇒ 重置前压入
   *   `historyConfirm`「恢复这份历史配置？当前配置会先被保存为新的历史记录。」⇒ 恢复前压入
   *
   * 上限 20 条（只影响本地存储占用，不影响任何可见行为）。
   */
  async listHistory(): Promise<ConfigHistoryEntry[]> {
    const raw = await this.area.get(STORAGE_KEYS.configHistory)
    const list = raw[STORAGE_KEYS.configHistory]
    return Array.isArray(list) ? (list as ConfigHistoryEntry[]) : []
  }

  /** 把当前配置压入历史（调用方负责在**修改前**调用）。 */
  async pushHistory(reason: ConfigHistoryReason): Promise<void> {
    const { settings } = await this.getSettings()
    const list = await this.listHistory()
    const now = Date.now()
    const entry: ConfigHistoryEntry = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
      reason,
      config: settings as unknown as Record<string, unknown>,
    }
    await this.area.set({ [STORAGE_KEYS.configHistory]: [entry, ...list].slice(0, 20) })
  }

  /** 恢复某条历史（先把当前配置压入历史，符合原版 `historyConfirm` 文案）。 */
  async restoreHistory(id: string): Promise<UserSettings | null> {
    const list = await this.listHistory()
    const entry = list.find((item) => item.id === id)
    if (!entry) return null
    await this.pushHistory('restore')
    const { settings, diagnostics } = parseUserSettings(entry.config)
    // ⚠️ 2026-12-07（F-313）：与 F-312 同一个缺陷模式 —— `parseUserSettings`
    //   失败时返回**出厂默认值**，照常写入会把用户当前配置清空。
    //   实测：恢复一条含 `{translationMode: 99999}` 的历史快照，
    //   用户原配置（translation / ja）被覆盖成出厂值（dual / zh-CN），
    //   而 `config-history:restore` 返回 `ok`。
    //   ⇒ 有诊断就抛错，不写。
    if (diagnostics.length > 0) {
      throw new SettingsValidationError(diagnostics)
    }
    await this.writeSettings(settings)
    return settings
  }

  /** 删除某条历史。 */
  async deleteHistory(id: string): Promise<void> {
    const list = await this.listHistory()
    await this.area.set({
      [STORAGE_KEYS.configHistory]: list.filter((item) => item.id !== id),
    })
  }

  /**
   * 恢复出厂设置（设置页「导入/导出 → 重置设置」）。
   *
   * ⚠️ 不能用 `setSettings(defaultPatch)`：它是**合并**语义，旧配置里
   * looseObject 保留的未知键会残留。这里全量覆盖并同步清掉内存缓存。
   */
  async resetSettings(): Promise<UserSettings> {
    // 原版 `resetWarning`：「重置会保存当前配置历史」⇒ 修改前先压入。
    await this.pushHistory('reset')
    const { settings } = parseUserSettings({})
    await this.writeSettings(settings)
    return settings
  }

  /** 读取凭据。 */
  async getCredentials(): Promise<{ credentials: Credentials; diagnostics: StoreDiagnostic[] }> {
    const raw = await this.area.get(STORAGE_KEYS.credentials)
    const { credentials, diagnostics } = parseCredentials(raw[STORAGE_KEYS.credentials])
    return {
      credentials,
      diagnostics: diagnostics.map((d) => ({ ...d, code: 'credential_invalid' })),
    }
  }

  /** 写入单个凭据。 */
  async setCredential(providerId: string, apiKey: string): Promise<void> {
    const { credentials } = await this.getCredentials()
    credentials[providerId] = { name: providerId, apiKey, updatedAt: Date.now() }
    await this.area.set({ [STORAGE_KEYS.credentials]: credentials })
  }

  /** 删除单个凭据。 */
  async deleteCredential(providerId: string): Promise<void> {
    const { credentials } = await this.getCredentials()
    delete credentials[providerId]
    await this.area.set({ [STORAGE_KEYS.credentials]: credentials })
  }

  /**
   * 读取自定义模型 API 提供商列表（SPEC §4.2）。
   *
   * 校验失败时逐条返回诊断并**跳过坏条目**，不中断（SPEC §5.3）。
   */
  async getCustomProviders(): Promise<{
    providers: CustomProvider[]
    diagnostics: StoreDiagnostic[]
  }> {
    const raw = await this.area.get(STORAGE_KEYS.customProviders)
    // 首次运行时该键不存在 ⇒ 视为空列表，**不能**报「配置损坏」
    const stored = raw[STORAGE_KEYS.customProviders] ?? []
    const { providers, diagnostics } = parseCustomProviders(stored)
    return {
      providers,
      diagnostics: diagnostics.map((d) => ({ ...d, code: 'custom_provider_invalid' })),
    }
  }

  /** 覆盖写入自定义提供商列表（先经 zod 全量校验）。 */
  async setCustomProviders(input: unknown): Promise<{
    providers: CustomProvider[]
    diagnostics: StoreDiagnostic[]
  }> {
    const { providers, diagnostics } = parseCustomProviders(input)
    if (diagnostics.length === 0) {
      await this.area.set({ [STORAGE_KEYS.customProviders]: providers })
    }
    return {
      providers,
      diagnostics: diagnostics.map((d) => ({ ...d, code: 'custom_provider_invalid' })),
    }
  }

  /** 列出已保存凭据的 id（**不返回密钥明文**，SPEC §4.7）。 */
  async getCredentialIds(): Promise<string[]> {
    const { credentials } = await this.getCredentials()
    return Object.keys(credentials)
  }

  /** 读取 AI 翻译通用设置（SPEC §4.5）。解析失败回退默认值。 */
  async getAiSettings(): Promise<{
    settings: AiCommonSettings
    diagnostics: StoreDiagnostic[]
  }> {
    const raw = await this.area.get(STORAGE_KEYS.aiCommonSettings)
    // 首次运行 ⇒ 用 `{}` 让 zod 应用各字段默认值，而不是误报解析失败
    const parsed = aiCommonSettingsSchema.safeParse(raw[STORAGE_KEYS.aiCommonSettings] ?? {})
    if (parsed.success) return { settings: parsed.data, diagnostics: [] }
    return {
      settings: aiCommonSettingsSchema.parse({}),
      diagnostics: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        code: 'ai_settings_invalid',
        message: issue.message,
      })),
    }
  }

  // ⚠️ 2026-11-25：站点翻译偏好的独立存储已**退役**。
  // 原版 popup 的「始终翻译本站 / 从不翻译本站」写的是**顶层配置**
  // `translationUrlPattern`（`matches` / `excludeMatches`），
  // 本项目现在完全对齐该机制 ⇒ 不再有独立的站点偏好存储。
  // 证据：`popup-entry-auto/popup.js:93838-93852`（`H(he)`）。

  /** 写入 AI 翻译通用设置（合并到现有值）。 */
  async setAiSettings(patch: Record<string, unknown>): Promise<{
    settings: AiCommonSettings
    diagnostics: StoreDiagnostic[]
  }> {
    const current = await this.getAiSettings()
    const parsed = aiCommonSettingsSchema.safeParse({ ...current.settings, ...patch })
    if (!parsed.success) {
      return {
        settings: current.settings,
        diagnostics: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          code: 'ai_settings_invalid',
          message: issue.message,
        })),
      }
    }
    await this.area.set({ [STORAGE_KEYS.aiCommonSettings]: parsed.data })
    return { settings: parsed.data, diagnostics: [] }
  }

  /** 记录诊断（不记原文，DESIGN §6.2）。 */
  async addDiagnostic(entry: StoreDiagnostic): Promise<void> {
    const raw = await this.area.get(STORAGE_KEYS.diagnostics)
    const stored = raw[STORAGE_KEYS.diagnostics]
    const list: (StoreDiagnostic & { at: number })[] = Array.isArray(stored)
      ? (stored as (StoreDiagnostic & { at: number })[])
      : []
    list.push({ ...entry, at: Date.now() })
    // 只保留最近 200 条
    await this.area.set({ [STORAGE_KEYS.diagnostics]: list.slice(-200) })
  }
}
