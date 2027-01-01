/**
 * 野球ロボットの 計算。画面なしで 動く（tests/ball.test.mjs）。ブロックの 動かし方は code-engine。
 * 試合では なく、守備と バッティングの「動き」を プログラムする。だから 組んだ とおりに、いつも 同じに 動く。
 *
 * 守備 { at: [x, y], ball: [x, y], to: "1" | "2" | "3" | "H", time, two, need } … 上から 見た 7×6 マス。1 つ 動くたびに ランナーも 進み、time を こえると 間に 合わない。
 *                          two = ダブルプレー（1 度に 2 つ アウト）。true = ランナー 一塁、"3" = 一・二塁、"H" = 満塁。
 *                          いちばん 前の ランナー（leadOf）から 先に、ふむか 投げるかで アウトに する。2 つ目は のこりの どの 塁でも いい。
 *                          need: 3 = トリプルプレー（1 度に 3 つ アウト）。後ろの ランナーを 先に 取ると、前の ランナーは 走らなくて よく なる。だから 前から 順に 取る
 *                          投げた あとは、受けた 人が ボールを 持って いて（rel）、次の「投げる」は そこから 投げる
 * 打撃 { pitch: "2222" } … 球の 高さを、投げてから 打てる 所まで 並べた もの（0 = 高すぎ 1 = 高い 2 = 真ん中 3 = 低い 4 = 低すぎ）。
 *                          1 つ 動くたびに 球が 1 つ 近づく。いちばん 後ろの 字が「打てる 所」。
 *                          gap: "L" | "C" | "R" … 守る 人の いない 所。そこへ 打つ（無ければ どこへ 打っても いい）
 */
import { runAll } from "./code-engine.mjs";

export const FIELD = { w: 7, h: 6 };
/** ベースの ある マス */
export const BASE = { H: [3, 5], 1: [5, 3], 2: [3, 1], 3: [1, 3] };
/** ダブルプレーの、いちばん 前の ランナーが 行く 塁。ランナーは そこから 一塁まで、どの 塁へも 走って いる */
export const leadOf = set => (set.two === true ? "2" : set.two || set.to);
export const goingTo = set => (set.two ? ["H", "3", "2", "1"].slice(["H", "3", "2", "1"].indexOf(leadOf(set))) : [set.to]);
const STEP = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };

function field(set) {
  const s = { x: set.at[0], y: set.at[1], held: false, time: 0, ...(set.two && { outs: [], rel: "" }) }, [bx, by] = set.ball;
  const [gx, gy] = BASE[leadOf(set)], runs = goingTo(set);
  /** その 塁で アウトに する。ダブルプレーは 2 つ、トリプルプレーは 3 つ 取ったら 終わり */
  const out = (to, kind) => {
    if (!runs.includes(to)) return { kind: "wrong", to, why: set.two ? "norunner" : "wrong" };
    if (!set.two) return { kind: "out", to, why: "clean" };
    if (s.outs.some(o => o.to === to)) return { kind: "wrong", to, why: "already" };
    if (!s.outs.length && to !== runs[0]) return { kind: "wrong", to, why: "needtwo" + runs[0] };
    if (s.outs.length && runs.indexOf(to) < runs.indexOf(s.outs.at(-1).to)) return { kind: "wrong", to, why: "order" };
    s.outs = [...s.outs, { to, time: s.time }];
    if (kind === "relay") s.rel = to;
    const rest = (set.need || 2) - s.outs.length;
    if (!rest) return { kind: "out", to, why: "clean" };
    return { kind: set.need ? "more" + rest : kind, ...(kind === "relay" && { to }) };
  };
  const ASK = {
    home: () => runs.includes("H"), two: () => runs.includes("2"), three: () => runs.includes("3"), double: () => !!set.two && !set.need, here: () => s.x === bx && s.y === by, col: () => s.x === bx, base: () => s.x === gx && s.y === gy,
    right: () => !s.held && bx > s.x, left: () => !s.held && bx < s.x, down: () => !s.held && by > s.y, up: () => !s.held && by < s.y,
  };
  return {
    pose: () => ({ ...s }),
    same: () => JSON.stringify(s),
    rest: () => ({}),
    ask: c => ASK[c](),
    act(t) {
      s.time += 1;
      if (STEP[t]) {
        const x = s.x + STEP[t][0], y = s.y + STEP[t][1];
        if (x < 0 || y < 0 || x >= FIELD.w || y >= FIELD.h) return { kind: "edge", why: "edge" };
        s.x = x;
        s.y = y;
      } else if (s.rel && (t === "catch" || t === "touch")) {
        return { kind: "noball", why: "gone" };
      } else if (t === "catch") {
        if (s.x !== bx || s.y !== by) return { kind: "nocatch", why: "nocatch" };
        s.held = true;
      } else if (t === "touch") {
        if (!s.held) return { kind: "noball", why: "noball" };
        const on = runs.find(k => BASE[k][0] === s.x && BASE[k][1] === s.y);
        if (!on) return { kind: "nobase", why: "nobase" };
        if (s.time > set.time) return { kind: "late", why: "late" };
        const { to, ...got } = out(on, "touch"); // ふんだ ときは、ボールは ロボットが 持った まま
        return got;
      } else {
        if (!s.held) return { kind: "noball", why: "noball" };
        const to = t.slice(2);
        if (s.time > set.time) return { kind: "late", to, why: "late" };
        return out(to, "relay");
      }
      return s.time > set.time ? { kind: "late", why: "late" } : {};
    },
  };
}

const AIM = { swing: "C", swingL: "L", swingR: "R" };

function bat({ pitch, gap }) {
  const s = { t: 0, bat: 2 }, last = pitch.length - 1, h = () => Number(pitch[Math.min(s.t, last)]), wide = () => h() === 0 || h() === 4;
  return {
    pose: () => ({ ...s, h: h() }),
    same: () => JSON.stringify(s),
    rest: () => ({}),
    ask: c => (c === "near" ? s.t === last : c === "high" ? h() < s.bat : c === "low" ? h() > s.bat : c === "gapR" ? gap === "R" : c === "gapL" ? gap === "L" : wide()),
    act(t) {
      if (AIM[t]) {
        const why = s.t < last ? "early" : wide() ? "chase" : h() !== s.bat ? "height" : "", aim = AIM[t];
        if (why) return { kind: "miss", why };
        return gap && gap !== aim ? { kind: "caught", aim, why: "caught" } : { kind: "hit", aim, why: "clean" };
      }
      // いちばん 上・下より 先へは 動かない。動かなかった ことを 言う
      const kind = t === "higher" && s.bat === 1 ? "top" : t === "lower" && s.bat === 3 ? "bottom" : t;
      if (t === "higher") s.bat = Math.max(1, s.bat - 1);
      if (t === "lower") s.bat = Math.min(3, s.bat + 1);
      if (s.t < last) { s.t += 1; return { kind }; }
      return wide() ? { kind: "take", why: "clean" } : { kind: "look", why: "look" };
    },
  };
}

export function run(prog, sets) {
  const got = runAll(prog, sets, set => (set.pitch ? bat(set) : field(set)));
  // くり返しの 中で 1 歩ごとに 捕ろうと して いる ときは、歩数では なく 捕る 場所が ちがう
  if (got.end.why === "nocatch" && got.steps.at(-1).loops.length) got.end.why = "tooSoon";
  return got;
}
