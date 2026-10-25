import { gi } from "./Bt.js";
import { Ct, fe } from "./Ct.js";
import { T } from "./T.js";
import { _t, zn } from "./aZ.js";
import { pm } from "./pm.js";
let ste;
let ZD;
let yRe;
let JD;
let lte;
export { JD, ZD, lte, ste, yRe };
let __wakaru_ute_initialized = false;
export function ute() {
    if (__wakaru_ute_initialized) {
        return;
    }
    __wakaru_ute_initialized = true;
    T();
    Ct();
    zn();
    pm();
    ste = [
        [
            "auto",
            "auto"
        ],
        [
            "zh-CN",
            "zh"
        ],
        [
            "en",
            "en"
        ],
        [
            "yue",
            "yue"
        ],
        [
            "wyw",
            "wyw"
        ],
        [
            "ja",
            "jp"
        ],
        [
            "ko",
            "kor"
        ],
        [
            "fr",
            "fra"
        ],
        [
            "es",
            "spa"
        ],
        [
            "th",
            "th"
        ],
        [
            "ar",
            "ara"
        ],
        [
            "ru",
            "ru"
        ],
        [
            "pt",
            "pt"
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
            "el",
            "el"
        ],
        [
            "nl",
            "nl"
        ],
        [
            "pl",
            "pl"
        ],
        [
            "bg",
            "bul"
        ],
        [
            "et",
            "est"
        ],
        [
            "da",
            "dan"
        ],
        [
            "fi",
            "fin"
        ],
        [
            "cs",
            "cs"
        ],
        [
            "ro",
            "rom"
        ],
        [
            "sl",
            "slo"
        ],
        [
            "sv",
            "swe"
        ],
        [
            "hu",
            "hu"
        ],
        [
            "zh-TW",
            "cht"
        ],
        [
            "vi",
            "vie"
        ]
    ];
    ZD = new Map(ste);
    yRe = new Map(ste.map(([e, t])=>[
            t,
            e
        ]));
    JD = class extends _t {
        static langMap = ZD;
        endpoint = "https://api.fanyi.baidu.com/api/trans/vip/translate";
        fieldEndpoint = "https://fanyi-api.baidu.com/api/trans/vip/fieldtranslate";
        appid = "";
        key = "";
        isSupportList = false;
        maxTextGroupLength = 3;
        action = false;
        domain = "";
        constructor(t, n, r, i){
            super(t, n, r, i);
            if (!t || !t.appid || !t.key) {
                throw new fe("appid and key are required");
            }
            this.appid = t.appid?.trim();
            this.key = t.key?.trim();
            if (t.action) {
                this.action = true;
            }
            if (t.endpoint) {
                this.endpoint = t.endpoint;
            }
            if (t.fieldEndpoint) {
                this.fieldEndpoint = t.fieldEndpoint;
            }
            if (t.domain) {
                this.domain = t.domain;
                this.endpoint = this.fieldEndpoint;
            }
        }
        getDefaultRateLimit() {
            return {
                limit: 1,
                interval: 1550
            };
        }
        async translate(t) {
            let salt = Date.now().toString();
            let { endpoint } = this;
            let { appid, key } = this;
            let { text, from, to } = t;
            let sign = gi(appid + text + salt + key);
            if (this.domain) {
                sign = gi(appid + text + salt + this.domain + key);
            }
            let c = new URLSearchParams({
                from: ZD.get(from) || "auto",
                to: ZD.get(to) || to,
                q: text,
                salt,
                appid,
                sign
            });
            if (this.action) {
                c.set("action", "1");
            }
            if (this.domain) {
                c.set("domain", this.domain);
            }
            let g = new URL(endpoint);
            g.search = c.toString();
            let m = await super.request({
                url: g.toString(),
                retry: this.retry,
                timeout: this.requestTimeout
            });
            if (m.error_code) {
                throw new fe("API_SERVER_ERROR", m.error_msg);
            }
            let { trans_result, from: from_1 } = m;
            let h = trans_result.map(({ dst })=>dst);
            return {
                from: yRe.get(from_1) || from_1,
                to,
                text: h.join(`
`)
            };
        }
    };
    lte = JD;
}
