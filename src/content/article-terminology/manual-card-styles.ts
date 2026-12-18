/** 原版文章术语手动选区卡片样式（`content_main.js` 的 `CEe` 样式文本，v1.36.5）。 */
export const MANUAL_TERM_CARD_CSS = `
.imt-article-terminology-hover-card {
  position: fixed;
  z-index: 2147483647;
  width: 350px;
  max-width: min(350px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  padding: 16px 20px;
  border: 0;
  border-radius: 16px;
  background: #fff;
  color: #222;
  font-family: "Noto Sans SC", system-ui, sans-serif;
  box-shadow: 0 10px 16px rgba(0, 0, 0, 0.08);
}
.imt-article-terminology-hover-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.imt-article-terminology-hover-card__icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: #838383;
  cursor: pointer;
}
.imt-article-terminology-hover-card__icon-button:focus-visible {
  outline: 2px solid color-mix(in srgb, #ea4c89 36%, transparent);
  outline-offset: 2px;
  border-radius: 6px;
}
.imt-article-terminology-hover-card__icon-button[aria-expanded="true"] {
  border-radius: 4px;
  background: #f3f5f6;
}
.imt-article-terminology-hover-card__brand-badge {
  display: block;
  flex: none;
  width: 22px;
  height: 22px;
  object-fit: contain;
}
.imt-article-terminology-hover-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.imt-article-terminology-hover-card__group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.imt-article-terminology-hover-card__label {
  color: #666;
  font-size: 12px;
  line-height: 18px;
}
.imt-article-terminology-hover-card__value-box {
  min-width: 0;
  padding: 6px 12px;
  border-radius: 8px;
  background: #fafbfc;
}
.imt-article-terminology-hover-card__value {
  min-height: 24px;
  color: #222;
  font-size: 16px;
  line-height: 24px;
  word-break: break-word;
}
.imt-article-terminology-hover-card__input {
  appearance: none !important;
  -webkit-appearance: none !important;
  width: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  outline: none !important;
  box-sizing: border-box !important;
  color: #222 !important;
  font: inherit !important;
  font-family: inherit !important;
  font-size: 16px !important;
  font-weight: 500 !important;
  line-height: 24px !important;
  letter-spacing: normal !important;
  text-align: left !important;
  text-indent: 0 !important;
  text-shadow: none !important;
  text-transform: none !important;
  caret-color: #222 !important;
}
.imt-article-terminology-hover-card__input::placeholder {
  color: #b3b3b3;
}
.imt-article-terminology-hover-card__group--target .imt-article-terminology-hover-card__value {
  font-weight: 500;
}
.imt-article-terminology-hover-card__group--target .imt-article-terminology-hover-card__value-box {
  border: 1px solid #ecf0f7;
}
.imt-article-terminology-hover-card__footer {
  min-height: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.imt-article-terminology-hover-card__footer-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}
.imt-article-terminology-hover-card__action {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 0;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #838383;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.imt-article-terminology-hover-card__footer > .imt-article-terminology-hover-card__action,
.imt-article-terminology-hover-card__footer-actions > .imt-article-terminology-hover-card__action {
  appearance: none !important;
  -webkit-appearance: none !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
}
.imt-article-terminology-hover-card__action:focus-visible {
  outline: 2px solid color-mix(in srgb, #ea4c89 36%, transparent);
  outline-offset: 2px;
  border-radius: 6px;
}
.imt-article-terminology-hover-card__action:disabled {
  cursor: default;
  opacity: 0.72;
}
.imt-article-terminology-hover-card__action-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.imt-article-terminology-hover-card__action--icon-trailing {
  flex-direction: row-reverse;
}
.imt-article-terminology-hover-card__close {
  width: 28px;
  height: 28px;
}
.imt-article-terminology-hover-card__saved-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: #7a7a7a;
  font-size: 12px;
  line-height: 18px;
}
.imt-article-terminology-hover-card__saved-status-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.imt-article-terminology-hover-card__saved-status-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: #22c55e;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}
.imt-article-terminology-hover-card__saved-status-icon[src] {
  width: 16px;
  height: 16px;
  object-fit: contain;
}
.imt-article-terminology-saved-notice {
  position: absolute;
  z-index: 1;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: auto;
  min-width: 0;
  box-sizing: border-box;
  margin: 0;
  padding: 8px 16px;
  border-radius: 16px;
  background: #fff;
  box-shadow:
    0 -4px 16px rgba(0, 0, 0, 0.16),
    0 4px 16px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}
.imt-article-terminology-action--busy > .imt-article-terminology-hover-card__icon {
  width: 16px;
  height: 16px;
  box-sizing: border-box;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: imt-article-terminology-inline-spin 700ms linear infinite;
}
.imt-article-terminology-action--busy {
  gap: 6px;
}
.imt-article-terminology-action--busy > .imt-article-terminology-hover-card__icon > * {
  display: none;
}
.imt-article-terminology-hover-card__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.imt-article-terminology-hover-card__icon--file {
  width: 24px;
  height: 24px;
}
.imt-article-terminology-hover-card__icon--file svg {
  width: 18px;
  height: 18px;
}
.imt-article-terminology-hover-card__icon--chevron {
  width: 20px;
  height: 20px;
}
.imt-article-terminology-hover-card__icon--chevron img {
  width: 9px;
  height: 5px;
}
.imt-article-terminology-hover-card__icon--chevron-right img {
  transform: rotate(-90deg);
}
.imt-article-terminology-hover-card__icon--more-settings {
  width: 22px;
  height: 22px;
}
.imt-article-terminology-hover-card__icon--prohibit {
  width: 18px;
  height: 18px;
}
.imt-article-terminology-hover-card__icon svg {
  fill: currentColor;
}
.imt-article-terminology-hover-card__settings {
  position: fixed;
  z-index: 2147483647;
  width: min(222px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 12px 8px;
  border-radius: 12px;
  background: #fff;
  color: #222;
  font-family: "Noto Sans SC", system-ui, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 21px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.12);
}
.imt-article-terminology-hover-card__setting-row {
  appearance: none;
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.imt-article-terminology-hover-card__setting-row:hover {
  background: #f6f7f8;
}
.imt-article-terminology-hover-card__setting-row:focus-visible {
  outline: 2px solid color-mix(in srgb, #ea4c89 36%, transparent);
  outline-offset: -2px;
}
.imt-article-terminology-hover-card__setting-row:disabled {
  cursor: wait;
  opacity: 0.7;
}
.imt-article-terminology-hover-card__setting-label {
  font-size: 14px;
  font-weight: 400;
  line-height: 21px;
}
.imt-article-terminology-hover-card__setting-submenu {
  position: fixed;
  z-index: 2147483647;
  width: min(200px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 12px 8px;
  border-radius: 12px;
  background: #fff;
  color: #222;
  font-family: "Noto Sans SC", system-ui, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 21px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.12);
}
.imt-article-terminology-hover-card__setting-submenu[hidden] {
  display: none;
}
.imt-article-terminology-hover-card__settings-hint {
  padding: 8px 10px 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 21px;
  color: #777;
}
.imt-article-terminology-hover-card__setting-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e9e9e9;
}
.imt-article-terminology-hover-card__settings-link {
  appearance: none;
  -webkit-appearance: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #ea4c89;
  cursor: pointer;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.imt-article-terminology-hover-card__settings-link:focus-visible {
  outline: 2px solid color-mix(in srgb, #ea4c89 36%, transparent);
  outline-offset: 2px;
  border-radius: 2px;
}
.imt-article-terminology-hover-card__switch {
  position: relative;
  flex: none;
  width: 34px;
  height: 20px;
  border-radius: 999px;
  background: #c8c8c8;
  transition: background-color 0.16s ease;
}
.imt-article-terminology-hover-card__switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
  transition: transform 0.16s ease;
}
.imt-article-terminology-hover-card__switch[data-checked="1"] {
  background: #ea4c89;
}
.imt-article-terminology-hover-card__switch[data-checked="1"]::after {
  transform: translateX(14px);
}
.imt-article-terminology-hover-card__glossary-picker {
  position: fixed;
  z-index: 2147483647;
  width: min(232px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-sizing: border-box;
  padding: 12px;
  border-radius: 12px;
  background: #fff;
  color: #222;
  font-family: inherit;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
}
.imt-article-terminology-hover-card__search-box {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 31px;
  box-sizing: border-box;
  padding: 5px 8px;
  border: 1px solid #edf1f6;
  border-radius: 8px;
  background: #fafbfc;
}
.imt-article-terminology-hover-card__search-icon {
  flex: none;
  width: 20px;
  height: 20px;
}
.imt-article-terminology-hover-card__search-input {
  appearance: none !important;
  -webkit-appearance: none !important;
  width: 100% !important;
  min-width: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  outline: none !important;
  color: #222 !important;
  font: inherit !important;
  font-size: 14px !important;
  line-height: 20px !important;
}
.imt-article-terminology-hover-card__search-input::placeholder {
  color: #b3b3b3;
}
.imt-article-terminology-hover-card__glossary-list {
  display: flex;
  flex-direction: column;
  max-height: 192px;
  overflow-y: auto;
}
.imt-article-terminology-hover-card__glossary-option,
.imt-article-terminology-hover-card__glossary-create {
  min-height: 31px;
  box-sizing: border-box;
  align-items: center;
  justify-content: flex-start;
  padding: 5px 2px;
  color: #222;
  font-size: 14px;
  line-height: 20px;
}
.imt-article-terminology-hover-card__glossary-option {
  display: block;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.imt-article-terminology-hover-card__glossary-option:hover,
.imt-article-terminology-hover-card__glossary-option[aria-selected="true"],
.imt-article-terminology-hover-card__glossary-option:focus-visible,
.imt-article-terminology-hover-card__glossary-create:hover {
  color: #ea4c89;
}
.imt-article-terminology-hover-card__glossary-create-input {
  appearance: none !important;
  -webkit-appearance: none !important;
  flex: 1 1 auto !important;
  width: auto !important;
  min-width: 0 !important;
  min-height: 31px !important;
  box-sizing: border-box !important;
  margin: 0 !important;
  padding: 5px 8px !important;
  border: 1px solid #ea4c89 !important;
  border-radius: 8px !important;
  background: #fff !important;
  box-shadow: none !important;
  outline: none !important;
  color: #222 !important;
  font: inherit !important;
  font-size: 14px !important;
  line-height: 20px !important;
}
.imt-article-terminology-hover-card__glossary-create-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
  width: 100%;
}
.imt-article-terminology-hover-card__glossary-create-row[hidden] {
  display: none;
}
.imt-article-terminology-hover-card__glossary-create-submit {
  flex: 0 0 auto;
  min-width: 56px;
  min-height: 31px;
  box-sizing: border-box;
  padding: 5px 12px;
  border: 0;
  border-radius: 8px;
  background: #ea4c89;
  color: #fff;
  cursor: pointer;
  font-size: 14px;
  line-height: 20px;
  text-align: center;
  white-space: nowrap;
}
.imt-article-terminology-hover-card__glossary-create-submit:hover,
.imt-article-terminology-hover-card__glossary-create-submit:focus-visible {
  background: #df3f7d;
}
.imt-article-terminology-hover-card__glossary-create-submit:disabled {
  background: #f3b0ca;
  cursor: not-allowed;
}
.imt-article-terminology-hover-card__glossary-create-input::placeholder {
  color: #b3b3b3;
}
.imt-article-terminology-hover-card__glossary-empty {
  color: #9aa1af;
  font-size: 12px;
  line-height: 18px;
}
.imt-article-terminology-hover-card__glossary-picker[data-busy="1"] .imt-article-terminology-hover-card__glossary-option,
.imt-article-terminology-hover-card__glossary-picker[data-busy="1"] .imt-article-terminology-hover-card__glossary-create,
.imt-article-terminology-hover-card__glossary-picker[data-busy="1"] .imt-article-terminology-hover-card__glossary-create-input,
.imt-article-terminology-hover-card__glossary-picker[data-busy="1"] .imt-article-terminology-hover-card__glossary-create-submit {
  opacity: 0.6;
}
.imt-article-terminology-manual-card__error {
  min-height: 18px;
  color: #d14343;
  font-size: 12px;
  line-height: 18px;
}
.imt-article-terminology-manual-card__error:empty {
  display: none;
}
.imt-article-terminology-manual-card__group--current .imt-article-terminology-hover-card__value {
  font-weight: 500;
}
.imt-article-terminology-manual-card__group--correct .imt-article-terminology-hover-card__value-box {
  border: 1px solid #ecf0f7;
}
.imt-article-terminology-manual-card__close .imt-article-terminology-hover-card__icon {
  width: 24px;
  height: 24px;
}
.imt-article-terminology-manual-card__save:not([data-saved]) {
  gap: 0;
  padding: 8px 16px;
  border-radius: 8px;
  background: #ea4c89;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  line-height: 21px;
}
.imt-article-terminology-manual-card__primary-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.imt-article-terminology-manual-card__save:not([data-saved]) .imt-article-terminology-hover-card__icon {
  width: 24px;
  height: 24px;
}
.imt-article-terminology-manual-card__save:not([data-saved]) .imt-article-terminology-hover-card__icon img {
  width: 18px;
  height: 18px;
}
.imt-article-terminology-manual-card__info {
  position: relative;
  flex: none;
  width: 16px;
  height: 16px;
}
.imt-article-terminology-manual-card__info > img {
  width: 16px;
  height: 16px;
}
.imt-article-terminology-manual-card__tooltip {
  position: absolute;
  z-index: 1;
  left: 50%;
  bottom: calc(100% + 7px);
  width: 182px;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  font-family: "Noto Sans SC", system-ui, sans-serif;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  white-space: normal;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transform: translateX(-50%) translateY(2px);
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
}
.imt-article-terminology-manual-card__tooltip::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  border: 6px solid transparent;
  border-top-color: rgba(0, 0, 0, 0.8);
  transform: translateX(-50%);
}
.imt-article-terminology-manual-card__info:hover .imt-article-terminology-manual-card__tooltip,
.imt-article-terminology-manual-card__info:focus-visible .imt-article-terminology-manual-card__tooltip {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
}
.imt-article-terminology-manual-card__details {
  gap: 0;
}
.imt-article-terminology-manual-card__details .imt-article-terminology-hover-card__icon {
  width: 20px;
  height: 20px;
}
.imt-article-terminology-hover-card__group--source[data-resolving="1"] .imt-article-terminology-hover-card__value-box {
  position: relative;
}
.imt-article-terminology-hover-card__group--source[data-resolving="1"] .imt-article-terminology-hover-card__input {
  padding-right: 28px !important;
}
.imt-article-terminology-hover-card__group--source[data-resolving="1"] .imt-article-terminology-hover-card__value-box::after {
  content: "";
  position: absolute;
  top: 50%;
  right: 10px;
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 1.5px solid #e5e7eb;
  border-top-color: #ea4c89;
  border-radius: 50%;
  transform: translateY(-50%);
  animation: imt-article-terminology-spin 700ms linear infinite;
  pointer-events: none;
}
@keyframes imt-article-terminology-spin {
  to {
    transform: translateY(-50%) rotate(360deg);
  }
}
@keyframes imt-article-terminology-inline-spin {
  to {
    transform: rotate(360deg);
  }
}
`
