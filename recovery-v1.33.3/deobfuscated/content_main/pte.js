import { Ct, fe } from "./Ct.js";
import { T } from "./T.js";
import { _t, zn } from "./aZ.js";
let TRe;
let aC;
let tL;
let mte;
export { TRe, aC, mte, tL };
let __wakaru_pte_initialized = false;
export function pte() {
    if (__wakaru_pte_initialized) {
        return;
    }
    __wakaru_pte_initialized = true;
    T();
    zn();
    Ct();
    TRe = [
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
            "ja",
            "ja"
        ]
    ];
    aC = new Map(TRe);
    tL = class extends _t {
        static langMap = aC;
        token = "ssdj273ksdiwi923bsd9";
        constructor(t, n, r, i){
            super(t, n, r, i);
        }
        getDefaultRateLimit() {
            return {
                limit: 5,
                interval: 1050
            };
        }
        async translateList({ text, from, to }) {
            if (!aC.get(to)) {
                throw new fe(`Unsupported language: ${to}`);
            }
            if (from === "auto") {
                throw new fe("Unsupported language: auto");
            }
            let source = text;
            return {
                text: (await super.request({
                    retry: this.retry,
                    url: "https://api.interpreter.caiyunai.com/v1/translator",
                    headers: {
                        "content-type": "application/json",
                        "x-authorization": `token ${this.token}`
                    },
                    method: "POST",
                    body: JSON.stringify({
                        source,
                        trans_type: `${aC.get(from) || "auto"}2${aC.get(to)}`
                    }),
                    timeout: this.requestTimeout
                })).target,
                from,
                to
            };
        }
    };
    mte = tL;
}
