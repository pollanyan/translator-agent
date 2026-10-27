let t4;
export { t4 };
let __wakaru_D8_initialized = false;
export function D8() {
    if (__wakaru_D8_initialized) {
        return;
    }
    __wakaru_D8_initialized = true;
    t4 = {
        manifest_version: 3,
        name: "__MSG_brandName__",
        description: "__MSG_brandDescription__",
        version: "1.33.3",
        default_locale: "en",
        background: {
            service_worker: "background.js"
        },
        web_accessible_resources: [
            "styles/inject.css",
            "pdf/index.html",
            "video-subtitle/inject.js",
            "image/inject.js",
            "tesseract/worker.min.js",
            "tesseract/tesseract-core-simd-lstm.wasm.js",
            "browser-bridge/inject.js",
            "side-panel.html",
            "default_config.json",
            "default_config.content.json",
            "content_main.js",
            "locales.json"
        ],
        content_security_policy: {
            extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"
        },
        content_scripts: [
            {
                matches: [
                    "<all_urls>",
                    "file:///*",
                    "*://*/*"
                ],
                js: [
                    "content_guard.js"
                ],
                run_at: "document_start",
                all_frames: true,
                match_about_blank: true,
                match_origin_as_fallback: true
            }
        ],
        commands: {
            toggleTranslatePage: {
                suggested_key: {
                    default: "Alt+A"
                },
                description: "__MSG_toggleTranslatePageOfficialPage__"
            },
            toggleTranslateTheWholePage: {
                suggested_key: {
                    default: "Alt+W"
                },
                description: "__MSG_legacyShortcut_toggleTranslateTheWholePage__"
            },
            translateInputBox: {
                suggested_key: {
                    default: "Alt+I"
                },
                description: "__MSG_legacyShortcut_translateInputBox__"
            },
            toggleSidePanel: {
                suggested_key: {
                    default: "Alt+S"
                },
                description: "__MSG_toggleSidePanel__"
            },
            toggleOnlyTransation: {
                description: "__MSG_legacyShortcut_toggleOnlyTransation__"
            },
            toggleTranslateToThePageEndImmediately: {
                description: "__MSG_legacyShortcut_toggleTranslateToThePageEndImmediately__"
            },
            toggleTranslateTheMainPage: {
                description: "__MSG_legacyShortcut_toggleTranslateTheMainPage__"
            },
            toggleTranslationMask: {
                description: "__MSG_legacyShortcut_toggleTranslationMask__"
            },
            toggleMouseHoverTranslateDirectly: {
                description: "__MSG_legacyShortcut_toggleMouseHoverTranslateDirectly__"
            },
            translateWithOpenAI: {
                description: "__MSG_legacyShortcut_translateWithOpenAI__"
            },
            translateWithDeepL: {
                description: "__MSG_legacyShortcut_translateWithDeepL__"
            },
            translateWithGoogle: {
                description: "__MSG_legacyShortcut_translateWithGoogle__"
            },
            translateWithTransmart: {
                description: "__MSG_legacyShortcut_translateWithTransmart__"
            },
            translateWithGemini: {
                description: "__MSG_legacyShortcut_translateWithGemini__"
            },
            translateWithBing: {
                description: "__MSG_legacyShortcut_translateWithBing__"
            },
            translateWithClaude: {
                description: "__MSG_legacyShortcut_translateWithClaude__"
            },
            openAiWritingModal: {
                description: "__MSG_legacyShortcut_openAiWritingModal__"
            },
            translateWithCustom1: {
                description: "__MSG_legacyShortcut_translateWithCustom1__"
            },
            translateWithCustom2: {
                description: "__MSG_legacyShortcut_translateWithCustom2__"
            },
            translateWithCustom3: {
                description: "__MSG_legacyShortcut_translateWithCustom3__"
            },
            toggleVideoSubtitlePreTranslation: {
                description: "__MSG_legacyShortcut_toggleVideoSubtitlePreTranslation__"
            }
        },
        options_page: "options.html",
        options_ui: {
            page: "options.html",
            open_in_tab: true,
            browser_style: false
        },
        permissions: [
            "storage",
            "activeTab",
            "contextMenus",
            "webRequest",
            "webRequestBlocking",
            "declarativeNetRequestWithHostAccess",
            "declarativeNetRequestFeedback",
            "declarativeNetRequest",
            "offscreen",
            "sidePanel"
        ],
        host_permissions: [
            "<all_urls>"
        ],
        declarative_net_request: {
            rule_resources: [
                {
                    id: "ruleset_1",
                    enabled: true,
                    path: "request_modifier_rule.json"
                }
            ]
        },
        action: {
            default_popup: "popup.html",
            default_icon: {
                32: "icons/32.png",
                48: "icons/48.png",
                64: "icons/64.png",
                128: "icons/128.png",
                256: "icons/256.png"
            }
        },
        browser_action: {
            default_icon: "icons/32.png",
            default_popup: "popup.html",
            theme_icons: [
                {
                    dark: "icons/32.png",
                    light: "icons/dark-32.png",
                    size: 32
                },
                {
                    dark: "icons/48.png",
                    light: "icons/dark-48.png",
                    size: 48
                },
                {
                    dark: "icons/64.png",
                    light: "icons/dark-64.png",
                    size: 64
                },
                {
                    dark: "icons/128.png",
                    light: "icons/dark-128.png",
                    size: 128
                },
                {
                    dark: "icons/256.png",
                    light: "icons/dark-256.png",
                    size: 256
                }
            ]
        },
        icons: {
            32: "icons/32.png",
            48: "icons/48.png",
            64: "icons/64.png",
            128: "icons/128.png",
            256: "icons/256.png"
        },
        browser_specific_settings: {
            gecko: {
                id: "{5efceaa7-f3a2-4e59-a54b-85319448e305}",
                strict_min_version: "63.0"
            },
            gecko_android: {
                strict_min_version: "113.0"
            }
        },
        key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA7JPn78UfqI3xIIOPPLPS74UTzLfJL1gQM8hlk/deKWvFP/WqUBnPJPdhQeF45sFpI1OjO70nFqdATT4/RwYAiZK7G/E6m27MDVnhHjszfzReOuoAEn9J3RnE2xEx5pFhRFcelhnwTTLrrn90aaPcaMtNsgXtZA1Ggz/SnX9I4ZygqpJYjx3Ql2t6SyNK222oRQiKMT93Rrjgyc8RFA7FKXsWglG0TvseRjbmG5Jk5gDx+2/YTcWGqCDotQnWnkPj/dBO23UAX7IpyJK3FGYdkvWFih6OVClHIIWY8mfCjjwSGbXNQNesaa9F2hrzBZ5MRTj4m7yj76mGxuPHPIE8mwIDAQAB"
    };
}
