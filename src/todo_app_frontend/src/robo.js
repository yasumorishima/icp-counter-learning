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
import { decide } from "./baseball-blocks.mjs";
import { advice, adviceNow } from "./robo-advice.mjs";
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
  onAsk: () => screen.ask(turnKey()),
});
sound.hold = () => director.paused;
const game = {
  S: director.S,
  set speed(v) { director.speed = v; },
  set paused(v) { director.paused = v; director.S.paused = v && director.S.mode !== "intro"; },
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
  labels: { field: "rb_field", atk: "rb_atk", def: "rb_def", foe: "rb_foe", foeWide: "rb_foeWide", locked: "rb_locked", later: "rb_later", start: "rb_start", all: "rb_all" },
  wordKey, nameKey: k => "rb_n_" + k, stageKey: x => "rb_w_" + x.id,
  aboutKey: (k, list, id) => `rb_${list === "acts" ? "s" : "d"}_${k}_${id}`,
  titleKey: (k, what) => (what === "act" ? "rb_do" : k === "run" ? "rb_whenRun" : "rb_whenFight"),
  notLast: NOT_LAST, together, andLevel: AND_LV, addFirst: true,
  foe: { rows: i => ({ foe: STAGES[i].foe.rows }), groups: () => [["foe"]] },
  foeNote: () => th("rb_foeNote", tm("rb_f_" + STAGES[screen.at].foe.id)),
  intro() {
    const now = STAGES[screen.at];
    return {
      name: th("rb_w_" + now.id), says: `${th("rb_f_" + now.foe.id)}：${th("rb_says_" + now.foe.id)}`,
      truth: th("rb_truth"), why: th("rb_truthWhy"), how: th("rb_about"), link: `<a href="#/program/free">${th("rb_free")}</a>`,
    };
  },
  sync,
  render: (ctx, W, H) => render(ctx, director.S, W, H),
  turnKey,
  hint(tuned, playing) {
    const a = director.ask;
    if (playing) return a?.fail && !fixed(a) && tipNow(a)?.lines.some(l => l[0] === "rb_t_add") ? `.is-${a.last.prog} .bb-add` : "";
    return lack() ? ".is-run .bb-add" : tuned ? "" : ".is-run .is-act";
  },
  next: () => { director.ask = null; },
  guide,
  point() {
    const a = director.ask;
    return a?.prog ? { prog: a.prog, row: decide(screen.mine()[a.prog], a.facts).row } : null;
  },
  beforeIntro() { sound.music(null); director.intro(STAGES[screen.at], team); },
  overCard,
  firstTab: how => (how === "fight" && !screen.wide ? "def" : "atk"),
  play(how) { from = how; play0 = JSON.stringify(screen.mine()); director.start(STAGES[screen.at], team, how); },
};
const screen = createScreen(o);
sync();

function sync() { Object.assign(team, screen.mine()); }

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
  result = { win, stars, tip, at0: screen.at, same: play0 === JSON.stringify(screen.mine()), end: win && screen.at === STAGES.length - 1, at: g.at, empty: g.last?.why === "empty", bolts: [g.got, g.total] };
  result.got = screen.over(win, stars);
  // 全部の 面を 出して 5 面だけ 勝った ときは、まだ 全部 クリアでは ない
  result.champ = result.end && screen.save.wins >= STAGES.length;
  screen.say(t(endKey()));
  // 勝ったのに 赤い 行が 残ると、まちがえたように 見える
  if (win) screen.mark(null);
  if (!win) screen.mark(rowOf(g.last));
  screen.showOver(!win && g.last && !screen.wide ? PAGE[g.last.prog] : null);
}

/** 前に 見える もの。広い 穴を「穴と 広い 穴」の ように 2 度 言わない */
const SAME = { wide: "pit", fly: "mob", tall: "box" };
const names = (prog, facts) => {
  const all = [...facts].filter(f => !(prog === "run" && [...facts].some(x => SAME[x] === f)));
  return all.map(f => tm(wordKey(prog, "conds", f))).join(tm("bb_g_and"));
};

const tipNow = a => adviceNow(a.last, screen.mine(), screen.level(), screen.at);
/** しくじった 所の ブロックを 組みかえたか（組みかえて いれば、同じ 所を もう一度 できる） */
const fixed = a => decide(screen.mine()[a.last.prog], new Set(a.facts)).act.do !== a.last.act.do;
function turnKey() {
  const a = director.ask;
  return a?.fail ? (fixed(a) && a.last.prog === "run" ? "rb_again" : "rb_onward") : "rb_try";
}

/** この 先に 出て くるのに、まだ「もし」が 無い もの。行を 足せない ときは 言わない */
const ahead = () => [...new Set(STAGES[screen.at].course.flatMap(kind => kind.split("+")))];
function lack() {
  const rows = screen.mine().run, has = id => rows.some(r => r.if?.includes(id));
  if (rows.length >= PROGRAMS.run.rows[screen.level()]) return null;
  return ahead().find(id => !has(id) && !has(SAME[id]) && PROGRAMS.run.conds.some(c => c.id === id && c.lv <= screen.level())) || null;
}

function guide(phase) {
  if (phase === "plan") {
    const same = result && !result.win && result.at0 === screen.at && play0 === JSON.stringify(screen.mine());
    return same && result.tip ? rubyHtml(tipText(result.tip.lines)) + th("rb_g_fix") : plan();
  }
  const a = director.ask;
  if (!a) return "";
  if (a.fail) {
    if (fixed(a)) return th(a.last.prog === "run" ? "rb_g_fixed" : "rb_g_fixedFight");
    const tip = tipNow(a);
    if (tip) screen.want = tip.cond;
    return `<b>${rubyHtml(a.fail)}</b> ${tip ? rubyHtml(tipText(tip.lines)) : th("rb_g_fail")}`;
  }
  const mine = screen.mine()[a.prog], d = decide(mine, a.facts), row = screen.rowText(a.prog, d.act);
  // パワー満タンは 敵の 動きでは ない
  const seen = names(a.prog, [...a.facts].filter(f => f !== "full"));
  return `${a.note ? `${rubyHtml(a.note)} ` : ""}<b>${th(a.prog === "run" ? "rb_g_see" : "rb_g_foe", seen)}</b> ${th(d.act.if ? "rb_g_use" : "rb_g_else", row)}`;
}

const endKey = () => (result.champ ? "rb_clear" : result.win ? "rb_win" : result.empty ? "rb_timeup" : "rb_down");

/** 決める 時間の ことば。この 先に 何が あるかを 先に 言う */
function plan() {
  const word = id => tm(wordKey("run", "conds", id)), no = lack();
  if (no) screen.want = no;
  return `<b>${th("rb_g_ahead", ahead().map(word).join(tm("rb_g_dot")))}</b> ${no ? th("rb_g_lack", word(no)) : th("rb_g_plan")}`;
}

function tipText(lines) {
  const en = currentLang() === "en";
  // 英語の 文の 途中では、ブロックの 名前を 小文字で 始める
  const name = key => { const s = tm(key); return en ? s[0].toLowerCase() + s.slice(1) : s; };
  return lines.map(([key, ...x]) => tm(key, ...x.map(y => (y.key ? name(y.key) : y)))).join(en ? " " : "");
}

function overCard() {
  const { win, end, stars, got, tip, at, bolts } = result;
  const lines = [
    ...(win ? [[from === "fight" ? "rb_starFrom" : stars < 3 ? "rb_star3" : "rb_perfect", ...bolts]] : []),
    ...(tip?.lines || (win ? [] : [[result.same ? "rb_t_read" : "rb_t_fixed"]])),
  ];
  const line = tipText(lines);
  const buttons = win && !end ? goHtml("next", "rb_next") + goHtml("plan", "bb_again", true)
    : !win && at === "fight" ? goHtml("plan", "rb_retry", false, "fight") + goHtml("plan", "rb_restart", true)
      : goHtml("plan", win ? "bb_again" : "bb_fix") + goHtml("pick", "rb_pick", true);
  return `<div class="bb-res"><h3>${th(endKey())}${win ? `<span class="bb-stars" role="img" aria-label="${t("rb_star", stars)}">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>` : ""}</h3>${got.length ? gotHtml(got, o) : `<p>${rubyHtml(line)}</p>`}<div class="bb-btns">${buttons}</div></div>`;
}

export const renderRobo = screen.show;
/** ほかの 画面へ 移ったら 止める。もどると 同じ 所から 続く */
export const stopRobo = screen.stop;
