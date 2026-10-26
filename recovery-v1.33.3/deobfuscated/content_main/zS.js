import { Ct, fe } from "./Ct.js";
import { St } from "./St.js";
import { T } from "./T.js";
import { G, Ue } from "./Ue.js";
import { fn } from "./YI.js";
import { _X, sD } from "./_X.js";
import { _t, zn } from "./aZ.js";
import { at } from "./at.js";
import { jS, qu } from "./jS.js";
import { Fn, ut } from "./ut.js";
function Dp() {
    return Fn.PROD === "1";
}
function NQ(e) {
    return /^<[\w-]+.*?<\/[\w-]+(?![^<>]*>)/.test(e);
}
function uD(e, t = "", n) {
    if (!n.startsWith("zh") || t.length > 200) {
        return t;
    }
    let r = t.indexOf("《");
    let i = t.indexOf("》");
    if (i > r && r >= 0) {
        return t;
    }
    if (r < 0 && i > 0 && i < 80 && sD(t[0]) && PX(t, "》") == 1) {
        return `《${t}`;
    }
    if (i < 0 && r > 0 && t.length - r < 80 && sD(t[t.length - 1]) && PX(t, "《") == 1) {
        return `${t}》`;
    }
    return fPe(e, t);
}
function fPe(e, t) {
    let n = e?.richIdName;
    if (!n || !NQ(t) || !t.includes(n) || t.endsWith(">")) {
        return t;
    }
    return `${t}>`;
}
function PX(e, t) {
    return e.split(t).length - 1;
}
let RX;
let zy;
let pPe;
let lD;
let i0;
export { Dp, NQ, PX, RX, fPe, i0, lD, pPe, uD, zy };
let __wakaru_zS_initialized = false;
export function zS() {
    if (__wakaru_zS_initialized) {
        return;
    }
    __wakaru_zS_initialized = true;
    T();
    zn();
    St();
    jS();
    ut();
    Ct();
    _X();
    Ue();
    at();
    RX = [
        [
            "auto",
            ""
        ],
        [
            "en",
            "EN"
        ],
        [
            "ja",
            "JA"
        ],
        [
            "pl",
            "PL"
        ],
        [
            "zh-CN",
            "ZH"
        ],
        [
            "zh-TW",
            "ZH-HANT"
        ],
        [
            "zh-HK",
            "ZH-HANT"
        ],
        [
            "ar",
            "AR"
        ],
        [
            "ja",
            "JA"
        ],
        [
            "ko",
            "KO"
        ],
        [
            "af",
            "AF"
        ],
        [
            "az",
            "AZ"
        ],
        [
            "be",
            "BE"
        ],
        [
            "bn",
            "BN"
        ],
        [
            "bs",
            "BS"
        ],
        [
            "ca",
            "CA"
        ],
        [
            "ceb",
            "CEB"
        ],
        [
            "cy",
            "CY"
        ],
        [
            "eo",
            "EO"
        ],
        [
            "eu",
            "EU"
        ],
        [
            "fa",
            "FA"
        ],
        [
            "ga",
            "GA"
        ],
        [
            "gl",
            "GL"
        ],
        [
            "gu",
            "GU"
        ],
        [
            "ha",
            "HA"
        ],
        [
            "hi",
            "HI"
        ],
        [
            "hr",
            "HR"
        ],
        [
            "ht",
            "HT"
        ],
        [
            "hy",
            "HY"
        ],
        [
            "ig",
            "IG"
        ],
        [
            "is",
            "IS"
        ],
        [
            "ka",
            "KA"
        ],
        [
            "kk",
            "KK"
        ],
        [
            "ckb",
            "CKB"
        ],
        [
            "ky",
            "KY"
        ],
        [
            "la",
            "LA"
        ],
        [
            "lb",
            "LB"
        ],
        [
            "mg",
            "MG"
        ],
        [
            "mi",
            "MI"
        ],
        [
            "mk",
            "MK"
        ],
        [
            "ml",
            "ML"
        ],
        [
            "mn",
            "MN"
        ],
        [
            "mr",
            "MR"
        ],
        [
            "ms",
            "MS"
        ],
        [
            "mt",
            "MT"
        ],
        [
            "my",
            "MY"
        ],
        [
            "ne",
            "NE"
        ],
        [
            "pa",
            "PA"
        ],
        [
            "ps",
            "PS"
        ],
        [
            "sa",
            "SA"
        ],
        [
            "sq",
            "SQ"
        ],
        [
            "sr",
            "SR"
        ],
        [
            "st",
            "ST"
        ],
        [
            "su",
            "SU"
        ],
        [
            "sw",
            "SW"
        ],
        [
            "ta",
            "TA"
        ],
        [
            "te",
            "TE"
        ],
        [
            "tg",
            "TG"
        ],
        [
            "ur",
            "UR"
        ],
        [
            "uz",
            "UZ"
        ],
        [
            "xh",
            "XH"
        ],
        [
            "yi",
            "YI"
        ],
        [
            "yue",
            "YUE"
        ],
        [
            "zu",
            "ZU"
        ],
        [
            "es",
            "ES"
        ],
        [
            "de",
            "DE"
        ],
        [
            "no",
            "NB"
        ],
        [
            "fr",
            "FR"
        ],
        [
            "pt",
            "PT"
        ],
        [
            "pt-br",
            "PT-BR"
        ],
        [
            "ru",
            "RU"
        ],
        [
            "it",
            "IT"
        ],
        [
            "id",
            "ID"
        ],
        [
            "nl",
            "NL"
        ],
        [
            "pl",
            "PL"
        ],
        [
            "bg",
            "BG"
        ],
        [
            "cs",
            "CS"
        ],
        [
            "da",
            "DA"
        ],
        [
            "el",
            "EL"
        ],
        [
            "et",
            "ET"
        ],
        [
            "fi",
            "FI"
        ],
        [
            "hu",
            "HU"
        ],
        [
            "lt",
            "LT"
        ],
        [
            "lv",
            "LV"
        ],
        [
            "ro",
            "RO"
        ],
        [
            "sk",
            "SK"
        ],
        [
            "sl",
            "SL"
        ],
        [
            "sv",
            "SV"
        ],
        [
            "tr",
            "TR"
        ],
        [
            "uk",
            "UK"
        ],
        [
            "vi",
            "VI"
        ],
        [
            "th",
            "TH"
        ],
        [
            "he",
            "HE"
        ]
    ];
    zy = new Map(RX);
    pPe = new Map(RX.map(([e, t])=>[
            t,
            e
        ]));
    lD = class extends _t {
        static langMap = zy;
        authKey = "";
        maxTextLength = 1800;
        freeApiUrl = "https://api-free.deepl.com/v2/translate";
        proApiUrl = "https://api.deepl.com/v2/translate";
        immersiveTranslateApiUrl = "";
        immersiveTranslateDeeplTokenUrl = "";
        immersiveTranslateDeeplProApiUrl = "";
        provider = "custom";
        splitor = "";
        qualityNoSymabol = "";
        qualityMinTextLength;
        apiKeys = [];
        removeResReges = [];
        static async clearState() {}
        getRandomKey() {
            let t = Math.floor(Math.random() * this.apiKeys.length);
            return this.apiKeys[t];
        }
        constructor(t, n, r, i){
            super(t, n, r, i);
            this.immersiveTranslateApiUrl = `https://deepl.${G.HOST_NAME}/v2/translate`;
            this.immersiveTranslateDeeplTokenUrl = G.BASE_API;
            this.immersiveTranslateDeeplProApiUrl = `${G.BASE_API}deepl/translate`;
            t = t || {};
            this.splitor = t.qualityDelimiterBetaV3 || "";
            this.qualityNoSymabol = t.qualityNoSymoblBetaV3 || "";
            this.qualityMinTextLength = t.qualityMinTextLengthV3 || 0;
            if (t.provider === "pro") {
                this.provider = "pro";
                if (r.userToken) {
                    this.authKey = r.userToken;
                    this.apiKeys = this.authKey?.split(",").map((o)=>o.trim());
                } else {
                    throw new fe("Login required, 登录后才可以使用。").initNetWork(401);
                }
            } else {
                this.authKey = t.authKey?.trim();
                this.apiKeys = this.authKey?.split(",").map((o)=>o.trim());
                if (!this.authKey) {
                    throw new fe("authKey are required");
                }
            }
            if (!this.authKey) {
                throw new fe("authKey are required");
            }
            if (t && t.freeApiUrl) {
                this.freeApiUrl = fn(this.freeApiUrl, t.freeApiUrl);
            }
            if (t && t.proApiUrl) {
                this.proApiUrl = fn(this.proApiUrl, t.proApiUrl);
            }
            if (t && t.immersiveTranslateApiUrl) {
                this.immersiveTranslateApiUrl = fn(this.immersiveTranslateApiUrl, t.immersiveTranslateApiUrl);
            }
            if (t && t.immersiveTranslateDeeplTokenUrl) {
                this.immersiveTranslateDeeplTokenUrl = fn(this.immersiveTranslateDeeplTokenUrl, t.immersiveTranslateDeeplTokenUrl);
            }
            if (t && t.immersiveTranslateDeeplProApiUrl) {
                this.immersiveTranslateDeeplProApiUrl = fn(this.immersiveTranslateDeeplProApiUrl, t.immersiveTranslateDeeplProApiUrl);
            }
            if (Array.isArray(t.removeResRegexs)) {
                this.removeResReges = t.removeResRegexs;
            }
        }
        async init() {}
        getRateLimiter() {
            return super.getRateLimiter();
        }
        getDefaultRateLimit() {
            return {
                limit: 3,
                interval: 1250
            };
        }
        async translateList(t) {
            let { from, to } = t;
            let token = this.getRandomKey();
            let { text, merged } = this.optimizationText(t);
            let s = from == "zh-CN" && to == "zh-TW" || from == "zh-TW" && to == "zh-CN";
            let l = null;
            if (s) {
                l = text.map((c)=>({
                        text: c || "",
                        detected_source_language: from
                    }));
            } else {
                let c = {
                    source_lang: zy.get(from) || "",
                    target_lang: zy.get(to) || to,
                    tag_handling: "html",
                    model_type: "quality_optimized"
                };
                if (this.serviceConfig?.tag_handling) {
                    if (this.serviceConfig.tag_handling === "smart") {
                        if (this.isRichTranslate) {
                            c.tag_handling = "html";
                        } else {
                            delete c.tag_handling;
                        }
                    } else if (this.serviceConfig.tag_handling === "none") {
                        delete c.tag_handling;
                    } else {
                        c.tag_handling = this.serviceConfig.tag_handling;
                    }
                }
                let g = new URLSearchParams(c);
                text.forEach((v)=>{
                    g.append("text", v);
                });
                let body = g.toString();
                let p = {
                    text,
                    source_lang: zy.get(from) || "auto",
                    target_lang: zy.get(to) || to,
                    model_type: "quality_optimized"
                };
                if (this.provider === "pro" && this.serviceConfig?.html) {
                    if (this.serviceConfig.html === "smart") {
                        if (this.isRichTranslate) {
                            p.html = "enabled";
                        }
                    } else if (this.serviceConfig.html === "enabled") {
                        p.html = "enabled";
                    }
                }
                let url = this.freeApiUrl;
                if (token.endsWith(":im")) {
                    url = this.immersiveTranslateApiUrl;
                } else if (!token.endsWith(":fx")) {
                    url = this.proApiUrl;
                }
                let h;
                let b = {};
                if (t.refresh) {
                    b = {
                        "X-Refresh": "True"
                    };
                }
                if (t.debug) {
                    b = {
                        ...b,
                        "X-Debug": "True"
                    };
                }
                let headers = {
                    ...b,
                    token,
                    "Content-Type": "application/json"
                };
                if (this.provider === "pro") {
                    await this.headerAttachLanguage(headers);
                    h = await super.request({
                        retry: this.retry,
                        url: this.immersiveTranslateDeeplProApiUrl,
                        method: "POST",
                        body: JSON.stringify(p),
                        headers,
                        timeout: this.requestTimeout
                    });
                } else if (token.startsWith("immersive_")) {
                    await this.headerAttachLanguage(headers);
                    h = await super.request({
                        retry: this.retry,
                        url: this.immersiveTranslateDeeplProApiUrl,
                        method: "POST",
                        body: JSON.stringify(p),
                        headers,
                        timeout: this.requestTimeout
                    });
                } else {
                    h = await super.request({
                        retry: 2,
                        url,
                        method: "POST",
                        body,
                        headers: {
                            Authorization: `DeepL-Auth-Key ${token}`,
                            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
                        },
                        extra: {
                            overrideMimeType: "application/json; charset=utf-8"
                        }
                    });
                }
                l = this.restoreText(h, merged, !!t.debug).translations;
            }
            let text_1 = l.map((c)=>{
                let g = uD(this.serviceConfig, c.text, to);
                if (g && this.removeResReges.length) {
                    this.removeResReges.forEach((m)=>{
                        g = g.replace(new RegExp(m), "");
                        g = g.trimStart();
                    });
                }
                return g;
            });
            if (s) {
                let c = this.serviceConfig || {};
                let m = await new qu({}, this.generalConfig, this.translationOptions, this.isRichTranslate || false).translateList({
                    from,
                    to,
                    text: l.map((p)=>p.text),
                    url: "",
                    options: {},
                    forces: []
                });
                if (m && m.text) {
                    text_1 = m.text;
                }
            }
            return {
                text: text_1,
                from: l[0] && pPe.get(l[0].detected_source_language) || from,
                to
            };
        }
        optimizationText({ text }) {
            return {
                text,
                merged: []
            };
        }
        restoreText(t, n, r) {
            if (!this.splitor || this.provider != "pro") {
                return t;
            }
            let { translations } = t;
            let translations_1 = [];
            for(let a = 0; a < translations.length; a++){
                let translation = translations[a];
                if (n.includes(a)) {
                    let l = translation?.text?.split(this.splitor).map((u)=>({
                            text: !Dp() && r ? `[${u}]` : u,
                            detected_source_language: translation.detected_source_language
                        }));
                    translations_1.push(...l);
                } else {
                    translations_1.push(translation);
                }
            }
            return {
                ...t,
                translations: translations_1
            };
        }
    };
    i0 = lD;
}
