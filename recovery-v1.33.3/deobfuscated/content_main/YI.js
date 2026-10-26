import { Ct, fe } from "./Ct.js";
import { St } from "./St.js";
import { T } from "./T.js";
import { _t, zn } from "./aZ.js";
function fn(e, t) {
    let n = new URL(e);
    if (!t.startsWith("http")) {
        t = `https://${t}`;
    }
    let r = new URL(t);
    if (r.pathname !== "/") {
        return r.toString();
    }
    n.host = r.host;
    if (r.port) {
        n.port = r.port;
    }
    if (r.protocol) {
        n.protocol = r.protocol;
    }
    if (r.username) {
        n.username = r.username;
    }
    if (r.password) {
        n.password = r.password;
    }
    return n.toString();
}
let bX;
let dm;
export { bX, dm, fn };
let __wakaru_YI_initialized = false;
export function YI() {
    if (__wakaru_YI_initialized) {
        return;
    }
    __wakaru_YI_initialized = true;
    T();
    zn();
    St();
    Ct();
    bX = [
        [
            "auto",
            "auto"
        ],
        [
            "zh-CN",
            "zh-CN"
        ],
        [
            "zh-HK",
            "zh-TW"
        ],
        [
            "zh-TW",
            "zh-TW"
        ],
        [
            "yue",
            "yue"
        ],
        [
            "en",
            "en"
        ],
        [
            "af",
            "af"
        ],
        [
            "am",
            "am"
        ],
        [
            "ar",
            "ar"
        ],
        [
            "az",
            "az"
        ],
        [
            "be",
            "be"
        ],
        [
            "ber-Latn",
            "ber-Latn"
        ],
        [
            "ber-Tfng",
            "ber-Tfng"
        ],
        [
            "bg",
            "bg"
        ],
        [
            "bn",
            "bn"
        ],
        [
            "bs",
            "bs"
        ],
        [
            "ca",
            "ca"
        ],
        [
            "ceb",
            "ceb"
        ],
        [
            "co",
            "co"
        ],
        [
            "cs",
            "cs"
        ],
        [
            "cy",
            "cy"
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
            "el",
            "el"
        ],
        [
            "eo",
            "eo"
        ],
        [
            "es",
            "es"
        ],
        [
            "et",
            "et"
        ],
        [
            "eu",
            "eu"
        ],
        [
            "fa",
            "fa"
        ],
        [
            "fi",
            "fi"
        ],
        [
            "fr",
            "fr"
        ],
        [
            "fy",
            "fy"
        ],
        [
            "ga",
            "ga"
        ],
        [
            "gd",
            "gd"
        ],
        [
            "gl",
            "gl"
        ],
        [
            "gu",
            "gu"
        ],
        [
            "ha",
            "ha"
        ],
        [
            "haw",
            "haw"
        ],
        [
            "he",
            "he"
        ],
        [
            "hi",
            "hi"
        ],
        [
            "hmn",
            "hmn"
        ],
        [
            "hr",
            "hr"
        ],
        [
            "ht",
            "ht"
        ],
        [
            "hu",
            "hu"
        ],
        [
            "hy",
            "hy"
        ],
        [
            "id",
            "id"
        ],
        [
            "ig",
            "ig"
        ],
        [
            "is",
            "is"
        ],
        [
            "it",
            "it"
        ],
        [
            "ja",
            "ja"
        ],
        [
            "jw",
            "jw"
        ],
        [
            "ka",
            "ka"
        ],
        [
            "kk",
            "kk"
        ],
        [
            "km",
            "km"
        ],
        [
            "kn",
            "kn"
        ],
        [
            "ko",
            "ko"
        ],
        [
            "ku",
            "ku"
        ],
        [
            "ckb",
            "ckb"
        ],
        [
            "ky",
            "ky"
        ],
        [
            "la",
            "la"
        ],
        [
            "lb",
            "lb"
        ],
        [
            "lo",
            "lo"
        ],
        [
            "lt",
            "lt"
        ],
        [
            "lv",
            "lv"
        ],
        [
            "mg",
            "mg"
        ],
        [
            "mi",
            "mi"
        ],
        [
            "mk",
            "mk"
        ],
        [
            "ml",
            "ml"
        ],
        [
            "mn",
            "mn"
        ],
        [
            "mr",
            "mr"
        ],
        [
            "ms",
            "ms"
        ],
        [
            "mt",
            "mt"
        ],
        [
            "my",
            "my"
        ],
        [
            "ne",
            "ne"
        ],
        [
            "nl",
            "nl"
        ],
        [
            "no",
            "no"
        ],
        [
            "ny",
            "ny"
        ],
        [
            "pa",
            "pa"
        ],
        [
            "pl",
            "pl"
        ],
        [
            "ps",
            "ps"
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
            "ro",
            "ro"
        ],
        [
            "ru",
            "ru"
        ],
        [
            "sd",
            "sd"
        ],
        [
            "sa",
            "sa"
        ],
        [
            "si",
            "si"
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
            "sm",
            "sm"
        ],
        [
            "sn",
            "sn"
        ],
        [
            "so",
            "so"
        ],
        [
            "sq",
            "sq"
        ],
        [
            "sr",
            "sr"
        ],
        [
            "st",
            "st"
        ],
        [
            "su",
            "su"
        ],
        [
            "sv",
            "sv"
        ],
        [
            "sw",
            "sw"
        ],
        [
            "ta",
            "ta"
        ],
        [
            "te",
            "te"
        ],
        [
            "tg",
            "tg"
        ],
        [
            "th",
            "th"
        ],
        [
            "fil",
            "tl"
        ],
        [
            "tr",
            "tr"
        ],
        [
            "ug",
            "ug"
        ],
        [
            "uk",
            "uk"
        ],
        [
            "ur",
            "ur"
        ],
        [
            "uz",
            "uz"
        ],
        [
            "vi",
            "vi"
        ],
        [
            "xh",
            "xh"
        ],
        [
            "yi",
            "yi"
        ],
        [
            "yo",
            "yo"
        ],
        [
            "zu",
            "zu"
        ]
    ];
    dm = class e extends _t {
        static langMap = new Map(bX);
        static langMapReverse = new Map(bX.map(([t, n])=>[
                n,
                t
            ]));
        isSupportList = true;
        apiUrl;
        enableBrowserApi;
        publicKey;
        constructor(t, n, r, i){
            super(t, n, r, i);
            this.enableBrowserApi = t.enableBrowserApi || false;
            this.publicKey = t.publicKey || "AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520";
            this.apiUrl = this.enableBrowserApi ? "https://translate-pa.googleapis.com/v1/translateHtml" : "https://translate.googleapis.com/translate_a/t";
            if (t?.apiUrl) {
                this.apiUrl = fn(this.apiUrl, t.apiUrl);
            }
        }
        getDefaultRateLimit() {
            return {
                limit: 10,
                interval: 1050
            };
        }
        async translateList(t) {
            let { text, from, to } = t;
            if (!text) {
                return {
                    ...t
                };
            }
            let o = e.langMap.get(from) || "auto";
            let a = e.langMap.get(to) || to;
            let s = await this.fetchWithoutToken(text, o, a);
            if (!s) {
                throw new fe("google translate NETWORK_ERROR");
            }
            if (!s.data[0] || s.data[0].length <= 0) {
                throw new fe("google translate API_SERVER_ERROR");
            }
            return {
                text: s.data.map((u)=>{
                    if (Array.isArray(u)) {
                        return u[0];
                    }
                    return u;
                }).map((u)=>u.replace(/％3C/ig, "&lt;").replace(/％3E/ig, "&gt;")).map((u)=>u.replace(/&lt;/ig, "<").replace(/&gt;/ig, ">").replace(/&amp;/ig, "&").replace(/&quot;/ig, '"').replace(/&#39;/ig, "'").replace(/&#34;/ig, '"').replace(/&#38;/ig, "&").replace(/&#60;/ig, "<").replace(/&#62;/ig, ">").replace(/&#160;/ig, " ")),
                from,
                to
            };
        }
        async fetchWithoutToken(q, sl, tl) {
            if (this.enableBrowserApi) {
                let i = [
                    [
                        [
                            ...q
                        ],
                        sl,
                        tl
                    ],
                    "te_lib"
                ];
                let o = await super.request({
                    retry: this.retry,
                    url: this.apiUrl,
                    method: "POST",
                    requestType: "json",
                    headers: {
                        "content-type": "application/json+protobuf",
                        "x-goog-api-key": this.publicKey
                    },
                    body: JSON.stringify(i),
                    timeout: this.requestTimeout
                });
                let a;
                if (Array.isArray(o) && Array.isArray(o[0])) {
                    a = o[0];
                } else {
                    a = o;
                }
                return {
                    data: a
                };
            } else {
                let i = {
                    client: "gtx",
                    dt: "t",
                    sl,
                    tl
                };
                if (this.isRichTranslate) {
                    i.format = "html";
                }
                let o = new URLSearchParams(i);
                let body = {
                    q
                };
                let url = `${this.apiUrl}?${o.toString()}`;
                return {
                    data: await super.request({
                        retry: this.retry,
                        url,
                        method: "POST",
                        requestType: "urlSearchParams",
                        headers: {
                            "content-type": "application/x-www-form-urlencoded"
                        },
                        body,
                        timeout: this.requestTimeout
                    })
                };
            }
        }
    };
}
