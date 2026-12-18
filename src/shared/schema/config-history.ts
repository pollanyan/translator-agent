/**
 * 本地配置历史（导入/导出页「历史与高级 → 本地配置历史」）。
 *
 * 原版证据：`options_v2/entry.js:119576-119600` ——
 * `settingsV2.importExport.localHistory`「本地配置历史」+
 * `localHistoryDescription`「查看、恢复或删除保存在此设备上的配置快照。」
 * 抽屉类名 `settings-v2-import-export-history-drawer`。
 *
 * 类型放 `shared` 而不是 `background`：UI 侧要读它，
 * 而依赖方向只允许 `ui → shared`（DESIGN §1，禁止 ui → background）。
 */

/** 快照来源（对应原版 `reason`：重置前 / 导入前 / 恢复前）。 */
export type ConfigHistoryReason = 'reset' | 'import' | 'restore'

/** 一条本地配置历史快照。 */
export interface ConfigHistoryEntry {
  id: string
  createdAt: number
  /** 最后更新时间；原版按它格式化时间并决定删除按钮是否可用（缺省 = 未知时间/禁用删除）。 */
  updatedAt?: number
  reason: ConfigHistoryReason
  /** 压入时的完整用户配置（未脱敏；只在本地，不出扩展）。 */
  config: Record<string, unknown>
}
