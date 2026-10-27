import { Xp } from "./Bt.js";
import { Bu, em as schema } from "./Bu.js";
import { St } from "./St.js";
import { T } from "./T.js";
import { G, Ue } from "./Ue.js";
import { Ui, Wp } from "./Ui.js";
import { or, xa } from "./xa.js";
let Ite;
let uL;
let Dte;
export { Dte, Ite, uL };
let __wakaru_Lte_initialized = false;
export function Lte() {
    if (__wakaru_Lte_initialized) {
        return;
    }
    __wakaru_Lte_initialized = true;
    T();
    St();
    xa();
    Ue();
    Ui();
    Bu();
    Ite = new Map(Wp);
    uL = class extends or {
        static langMap = Ite;
        constructor(t, n, r, i){
            super(t, n, r, i);
            this.immersiveProApiUrl = `${G.BASE_API}claude/translate`;
            this.immersiveProStreamApiUrl = `${G.BASE_API}claude/translate/stream`;
            this.model = this.model || "claude-3-haiku-20240307";
            this.apiUrl = Xp("https://api.anthropic.com/v1/messages", t.apiUrl, t.baseUrlApiPath);
            this.initPro(t, r);
        }
        getApiUrl() {
            return this.apiUrl;
        }
        getLangMap() {
            return Ite;
        }
        usesOpenAIChatMessageShape() {
            return false;
        }
        getDefaultRateLimit() {
            return {
                limit: 0.3,
                interval: 1050
            };
        }
        getBatchStructuredOutputKind() {
            if (this.provider === "pro") {
                return "none";
            }
            try {
                if (new URL(this.apiUrl).hostname !== "api.anthropic.com") {
                    return "none";
                }
            } catch  {
                return "none";
            }
            return "claude";
        }
        async handleOptions({ systemPrompt, finalPrompt, payload, batchStructuredOutputKind = "none" }) {
            if (this.provider === "pro") {
                return this.handleProOptions(systemPrompt, finalPrompt, payload);
            }
            let o = this.getRandomKey();
            let a = {
                url: this.apiUrl,
                method: "POST",
                headers: this.handleBodyHeaders({
                    "content-type": "application/json",
                    "x-api-key": o,
                    ...this.headerConfigs
                }),
                timeout: this.requestTimeout,
                retry: this.retry,
                signal: payload.signal
            };
            let s = {
                ...this.getMaxOutputTokensBodyConfig("max_tokens"),
                ...this.bodyConfigs,
                model: this.model,
                messages: this.mergePreAndAppendMessages([
                    {
                        role: "user",
                        content: finalPrompt
                    }
                ])
            };
            if (systemPrompt) {
                s.system = systemPrompt;
            }
            if (!isNaN(this.temperature)) {
                s.temperature = this.temperature;
            }
            if (batchStructuredOutputKind === "claude") {
                s.output_config = {
                    format: {
                        type: "json_schema",
                        schema
                    }
                };
            }
            let l = this.handleBodyHeaders(s);
            a.body = JSON.stringify(l, null, 2);
            return a;
        }
        parseResponse(t) {
            if (this.provider === "pro") {
                return this.parseAIResponse(t);
            }
            return t?.content?.find((r)=>r.type === "text")?.text || t?.content?.[0]?.text || "";
        }
        parseBatchCompletionState(t) {
            if (this.provider === "pro") {
                return super.parseBatchCompletionState(t);
            }
            let reason = t?.stop_reason;
            if (reason === "max_tokens" || reason === "model_context_window_exceeded") {
                return {
                    status: "truncated",
                    reason
                };
            }
            if (reason === "end_turn" || reason === "stop_sequence") {
                return {
                    status: "complete",
                    reason
                };
            }
            if (reason) {
                return {
                    status: "refused",
                    reason
                };
            }
            return {
                status: "unknown"
            };
        }
    };
    Dte = uL;
}
