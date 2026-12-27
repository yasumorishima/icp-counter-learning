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
  onOver,
});
game.cam = makeCamera();
let result = null;

const GROUP = { atk: ["bat", "run"], def: ["pitch", "field"] };
const o = {
  id: "bb", body: "yakyu-body", key: "baseball.v1", game, sound,
  programs: PROGRAMS, start: START, groups: GROUP, stages: TEAMS, speeds: [1, 2, 4],
  labels: { field: "bb_field", atk: "bb_atk", def: "bb_def", foe: "bb_foe", foeWide: "bb_foeWide", locked: "bb_locked", later: "bb_later", quit: "bb_quit", all: "bb_all" },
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
  notes: ({ ro, intro }) => (ro ? `<p class="bb-note">${th("bb_foeNote", tm("bb_t_" + TEAMS[screen.at].id))}</p>`
    : intro ? `<p class="bb-note">${th("bb_about")} ${th("bb_rules")}</p><p class="bb-note bb-truth"><b>${th("bb_truth")}</b> ${th("bb_truthWhy")}</p>` : ""),
  sync,
  render: (ctx, W, H) => render(ctx, game.cam, game.S, W, H, game.time),
  beforeIntro: () => game.intro(TEAMS[screen.at], team),
  introCard, overCard,
  play: () => game.start(TEAMS[screen.at], team, (Math.random() * 2 ** 31) | 0),
};
const screen = createScreen(o);
sync();

function sync() { Object.assign(team, HOME, screen.mine()); }

function introCard() {
  const now = TEAMS[screen.at];
  return `<div class="bb-vs"><h3>${th("bb_t_" + now.id)}<span class="bb-stars" role="img" aria-label="${t("bb_stars", now.stars)}">${"★".repeat(now.stars)}${"☆".repeat(5 - now.stars)}</span></h3>
    <p>${th("bb_says_" + now.id)}</p><p class="bb-luck">${th("bb_luck")}</p>${goHtml("go", "bb_start")}</div>`;
}

function onOver(g) {
  const win = g.winner === 0, got = screen.over(win);
  result = { win, champ: win && screen.at === 4, draw: g.winner < 0, score: g.score.slice(), got, called: !!g.called, tip: win ? null : advice(g, screen.mine(), screen.level()) };
  screen.say(t("bb_score", t(endKey()), ...result.score));
  screen.showOver();
}

const endKey = () => (result.champ ? "bb_champ" : result.win ? "bb_win" : result.draw ? "bb_draw" : "bb_lose");

function overCard() {
  const { win, champ, score, got, tip, called } = result;
  const line = tip && tm(tip[0], ...tip.slice(1).map(x => (x.key ? tm(x.key) : x)));
  return `<div class="bb-res"><h3>${th(endKey())}<span class="bb-sc">${score[0]} − ${score[1]}</span></h3>${called ? `<p>${th("bb_called")}</p>` : ""}${got.length ? gotHtml(got, o) : line ? `<p>${rubyHtml(line)}</p>` : ""}<div class="bb-btns">${win && !champ ? goHtml("next", "bb_next") + goHtml("go", "bb_again", true) : goHtml("go", "bb_again") + goHtml("pick", "bb_choose", true)}</div></div>`;
}

export const renderBaseball = screen.show;
/** ほかの 画面へ 移ったら 止める。もどると 同じ 所から 続く */
export const stopBaseball = screen.stop;
