import { Ct, fe } from "./Ct.js";
import { T } from "./T.js";
import { _t, zn } from "./aZ.js";
let lPe;
let oD;
let uPe;
let cPe;
let dPe;
let aD;
let qu;
export { aD, cPe, dPe, lPe, oD, qu, uPe };
let __wakaru_jS_initialized = false;
export function jS() {
    if (__wakaru_jS_initialized) {
        return;
    }
    __wakaru_jS_initialized = true;
    T();
    zn();
    Ct();
    lPe = "https://edge.microsoft.com/translate/translatetext";
    oD = "{{texts}}";
    uPe = "{{from}}";
    cPe = "{{to}}";
    dPe = [
        [
            "auto",
            ""
        ],
        [
            "yue",
            "yue"
        ],
        [
            "ar",
            "ar"
        ],
        [
            "ga",
            "ga"
        ],
        [
            "et",
            "et"
        ],
        [
            "bg",
            "bg"
        ],
        [
            "is",
            "is"
        ],
        [
            "pl",
            "pl"
        ],
        [
            "bs",
            "bs-Latn"
        ],
        [
            "fa",
            "fa"
        ],
        [
            "da",
            "da"
        ],
        [
            "de",
            "de"
        ],
        [
            "ru",
            "ru"
        ],
        [
            "fr",
            "fr"
        ],
        [
            "zh-HK",
            "zh-Hant"
        ],
        [
            "zh-TW",
            "zh-Hant"
        ],
        [
            "fil",
            "fil"
        ],
        [
            "fj",
            "fj"
        ],
        [
            "fi",
            "fi"
        ],
        [
            "gu",
            "gu"
        ],
        [
            "kk",
            "kk"
        ],
        [
            "he",
            "he"
        ],
        [
            "ht",
            "ht"
        ],
        [
            "ko",
            "ko"
        ],
        [
            "ku",
            "kmr"
        ],
        [
            "ckb",
            "ku"
        ],
        [
            "nl",
            "nl"
        ],
        [
            "ca",
            "ca"
        ],
        [
            "zh-CN",
            "zh-Hans"
        ],
        [
            "wyw",
            "lzh"
        ],
        [
            "cs",
            "cs"
        ],
        [
            "kn",
            "kn"
        ],
        [
            "otq",
            "otq"
        ],
        [
            "tlh",
            "tlh"
        ],
        [
            "hr",
            "hr"
        ],
        [
            "lv",
            "lv"
        ],
        [
            "lt",
            "lt"
        ],
        [
            "ro",
            "ro"
        ],
        [
            "mg",
            "mg"
        ],
        [
            "mt",
            "mt"
        ],
        [
            "mr",
            "mr"
        ],
        [
            "ml",
            "ml"
        ],
        [
            "ms",
            "ms"
        ],
        [
            "mi",
            "mi"
        ],
        [
            "my",
            "my"
        ],
        [
            "bn",
            "bn-BD"
        ],
        [
            "hmn",
            "mww"
        ],
        [
            "af",
            "af"
        ],
        [
            "pa",
            "pa"
        ],
        [
            "pt-br",
            "pt"
        ],
        [
            "pt",
            "pt-PT"
        ],
        [
            "ps",
            "ps"
        ],
        [
            "ja",
            "ja"
        ],
        [
            "sv",
            "sv"
        ],
        [
            "sm",
            "sm"
        ],
        [
            "sr-Latn",
            "sr-Latn"
        ],
        [
            "sr-Cyrl",
            "sr-Cyrl"
        ],
        [
            "no",
            "nb"
        ],
        [
            "sk",
            "sk"
        ],
        [
            "sl",
            "sl"
        ],
        [
            "sw",
            "sw"
        ],
        [
            "ty",
            "ty"
        ],
        [
            "te",
            "te"
        ],
        [
            "ta",
            "ta"
        ],
        [
            "th",
            "th"
        ],
        [
            "to",
            "to"
        ],
        [
            "tr",
            "tr"
        ],
        [
            "cy",
            "cy"
        ],
        [
            "ur",
            "ur"
        ],
        [
            "uk",
            "uk"
        ],
        [
            "es",
            "es"
        ],
        [
            "el",
            "el"
        ],
        [
            "hu",
            "hu"
        ],
        [
            "it",
            "it"
        ],
        [
            "hi",
            "hi"
        ],
        [
            "id",
            "id"
        ],
        [
            "en",
            "en"
        ],
        [
            "yua",
            "yua"
        ],
        [
            "bo",
            "bo"
        ],
        [
            "vi",
            "vi"
        ],
        [
            "km",
            "km"
        ],
        [
            "ug",
            "ug"
        ]
    ];
    aD = new Map(dPe);
    qu = class extends _t {
        static langMap = aD;
        isSupportList = true;
        maxTextLength = 1800;
        constructor(t, n, r, i){
            super(t, n, r, i);
        }
        async translate(t) {
            if (!t.text) {
                return {
                    ...t
                };
            }
            let n = await this.translateList({
                ...t,
                text: [
                    t.text
                ],
                forces: [
                    t.force
                ],
                options: Object.fromEntries(Object.entries(t.options).map(([r, i])=>[
                        r,
                        String(i)
                    ]))
            });
            return {
                ...t,
                text: n.text[0] || ""
            };
        }
        async translateList(t) {
            let { from, to, text } = t;
            if (text.length === 0) {
                return {
                    text: [],
                    from,
                    to
                };
            }
            let o = aD.get(from) ?? "";
            let a = aD.get(to) || to;
            let s = new URL(lPe);
            if (o && o !== "auto") {
                s.searchParams.set("from", o);
            }
            s.searchParams.set("to", a);
            s.searchParams.set("isEnterpriseClient", "false");
            let l = this.buildRequestBody(text, o, a);
            let u = await this.request({
                url: s.toString(),
                headers: this.buildRequestHeaders(),
                body: JSON.stringify(l),
                method: "POST",
                timeout: this.requestTimeout,
                retry: this.retry,
                credentials: "omit",
                signal: t.signal
            });
            if (!this.isValidResult(u, text.length)) {
                let c = Array.isArray(u) ? u.length : 0;
                throw new fe("bingInvalidResponse", `Microsoft translate returned ${c} results for ${text.length} texts`);
            }
            return {
                text: u.map((c)=>c.translations[0].text),
                from,
                to
            };
        }
        buildRequestHeaders() {
            return this.handleBodyHeaders({
                accept: "*/*",
                "content-type": "application/json",
                ...this.headerConfigs
            });
        }
        buildRequestBody(texts, from, to) {
            let i = this.serviceConfig?.bodyConfigs;
            if (!this.hasCustomBodyConfig(i)) {
                return texts;
            }
            let o = this.interpolateBodyTemplate(i, {
                texts,
                from,
                to
            });
            if (o && typeof o === "object" && !Array.isArray(o)) {
                return this.handleBodyHeaders(o);
            }
            return o;
        }
        hasCustomBodyConfig(t) {
            if (t == null) {
                return false;
            }
            if (Array.isArray(t)) {
                return t.length > 0;
            }
            if (typeof t === "object") {
                return Object.keys(t).length > 0;
            }
            return true;
        }
        interpolateBodyTemplate(t, n) {
            if (t === oD) {
                return [
                    ...n.texts
                ];
            }
            if (typeof t === "string") {
                if (t.includes(oD)) {
                    throw new fe("bingBodyConfigInvalid", `${oD} must be used as a complete value`);
                }
                let r = t.replaceAll(uPe, n.from).replaceAll(cPe, n.to);
                let i = r.match(/\{\{[^{}]+\}\}/)?.[0];
                if (i) {
                    throw new fe("bingBodyConfigInvalid", `Unknown Bing body config placeholder: ${i}`);
                }
                return r;
            }
            if (Array.isArray(t)) {
                return t.map((r)=>this.interpolateBodyTemplate(r, n));
            }
            if (t && typeof t === "object") {
                return Object.fromEntries(Object.entries(t).map(([r, i])=>[
                        r,
                        this.interpolateBodyTemplate(i, n)
                    ]));
            }
            return t;
        }
        isValidResult(t, n) {
            return Array.isArray(t) && t.length === n && t.every((r)=>Array.isArray(r?.translations) && typeof r.translations[0]?.text === "string");
        }
    };
}
