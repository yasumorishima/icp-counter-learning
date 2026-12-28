/**
 * 野球ロボットの 計算。画面なしで 動く（tests/ball.test.mjs）。ブロックの 動かし方は code-engine。
 * 試合では なく、守備と バッティングの「動き」を プログラムする。だから 組んだ とおりに、いつも 同じに 動く。
 *
 * 守備 { at: [x, y], ball: [x, y], to: "1" | "H", time } … 上から 見た 7×6 マス。1 つ 動くたびに ランナーも 進み、time を こえると 間に 合わない
 * 打撃 { pitch: "2222" } … 球の 高さを、投げてから 打てる 所まで 並べた もの（0 = 高すぎ 1 = 高い 2 = 真ん中 3 = 低い 4 = 低すぎ）。
 *                          1 つ 動くたびに 球が 1 つ 近づく。いちばん 後ろの 字が「打てる 所」
 */
import { runAll } from "./code-engine.mjs";

export const FIELD = { w: 7, h: 6 };
/** ベースの ある マス */
export const BASE = { H: [3, 5], 1: [5, 3], 2: [3, 1], 3: [1, 3] };
const STEP = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };

function field(set) {
  const s = { x: set.at[0], y: set.at[1], held: false, time: 0 }, [bx, by] = set.ball;
  return {
    pose: () => ({ ...s }),
    same: () => JSON.stringify(s),
    rest: () => ({}),
    ask: c => (c === "home" ? set.to === "H" : c === "right" ? bx > s.x : c === "left" ? bx < s.x : c === "down" ? by > s.y : by < s.y) && (c === "home" || !s.held),
    act(t) {
      s.time += 1;
      if (STEP[t]) {
        const x = s.x + STEP[t][0], y = s.y + STEP[t][1];
        if (x < 0 || y < 0 || x >= FIELD.w || y >= FIELD.h) return { kind: "edge", why: "edge" };
        s.x = x;
        s.y = y;
      } else if (t === "catch") {
        if (s.x !== bx || s.y !== by) return { kind: "nocatch", why: "nocatch" };
        s.held = true;
      } else {
        if (!s.held) return { kind: "noball", why: "noball" };
        const to = t === "toH" ? "H" : "1";
        if (s.time > set.time) return { kind: "late", to, why: "late" };
        return to === set.to ? { kind: "out", to, why: "clean" } : { kind: "wrong", to, why: "wrong" };
      }
      return s.time > set.time ? { kind: "late", why: "late" } : {};
    },
  };
}

function bat({ pitch }) {
  const s = { t: 0, bat: 2 }, last = pitch.length - 1, h = () => Number(pitch[Math.min(s.t, last)]), wide = () => h() === 0 || h() === 4;
  return {
    pose: () => ({ ...s, h: h() }),
    same: () => JSON.stringify(s),
    rest: () => ({}),
    ask: c => (c === "near" ? s.t === last : c === "high" ? h() < s.bat : c === "low" ? h() > s.bat : wide()),
    act(t) {
      if (t === "swing") {
        const why = s.t < last ? "early" : wide() ? "chase" : h() !== s.bat ? "height" : "";
        return why ? { kind: "miss", why } : { kind: "hit", why: "clean" };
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
