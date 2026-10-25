import { Gn } from "./Gn.js";
import { Ht } from "./Ht_2.js";
import { Ig } from "./Ig.js";
import { Re } from "./Re.js";
import { T } from "./T.js";
import { _u } from "./_u.js";
import { a0 } from "./a0.js";
import { at } from "./at.js";
import { el } from "./el.js";
import { ht } from "./ht.js";
import { ia } from "./ia.js";
import { ir } from "./ir.js";
import { na } from "./na.js";
import { qc } from "./qc.js";
import { rr } from "./rr.js";
import { tl } from "./tl.js";
let wPe;
export { wPe };
let __wakaru_Qa_initialized = false;
export function Qa() {
    if (__wakaru_Qa_initialized) {
        return;
    }
    __wakaru_Qa_initialized = true;
    T();
    rr();
    ht();
    ir();
    Ig();
    _u();
    Ht();
    Gn();
    ia();
    qc();
    na();
    ir();
    Re();
    el();
    at();
    a0();
    tl();
    wPe = [
        "prompt",
        "systemPrompt",
        "multipleSystemPrompt",
        "multiplePrompt",
        "subtitlePrompt"
    ];
}
