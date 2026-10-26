import { St } from "./St.js";
import { T } from "./T.js";
import { fn } from "./YI.js";
import { _t, zn } from "./aZ.js";
import { $I, XI, jy, xX } from "./jy.js";
import { iPe, wX } from "./wX.js";
import { rt } from "./zfe.js";
function ePe(e, t) {
    if (t) {
        return e + (t - e % t);
    }
    return e;
}
function tPe(e, t) {
    return e.split(t).length - 1;
}
function KI(e) {
    let t = Date.now();
    let n = 1;
    for (let r of e){
        n += tPe(r, "i");
    }
    return ePe(t, n);
}
function nPe(e, t) {
    return Math.floor(Math.random() * (t - e + 1)) + e;
}
function ZI() {
    return nPe(1000000, 100000000);
}
function rPe(e = xX) {
    return e.reduce((acc, item)=>{
        acc[item.code.toLowerCase()] = item.code;
        acc[item.language.toLowerCase()] = item.code;
        return acc;
    }, {});
}
function eD(e) {
    return rPe()[e.toLowerCase()];
}
function oPe(e) {
    return JSON.stringify(e).replace('"method":"', ()=>{
        let t = e;
        if ((t.id + 3) % 13 === 0 || (t.id + 5) % 29 === 0) {
            return '"method" : "';
        }
        return '"method": "';
    });
}
function aPe(source_lang_user_selected, target_lang) {
    return {
        id: 1,
        jsonrpc: "2.0",
        method: "LMT_handle_texts",
        params: {
            timestamp: 0,
            texts: [
                {
                    text: "",
                    requestAlternatives: 3
                }
            ],
            splitting: "newlines",
            lang: {
                source_lang_user_selected,
                target_lang
            }
        }
    };
}
async function sPe(url, t, n, r, i, o, a) {
    let s = ZI();
    let l = aPe(r, n);
    let u = [];
    t.forEach((text)=>{
        u.push({
            text,
            requestAlternatives: 3
        });
    });
    l.id = s;
    l.params.texts = u;
    l.params.timestamp = KI(t);
    let c = await rt({
        retry: 2,
        method: "POST",
        url,
        body: oPe(l),
        headers: iPe
    });
    let g = {
        from: c.result.lang,
        to: n,
        text: []
    };
    c.result.texts.forEach((m)=>{
        g.text.push(m.text);
    });
    return g;
}
async function CX(e, t, n, from = XI, i, o, a) {
    if (t) {
        if (t && t.length === 1 && t[0] === "") {
            return {
                text: [
                    ""
                ],
                from,
                to: n
            };
        }
        return sPe(e, t, eD(n), eD(from) ?? "auto", i, o, a);
    }
    return {
        text: [],
        from,
        to: n
    };
}
let AX;
let n0;
export { AX, CX, KI, ZI, aPe, eD, ePe, n0, nPe, oPe, rPe, sPe, tPe };
let __wakaru_MX_initialized = false;
export function MX() {
    if (__wakaru_MX_initialized) {
        return;
    }
    __wakaru_MX_initialized = true;
    T();
    wX();
    St();
    zn();
    jy();
    AX = [
        [
            "auto",
            "auto"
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
            "ZH"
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
            "es",
            "ES"
        ],
        [
            "de",
            "DE"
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
        ]
    ];
    n0 = class e extends _t {
        static langMap = new Map(AX);
        static langMapReverse = new Map(AX.map(([t, n])=>[
                n,
                t
            ]));
        maxTextGroupLength = 3;
        maxTextLength = 800;
        isSupportList = true;
        API_URL = $I;
        constructor(t, n, r, i){
            super(t, n, r, i);
            if (t && t.apiUrl) {
                this.API_URL = fn($I, t.apiUrl);
            }
        }
        getDefaultRateLimit() {
            return {
                limit: 1,
                interval: 1050
            };
        }
        async translateList({ text, to, from }) {
            let o = await CX(this.API_URL, text, e.langMap.get(to) || to, e.langMap.get(from) || "auto");
            return {
                text: o.text,
                from: e.langMapReverse.get(o.from),
                to: e.langMapReverse.get(o.to)
            };
        }
    };
}
