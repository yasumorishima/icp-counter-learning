/**
 * ロボの 冒険の 画面。ロボは 自分で 走り、「もし 穴 なら ジャンプ」の ような ブロックの とおりに 動く。5 つの 面が ある。
 *
 * 計算は robo-engine、見せ方は robo-director、絵は robo-view、ブロックを 組む 所は block-screen（野球と 共通）。
 * 開いた ときだけ 読み込む（index.js の import()）。記録は この 端末の 中だけに のこる。
 */
import { currentLang, t, th, tm } from "./i18n";
import { rubyHtml } from "./ruby";
import { createScreen, goHtml, gotHtml } from "./block-screen";
import { AND_LV, NOT_LAST, PROGRAMS, START, wordKey } from "./robo-blocks.mjs";
import { HEARTS, STAGES } from "./robo-stages.mjs";
import { together } from "./robo-engine.mjs";
import { advice } from "./robo-advice.mjs";
import { createDirector } from "./robo-director";
import { createSound } from "./robo-sound";
import { render } from "./robo-view";

const sound = createSound();
const team = {};
const PAGE = { run: "atk", fight: "def" };
const director = createDirector({
  sound,
  onTrace: (prog, d) => screen.onTrace({ prog, mine: prog !== "foe", row: d.row, trace: d.trace }),
  onMode: prog => screen.turnTo(PAGE[prog]),
  onFail,
  onOver,
});
sound.hold = () => director.paused;
const game = {
  S: director.S,
  set speed(v) { director.speed = v; },
  set paused(v) { director.paused = v; director.S.paused = v; },
  /** 速い ときは こまかく 分けて 進める。1 度に 進むと 当たる 所を とびこす */
  update(dt) {
    const n = Math.ceil(dt * director.speed / 0.02) || 1;
    for (let i = 0; i < n; i += 1) director.update(dt / n);
  },
};
/** play0 = 走り始めた ときの ブロック。途中で 組みかえたかを 見る */
let result = null, from = "1", play0 = "";

const o = {
  id: "rb", body: "robo-body", key: "block-robot.v1", game, sound,
  programs: PROGRAMS, start: START, groups: { atk: ["run"], def: ["fight"] }, stages: STAGES, speeds: [1, 2],
  labels: { field: "rb_field", atk: "rb_atk", def: "rb_def", foe: "rb_foe", foeWide: "rb_foeWide", locked: "rb_locked", later: "rb_later", quit: "rb_quit", all: "rb_all" },
  wordKey, nameKey: k => "rb_n_" + k, stageKey: x => "rb_w_" + x.id,
  aboutKey: (k, list, id) => `rb_${list === "acts" ? "s" : "d"}_${k}_${id}`,
  titleKey: (k, what) => (what === "act" ? "rb_do" : k === "run" ? "rb_whenRun" : "rb_whenFight"),
  notLast: NOT_LAST, together, andLevel: AND_LV, addFirst: true,
  foe: { rows: i => ({ foe: STAGES[i].foe.rows }), groups: () => [["foe"]] },
  notes: ({ ro, intro }) => (ro ? `<p class="bb-note">${th("rb_foeNote", tm("rb_f_" + STAGES[screen.at].foe.id))}</p>`
    : intro ? `<p class="bb-note">${th("rb_about")}</p><p class="bb-note bb-truth"><b>${th("rb_truth")}</b> ${th("rb_truthWhy")}</p>` : ""),
  sync,
  render: (ctx, W, H) => render(ctx, director.S, W, H),
  beforeIntro() { sound.music(null); director.intro(STAGES[screen.at], team); },
  introCard, overCard,
  firstTab: how => (how === "fight" && !screen.wide ? "def" : "atk"),
  play(how) { from = how; play0 = JSON.stringify(screen.mine()); director.start(STAGES[screen.at], team, how); },
};
const screen = createScreen(o);
sync();

function sync() { Object.assign(team, screen.mine()); }

function introCard() {
  const now = STAGES[screen.at];
  return `<div class="bb-vs"><h3>${th("rb_w_" + now.id)}<span class="bb-stars" role="img" aria-label="${t("bb_stars", now.stars)}">${"★".repeat(now.stars)}${"☆".repeat(5 - now.stars)}</span></h3>
    <p>${th("rb_f_" + now.foe.id)}：${th("rb_says_" + now.foe.id)}</p><div class="bb-two">${goHtml("go", "rb_start")}<a class="bb-go is-sub" href="#/program/free">${th("rb_free")}</a></div></div>`;
}

const tipFor = (last, slips) => advice(last, screen.mine(), screen.level(), screen.at, slips);
/** しくじった 行。その 後で 組みかえて あれば 何も しめさない */
const rowOf = last => (last?.own && JSON.stringify(last.own) === JSON.stringify(last.act) ? last.own : null);

function onFail(last) {
  // つぎに「もし」を 増やす とき、いま しくじった ものを はじめに 出す
  screen.want = tipFor(last, last.prog === "run" ? [last] : [])?.cond;
  screen.mark(rowOf(last));
}

function onOver(g) {
  const { win } = g, stars = !win ? 0 : from === "fight" ? 1 : g.hearts === HEARTS ? 3 : g.hearts >= 3 ? 2 : 1;
  const tip = stars === 3 || (win && from === "fight") ? null : tipFor(g.last, g.slips);
  if (tip) screen.want = tip.cond;
  result = { win, stars, tip, same: play0 === JSON.stringify(screen.mine()), end: win && screen.at === STAGES.length - 1, at: g.at, empty: g.last?.why === "empty", bolts: [g.got, g.total] };
  result.got = screen.over(win, stars);
  // 全部の 面を 出して 5 面だけ 勝った ときは、まだ 全部 クリアでは ない
  result.champ = result.end && screen.save.wins >= STAGES.length;
  screen.say(t(endKey()));
  if (!win) screen.mark(rowOf(g.last));
  screen.showOver(!win && g.last && !screen.wide ? PAGE[g.last.prog] : null);
}

const endKey = () => (result.champ ? "rb_clear" : result.win ? "rb_win" : result.empty ? "rb_timeup" : "rb_down");

function overCard() {
  const { win, end, stars, got, tip, at, bolts } = result, en = currentLang() === "en";
  // 英語の 文の 途中では、ブロックの 名前を 小文字で 始める
  const name = key => { const s = tm(key); return en ? s[0].toLowerCase() + s.slice(1) : s; };
  const lines = [
    ...(win ? [[from === "fight" ? "rb_starFrom" : stars < 3 ? "rb_star3" : "rb_perfect", ...bolts]] : []),
    ...(tip?.lines || (win ? [] : [[result.same ? "rb_t_read" : "rb_t_fixed"]])),
  ];
  const line = lines.map(([key, ...x]) => tm(key, ...x.map(y => (y.key ? name(y.key) : y)))).join(en ? " " : "");
  const buttons = win && !end ? goHtml("next", "rb_next") + goHtml("go", "bb_again", true)
    : !win && at === "fight" ? goHtml("go", "rb_retry", false, "fight") + goHtml("go", "bb_again", true)
      : goHtml("go", "bb_again") + goHtml("pick", "rb_pick", true);
  return `<div class="bb-res"><h3>${th(endKey())}${win ? `<span class="bb-stars" role="img" aria-label="${t("rb_star", stars)}">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>` : ""}</h3>${got.length ? gotHtml(got, o) : `<p>${rubyHtml(line)}</p>`}<div class="bb-btns">${buttons}</div></div>`;
}

export const renderRobo = screen.show;
/** ほかの 画面へ 移ったら 止める。もどると 同じ 所から 続く */
export const stopRobo = screen.stop;
