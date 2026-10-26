import { Bu, em as responseJsonSchema } from "./Bu.js";
import { Ct, fe } from "./Ct.js";
import { T } from "./T.js";
import { G, Ue } from "./Ue.js";
import { Ui, Wp } from "./Ui.js";
import { ht, xe } from "./ht.js";
import { V, ve } from "./ve.js";
import { or, xa } from "./xa.js";
function ARe(e) {
    let t = "";
    let n = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let n_length = n.length;
    let i = 0;
    while(i < e){
        t += n.charAt(Math.floor(Math.random() * n_length));
        i += 1;
    }
    return t;
}
let Ate;
let Mte;
let lL;
let Ete;
export { ARe, Ate, Ete, Mte, lL };
let __wakaru_kte_initialized = false;
export function kte() {
    if (__wakaru_kte_initialized) {
        return;
    }
    __wakaru_kte_initialized = true;
    T();
    ht();
    xa();
    Ct();
    ve();
    Ue();
    Ui();
    Bu();
    Ate = `${V}-gemini-fake-user-key`;
    Mte = new Map(Wp);
    lL = class extends or {
        static langMap = Mte;
        provider = "custom";
        randomPrefix = "My user id is {{id}}. ";
        fakeId = "";
        constructor(t, n, r, i){
            super(t, n, r, i);
            this.immersiveProApiUrl = `${G.BASE_API}gemini/translate`;
            this.immersiveProStreamApiUrl = `${G.BASE_API}gemini/translate/stream`;
            if (!t) {
                t = {};
            }
            if (t.provider) {
                this.provider = t.provider;
            }
            if (t.randomPrefix && t.randomPrefix !== undefined) {
                this.randomPrefix = t.randomPrefix;
            }
            this.apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}";
            if (t?.apiUrl) {
                this.apiUrl = t.apiUrl;
            }
            this.maxTextGroupLength = this.maxTextGroupLength || 10;
            this.model = this.model || "gemini-1.5-pro-latest";
            this.initPro(t, r);
        }
        getLangMap() {
            return Mte;
        }
        usesOpenAIChatMessageShape() {
            return false;
        }
        getDefaultRateLimit() {
            return {
                limit: 1,
                interval: 1050
            };
        }
        getBatchStructuredOutputKind() {
            if (this.provider === "pro") {
                return "none";
            }
            try {
                if (new URL(this.apiUrl).hostname !== "generativelanguage.googleapis.com") {
                    return "none";
                }
            } catch  {
                return "none";
            }
            return "gemini";
        }
        async handleOptions({ systemPrompt, finalPrompt, payload, batchStructuredOutputKind = "none" }) {
            if (this.serviceConfig.keepGlossariesPrompt && /{{\d+}}/.test(payload.text)) {
                finalPrompt = finalPrompt.replace("return the original text", `${this.serviceConfig.keepGlossariesPrompt}return the original text `);
            }
            if (this.provider == "pro") {
                return this.handleProOptions(systemPrompt, finalPrompt, payload);
            }
            this.fakeId = "";
            if (this.randomPrefix && this.randomPrefix?.trim() && this.randomPrefix !== "none") {
                this.fakeId = await xe.getValue(Ate, "");
                if (!this.fakeId) {
                    this.fakeId = ARe(10);
                    await xe.setValue(Ate, this.fakeId);
                }
            }
            let o = this.getRandomKey();
            let a = {
                url: this.apiUrl.replace("{model}", this.model),
                method: "POST",
                headers: this.handleBodyHeaders({
                    "content-type": "application/json",
                    ...this.headerConfigs
                }),
                timeout: this.requestTimeout,
                retry: this.retry,
                signal: payload.signal
            };
            if (o) {
                a.url = a.url.replace("{key}", o);
            }
            let text = finalPrompt;
            if (this.randomPrefix && this.randomPrefix?.trim() && this.randomPrefix !== "none") {
                text = this.randomPrefix.replace("{{id}}", this.fakeId) + text;
            }
            let contents = this.mergePreAndAppendMessages([
                {
                    role: "user",
                    parts: [
                        {
                            text
                        }
                    ]
                }
            ]);
            contents = contents.map((m)=>({
                    role: m.role,
                    parts: m.parts || [
                        {
                            text: m.content
                        }
                    ]
                }));
            let generationConfig = this.bodyConfigs.generationConfig;
            let generationConfig_1 = {
                ...this.maxOutputTokens === undefined ? {} : {
                    maxOutputTokens: this.maxOutputTokens
                },
                ...generationConfig && typeof generationConfig === "object" ? generationConfig : {}
            };
            let g = this.handleBodyHeaders({
                contents,
                ...this.bodyConfigs,
                ...Object.keys(generationConfig_1).length ? {
                    generationConfig: generationConfig_1
                } : {}
            });
            if (batchStructuredOutputKind === "gemini") {
                g.generationConfig = {
                    ...g.generationConfig || {},
                    responseMimeType: "application/json",
                    responseJsonSchema
                };
            }
            if (systemPrompt) {
                g.systemInstruction = {
                    parts: [
                        {
                            text: systemPrompt
                        }
                    ]
                };
            }
            a.body = JSON.stringify(g, null, 2);
            return a;
        }
        parseBatchCompletionState(t) {
            if (this.provider === "pro") {
                return super.parseBatchCompletionState(t);
            }
            let n = t?.promptFeedback?.blockReason;
            if (!t?.candidates?.length && n) {
                return {
                    status: "refused",
                    reason: n
                };
            }
            let r = t?.candidates?.[0]?.finishReason;
            if (r === "MAX_TOKENS") {
                return {
                    status: "truncated",
                    reason: r
                };
            }
            if ([
                "SAFETY",
                "RECITATION",
                "BLOCKLIST",
                "PROHIBITED_CONTENT"
            ].includes(r)) {
                return {
                    status: "refused",
                    reason: r
                };
            }
            if (r === "STOP") {
                return {
                    status: "complete",
                    reason: r
                };
            }
            if (r) {
                return {
                    status: "refused",
                    reason: r
                };
            }
            return {
                status: "unknown"
            };
        }
        handleStreamOptions(t, n) {
            let r = false;
            t.onMessage = (o)=>{
                try {
                    debugger;
                    let a = JSON.parse(o.data);
                    let { candidates } = a;
                    if (!candidates || candidates.length === 0) {
                        return;
                    }
                    let { parts = [] } = candidates[0].content;
                    let u = parts[0].text;
                    if (u) {
                        n.onMessage?.(u);
                    }
                } catch (error) {
                    if (o.data.trim() !== "[DONE]") {
                        n.onError?.(error ?? new fe("Cannot parse response JSON"));
                    }
                    if (!r) {
                        n.onFinish?.("stop");
                        r = true;
                    }
                }
            };
            t.onError = (o)=>{
                n.onError?.(o);
            };
            t.onFinish = (o)=>{
                if (!r) {
                    n.onFinish?.(o);
                    r = true;
                }
            };
            if (n.messages) {
                t.body = JSON.stringify({
                    ...JSON.parse(t.body),
                    messages: n.messages
                });
            }
            t.responseType = "stream";
            let immersiveProStreamApiUrl = this.immersiveProStreamApiUrl;
            if (this.provider === "pro" && immersiveProStreamApiUrl) {
                t.url = immersiveProStreamApiUrl;
            }
            return t;
        }
        parseResponse(t) {
            if (t?.error) {
                return t.error;
            }
            if (this.provider == "pro") {
                return this.parseAIResponse(t);
            }
            let n = t?.candidates?.[0]?.content?.parts || [];
            let r = n[n.length - 1]?.text;
            if (!r && t?.promptFeedback) {
                throw new fe("parseResponse", JSON.stringify(t));
            }
            return r || "";
        }
        filterContent(t, n, r) {
            let i = "";
            if (this.provider == "pro") {
                i = super.filterContent(t, n, r);
            } else {
                i = super.filterContent(t, n, r);
            }
            let o = /{{(\d+)}}/g;
            let a;
            let s = new Set;
            while((a = o.exec(t)) !== null){
                s.add(a[1]);
            }
            return i.replace(/{{?\s*\b(\d+)\b\s*}}?/g, (u, c)=>{
                if (s.has(c)) {
                    return `{{${c}}}`;
                }
                return u;
            });
        }
        async rawRequest(t) {
            try {
                return await super.rawRequest(t);
            } catch (error) {
                if (error?.message) {
                    let r = this.parseAndFilterContentError(error.message);
                    if (r) {
                        return r;
                    }
                }
                throw error;
            }
        }
        parseAndFilterContentError(t) {
            try {
                let n = JSON.parse(t);
                if (n?.error && this.ignoreResReges.some((i)=>new RegExp(i).test(n?.error))) {
                    return n;
                }
                return null;
            } catch  {
                return null;
            }
        }
    };
    Ete = lL;
}
