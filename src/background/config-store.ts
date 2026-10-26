/**
 * 配置持久化（`chrome.storage.local`）。
 *
 * 证据：SPEC §5.3 —— zod parse 失败**回退默认值 + 记录诊断**，不抛错中断。
 *       DESIGN §11.4 —— 存储键只用 4 个。
 */

import { STORAGE_KEYS } from '../shared/constants.ts'
import { parseUserSettings, type UserSettings } from '../shared/schema/user-settings.ts'
import { parseCredentials, type Credentials } from '../shared/schema/custom-provider.ts'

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
