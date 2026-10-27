import { $D, Tm } from "./$D.js";
import { Ct, fe } from "./Ct.js";
import { T } from "./T.js";
let cte;
let XD;
let eL;
let dte;
export { XD, cte, dte, eL };
let __wakaru_gte_initialized = false;
export function gte() {
    if (__wakaru_gte_initialized) {
        return;
    }
    __wakaru_gte_initialized = true;
    T();
    Ct();
    $D();
    cte = [
        [
            "zh-CN",
            "zh"
        ],
        [
            "zh-TW",
            "zh-Hant"
        ],
        [
            "en",
            "en"
        ],
        [
            "ja",
            "ja"
        ],
        [
            "ko",
            "ko"
        ],
        [
            "fr",
            "fr"
        ],
        [
            "es",
            "es"
        ],
        [
            "de",
            "de"
        ],
        [
            "it",
            "it"
        ],
        [
            "pt",
            "pt"
        ],
        [
            "ru",
            "ru"
        ],
        [
            "tr",
            "tr"
        ],
        [
            "vi",
            "vi"
        ]
    ];
    XD = new Set([
        "zh2zh-Hant",
        "zh2en",
        "zh2ja",
        "zh2ko",
        "zh-Hant2zh",
        "zh-Hant2en",
        "zh-Hant2ja",
        "zh-Hant2ko",
        "en2zh",
        "en2zh-Hant",
        "ja2zh",
        "ja2zh-Hant",
        "ko2zh",
        "ko2zh-Hant",
        "de2zh",
        "de2zh-Hant",
        "es2zh",
        "es2zh-Hant",
        "fr2zh",
        "fr2zh-Hant",
        "it2zh",
        "it2zh-Hant",
        "pt2zh",
        "pt2zh-Hant",
        "ru2zh",
        "ru2zh-Hant",
        "tr2zh",
        "tr2zh-Hant",
        "vi2zh",
        "vi2zh-Hant"
    ]);
    eL = class extends Tm {
        static langMap = new Map(cte);
        static supportedPairs = XD;
        constructor(t, n, r, i){
            if (!t?.token) {
                throw new fe("token are required");
            }
            super({
                ...t,
                isSupportList: true,
                langs: cte,
                keywords: {
                    token: t.token?.trim()
                },
                request: {
                    headers: {
                        "content-type": "application/json",
                        "x-authorization": "token {token:random}"
                    },
                    url: "https://api.interpreter.caiyunai.com/v1/translator",
                    retry: 2,
                    body: {
                        source: "{text}",
                        trans_type: "{from}2{to}"
                    }
                },
                response: {
                    text: "target"
                }
            }, n, r, i);
        }
        async translate(t) {
            let { from, to } = t;
            let i = from;
            let o = to;
            let a = this.langMap.get(from);
            let s = this.langMap.get(to);
            if (a && s) {
                let u = `${a}2${s}`;
                if (!XD.has(u)) {
                    throw new fe(`Unsupported translation direction: ${from} -> ${to}`);
                }
            }
            return {
                ...await super.translate(t),
                from: i,
                to: o
            };
        }
        async translateList(t) {
            let { from, to } = t;
            let i = from;
            let o = to;
            let a = this.langMap.get(from);
            let s = this.langMap.get(to);
            if (a && s) {
                let u = `${a}2${s}`;
                if (!XD.has(u)) {
                    throw new fe(`Unsupported translation direction: ${from} -> ${to}`);
                }
            }
            return {
                ...await super.translateList(t),
                from: i,
                to: o
            };
        }
    };
    dte = eL;
}
