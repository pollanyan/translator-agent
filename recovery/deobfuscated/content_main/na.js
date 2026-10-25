import { $e } from "./$e.js";
import { Gn, bY, s7e } from "./Gn.js";
import { Ig } from "./Ig.js";
import { Pe, bt } from "./Pe.js";
import { Re } from "./Re.js";
import { T } from "./T.js";
import { Fi, G, Tr, Ue } from "./Ue.js";
import { li } from "./X8.js";
import { Yg } from "./Yg_2.js";
import { Ve } from "./Zn.js";
import { Zo } from "./Zo.js";
import { _e } from "./_e.js";
import { _n } from "./_n.js";
import { Vc } from "./aZ.js";
import { ai } from "./ai.js";
import { da } from "./da.js";
import { gv } from "./gv.js";
import { ir } from "./ir.js";
import { co, ut } from "./ut.js";
import { Et, XM } from "./ve.js";
import { yt } from "./yt.js";
import { Cn, Ko, Pn, kl, rt, wr } from "./zfe.js";
async function Y4(e, t, n) {
    n = n || await Ai();
    let r = n.aiAssistants || [];
    let i = false;
    if (e == "edit" && YQ(t)) {
        for(let a = r.length - 1; a >= 0; a--){
            if (r[a].id === t.id) {
                r[a] = t;
                i = true;
            }
        }
    } else if (e === "add" && YQ(t)) {
        for(let a = r.length - 1; a >= 0; a--){
            if (r[a].id === t.id) {
                r.splice(a, 1);
            }
        }
        r.push(t);
        i = true;
    } else {
        for(let a = r.length - 1; a >= 0; a--){
            if (r[a].id === t.id) {
                r.splice(a, 1);
            }
        }
        i = true;
    }
    n.aiAssistants = r.sort((a, s)=>a.priority - s.priority);
    let o = await wr();
    o.aiAssistantIds = [
        ...new Set(r.map((a)=>a.id))
    ];
    try {
        await ys(n);
        await kl(o);
    } catch  {
        return false;
    }
    return i;
}
async function XEe(e, t) {
    (await Promise.allSettled(e.map((r)=>rt({
            url: `${G.BASE_AI_URL}api/plugins/${r}.json`
        })))).forEach((r)=>{
        if (r.status === "fulfilled") {
            let i = r.value;
            if (i) {
                Y4("add", i, t);
            }
        }
    });
}
async function e7e(e, t, n = true) {
    if (!e) {
        e = await bt();
    }
    if (!t) {
        t = await Ai();
    }
    let r = t.aiAssistants || [];
    if (co && r.length > 0) {
        return;
    }
    let i = (e.aiAssistantIds || []).filter((s)=>!r.find((l)=>l.id === s));
    let o = [];
    if (n) {
        let s = await tY();
        o = await n7e(t, s);
    }
    let a = [
        ...new Set([
            ...i,
            ...o
        ])
    ].filter((s)=>!s.startsWith("custom"));
    if (a.length !== 0) {
        XEe(a, t);
    }
}
function YQ(e) {
    return Cn(Ko(), e.extensionVersion);
}
function t7e(e, t) {
    if (t) {
        return !Cn(e.version, t);
    }
    return false;
}
function n7e(e, t) {
    let n = [];
    (e.aiAssistants || []).forEach((r)=>{
        if (t7e(r, t[r.id]?.version)) {
            n.push(r.id);
        }
    });
    return [
        ...new Set(n)
    ];
}
async function tY() {
    return (await rt({
        url: `${G.BASE_AI_URL}api/plugins/meta.json`
    }))?.plugins || {};
}
let YEe;
let KQ;
let Zg;
async function Qi() {
    let e = await Ve.local.get(XM);
    if (e) {
        let t = e;
        let n = t.tempTranslationUrlMatches || [];
        let r = n.filter((a)=>a.expiredAt > Date.now());
        let i = false;
        if (r.length !== n.length) {
            n = r;
            i = true;
        }
        let o = {
            ...t,
            tempTranslationUrlMatches: [
                ...n
            ]
        };
        if (i) {
            await ra(o);
        }
        fv(undefined, o);
        return o;
    } else {
        fv(undefined, {});
        return {};
    }
}
async function ra(e) {
    await Ve.local.set(XM, e);
    fv(undefined, e);
}
function fv(e, t) {
    y7e(t.managedHostProbes?.s?.hostName);
    if (e) {
        b7e(e, t);
    }
}
function y7e(e) {
    let t = Fi();
    let n = e || t;
    Tr.updateCoreHostName(n, {
        reason: e ? "static_probe" : "default",
        subdomains: [
            "s"
        ],
        force: !e
    });
}
function b7e(e, t) {
    if (!(Et() || Tr.isTestEnvironmentForced())) {
        for (let n of bY){
            if (n !== "s") {
                T7e(e, t, n);
            }
        }
    }
}
function T7e(e, t, n) {
    let r = x7e(e, n);
    let i = r[0] || Fi();
    let o = t.managedHostProbes?.[n];
    let a = Tr.getCoreHostState(n);
    if (a.reason === "acceleration") {
        return;
    }
    if (r.length > 1 && o?.hostNamesSignature === w7e(r) && A7e(o?.checkedAt) && r.includes(o?.hostName || "") && o?.hostName !== i) {
        Tr.updateCoreHostName(o.hostName, {
            reason: "backup",
            subdomains: [
                n
            ]
        });
        return;
    }
    if (a.reason === "backup") {
        Tr.updateCoreHostName(i, {
            reason: "default",
            subdomains: [
                n
            ]
        });
    }
}
function x7e(e, t) {
    return Vc([
        Fi(),
        ...v7e(e?.managedHostStrategy?.backup, t)
    ]);
}
function v7e(e, t) {
    return S7e(e).flatMap((n)=>{
        if (!n.host || !C7e(n, t)) {
            return [];
        }
        return [
            n.host
        ];
    });
}
function S7e(e) {
    if (e) {
        if (Array.isArray(e)) {
            return e;
        }
        return [
            e
        ];
    }
    return [];
}
function C7e(e, t) {
    if (e.subdomains === "all") {
        return bY.includes(t);
    }
    return e.subdomains.includes(t);
}
function w7e(e) {
    return e.join(",");
}
function A7e(e) {
    return !!e && Date.now() - e < s7e;
}
function Ai() {
    return Qi();
}
function ys(e) {
    return ra(e);
}
export { A7e, Ai, C7e, KQ, Qi, S7e, T7e, XEe, Y4, YEe, YQ, Zg, b7e, e7e, fv, n7e, ra, t7e, tY, v7e, w7e, x7e, y7e, ys };
let __wakaru_na_initialized = false;
export function na() {
    if (__wakaru_na_initialized) {
        return;
    }
    __wakaru_na_initialized = true;
    T();
    ai();
    Pe();
    Pn();
    Gn();
    yt();
    Zo();
    da();
    ir();
    Yg();
    _e();
    $e();
    Re();
    gv();
    Ue();
    Ig();
    _n();
    ut();
    YEe = [
        "prompt",
        "systemPrompt",
        "multiplePrompt",
        "multipleSystemPrompt",
        "subtitlePrompt",
        "langOverrides"
    ];
    KQ = [
        "multiplePrompt",
        "multipleSystemPrompt",
        "translationTextSeparator"
    ];
    Zg = li(e7e, 1500);
}
