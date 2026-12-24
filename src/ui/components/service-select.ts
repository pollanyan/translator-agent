/**
 * 「翻译服务」下拉的统一外壳（与 popup 的翻译服务下拉同风格）。
 *
 * 2026-12-15 用户要求：**所有涉及下拉选择翻译服务的地方**都参考 popup 的服务
 * 下拉风格。popup 的实现在 `src/ui/popup/index.ts`：
 * - `variant: 'compact'` 的 `createSettingsSelect`（图标 + 文案 + 箭头）；
 * - 选项带**服务图标**（`renderServiceIconHtml`，自绘 SVG，不搬第三方素材）；
 * - 用 `<optgroup>` 的 label 做**分组标题**（免费服务 / 大模型）；
 * - 原生 `<select>` 降级为隐藏同步载体（options 按 id 读写不受影响）。
 *
 * 这里把这套做法收敛成两个函数，供设置页各处复用：
 * - `serviceSelectItems()`：从原生 `<select>` 生成带图标/分组的 items；
 * - `enhanceServiceSelect()`：包装（或刷新）成同风格的自绘下拉。
 */
import {
  renderMoreServicesIcon,
  renderServiceIconHtml,
} from '../../shared/providers/service-icons.ts'
import { t } from '../i18n.ts'
import {
  createSettingsSelect,
  type SettingsSelectHandle,
  type SettingsSelectItem,
} from './settings-select.ts'

/**
 * 已包装过的下拉（便于选项异步填充后刷新 items，而不是重复包装）。
 *
 * ⚠️ 2026-12-15：必须挂在 **window 级**而不是模块级 —— 设置页同时加载
 * `options.js` 与 `options-modern.js` 两个 bundle，各自打包一份本模块
 * ⇒ 模块级 WeakMap 互不可见 ⇒ 两个 bundle 各包一层 ⇒ 同一位置出现**两个**
 * 自绘下拉（真机探针实测 `roots:2`）。挂到 `globalThis` 后两个 bundle 共享同一张表。
 */
const REGISTRY_KEY = '__imtServiceSelectHandles'
const globalHolder = globalThis as unknown as Record<string, unknown>
const handles: WeakMap<HTMLSelectElement, SettingsSelectHandle> =
  (globalHolder[REGISTRY_KEY] as WeakMap<HTMLSelectElement, SettingsSelectHandle> | undefined) ??
  new WeakMap<HTMLSelectElement, SettingsSelectHandle>()
globalHolder[REGISTRY_KEY] = handles
/** 「跟随网页翻译」不是真实服务 ⇒ 不给图标。 */
const INHERIT_VALUES = new Set(['inherit', ''])

/**
 * 「更多翻译服务」导航项的哨兵值（原版 `options_v2/entry.js:126173`
 * 的 `{ id: "more", name: t("settingsV2.services.moreTranslationServices") }`，
 * 与 popup 的 `value:"more"` 同一语义）。
 */
const MORE_SERVICES_VALUE = 'more'

/**
 * modern 外壳切换分区后，通知设置页重建各场景下拉的 items
 * （「更多翻译服务」导航项是否出现取决于当前分区）。
 * 用常量而非字符串字面量，避免三处各自拼写不一致。
 */
export const SERVICE_SELECTS_REFRESH_EVENT = 'imt-refresh-service-selects'

/** popup / 原版下拉的「自定义」分组标题（`translationServicesGroup.custom`）。 */
const CUSTOM_GROUP_KEY = 'ui_a1b2c3d3'

/** 「更多翻译服务」项的文案（`settingsV2.services.moreTranslationServices`）。 */
const MORE_SERVICES_KEY = 'ui_c3d4e5f6'

/**
 * 用户 2026-12-24 要求：已经处于「翻译服务」配置页（`#services`）时，
 * 各场景服务下拉（网页翻译 / 划词翻译 / 鼠标悬停）不再重复呈现「更多翻译服务」
 * 导航项（它只会跳回本页，没有意义）；其他页面仍保留。
 *
 * 不能只读 `location.hash`：`options-modern` 的侧栏切换会更新 `currentSection`
 * 与面板可见性，但部分入口不写 hash；用「当前可见的 `data-section="services"`
 * 面板」作为判据最贴近用户所见，且 `activate()` 已同步维护 `panel.hidden`。
 */
function isOnServicesSection(): boolean {
  const panel = document.querySelector<HTMLElement>('.settings-v2-panel[data-section="services"]')
  if (panel) return !panel.hidden
  // 传统布局或无 modern 外壳时退回 hash 判断。
  return /^#services(?:\?|$)/.test(location.hash)
}

/** 从原生 `<select>` 生成 items（图标 + 分组标题）。 */
export function serviceSelectItems(select: HTMLSelectElement): SettingsSelectItem[] {
  const items: SettingsSelectItem[] = [...select.options].map((option) => {
    const value = option.value
    const parent = option.parentElement
    const group =
      parent && parent.tagName === 'OPTGROUP' ? (parent as HTMLOptGroupElement).label : undefined
    // 隐藏载体的 `<option>` 文本会泄漏进父行 `textContent` ⇒ 包装后清空文本，
    // 原标签缓存在 `data-imt-option-label`（属性不计入 textContent）。
    const rawLabel = option.textContent?.trim()
    if (rawLabel) option.dataset.imtOptionLabel = rawLabel
    const item: SettingsSelectItem = {
      value,
      label: rawLabel || option.dataset.imtOptionLabel || value,
      disabled: option.disabled,
    }
    // 「跟随网页翻译」不是真实服务，但 popup 风格里每行都有图标 ⇒ 调用方
    // 用 `data-service-icon` 指定要借用的服务 id（见
    // `options/index.ts` 的 `fillSceneServiceSelect()`）。
    const iconServiceId = option.dataset.serviceIcon
    if (iconServiceId) item.icon = renderServiceIconHtml(iconServiceId)
    else if (!INHERIT_VALUES.has(value)) item.icon = renderServiceIconHtml(value)
    // 列表写「{服务名} （跟随网页翻译）」、触发器只写服务名（原版 `tn()` 的
    // `selectedLabel`，真机 dump：trigger=「免费翻译服务」、
    // 列表首项=「免费翻译服务 （跟随网页翻译）」）。
    const triggerLabel = option.dataset.triggerLabel
    if (triggerLabel) item.triggerLabel = triggerLabel
    if (group) item.group = group
    return item
  })
  return items
}

/**
 * 把原生「翻译服务」下拉包装成 popup 风格的自绘下拉。
 *
 * 幂等：重复调用只刷新 items（服务列表是异步填充的）。
 * 原生 `<select>` 保留在文档里（`options.js` 按 id 读写）但隐藏。
 */
export function enhanceServiceSelect(
  select: HTMLSelectElement,
  ariaLabel: string,
): SettingsSelectHandle | null {
  /**
   * 选项 = 原生选项 + 「自定义 → 更多翻译服务」导航项。
   *
   * 原版 `bu()` 给页内「翻译服务」卡追加该项（`options_v2/entry.js:126170-126176`）；
   * 本项目的用户要求「所有涉及下拉选择翻译服务的地方」都与 popup 一致
   * ⇒ 三处（悬停 / 划词 / 场景分配）都追加。
   */
  const buildItems = (): SettingsSelectItem[] => {
    const items = serviceSelectItems(select)
    // 在「翻译服务」配置页内不重复追加跳回本页的导航项（见 isOnServicesSection）。
    if (isOnServicesSection()) return items
    // 与 popup 一致：末尾追加「自定义」组 + 「更多翻译服务」导航项
    // （原版 `aoe()` 的 `b.id === "custom" && A.push({ value:"more", img:Qa("more") })`）。
    items.push({
      value: MORE_SERVICES_VALUE,
      label: t(MORE_SERVICES_KEY),
      icon: renderMoreServicesIcon(),
      group: t(CUSTOM_GROUP_KEY),
      synthetic: true,
    })
    return items
  }
  const clearOptionText = (): void => {
    for (const option of Array.from(select.options)) {
      option.textContent = ''
      option.removeAttribute('data-i18n')
    }
  }
  const existing = handles.get(select)
  if (existing) {
    // 设置页会重建行（现代布局二跑/三跑），原生 `<select>` 被搬进新行、
    // 自绘下拉留在被丢弃的旧行里 ⇒ 掉出文档。此时把它移回 select 前面，
    // 避免「选项刷新了但看不见下拉」。
    if (!existing.element.isConnected) select.parentElement?.insertBefore(existing.element, select)
    existing.setItems(buildItems())
    clearOptionText()
    return existing
  }
  const handle = createSettingsSelect(
    {
      variant: 'compact',
      ariaLabel,
      items: buildItems(),
      value: select.value,
      // 「更多翻译服务」是**导航项**：选中它不改当前服务，只跳转
      // （原版 `onSelect` 的 `if (z === "more") { location.hash = "#services"; return }`）。
      isNavigationItem: (value) => value === MORE_SERVICES_VALUE,
      onChange: (value) => {
        if (value === MORE_SERVICES_VALUE) {
          location.hash = '#services'
          return
        }
        // 组件已把值写回原生 select（hiddenSelect 同步）⇒ 这里只派发 change，
        // 让 `options.js` 既有的保存逻辑照常触发。
        select.dispatchEvent(new Event('change', { bubbles: true }))
      },
    },
    select,
  )
  select.hidden = true
  select.setAttribute('aria-hidden', 'true')
  select.style.display = 'none'
  select.dataset.settingsSelectCarrier = '1'
  select.parentElement?.insertBefore(handle.element, select)
  clearOptionText()
  handles.set(select, handle)
  return handle
}
