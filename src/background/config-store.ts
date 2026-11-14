/**
 * 配置持久化（`chrome.storage.local`）。
 *
 * 证据：SPEC §5.3 —— zod parse 失败**回退默认值 + 记录诊断**，不抛错中断。
 *       DESIGN §11.4 —— 存储键只用 4 个。
 */

import { STORAGE_KEYS } from '../shared/constants.ts'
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
export class ConfigStore {
  private readonly area: chrome.storage.StorageArea
  private cached: UserSettings | null = null

  constructor(area: chrome.storage.StorageArea = chrome.storage.local) {
    this.area = area
  }

  /** 读取用户设置；解析失败回退默认值并返回诊断。 */
  async getSettings(): Promise<{ settings: UserSettings; diagnostics: StoreDiagnostic[] }> {
    if (this.cached) {
      return { settings: this.cached, diagnostics: [] }
    }
    const raw = await this.area.get(STORAGE_KEYS.config)
    const { settings, diagnostics } = parseUserSettings(raw[STORAGE_KEYS.config])
    this.cached = settings
    return {
      settings,
      diagnostics: diagnostics.map((d) => ({ ...d, code: 'settings_invalid' })),
    }
  }

  /** 写入用户设置（合并到现有值）。 */
  async setSettings(patch: Record<string, unknown>): Promise<UserSettings> {
    const current = await this.getSettings()
    const merged = { ...current.settings, ...patch }
    const { settings, diagnostics } = parseUserSettings(merged)
    await this.area.set({ [STORAGE_KEYS.config]: settings })
    this.cached = settings
    if (diagnostics.length > 0) {
      console.warn('[config] 设置解析存在差异：', diagnostics)
    }
    return settings
  }

  /**
   * 恢复出厂设置（设置页「导入/导出 → 重置设置」）。
   *
   * ⚠️ 不能用 `setSettings(defaultPatch)`：它是**合并**语义，旧配置里
   * looseObject 保留的未知键会残留。这里全量覆盖并同步清掉内存缓存。
   */
  async resetSettings(): Promise<UserSettings> {
    const { settings } = parseUserSettings({})
    await this.area.set({ [STORAGE_KEYS.config]: settings })
    this.cached = settings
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

  /**
   * 读取站点翻译偏好（原版 popup「始终翻译本站 / 从不翻译本站」）。
   *
   * 形如 `{ "example.com": "always" | "never" }`。
   */
  async getSitePreferences(): Promise<Record<string, 'always' | 'never'>> {
    const raw = await this.area.get(STORAGE_KEYS.sitePreferences)
    const value = raw[STORAGE_KEYS.sitePreferences]
    if (!value || typeof value !== 'object') return {}
    const out: Record<string, 'always' | 'never'> = {}
    for (const [host, mode] of Object.entries(value as Record<string, unknown>)) {
      if (mode === 'always' || mode === 'never') out[host] = mode
    }
    return out
  }

  /** 写入 / 清除某域名的站点翻译偏好。 */
  async setSitePreference(
    hostname: string,
    mode: 'always' | 'never' | 'default',
  ): Promise<Record<string, 'always' | 'never'>> {
    const current = await this.getSitePreferences()
    if (mode === 'default') delete current[hostname]
    else current[hostname] = mode
    await this.area.set({ [STORAGE_KEYS.sitePreferences]: current })
    return current
  }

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
