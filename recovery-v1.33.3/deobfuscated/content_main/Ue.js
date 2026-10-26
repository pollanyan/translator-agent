import { T } from "./T.js";
import { mt } from "./mt.js";
import { Fn, ut } from "./ut.js";
import { Et, ve } from "./ve.js";
function un() {
    if (Fn.IMMERSIVE_TRANSLATE_SAFARI === "1") {
        return true;
    }
    if (typeof globalThis.immersiveTranslateBrowserAPI !== "undefined" && globalThis.immersiveTranslateBrowserAPI.runtime && globalThis.immersiveTranslateBrowserAPI.runtime.getManifest) {
        let t = globalThis.immersiveTranslateBrowserAPI.runtime.getManifest();
        return !!(t && t._isSafari);
    } else {
        return false;
    }
}
function oH() {
    return true;
}
function Fi() {
    if (Et()) {
        return "immersivetranslate.cn";
    }
    return "immersivetranslate.com";
}
let K6e;
let aH;
let G1;
let Z6e;
let M8;
let sH;
let Tr;
let G;
let lH;
export { Fi, G, G1, K6e, M8, Tr, Z6e, aH, lH, oH, sH, un };
let __wakaru_Ue_initialized = false;
export function Ue() {
    if (__wakaru_Ue_initialized) {
        return;
    }
    __wakaru_Ue_initialized = true;
    T();
    ut();
    ve();
    mt();
    K6e = [
        "test-lang-detect",
        "test-analytics",
        "test-config",
        "test-api2",
        "test-aigw1",
        "test-ai",
        "api2",
        "aigw1",
        "analytics",
        "config",
        "ai",
        "lang-detect"
    ];
    aH = [
        "immersivetranslate.com",
        "immersivetranslate.cn",
        "imtintl.com"
    ];
    G1 = [
        "root",
        "api2",
        "aigw1",
        "ai",
        "app",
        "browser",
        "dash",
        "config",
        "onboarding",
        "assets",
        "analytics",
        "lang-detect",
        "s",
        "worker"
    ];
    Z6e = {
        root: "ROOT_HOST_NAME",
        api2: "API2_HOST_NAME",
        aigw1: "AIGW1_HOST_NAME",
        ai: "AI_HOST_NAME",
        app: "APP_HOST_NAME",
        browser: "BROWSER_HOST_NAME",
        dash: "DASH_HOST_NAME",
        config: "CONFIG_HOST_NAME",
        onboarding: "ONBOARDING_HOST_NAME",
        assets: "ASSETS_HOST_NAME",
        analytics: "ANALYTICS_HOST_NAME",
        "lang-detect": "LANG_DETECT_HOST_NAME",
        s: "S_HOST_NAME",
        worker: "WORKER_HOST_NAME"
    };
    M8 = class {
        isProd = false;
        coreHostStates = new Map;
        environmentOverride = null;
        cache = new Map;
        cacheVersion = 0;
        envVariables = new Map;
        constructor(){
            this.isProd = oH();
            this.updateEnv();
        }
        updateHostName(t) {
            this.updateCoreHostName(t, {
                reason: "region"
            });
        }
        updateStaticHostName(t) {
            this.updateCoreHostName(t, {
                reason: "static_probe",
                subdomains: [
                    "s"
                ]
            });
        }
        updateCoreHostName(t, n) {
            let hostName = this.normalizeHostName(t);
            if (!hostName) {
                return;
            }
            let i = n.subdomains?.length ? [
                ...new Set(n.subdomains)
            ] : [
                ...G1
            ];
            let o = false;
            i.forEach((a)=>{
                if (!this.isCoreUrlSubdomain(a)) {
                    return;
                }
                let s = this.getCoreHostState(a);
                if (!(!n.force && !this.canReplaceCoreHost(s.reason, n.reason) || s.hostName === hostName && s.reason === n.reason)) {
                    this.coreHostStates.set(a, {
                        hostName,
                        reason: n.reason
                    });
                    o = true;
                }
            });
            if (o) {
                this.updateEnvironmentVariables();
                this.invalidateCache();
            }
        }
        updateEnv() {
            this.updateCoreHostName(Fi(), {
                reason: Et() ? "mainland" : "region"
            });
            this.updateEnvironmentVariables();
        }
        updateIsProd(t) {
            if (this.isProd !== t) {
                this.isProd = t;
                this.updateEnvironmentVariables();
                this.invalidateCache();
            }
        }
        resetIsProdToDefault() {
            this.updateIsProd(oH());
        }
        setEnvironmentOverride(t) {
            if (this.environmentOverride !== t) {
                this.environmentOverride = t;
                this.updateEnvironmentVariables();
                this.invalidateCache();
            }
        }
        isTestEnvironmentForced() {
            return this.environmentOverride === "test";
        }
        getEffectiveIsProd() {
            if (this.environmentOverride === "prod") {
                return true;
            }
            if (this.environmentOverride === "test") {
                return false;
            }
            return this.isProd;
        }
        getEffectiveCoreHostName(t) {
            if (this.isTestEnvironmentForced()) {
                return Fi();
            }
            return this.getCoreHostName(t);
        }
        updateEnvironmentVariables() {
            for (let r of G1){
                this.envVariables.set(Z6e[r], this.getEffectiveCoreHostName(r));
            }
            let t = this.getEffectiveIsProd();
            let n = this.getEffectiveCoreHostName("root");
            this.envVariables.set("HOST_NAME", n);
            this.envVariables.set("env", t ? "" : "test-");
            this.envVariables.set("OFFICIAL_URL", t ? `https://${n}` : `https://test.${n}`);
        }
        getCoreHostState(t) {
            return this.coreHostStates.get(t) || {
                hostName: Fi(),
                reason: "default"
            };
        }
        getCoreHostName(t) {
            return this.getCoreHostState(t).hostName;
        }
        getCoreHostStates() {
            return G1.reduce((acc, item)=>{
                acc[item] = this.getCoreHostState(item);
                return acc;
            }, {});
        }
        normalizeHostName(t) {
            return t.trim().toLowerCase();
        }
        isCoreUrlSubdomain(t) {
            return G1.includes(t);
        }
        canReplaceCoreHost(t, n) {
            return !(t === "acceleration" && (n === "default" || n === "region") || t === "acceleration" && n === "mainland");
        }
        resolveURL(t) {
            let n = this.getCacheKey(t);
            let r = this.cache.get(n);
            if (r && this.isCacheValid(r)) {
                return r.value;
            }
            let i = this.resolvePlaceholders(t);
            this.cache.set(n, {
                value: i,
                timestamp: Date.now(),
                cacheVersion: this.cacheVersion,
                dependencies: this.extractDependencies(t)
            });
            return i;
        }
        resolvePlaceholders(t) {
            let n = new Set;
            let r = this.resolveRecursive(t, n);
            return this.applyUrlEncoding(r);
        }
        applyUrlEncoding(t) {
            let n = /([?&](?:url|return_url|redirect_url|callback_url)=)([^&]*?)(?=&|$)/g;
            let r = [];
            let i;
            while((i = n.exec(t)) !== null){
                r.push({
                    full: i[0],
                    prefix: i[1],
                    value: i[2],
                    index: r.length
                });
            }
            if (r.length === 0) {
                return t;
            }
            let o = t;
            for(let a = 0; a < r.length; a++){
                o = o.replace(r[a].full, `__URL_PARAM_PLACEHOLDER_${a}__`);
            }
            for(let a = 0; a < r.length; a++){
                let s = this.encodeUrlParamValue(r[a].value);
                o = o.replace(`__URL_PARAM_PLACEHOLDER_${a}__`, r[a].prefix + s);
            }
            return o;
        }
        encodeUrlParamValue(t) {
            let n = t.indexOf("#");
            if (n === -1) {
                return encodeURIComponent(t);
            }
            {
                let r = t.substring(0, n);
                let i = t.substring(n);
                return encodeURIComponent(r) + i;
            }
        }
        resolveRecursive(t, n) {
            let r = /\{\{([^}]+)\}\}/g;
            let i = t;
            let o = true;
            let a = 10;
            while(o && a > 0){
                o = false;
                a--;
                i = i.replace(r, (s, l)=>{
                    if (n.has(l)) {
                        throw new Error(`Circular dependency detected: ${l}`);
                    }
                    let u = this.resolveSinglePlaceholder(l, n);
                    if (u !== s) {
                        o = true;
                    }
                    return u;
                });
            }
            return i;
        }
        resolveSinglePlaceholder(t, n) {
            if (n.has(t)) {
                throw new Error(`Circular dependency detected: ${t}`);
            }
            n.add(t);
            try {
                let r = this.envVariables.get(t);
                if (r !== undefined) {
                    return this.resolveRecursive(r, n);
                }
                let i = sH[t];
                if (typeof i === "function") {
                    i = i();
                }
                if (i) {
                    if (i === `{{${t}}}`) {
                        return this.envVariables.get(t) || `{{${t}}}`;
                    }
                    return this.resolveRecursive(i, n);
                }
                return `{{${t}}}`;
            } finally{
                n.delete(t);
            }
        }
        getCacheKey(t) {
            let n = G1.map((r)=>{
                let i = this.getCoreHostState(r);
                return `${r}:${i.hostName}:${i.reason}:${this.getEffectiveCoreHostName(r)}`;
            }).join("|");
            return [
                t,
                n,
                this.getEffectiveIsProd(),
                this.environmentOverride || ""
            ].join("_");
        }
        isCacheValid(t) {
            let r = Date.now() - t.timestamp > 300000;
            let i = t.cacheVersion === this.cacheVersion;
            return !r && i;
        }
        extractDependencies(t) {
            let n = new Set;
            let r = /\{\{([^}]+)\}\}/g;
            let i;
            while((i = r.exec(t)) !== null){
                n.add(i[1]);
            }
            return n;
        }
        invalidateCache() {
            this.cacheVersion++;
            for (let [t, n] of this.cache.entries()){
                if (!this.isCacheValid(n)) {
                    this.cache.delete(t);
                }
            }
        }
        clearCache() {
            this.cache.clear();
            this.cacheVersion++;
        }
        getCacheStats() {
            return {
                size: this.cache.size,
                version: this.cacheVersion
            };
        }
        getEnvVariables() {
            return this.envVariables;
        }
    };
    sH = {
        HOST_NAME: "{{HOST_NAME}}",
        S_HOST_NAME: "{{S_HOST_NAME}}",
        BASE_SITE: "https://{{HOST_NAME}}/",
        BASE_API: "https://{{env}}api2.{{API2_HOST_NAME}}/",
        BASE_AIGW1_URL: "https://{{env}}aigw1.{{AIGW1_HOST_NAME}}/",
        BASE_LANG_DETECT_URL: "https://{{env}}lang-detect.{{LANG_DETECT_HOST_NAME}}/",
        BASE_AI_URL: "https://{{env}}ai.{{AI_HOST_NAME}}/",
        APP_BASE_URL: "https://{{env}}app.{{APP_HOST_NAME}}/",
        BROWSER_BASE_URL: "https://{{env}}browser.{{BROWSER_HOST_NAME}}/",
        DASH_BASE_URL: "https://{{env}}dash.{{DASH_HOST_NAME}}/",
        CONFIG_BASE_URL: "https://{{env}}config.{{CONFIG_HOST_NAME}}/",
        GITHUB_BASE: "https://github.com/immersive-translate/immersive-translate/",
        REDIRECT_URL: "{{DASH_BASE_URL}}auth-done/",
        SHARE_DRAFT_URL: "https://{{env}}{{HOST_NAME}}/preview",
        GUIDE_BASE: "https://{{env}}onboarding.{{ONBOARDING_HOST_NAME}}/",
        BASE_ASSETS_URL: "https://assets.{{ASSETS_HOST_NAME}}/",
        ASSETS_BASE_URL: "https://s.{{S_HOST_NAME}}/static/extension/",
        BASE_OSS_URL: "https://s.{{S_HOST_NAME}}/assets/r2-uploads/",
        OPTIONS_URL: "{{DASH_BASE_URL}}",
        DASH_SETTING_PROD_URL: "{{DASH_BASE_URL}}#general",
        APP_TEXT_URL: "https://{{env}}app.{{APP_HOST_NAME}}/text/",
        APP_IMAGE_URL: "https://{{env}}app.{{APP_HOST_NAME}}/image/",
        APP_VIDEO_URL: "https://{{env}}app.{{APP_HOST_NAME}}/video/",
        WEBAPP_TEXT_URL: "{{OFFICIAL_URL}}/translate/",
        WEBAPP_DOCUMENT_URL: "{{OFFICIAL_URL}}/document/",
        WEBAPP_DOCUMENT_HELP_URL: "{{OFFICIAL_URL}}/document/help/",
        WEBAPP_IMAGE_URL: "{{OFFICIAL_URL}}/image/",
        WEBAPP_IMAGE_HELP_URL: "{{OFFICIAL_URL}}/image/help/",
        WEBAPP_VIDEO_URL: "{{OFFICIAL_URL}}/video/",
        WEBAPP_VIDEO_HELP_URL: "{{OFFICIAL_URL}}/video/help/",
        WEBAPP_TUTORIAL_URL: "{{OFFICIAL_URL}}/docs/usage/",
        WEBAPP_LEARN_URL: "{{OFFICIAL_URL}}/learn/",
        USER_LOGIN_URL: "{{OFFICIAL_URL}}/accounts/login?from=plugin",
        USER_PROFILE_URL: "{{OFFICIAL_URL}}/profile/",
        AUTH_PRICING_URL: ()=>{
            if (un()) {
                return "{{OFFICIAL_URL}}/accounts/safari-iap";
            }
            return "{{OFFICIAL_URL}}/auth/pricing/";
        },
        PRICING_URL: ()=>{
            if (un()) {
                return "{{OFFICIAL_URL}}/accounts/safari-iap";
            }
            return "{{OFFICIAL_URL}}/pricing/";
        },
        USER_LOGIN_URL_WITH_RETURN_DASH: "{{OFFICIAL_URL}}/accounts/login?from=plugin&return_url={{DASH_BASE_URL}}#general",
        USER_LOGIN_URL_FROM_ERROR: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=error_modal",
        USER_LOGIN_URL_FROM_PRO_SERVICE_TRIAL_ERROR: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=error_modal_pro_service_trial",
        USER_LOGIN_URL_FROM_POWER_USER_LONG_READING: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=power_user_long_reading",
        USER_LOGIN_URL_FROM_POWER_USER_INPUT_TRANSLATION: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=power_user_input_translation",
        USER_LOGIN_URL_FROM_POWER_USER_MOUSE_HOVER: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=power_user_mouse_hover",
        USER_LOGIN_URL_FROM_POWER_USER_SELECTION_TRANSLATION: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=power_user_selection_translation",
        USER_LOGIN_URL_FROM_POWER_USER_AI_SUBTITLE: "{{OFFICIAL_URL}}/accounts/login?from=plugin&utm_source=extension&utm_medium=extension&utm_campaign=power_user_ai_subtitle",
        GO_UPGRADE_FOR_ERROR_DIALOG: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=error_modal",
        GO_UPGRADE_FOR_USAGE_LIMIT: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=usage_limit",
        GO_UPGRADE_FOR_USAGE_LIMIT_SOFT_FLOAT_BALL: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=usage_limit_soft_float_ball",
        GO_UPGRADE_FOR_USAGE_LIMIT_SOFT_TOAST: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=usage_limit_soft_toast",
        GO_UPGRADE_FOR_MAX: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=max_",
        GO_UPGRADE_FOR_FLOAT_BALL: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=float_ball",
        GO_UPGRADE_FROM_TRIAL: "{{OFFICIAL_URL}}/profile/?utm_source=extension&utm_medium=extension&utm_campaign=error_modal&upgradeFromTrial=true",
        GO_PRO_SYNC_CONFIG: "{{OFFICIAL_URL}}/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=option_sync_config",
        GO_MANGA_URL: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=manga_intro",
        GO_IMAGE_PRICING_URL: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=image_intro",
        GO_CLIENT_IMAGE_PRICING_URL: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=image_client",
        GO_FREE_IMAGE_PRICING_URL: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=free_image_quota_exhausted",
        GO_USER_PROFILE_WITH_YT_AI_ASR: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=yt_ai_asr",
        GO_USER_PROFILE_WITH_YT_AI_SUBTITLE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=dash_ai_subtitle",
        GO_USER_PROFILE_WITH_FEATURE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=",
        GO_ACCOUNT_USAGE_URL: "{{OFFICIAL_URL}}/accounts/usage",
        GO_AUTH_PRICING_FOR_MANGA_GUIDE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=manga_guide",
        GO_AUTH_PRICING_FOR_FREE_IMAGE_GUIDE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=free_image_tips",
        GO_AUTH_PRICING_FOR_FREE_IMAGE_ERROR: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=freeImageError",
        GO_AUTH_PRICING_FOR_YOUTUBE_LIVE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=live_subtitle_btn",
        GO_AUTH_PRICING_FOR_NO_SUBTITLE_QUICK_BUTTON: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=no_subtitle_quick_button",
        GO_AUTH_PRICING_FOR_SELECTION_COMPARE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=power_user_selection_compare",
        GO_PROFILE_UPGRADE_FOR_ERROR_DIALOG: "{{OFFICIAL_URL}}/profile/?utm_source=extension&utm_medium=extension&utm_campaign=error_modal",
        GO_AUTH_PRICING_FOR_SUBTITLE_DOWNLOAD: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=subtitle_download",
        GO_AUTH_PRICING_FOR_AI_SUBTITLE: "{{OFFICIAL_URL}}/auth/pricing/?utm_source=extension&utm_medium=extension&utm_campaign=error_modal_ai_subtitle",
        GO_UPGRADE_FROM_TRIAL_FOR_AI_SUBTITLE: "{{OFFICIAL_URL}}/profile/?utm_source=extension&utm_medium=extension&utm_campaign=error_modal_ai_subtitle&upgradeFromTrial=true",
        QUOTA_BASE_URL: "{{OFFICIAL_URL}}/topup",
        MANGA_QUOTA_URL: "{{OFFICIAL_URL}}/topup?type=comics&",
        AI_SUBTITLE_QUOTA_URL: "{{OFFICIAL_URL}}/topup?type=asr",
        QUOTA_URL: "{{OFFICIAL_URL}}/topup?utm_source=extension&utm_medium=extension&utm_campaign=error_modal",
        GO_DEEPL_FOR_ERROR_DIALOG: "{{OFFICIAL_URL}}/topup?type=deepl&utm_source=extension&utm_medium=extension&utm_campaign=error_modal",
        DOC_USAGE_URL: "{{OFFICIAL_URL}}/docs/usage/",
        DOC_COMMUNITIES: "{{OFFICIAL_URL}}/docs/communities/",
        YOUTUBE_SUBTITLE_429_DOC_URL: "{{OFFICIAL_URL}}/zh-Hans/docs/youtube-subtitle-429/",
        YOUTUBE_SUBTITLE_429_DOC_URL_EN: "{{OFFICIAL_URL}}/en/docs/youtube-subtitle-429/",
        TERMS_URL: "{{OFFICIAL_URL}}/docs/TERMS/",
        PRIVACY_URL: "{{OFFICIAL_URL}}/docs/PRIVACY/",
        TERMS_URL_BY_PRIVACY_MODAL: "{{OFFICIAL_URL}}/docs/TERMS?utm_source=extension&utm_medium=extension&utm_campaign=privacy_modal",
        PRIVACY_URL_BY_PRIVACY_MODAL: "{{OFFICIAL_URL}}/docs/PRIVACY?utm_source=extension&utm_medium=extension&utm_campaign=privacy_modal",
        TUTORIAL_URL: "{{OFFICIAL_URL}}/docs/usage/",
        DOWNLOAD_URL: "{{OFFICIAL_URL}}/download/",
        DOWNLOAD_SUBTITLE_URL: "{{APP_BASE_URL}}download-subtitle/",
        DOWNLOAD_FROM_OPTIONS_NAV: "{{OFFICIAL_URL}}/download/?utm_source=extension&utm_medium=extension&utm_campaign=options_nav",
        PDF_PRO_URL: "{{APP_BASE_URL}}pdf-pro/",
        TEXT_URL: "{{APP_BASE_URL}}text/",
        EBOOK_VIEWER_URL: "{{APP_BASE_URL}}ebook/",
        EBOOK_BUILDER_URL: "{{APP_BASE_URL}}ebook/make/",
        PDF_VIEWER_URL: "{{APP_BASE_URL}}pdf/",
        BABELDOC_URL: "{{APP_BASE_URL}}babel-doc/",
        SUBTITLE_BUILDER_URL: "{{APP_BASE_URL}}subtitle/",
        HTML_VIEWER_URL: "{{APP_BASE_URL}}html/",
        TEXT_TRANSLATE_URL: "{{APP_BASE_URL}}text/",
        BABELDOC_URL_BY_FEEDBACK_MODAL: "{{APP_BASE_URL}}babel-doc?utm_source=extension&utm_medium=extension&utm_campaign=feedback_modal",
        TRANSLATE_FILE_FROM_OPTIONS_NAV: "{{APP_BASE_URL}}?utm_source=extension&utm_medium=extension&utm_campaign=options_nav",
        TRANSLATE_FILE_FROM_FLOAT_BALL: "{{APP_BASE_URL}}?utm_source=extension&utm_medium=extension&utm_campaign=float_ball",
        SELF_SERVICE_COLLECT_URL: "https://analytics.{{ANALYTICS_HOST_NAME}}/collect",
        SELF_SERVICE_LANG_DETECT_COLLECT_URL: "https://analytics.{{ANALYTICS_HOST_NAME}}/internal",
        buildinConfigSyncUrl: "{{CONFIG_BASE_URL}}default_config.json",
        tagsConfigUrl: "{{CONFIG_BASE_URL}}tags-config.json",
        dynamicI18nUrl: "{{CONFIG_BASE_URL}}dynamic-i18n.json",
        Chrome_Store_Url: "https://chromewebstore.google.com/detail/immersive-translate-trans/bpoadfkcbjbfhfodiogcnhhhpibjhbnh/reviews",
        Edge_Store_Url: "https://microsoftedge.microsoft.com/addons/detail/immersive-translate-tra/amkbmndfnliijdhojkpoglbnaaahippg",
        Firefox_Store_Url: "https://addons.mozilla.org/zh-CN/firefox/addon/immersive-translate/reviews/",
        GitHub_BASE: "https://github.com/immersive-translate/immersive-translate/",
        OSS_BASE: "https://s.{{S_HOST_NAME}}/",
        REWARD_TASK_YOUTUBE_URL: "https://www.youtube.com/watch?v=AEZ3queYSRw",
        ARROW_ANIMATION_URL: "https://s.{{S_HOST_NAME}}/assets/r2-uploads/spiral_arrowa_animation.json",
        R2_UPLOADS_BASE_URL: "https://s.{{S_HOST_NAME}}/assets/r2-uploads",
        PRICING_WORKER_BASE_URL: "https://{{env}}worker.{{WORKER_HOST_NAME}}"
    };
    Tr = new M8;
    G = new Proxy(sH, {
        get (e, t) {
            let n = e[t];
            let r = n;
            if (typeof n === "function") {
                r = n();
            }
            if (typeof r === "string") {
                return Tr.resolveURL(r);
            }
            return n;
        }
    });
    lH = [
        "https://immersive-translate.owenyoung.com/options/",
        "https://immersive-translate.owenyoung.com/auth-done/",
        G.DASH_BASE_URL,
        `${G.DASH_BASE_URL}auth-done/`,
        "http://localhost:8000/dist/userscript/options/",
        "http://localhost:8000/auth-done/",
        "http://192.168.50.9:8000/dist/userscript/options/",
        "http://192.168.31.51:8000/dist/userscript/options/",
        "http://192.168.1.72:8000/dist/userscript/options/",
        "https://www.deepl.com/translator",
        "translate.google.com",
        "http://localhost:8000/options/",
        "http://192.168.50.9:8000/options/",
        "http://192.168.31.51:8000/options/",
        "http://192.168.1.72:8000/options/"
    ];
}
