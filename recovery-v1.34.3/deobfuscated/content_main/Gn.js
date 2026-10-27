import { Du } from "./Du.js";
import { Fx } from "./Fx.js";
import { GQ } from "./GQ.js";
import { Ig } from "./Ig.js";
import { M7 } from "./M7.js";
import { N7 } from "./N7.js";
import { N8 } from "./N8.js";
import { NH, OH } from "./OH.js";
import { Re, k } from "./Re.js";
import { St } from "./St.js";
import { T } from "./T.js";
import { Ue } from "./Ue.js";
import { Yr } from "./Ui.js";
import { Ur, nt } from "./Ur.js";
import { Va } from "./Va.js";
import { Yg } from "./Yg_2.js";
import { Yo } from "./Yo.js";
import { Zn } from "./Zn.js";
import { Zo } from "./Zo.js";
import { _n } from "./_n.js";
import { ai } from "./ai.js";
import { at } from "./at.js";
import { av } from "./av_2.js";
import { da } from "./da.js";
import { ht } from "./ht.js";
import { iY } from "./iY.js";
import { ir } from "./ir.js";
import { jT } from "./jT.js";
import { mr } from "./mr.js";
import { mt } from "./mt.js";
import { na } from "./na.js";
import { rr } from "./rr.js";
import { ss } from "./ss.js";
import { ta } from "./ta.js";
import { ut } from "./ut.js";
import { ve } from "./ve.js";
import { vl } from "./vl.js";
import { wn } from "./wn.js";
function We(e) {
    if (typeof e !== "string") {
        return "auto";
    }
    let t = e.toLowerCase();
    if (t === "und") {
        return "auto";
    }
    if (t === "zh" || t.startsWith("zh-hans")) {
        return "zh-CN";
    }
    if (t.startsWith("zh-hk")) {
        return "zh-HK";
    }
    if (t.startsWith("zh-hant") || t.startsWith("zh-tw") || t.startsWith("yue")) {
        return "zh-TW";
    }
    if (t.startsWith("zh-")) {
        return "zh-CN";
    }
    if (t === "iw") {
        return "he";
    }
    if (t === "jv") {
        return "jw";
    }
    let n = Yr.map((i)=>i.toLowerCase());
    let r = n.indexOf(t);
    if (r === -1) {
        if (t.indexOf("-") >= 0) {
            t = t.split("-")[0];
            let i = n.indexOf(t);
            if (i === -1) {
                return "auto";
            }
            return Yr[i];
        } else {
            return "auto";
        }
    } else {
        return Yr[r];
    }
}
let bY;
let s7e;
let SY;
let E7e;
let O7e;
let Dl;
let gY;
let mY;
let pY;
let fY;
let hY;
let yY;
export { Dl, E7e, O7e, SY, We, bY, fY, gY, hY, mY, pY, s7e, yY };
let __wakaru_Gn_initialized = false;
export function Gn() {
    if (__wakaru_Gn_initialized) {
        return;
    }
    __wakaru_Gn_initialized = true;
    T();
    Re();
    mr();
    rr();
    ss();
    Yo();
    ht();
    ut();
    Ur();
    Ig();
    ve();
    Ue();
    ir();
    OH();
    jT();
    wn();
    da();
    ai();
    at();
    Re();
    mt();
    ta();
    ta();
    av();
    M7();
    Va();
    _n();
    St();
    Yg();
    N8();
    Du();
    vl();
    GQ();
    na();
    iY();
    mt();
    Zn();
    Zo();
    N7();
    Fx();
    bY = [
        "api2",
        "aigw1",
        "analytics",
        "config",
        "ai",
        "lang-detect",
        "s"
    ];
    s7e = 30 * 60 * 1000;
    SY = [
        "forceAutoTranslate",
        "translationTheme",
        "translationMode",
        "translationThemePatterns",
        "selectTranslationFont",
        "enableWebViewInputTranslationDot"
    ];
    E7e = async ()=>{
        let e = [
            "zh-CN"
        ];
        try {
            e = await nt.i18n.getAcceptLanguages();
        } catch (error) {
            k.warn("get browser language error:", error);
        }
        let n = e.map((r)=>We(r)).find((r)=>NH.find((i)=>i === r));
        return n || "en";
    };
    O7e = [
        "pcFloatBall",
        "monkeyH5FloatBall"
    ];
    Dl = null;
    gY = "";
    mY = "";
    pY = null;
    fY = "";
    hY = "";
    yY = null;
}
