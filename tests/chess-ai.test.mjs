/** チェスの 相手の 検算。反則を しない・詰みを 見つける・勝ちきる・待たせない */
import * as C from "../src/todo_app_frontend/src/chess-rules.mjs";
import { chooseMove, evaluate, LEVELS } from "../src/todo_app_frontend/src/chess-ai.mjs";

let total = 0, failed = 0;
const check = (name, ok, detail = "") => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};
const seeded = x => () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };

check("強さは 3 段階", Object.keys(LEVELS).join() === "1,2,3");
check("はじめの 局面は 五分", evaluate(C.initialState()) === 0);
{
  // 左右は ちがっても よいが、白と 黒で 点が ちがっては いけない
  const a = C.fromFen("r1bq1rk1/ppp2ppp/2n2n2/3p4/3P4/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1");
  check("白と 黒を 同じに 数える", evaluate(a) === 0, String(evaluate(a)));
}

const play = async (fen, level, options = {}) => {
  const st = C.fromFen(fen);
  return C.moveText(st, await chooseMove(st, level, { random: seeded(3), ...options }));
};
for (const level of [2, 3]) {
  check(`1 手で 詰む 手を 見つける（強さ ${level}）`, (await play("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", level)) === "Ra8#");
  check(`ただで 取れる クイーンを 取る（強さ ${level}）`, (await play("4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1", level)) === "Nxd5");
}
check("2 手で 詰む 手を 見つける", (await play("7k/8/8/8/8/8/R7/1R4K1 w - - 0 1", 3, { budget: 4000 })).startsWith("R"));
check("勝って いる ときに ステイルメイトに しない", !["Qf7", "Qg6"].includes(await play("7k/8/5K2/8/8/8/6Q1/8 w - - 0 1", 3)));

for (const [name, fen] of [["クイーン", "8/8/8/3k4/8/8/8/Q3K3 w - - 0 1"], ["ルーク", "8/8/8/3k4/8/8/8/R3K3 w - - 0 1"]]) {
  const st = C.fromFen(fen), keys = [C.positionKey(st)];
  let why = null, n = 0;
  while (!why && n < 100) {
    const m = await chooseMove(st, 3, { keys, budget: 120 });
    C.doMove(st, m);
    keys.push(C.positionKey(st));
    why = C.ending(st, keys);
    n++;
  }
  check(`キングと ${name}で 詰ませる`, why === "mate", `${n} 手で ${why}`);
}

let illegal = 0, slowest = 0, plies = 0, won = 0;
for (let game = 0; game < 4; game++) {
  const st = C.initialState(), keys = [C.positionKey(st)], random = seeded(11 + game), strong = game % 2 ? C.BLACK : C.WHITE;
  let why = null;
  for (let i = 0; i < 160 && !why; i++) {
    const level = st.turn === strong ? 2 : 1, legal = C.legalMoves(st), at = Date.now();
    const m = await chooseMove(st, level, { random, keys });
    slowest = Math.max(slowest, Date.now() - at);
    if (!legal.includes(m)) { illegal++; break; }
    C.doMove(st, m);
    keys.push(C.positionKey(st));
    why = C.ending(st, keys);
    plies++;
  }
  if (why === "mate" && st.turn !== strong) won++;
}
check("反則を しない", illegal === 0, `${plies} 手`);
check("ふつうは 弱いに 勝つ", won >= 3, `${won}/4`);
{
  const st = C.fromFen("r1bq1rk1/ppp2ppp/2n2n2/3p4/3P4/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1"), at = Date.now();
  await chooseMove(st, 3);
  slowest = Math.max(slowest, Date.now() - at);
}
check("1 手 考えるのは 3 秒 いない", slowest < 3000, `${slowest} ミリ秒`);

console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
