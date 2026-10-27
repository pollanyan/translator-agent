import { Ct, fe } from "./Ct.js";
import { St } from "./St.js";
import { T } from "./T.js";
import { fn } from "./YI.js";
import { _t, zn } from "./aZ.js";
let yPe;
let gD;
let mD;
let BX;
export { BX, gD, mD, yPe };
let __wakaru_FX_initialized = false;
export function FX() {
    if (__wakaru_FX_initialized) {
        return;
    }
    __wakaru_FX_initialized = true;
    T();
    St();
    zn();
    Ct();
    yPe = [
        [
            "auto",
            ""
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
            "pt",
            "pt"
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
            "he",
            "he"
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
        ]
    ];
    gD = new Map(yPe);
    mD = class extends _t {
        static langMap = gD;
        APIKEY = "";
        region = "eastasia";
        isSupportList = true;
        apiUrl = "https://api.cognitive.microsofttranslator.com/translate";
        constructor(t, n, r, i){
            super(t, n, r, i);
            if (!t || !t.APIKEY) {
                throw new fe("APIKEY are required");
            }
            this.APIKEY = t.APIKEY?.trim();
            if (t.region) {
                this.region = t.region;
            }
            if (t.apiUrl) {
                this.apiUrl = fn(this.apiUrl, t.apiUrl);
            }
        }
        async translateList({ text, from, to }) {
            if (text.length === 0) {
                return {
                    from,
                    to,
                    text: []
                };
            }
            let o = {
                "api-version": "3.0",
                to: gD.get(to) || to
            };
            if (from !== "auto") {
                o.from = gD.get(from) || from;
            }
            let a = new URLSearchParams(o);
            let body = JSON.stringify(text.map((text_1)=>({
                    text: text_1
                })));
            let l = new URL(this.apiUrl);
            let u = new URLSearchParams(l.search);
            if (u.toString() !== "") {
                u.forEach((m, p)=>{
                    a.append(p, m);
                });
            }
            if (this.isRichTranslate) {
                a.append("textType", "html");
            }
            l.search = a.toString();
            let c = {
                url: l.toString(),
                retry: this.retry,
                method: "POST",
                headers: {
                    "Ocp-Apim-Subscription-Key": this.APIKEY,
                    "Ocp-Apim-Subscription-Region": this.region,
                    "content-type": "application/json"
                },
                body,
                timeout: this.requestTimeout
            };
            let g = await super.request(c);
            if (g.length === 0) {
                throw new fe("server response invalid");
            }
            return {
                from,
                to,
                text: g.map((m)=>m.translations.map((f)=>f.text).join(" "))
            };
        }
    };
    BX = mD;
}
