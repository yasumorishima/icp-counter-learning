/**
 * ブロック野球の 画面。選手を ボタンでは なく ブロックで 動かし、弱い 順に 5 チームの ロボットと 戦う。
 *
 * 試合の 計算は baseball-engine、見せ方は baseball-director、絵は baseball-view、ブロックを 組む 所は block-screen。
 * 開いた ときだけ 読み込む（index.js の import()）。記録は この 端末の 中だけに のこる。
 */
import { t, th, tm } from "./i18n";
import { rubyHtml } from "./ruby";
import { createScreen, goHtml, gotHtml } from "./block-screen";
import { PROGRAMS, START, together, wordKey } from "./baseball-blocks.mjs";
import { HOME, TEAMS } from "./baseball-teams.mjs";
import { advice } from "./baseball-advice.mjs";
import { makeCamera } from "./baseball-camera";
import { createDirector } from "./baseball-director";
import { createSound } from "./baseball-sound";
import { render } from "./baseball-view";

const sound = createSound();
const team = {};
/** 1 球ごとの 声は 多すぎるので、打席の 結果と 回の 変わり目だけ 読み上げに わたす */
const QUIET = ["bb_ball", "bb_strike", "bb_miss", "bb_foul"];
const game = createDirector({
  sound,
  onTrace: x => screen.onTrace(x),
  onTurn: half => screen.turnTo(half ? "def" : "atk"),
  onSay: (key, args) => { if (!QUIET.includes(key)) screen.say(t(key, ...args)); },
  onAsk: half => screen.ask(half ? "bb_throw" : "bb_nextBall"),
  onOver,
});
game.cam = makeCamera();
let result = null;

const GROUP = { atk: ["bat", "run"], def: ["pitch", "field"] };
const o = {
  id: "bb", body: "yakyu-body", key: "baseball.v1", game, sound,
  programs: PROGRAMS, start: START, groups: GROUP, stages: TEAMS, speeds: [1, 2, 4],
  labels: { field: "bb_field", atk: "bb_atk", def: "bb_def", foe: "bb_foe", foeWide: "bb_foeWide", locked: "bb_locked", later: "bb_later", start: "bb_start", all: "bb_all" },
  wordKey, nameKey: k => "bb_n_" + k, stageKey: x => "bb_t_" + x.id,
  aboutKey: (k, list, id) => (list === "acts" ? `bb_s_${k}_${id}` : list === "places" ? "bb_dp_" + id : "bb_d_" + (k === "bat" || k === "pitch" ? "" : k + "_") + id),
  titleKey: (k, what) => ({ cond: "bb_when", act: k === "pitch" ? "bb_which" : "bb_what", place: "bb_where" })[what],
  /** いちばん 下の 行（いつも・ちがうなら）では 使えない もの。投げる 前や 打つ 前に 決める ため */
  notLast: ["steal", "fin", "fback"], together, andLevel: 2,
  foe: {
    rows: i => TEAMS[i],
    // 相手の ブロックは、いま 向き合って いる ほうを 先に
    groups: playing => (playing && game.game && game.game.half === 1 ? [GROUP.atk, GROUP.def] : [GROUP.def, GROUP.atk]),
  },
  foeNote: () => th("bb_foeNote", tm("bb_t_" + TEAMS[screen.at].id)),
  intro() {
    const now = TEAMS[screen.at];
    return { name: th("bb_t_" + now.id), says: th("bb_says_" + now.id), truth: th("bb_truth"), why: th("bb_truthWhy"), how: `${th("bb_about")}<br>${th("bb_rules")}` };
  },
  sync,
  render: (ctx, W, H) => render(ctx, game.cam, game.S, W, H, game.time),
  beforeIntro: () => game.intro(TEAMS[screen.at], team),
  overCard,
  guide,
  // まだ 1 度も 変えた ことが ない 子に、押せる 所を 見せる
  hint: (tuned, playing) => (playing ? (!game.fresh && suggest() ? ".is-bat .bb-add" : "") : tuned ? "" : ".is-bat .is-last .is-act"),
  point: () => (game.note ? { prog: game.note.prog, row: screen.mine()[game.note.prog].indexOf(game.note.act) } : null),
  next: () => { game.turn = false; },
  play: () => game.start(TEAMS[screen.at], team, (Math.random() * 2 ** 31) | 0),
};
const screen = createScreen(o);
sync();

function sync() { Object.assign(team, HOME, screen.mine()); }

function onOver(g) {
  const win = g.winner === 0, got = screen.over(win);
  result = { at: screen.at, blocks: JSON.stringify(screen.mine()), win, champ: win && screen.at === 4, draw: g.winner < 0, score: g.score.slice(), got, called: !!g.called, tip: win ? null : advice(g, screen.mine(), screen.level()) };
  screen.say(t("bb_score", t(endKey()), ...result.score));
  screen.showOver();
}

function guide(phase) {
  if (phase === "plan") {
    const same = result && !result.win && result.at === screen.at && result.blocks === JSON.stringify(screen.mine());
    return `${same && result.tip ? `${rubyHtml(tipText(result.tip))} ` : ""}${th("bb_g_plan")}`;
  }
  const n = game.note, now = th(game.game.half ? (game.fresh ? "bb_g_def" : "bb_g_def2") : game.fresh ? "bb_g_atk" : "bb_g_atk2");
  // 攻守が 入れかわった ときは、前の 球の 話を 混ぜない
  if (game.fresh) return `${game.swap ? `<b>${th("bb_g_swap")}</b> ` : ""}${now}`;
  const word = id => tm(wordKey("bat", "conds", id)), more = suggest();
  if (more) screen.want = more;
  return `${n?.text ? `<b>${n.came ? `${th("bb_g_came", ...n.came.map(word))} ` : ""}${th("bb_g_last", screen.rowText(n.prog, n.act), n.text)}</b> ` : ""}${more ? th("bb_g_more", word(more)) : now}`;
}
/** うまく いかない 球が 続いた とき、足して みると よい「もし」。無ければ null */
function suggest() {
  const n = game.note, rows = screen.mine().bat, id = n?.came?.[0];
  if (!id || game.game.half || game.poor < 2 || rows.length >= PROGRAMS.bat.rows[screen.level()] || rows.some(r => r.if?.includes(id))) return null;
  return PROGRAMS.bat.conds.some(c => c.id === id && c.lv <= screen.level()) ? id : null;
}
const tipText = tip => tm(tip[0], ...tip.slice(1).map(x => (x.key ? tm(x.key) : x)));

const endKey = () => (result.champ ? "bb_champ" : result.win ? "bb_win" : result.draw ? "bb_draw" : "bb_lose");

function overCard() {
  const { win, champ, score, got, tip, called } = result;
  const line = tip && tipText(tip);
  return `<div class="bb-res"><h3>${th(endKey())}<span class="bb-sc">${score[0]} − ${score[1]}</span></h3>${called ? `<p>${th("bb_called")}</p>` : ""}${got.length ? gotHtml(got, o) : line ? `<p>${rubyHtml(line)}</p>` : ""}<div class="bb-btns">${win && !champ ? goHtml("next", "bb_next") + goHtml("plan", "bb_again", true) : goHtml("plan", win ? "bb_again" : "bb_fix") + goHtml("pick", "bb_choose", true)}</div></div>`;
}

export const renderBaseball = screen.show;
/** ほかの 画面へ 移ったら 止める。もどると 同じ 所から 続く */
export const stopBaseball = screen.stop;
