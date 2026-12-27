/**
 * ロボの 冒険の 計算（画面なしで 動く）。くじ引きは 1 つも 無い。**同じ ブロックなら、いつも 同じ 結果に なる**
 */
import { decide } from "./baseball-blocks.mjs";
import { HEARTS, STAGES } from "./robo-stages.mjs";

const PART = { pit: ["pit"], wide: ["pit", "wide"], mob: ["mob"], fly: ["mob", "fly"], box: ["box"], tall: ["box", "tall"], low: ["low"], zap: ["zap"] };
export const factsOf = (kind) => new Set(kind.split("+").flatMap((k) => PART[k]));
export function step(f, act) {
  const has = (x) => f.has(x), hurt = (why) => ({ r: "hurt", why }), cut = (...x) => {
    const n = new Set(f);
    for (const k of x) n.delete(k);
    return n.size ? { r: "again", f: n } : { r: "pass" };
  };
  if (act === "stop") return has("zap") ? cut("zap") : hurt("stuck");
  if (has("zap")) return hurt("zap");
  if (act === "beam") {
    if (has("fly")) return hurt("under");
    if (has("mob")) return cut("mob");
    if (has("tall")) return hurt("hard");
    if (has("box")) return cut("box");
    return hurt(has("pit") ? "fall" : "bump");
  }
  if (act === "slide") return has("mob") && !has("fly") ? hurt("mob") : has("box") ? hurt("bump") : has("pit") ? hurt("fall") : { r: "pass" };
  if (act === "jump" || act === "big") {
    if (has("mob")) return hurt(has("fly") ? "mob" : "hop");
    if (has("low")) return hurt("head");
    if (act === "jump" && has("wide")) return hurt("short");
    if (act === "jump" && has("tall")) return hurt("lowjump");
    return { r: "pass" };
  }
  return hurt(has("pit") ? "fall" : has("mob") ? "mob" : "bump");
}
const STANCE = { gair: ["guard", "air"] };
export const newFight = (foe, hearts = HEARTS) => ({ foe: foe, hp: foe.hp, me: hearts, turn: 0, left: foe.turns, last: null, power: false, next: null, over: null });
export function foeTurn(g) {
  g.turn++;
  let row = -1, trace = [], pose;
  if (g.next) {
    pose = g.next;
    g.next = null;
  } else {
    const f = /* @__PURE__ */ new Set();
    for (const n of [2, 3, 4]) if (g.turn % n === 0) f.add("n" + n);
    if (g.hp * 2 <= g.foe.hp) f.add("half");
    if (g.last) f.add({ beam: "wasBeam", punch: "wasPunch", kick: "wasKick", barrier: "wasBarrier", load: "wasLoad" }[g.last]);
    const d = decide(g.foe.rows, f);
    row = d.row;
    trace = d.trace;
    pose = d.act.do;
  }
  const facts = new Set(STANCE[pose] || [pose]);
  if (g.power) facts.add("full");
  g.pose = pose;
  g.facts = facts;
  return { pose, facts, row, trace };
}
export function clash(facts, act, power) {
  const has = (x) => facts.has(x), guard = has("guard"), air = has("air"), k = power ? 3 : 1;
  const hit = has("smash") ? 2 : has("rush") || has("shot") || air ? 1 : 0;
  switch (act) {
    case "beam":
      if (air) return { foe: 0, me: hit, why: "under" };
      if (guard) return power ? { foe: 3, me: 0, why: "pierce" } : { foe: 0, me: 0, why: "clang" };
      if (has("smash")) return { foe: 0, me: 2, why: "crushed" };
      return { foe: k, me: hit, why: hit ? "trade" : "hit" };
    case "punch":
      if (air) return { foe: 0, me: hit, why: "far" };
      if (guard) return { foe: 2 * k, me: 0, why: "break" };
      if (has("charge")) return { foe: 2 * k, me: 0, why: "cancel" };
      if (has("open")) return { foe: 0, me: 0, why: "far" };
      return { foe: 0, me: hit, why: has("smash") ? "crushed" : "ouch" };
    case "kick":
      if (guard) return { foe: 0, me: 0, why: "clang" };
      if (air) return { foe: 2 * k, me: 0, why: "airhit" };
      if (has("rush")) return { foe: k, me: 0, why: "stomp" };
      return { foe: 0, me: 0, why: has("shot") || has("smash") ? "dodge" : "whiff" };
    case "barrier":
      if (has("shot")) return { foe: 2, me: 0, why: "reflect" };
      if (has("smash")) return { foe: 0, me: 1, why: "cracked" };
      return { foe: 0, me: 0, why: hit ? "block" : "whiff" };
    default:
      return { foe: 0, me: hit, why: hit ? "ouch" : "load" };
  }
}
export function meTurn(g, rows) {
  const d = decide(rows, g.facts), act = d.act.do, c = clash(g.facts, act, g.power), attack = act !== "load" && act !== "barrier", used = g.power && attack;
  if (attack) g.power = false;
  if (act === "load") g.power = true;
  g.hp = Math.max(0, g.hp - c.foe);
  if (!g.hp) c.me = 0;
  g.me = Math.max(0, g.me - c.me);
  g.left--;
  g.last = act;
  if (g.pose === "charge" && c.why !== "cancel" && g.hp) g.next = "smash";
  g.over = g.hp === 0 ? "win" : g.me === 0 ? "lose" : g.left === 0 ? "empty" : null;
  return { ...d, ...c, act: d.act, power: used };
}

/** 「と」で つないで 意味が ある 組だけ（同時に 起きない 組は、1 度も 当たらない） */
const PAIRS = { run: STAGES.flatMap(s => s.course.map(k => [...factsOf(k)])), fight: [["guard", "air"]] };
export const together = (prog, a, b) => a !== b && (a === "full" || b === "full" || PAIRS[prog].some(x => x.includes(a) && x.includes(b)));

/** 1 つの ものを 越える まで（start は ものの 名前か、いま 見えて いる 条件）。ぶつかったら その わけを 返す（絵の ほうは robo-director の cross） */
export function crossing(rows, start) {
  let f = typeof start === "string" ? factsOf(start) : new Set(start);
  for (let n = 0; n < 6; n++) {
    const d = decide(rows, f), r = step(f, d.act.do);
    if (r.r === "pass") return null;
    if (r.r === "hurt") return { ...d, facts: f, why: r.why };
    f = r.f;
  }
  return { why: "stuck" };
}
