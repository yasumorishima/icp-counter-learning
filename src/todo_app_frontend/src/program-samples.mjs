/**
 * お手本の 作品。文字は t()（ことばの 辞書）から 取るので、開いた ときの ことばで できる。
 *
 * mk("種類", ...中身) で ブロックを 1 つ 作る。中身の 順は program-blocks.mjs と 同じ。
 * 「中に 並べる 穴」には 配列を わたす。
 */
import { ALL_BLOCKS } from "./program-blocks.mjs";
import { makeCostume, makeProject, makeSprite, newId } from "./program-store.mjs";
import { CAST } from "./program-art.mjs";

const SPEC = new Map(ALL_BLOCKS.map(b => [b.type, b]));
let n = 0;
const id = () => { n += 1; return "b" + n; };
const isBlock = v => v && typeof v === "object" && !Array.isArray(v) && v.type;

export function chain(blocks) {
  blocks.forEach((b, i) => { if (i) blocks[i - 1].next = { block: b }; });
  return blocks[0];
}

const shadow = (type, v) => ({ type, id: id(), fields: { V: v } });

export function mk(type, ...values) {
  const spec = SPEC.get(type);
  if (!spec) throw new Error("no block " + type);
  const b = { type, id: id(), fields: {}, inputs: {} };
  spec.args.forEach((a, i) => {
    const v = values[i];
    if (a.kind === "menu") { b.fields[a.name] = v === undefined ? a.init : v; return; }
    if (a.kind === "in") { if (v && v.length) b.inputs[a.name] = { block: chain(v) }; return; }
    if (a.kind === "yes") { if (v) b.inputs[a.name] = { block: v }; return; }
    const kind = "in_" + a.kind;
    b.inputs[a.name] = isBlock(v) ? { shadow: shadow(kind, a.init.replace(/^#|^pd_.*/, "")), block: v } : { shadow: shadow(kind, v) };
  });
  return b;
}

/** 自分で 作った ブロック */
const def = (bid, name, params, body, warp = false) => {
  const b = { type: "my_def", id: id(), extraState: { id: bid, name, params, warp } };
  chain([b, ...body]);
  return b;
};
const call = (bid, name, params, values) => ({
  type: "my_call", id: id(), extraState: { id: bid, name, params },
  inputs: Object.fromEntries(values.map((v, i) => ["ARG" + i, isBlock(v) ? { shadow: shadow("in_text", ""), block: v } : { shadow: shadow("in_text", String(v)) }])),
});
const arg = name => ({ type: "my_arg", id: id(), fields: { NAME: name } });

/** ならびを 作業場に 置く。横に 重ならない ように ずらす */
export function sheet(...stacks) {
  let y = 30;
  const blocks = stacks.map(list => {
    const top = chain(list);
    top.x = 30;
    top.y = y;
    let rows = 0;
    const count = b => { for (let c = b; c; c = c.next && c.next.block) { rows += 1; for (const i of ["DO", "ELSE"]) if (c.inputs && c.inputs[i]) { rows += 1; count(c.inputs[i].block); } } };
    count(top);
    y += rows * 62 + 60;
    return top;
  });
  return { blocks: { languageVersion: 0, blocks } };
}

const costumesOf = (cast, t) => CAST.find(c => c.id === cast).arts.map((art, i, all) => makeCostume(art, t("pa_" + cast) + (all.length > 1 ? i + 1 : "")));
export const castSprite = (cast, t, more) => makeSprite(t("pa_" + cast), costumesOf(cast, t), more);
const backdrop = (name, t) => makeCostume(name, t("pa_" + name));
const variable = (name, more = {}) => ({ id: newId("v"), name, sprite: null, list: false, show: true, value: 0, ...more });
const start = (key, t, backdrops, sprites) => makeProject(t(key), t("pg_stage"), backdrops.map(b => backdrop(b, t)), sprites);

/** 練習の はじめの 形。ブロックは まだ 無い */
export function lessonProject(lesson, t) {
  const p = start("pl_" + lesson.id, t, [lesson.back || "white"], [castSprite(lesson.cast, t, { size: 120, ...lesson.at })]);
  if (lesson.score) p.vars.push(variable(t("ps_v_score")));
  return p;
}

/** 練習を 手順どおりに 作り終えた 形。作る 前に「これを 作るよ」と 動かして 見せる */
export function finishedLesson(lesson, t) {
  const p = lessonProject(lesson, t), made = [], stacks = [];
  const own = { var: p.vars[0] && p.vars[0].id, msg: "m1" };
  if (!p.msgs.length) p.msgs.push({ id: "m1", name: t("pg_msg1") });
  own.msg = p.msgs[0].id;
  lesson.steps.forEach((step, i) => {
    if (step.do) return;
    if (step.add) {
      const b = made[i] = mk(step.add, ...SPEC.get(step.add).args.map(a => (a.kind === "menu" ? own[a.menu]
        : ["num", "text", "note"].includes(a.kind) ? (a.init.startsWith("pd_") ? t(a.init) : a.init.replace(/^#/, "")) : undefined)));
      const on = made[step.of];
      if (step.how === "top") stacks.push(b);
      else if (step.how === "next") on.next = { block: b };
      else on.inputs[step.how] = { ...on.inputs[step.how], block: b };
      return;
    }
    const b = made[step.of], key = step.set || step.pick;
    if (key in b.fields) b.fields[key] = step.to; else b.inputs[key].shadow.fields.V = step.to;
  });
  p.sprites[1].blocks = sheet(...stacks.map(b => [b]));
  return p;
}

/** はじめて 開いた 子に 見せる 作品。あいさつして、歩いて、くるっと 回る */
export function introProject(t) {
  const robot = castSprite("robot", t, { x: -130, y: -30, size: 130 });
  robot.blocks = sheet([mk("ev_flag"), mk("lo_sayfor", t("pd_hello"), 2), mk("ct_repeat", 20, [mk("mo_move", 13)]), mk("ct_repeat", 24, [mk("mo_right", 15)])]);
  return start("pg_untitled", t, ["grass"], [robot]);
}

/** まっさらな 作品（ロボットが 1 体） */
export function blankProject(t) {
  return makeProject(t("pg_untitled"), t("pg_stage"), [backdrop("white", t)], [castSprite("robot", t)]);
}

const SAMPLES = {
  dance(t) {
    const bear = castSprite("bear", t, { y: -30, size: 130 });
    const p = start("ps_dance", t, ["night"], [bear]);
    bear.blocks = sheet(
      [mk("ev_flag"), mk("lo_sayfor", t("pd_hello"), 1), mk("ct_forever", [
        mk("mo_right", 15), mk("so_play", "drum"), mk("ct_wait", 0.2), mk("mo_left", 15), mk("so_play", "clap"), mk("ct_wait", 0.2)])],
      [mk("ev_click"), mk("lo_changesize", 10)],
    );
    return p;
  },

  touch(t) {
    const cat = castSprite("cat", t, { x: -130, y: -60 });
    const rabbit = castSprite("rabbit", t, { x: 0, y: -60 });
    const bird = castSprite("bird", t, { x: 130, y: -60 });
    const p = start("ps_touch", t, ["grass"], [cat, rabbit, bird]);
    cat.blocks = sheet([mk("ev_click"), mk("so_play", "meow"), mk("lo_sayfor", t("pd_hello"), 1)]);
    rabbit.blocks = sheet([mk("ev_click"), mk("ct_repeat", 5, [mk("lo_changesize", 10), mk("ct_wait", 0.1)]), mk("so_play", "boing"), mk("lo_setsize", 100)]);
    bird.blocks = sheet(
      [mk("ev_flag"), mk("ct_forever", [mk("ct_wait", 2), mk("mo_goto", "_random")])],
      [mk("ev_click"), mk("so_play", "jump"), mk("lo_sayfor", t("pd_hello"), 1)],
    );
    return p;
  },

  walk(t) {
    const robot = castSprite("robot", t, { x: -120, y: -70 });
    const p = start("ps_walk", t, ["grass"], [robot]);
    robot.blocks = sheet(
      [mk("ev_flag"), mk("mo_rot", "flip"), mk("ct_forever", [mk("mo_move", 10), mk("lo_next"), mk("mo_bounce"), mk("ct_wait", 0.1)])],
      [mk("ev_click"), mk("so_start", "jump"), mk("lo_sayfor", t("pd_hello"), 1)],
    );
    return p;
  },

  race(t) {
    const car = castSprite("racecar", t, { x: -150, y: -80 }), taxi = castSprite("taxi", t, { x: -60, y: -140 });
    const p = start("ps_race", t, ["road"], [taxi, car]);
    const drive = n => [mk("ev_flag"), mk("so_play", "engine"), mk("ct_forever", [mk("mo_move", n), mk("mo_bounce")])];
    car.blocks = sheet(drive(12), [mk("ev_click"), mk("so_play", "whistle")]);
    taxi.blocks = sheet(drive(5), [mk("ev_click"), mk("so_play", "horn")]);
    return p;
  },

  aquarium(t) {
    const whale = castSprite("whale", t, { x: -100, y: 80, size: 150 }), fish = castSprite("tropical", t, { x: 60, y: 0, size: 80 });
    const octopus = castSprite("octopus", t, { x: 120, y: -110 }), turtle = castSprite("turtle", t, { x: -120, y: -130, size: 80 });
    const p = start("ps_aquarium", t, ["sea"], [whale, fish, octopus, turtle]);
    const swim = n => [mk("ev_flag"), mk("ct_forever", [mk("mo_move", n), mk("mo_bounce")])];
    whale.blocks = sheet(swim(2), [mk("ev_click"), mk("so_play", "splash"), mk("lo_next")]);
    fish.blocks = sheet(swim(5), [mk("ev_click"), mk("mo_goto", "_random")]);
    turtle.blocks = sheet(swim(1), [mk("ev_click"), mk("lo_sayfor", t("pd_hello"), 1)]);
    octopus.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("mo_right", 10), mk("ct_wait", 0.4), mk("mo_left", 10), mk("ct_wait", 0.4)])], [mk("ev_click"), mk("so_play", "drip")]);
    return p;
  },

  band(t) {
    const at = (cast, x, sound) => {
      const s = castSprite(cast, t, { x, y: -60, size: 110 });
      s.blocks = sheet([mk("ev_click"), mk("lo_setsize", 130), mk("so_play", sound), mk("lo_setsize", 110)]);
      return s;
    };
    const cat = castSprite("cat", t, { y: 70 });
    cat.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("mo_right", 10), mk("ct_wait", 0.3), mk("mo_left", 10), mk("ct_wait", 0.3)])], [mk("ev_click"), mk("so_play", "meow")]);
    return start("ps_band", t, ["hall"], [at("drum", -160, "drum"), at("guitar", -55, "chord"), at("trumpet", 55, "fanfare"), at("violin", 160, "magic"), cat]);
  },

  balloon(t) {
    const balloon = castSprite("balloon", t, { size: 60 });
    balloon.blocks = sheet(
      [mk("ev_flag"), mk("lo_show"), mk("lo_setsize", 60), mk("ct_repeat", 20, [mk("lo_changesize", 8), mk("ct_wait", 0.1)]), mk("so_play", "pop"), mk("lo_hide"),
        mk("ct_wait", 1), mk("lo_setsize", 60), mk("lo_show"), mk("lo_sayfor", t("pd_hello"), 2)],
      [mk("ev_click"), mk("mo_goto", "_random")],
    );
    return start("ps_balloon", t, ["rainbowsky"], [balloon]);
  },

  draw(t) {
    const pencil = castSprite("pencil", t, { size: 40, rot: "none" });
    const color = (key, c) => [mk("ev_key", key), mk("pe_color", c)];
    pencil.blocks = sheet(
      [mk("ev_flag"), mk("pe_clear"), mk("pe_size", 6), mk("ct_forever", [mk("mo_goto", "_mouse"), mk("ct_ifelse", mk("se_mousedown"), [mk("pe_down")], [mk("pe_up")])])],
      color("r", "#ef4444"), color("b", "#38bdf8"), color("g", "#22c55e"), [mk("ev_key", "space"), mk("pe_clear")],
    );
    return start("ps_draw", t, ["white"], [pencil]);
  },

  flap(t) {
    const bird = castSprite("bee", t, { x: -120, size: 70 }), wall = castSprite("tree", t, { x: 220, y: -100, size: 130 });
    const p = start("ps_flap", t, ["sky"], [wall, bird]);
    const score = variable(t("ps_v_score"));
    p.vars.push(score);
    bird.blocks = sheet(
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("mo_gotoxy", -120, 0), mk("ct_until", mk("op_or", mk("se_touching", wall.id), mk("se_touching", "_edge")), [
        mk("ct_ifelse", mk("se_key", "space"), [mk("mo_changey", 6)], [mk("mo_changey", -4)]),
      ]), mk("so_start", "lose"), mk("lo_sayfor", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", score.id), t("ps_t_points"))), 3), mk("ct_stop", "all")],
    );
    wall.blocks = sheet(
      [mk("ev_flag"), mk("mo_setx", 200), mk("ct_forever", [mk("mo_changex", -5), mk("ct_if", mk("op_lt", mk("mo_x"), "-210"), [
        mk("mo_gotoxy", 210, mk("op_random", -140, 140)), mk("va_change", score.id, 1), mk("so_start", "coin")])])],
    );
    return p;
  },

  dodge(t) {
    const ufo = castSprite("ufo", t, { y: -120, size: 80 }), comet = castSprite("comet", t, { y: 150, size: 60, rot: "none" });
    const p = start("ps_dodge", t, ["moonland"], [comet, ufo]);
    const time = variable(t("ps_v_score"));
    p.vars.push(time);
    ufo.blocks = sheet(
      [mk("ev_flag"), mk("va_set", time.id, "0"), mk("mo_gotoxy", 0, -120), mk("ct_until", mk("se_touching", comet.id), [
        mk("ct_if", mk("se_key", "right"), [mk("mo_changex", 9)]), mk("ct_if", mk("se_key", "left"), [mk("mo_changex", -9)])]),
      mk("so_start", "hit"), mk("lo_sayfor", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", time.id), t("ps_t_points"))), 3), mk("ct_stop", "all")],
    );
    comet.blocks = sheet(
      [mk("ev_flag"), mk("ct_forever", [mk("mo_gotoxy", mk("op_random", -210, 210), 170), mk("ct_until", mk("op_lt", mk("mo_y"), "-160"), [mk("mo_changey", -9)]), mk("va_change", time.id, 1)])],
    );
    return p;
  },

  mole(t) {
    const ghost = castSprite("ghost", t);
    const p = start("ps_mole", t, ["castlehill"], [ghost]);
    const score = variable(t("ps_v_score")), left = variable(t("ps_v_time"), { value: 20 });
    p.vars.push(score, left);
    ghost.blocks = sheet(
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("va_set", left.id, "20"), mk("lo_show"), mk("ct_repeat", 20, [mk("mo_goto", "_random"), mk("ct_wait", 1), mk("va_change", left.id, -1)]),
        mk("so_start", "fanfare"), mk("lo_say", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", score.id), t("ps_t_points"))))],
      [mk("ev_click"), mk("ct_if", mk("op_gt", mk("va_get", left.id), "0"), [mk("va_change", score.id, 1), mk("so_start", "coin"), mk("mo_goto", "_random")])],
    );
    return p;
  },

  keys(t) {
    const board = castSprite("keyboard", t, { y: -40, size: 220 }), note = castSprite("note", t, { y: 100, size: 80 });
    const p = start("ps_keys", t, ["hall"], [board, note]);
    board.blocks = sheet(...[["a", 60], ["s", 62], ["d", 64], ["f", 65], ["g", 67], ["h", 69], ["j", 71], ["k", 72]].map(([k, n]) => [mk("ev_key", k), mk("so_note", n, 0.5)]), [mk("ev_key", "space"), mk("so_start", "drum")]);
    note.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("lo_changeeffect", "color", 5), mk("ct_wait", 0.1)])]);
    return p;
  },

  catch(t) {
    const cat = castSprite("cat", t, { y: -120, size: 90 });
    const apple = castSprite("apple", t, { y: 150, size: 50 });
    const p = start("ps_catch", t, ["sky"], [cat, apple]);
    const score = variable(t("ps_v_score")), left = variable(t("ps_v_time"), { value: 30 });
    p.vars.push(score, left);
    cat.blocks = sheet(
      [mk("ev_flag"), mk("mo_gotoxy", 0, -120), mk("ct_forever", [
        mk("ct_if", mk("se_key", "right"), [mk("mo_changex", 10)]),
        mk("ct_if", mk("se_key", "left"), [mk("mo_changex", -10)]),
      ])],
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("va_set", left.id, "30"), mk("ct_repeat", 30, [mk("ct_wait", 1), mk("va_change", left.id, -1)]),
        mk("so_start", "win"), mk("lo_say", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", score.id), t("ps_t_points")))), mk("ct_stop", "other")],
    );
    apple.blocks = sheet(
      [mk("ev_flag"), mk("lo_show"), mk("ct_until", mk("op_eq", mk("va_get", left.id), "0"), [
        mk("mo_gotoxy", mk("op_random", -200, 200), 170),
        mk("ct_until", mk("op_or", mk("se_touching", cat.id), mk("op_lt", mk("mo_y"), "-150")), [mk("mo_changey", -8)]),
        mk("ct_if", mk("se_touching", cat.id), [mk("va_change", score.id, 1), mk("so_start", "coin")]),
      ]), mk("lo_hide")],
    );
    return p;
  },

  pattern(t) {
    const pencil = castSprite("pencil", t, { size: 40, rot: "none" });
    const p = start("ps_pattern", t, ["white"], [pencil]);
    const name = t("ps_b_petal"), size = t("ps_b_size");
    pencil.blocks = sheet(
      [mk("ev_flag"), mk("pe_clear"), mk("pe_up"), mk("mo_gotoxy", 0, 0), mk("mo_point", 90), mk("pe_size", 3), mk("pe_color", "#ef4444"), mk("pe_down"),
        mk("ct_repeat", 12, [call("petal", name, [size], [90]), mk("mo_right", 30), mk("pe_changecolor", 8)]), mk("pe_up")],
      [def("petal", name, [size], [mk("ct_repeat", 4, [mk("mo_move", arg(size)), mk("mo_right", 90)])])],
    );
    return p;
  },

  maze(t) {
    const cat = castSprite("rabbit", t, { x: -190, y: 130, size: 32 });
    const star = castSprite("star", t, { x: 195, y: -130, size: 45 });
    const p = start("ps_maze", t, ["maze"], [star, cat]);
    const go = (key, block, n) => mk("ct_if", mk("se_key", key), [mk(block, n)]);
    cat.blocks = sheet(
      [mk("ev_flag"), mk("mo_gotoxy", -190, 130), mk("ct_until", mk("se_touching", star.id), [
        go("right", "mo_changex", 4), go("left", "mo_changex", -4), go("up", "mo_changey", 4), go("down", "mo_changey", -4),
        mk("ct_if", mk("se_touchcolor", "#2563eb"), [mk("so_start", "boing"), mk("lo_say", t("ps_t_ouch")), mk("mo_gotoxy", -190, 130), mk("ct_wait", 0.5), mk("lo_say", "")]),
      ]), mk("so_start", "win"), mk("lo_sayfor", t("ps_t_goal"), 3)],
    );
    star.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("mo_right", 5)])]);
    star.rot = "all";
    return p;
  },

  shoot(t) {
    const ship = castSprite("rocket", t, { x: -180, size: 60 });
    const shot = castSprite("dot", t, { visible: false });
    const rock = castSprite("rock", t, { x: 200, size: 60, visible: false, rot: "all" });
    const p = start("ps_shoot", t, ["space"], [shot, rock, ship]);
    const score = variable(t("ps_v_score")), over = { id: newId("m"), name: t("ps_m_end") };
    p.vars.push(score);
    p.msgs.push(over);
    ship.blocks = sheet(
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("lo_show"), mk("mo_gotoxy", -180, 0), mk("ct_forever", [
        mk("ct_if", mk("se_key", "up"), [mk("mo_changey", 7)]),
        mk("ct_if", mk("se_key", "down"), [mk("mo_changey", -7)]),
        mk("ct_if", mk("se_touching", rock.id), [mk("so_start", "hit"), mk("ev_send", over.id), mk("ct_stop", "this")]),
      ])],
      [mk("ev_receive", over.id), mk("lo_sayfor", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", score.id), t("ps_t_points"))), 3), mk("ct_stop", "all")],
    );
    shot.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("ct_forever", [mk("ct_if", mk("se_key", "space"), [mk("ct_clone", "_self"), mk("so_start", "laser"), mk("ct_wait", 0.25)])])],
      [mk("ct_clone_start"), mk("mo_goto", ship.id), mk("lo_show"), mk("ct_until", mk("op_gt", mk("mo_x"), "230"), [mk("mo_changex", 14)]), mk("ct_delete")],
    );
    rock.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("ct_forever", [mk("ct_wait", 0.8), mk("ct_clone", "_self")])],
      [mk("ct_clone_start"), mk("mo_gotoxy", 230, mk("op_random", -150, 150)), mk("lo_show"), mk("ct_until", mk("op_lt", mk("mo_x"), "-230"), [
        mk("mo_changex", -5), mk("mo_right", 4),
        mk("ct_if", mk("se_touching", shot.id), [mk("so_start", "pop"), mk("va_change", score.id, 1), mk("ct_delete")]),
      ]), mk("ct_delete")],
      [mk("ev_receive", over.id), mk("ct_stop", "other")],
    );
    return p;
  },

  piano(t) {
    const bird = castSprite("bird", t);
    const p = start("ps_piano", t, ["night"], [bird]);
    // きらきら星（昔からの 曲）
    const tune = variable(t("ps_v_tune"), { list: true, show: false, value: [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60] });
    const i = variable(t("ps_v_i"), { show: false });
    p.vars.push(tune, i);
    // 高さは 数で わたす ので、はじめの 音に ブロックを はめる
    bird.blocks = sheet(
      [mk("ev_flag"), mk("so_tempo", 140), mk("va_set", i.id, "1"), mk("ct_repeat", mk("li_length", tune.id), [
        mk("lo_changesize", 10), mk("so_note", mk("li_item", tune.id, mk("va_get", i.id)), 0.8), mk("lo_changesize", -10), mk("so_rest", 0.2), mk("va_change", i.id, 1),
      ])],
    );
    return p;
  },

  snow(t) {
    const flake = castSprite("snowflake", t, { visible: false, size: 30, rot: "all" }), man = castSprite("snowman", t, { y: -100, size: 130 });
    const p = start("ps_snow", t, ["snow"], [man, flake]);
    flake.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("ct_forever", [mk("ct_clone", "_self"), mk("ct_wait", 0.15)])],
      [mk("ct_clone_start"), mk("mo_gotoxy", mk("op_random", -230, 230), 175), mk("lo_setsize", mk("op_random", 15, 45)), mk("lo_show"),
        mk("ct_until", mk("op_lt", mk("mo_y"), "-170"), [mk("mo_changey", -3), mk("mo_right", 4)]), mk("ct_delete")],
    );
    man.blocks = sheet([mk("ev_click"), mk("so_start", "wind"), mk("lo_sayfor", t("pd_hello"), 2)]);
    return p;
  },

  breakout(t) {
    const ball = castSprite("ball", t, { size: 50, rot: "none" }), bar = castSprite("paddle", t, { y: -150 }), brick = castSprite("gem", t, { visible: false, size: 50 });
    const p = start("ps_breakout", t, ["night"], [brick, bar, ball]);
    const score = variable(t("ps_v_score")), hit = { id: newId("m"), name: t("ps_m_hit") };
    p.vars.push(score);
    p.msgs.push(hit);
    const flip = () => mk("mo_point", mk("op_sub", 180, mk("mo_dir")));
    bar.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("mo_setx", mk("se_mousex"))])]);
    ball.blocks = sheet(
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("mo_gotoxy", 0, -60), mk("mo_point", 35), mk("ct_wait", 1), mk("ct_until", mk("op_lt", mk("mo_y"), "-164"), [
        mk("mo_move", 8), mk("mo_bounce"),
        mk("ct_if", mk("se_touching", bar.id), [mk("mo_point", mk("op_random", -50, 50)), mk("mo_move", 10), mk("so_start", "pop")]),
        mk("ct_if", mk("op_eq", mk("va_get", score.id), "14"), [mk("so_start", "fanfare"), mk("lo_sayfor", t("ps_t_goal"), 3), mk("ct_stop", "all")]),
      ]), mk("so_start", "lose"), mk("lo_sayfor", mk("op_join", t("ps_t_over"), mk("op_join", mk("va_get", score.id), t("ps_t_points"))), 3), mk("ct_stop", "all")],
      [mk("ev_receive", hit.id), flip()],
    );
    brick.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("mo_gotoxy", -195, 140), mk("ct_repeat", 2, [mk("ct_repeat", 7, [mk("ct_clone", "_self"), mk("mo_changex", 65)]), mk("mo_gotoxy", -195, 85)])],
      [mk("ct_clone_start"), mk("lo_show"), mk("ct_waituntil", mk("se_touching", ball.id)), mk("va_change", score.id, 1), mk("so_start", "coin"), mk("ev_send", hit.id), mk("ct_delete")],
    );
    return p;
  },

  clock(t) {
    const pen = castSprite("dot", t, { visible: false });
    const p = start("ps_clock", t, ["white"], [pen]);
    const name = t("ps_b_hand"), params = [t("ps_b_angle"), t("ps_b_length"), t("ps_b_width")];
    const now = what => mk("se_now", what);
    pen.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("ct_forever", [mk("pe_clear"),
        mk("pe_color", "#26324a"), call("hand", name, params, [mk("op_add", mk("op_mul", now("hour"), 30), mk("op_div", now("minute"), 2)), 80, 10]),
        mk("pe_color", "#2563eb"), call("hand", name, params, [mk("op_mul", now("minute"), 6), 120, 6]),
        mk("pe_color", "#ef4444"), call("hand", name, params, [mk("op_mul", now("second"), 6), 135, 2]), mk("ct_wait", 0.2)])],
      [def("hand", name, params, [mk("pe_up"), mk("mo_gotoxy", 0, 0), mk("mo_point", arg(params[0])), mk("pe_size", arg(params[2])), mk("pe_down"), mk("mo_move", arg(params[1])), mk("pe_up")], true)],
    );
    return p;
  },

  guess(t) {
    const owl = castSprite("owl", t, { y: -40, size: 150 });
    const p = start("ps_guess", t, ["forest"], [owl]);
    const secret = variable(t("ps_v_secret"), { show: false }), times = variable(t("ps_v_times"));
    p.vars.push(secret, times);
    const get = v => mk("va_get", v.id);
    owl.blocks = sheet(
      [mk("ev_flag"), mk("va_set", times.id, "1"), mk("va_set", secret.id, mk("op_random", 1, 100)), mk("se_ask", t("ps_t_guess")), mk("ct_until", mk("op_eq", mk("se_answer"), get(secret)), [
        mk("va_change", times.id, 1),
        mk("ct_ifelse", mk("op_gt", mk("se_answer"), get(secret)), [mk("se_ask", t("ps_t_smaller"))], [mk("se_ask", t("ps_t_bigger"))]),
      ]), mk("so_start", "fanfare"), mk("lo_say", t("ps_t_right"))],
    );
    return p;
  },

  tree(t) {
    const pen = castSprite("dot", t, { visible: false });
    const p = start("ps_tree", t, ["white"], [pen]);
    const name = t("ps_b_branch"), size = t("ps_b_length"), branch = v => call("branch", name, [size], [v]);
    pen.blocks = sheet(
      [mk("ev_flag"), mk("lo_hide"), mk("pe_clear"), mk("pe_up"), mk("mo_gotoxy", 0, -160), mk("mo_point", 0), mk("pe_color", "#22c55e"), mk("pe_size", 3), mk("pe_down"), branch(90)],
      [def("branch", name, [size], [mk("ct_if", mk("op_gt", arg(size), "8"), [
        mk("mo_move", arg(size)), mk("mo_left", 25), branch(mk("op_mul", arg(size), 0.72)), mk("mo_right", 50), branch(mk("op_mul", arg(size), 0.72)),
        mk("mo_left", 25), mk("mo_move", mk("op_sub", 0, arg(size)))])])],
    );
    return p;
  },

  quiz(t) {
    const bear = castSprite("bear", t, { y: -40, size: 150 });
    const p = start("ps_quiz", t, ["grass"], [bear]);
    const score = variable(t("ps_v_score")), a = variable(t("ps_v_a"), { show: false }), b = variable(t("ps_v_b"), { show: false });
    p.vars.push(score, a, b);
    const get = v => mk("va_get", v.id);
    bear.blocks = sheet(
      [mk("ev_flag"), mk("va_set", score.id, "0"), mk("ct_repeat", 5, [
        mk("va_set", a.id, mk("op_random", 2, 9)), mk("va_set", b.id, mk("op_random", 2, 9)),
        mk("se_ask", mk("op_join", get(a), mk("op_join", t("ps_t_times"), mk("op_join", get(b), t("ps_t_is"))))),
        mk("ct_ifelse", mk("op_eq", mk("se_answer"), mk("op_mul", get(a), get(b))),
          [mk("va_change", score.id, 1), mk("so_start", "coin"), mk("lo_sayfor", t("ps_t_right"), 1)],
          [mk("so_start", "lose"), mk("lo_sayfor", mk("op_join", t("ps_t_wrong"), mk("op_mul", get(a), get(b))), 2)]),
      ]), mk("lo_say", mk("op_join", mk("va_get", score.id), t("ps_t_points")))],
    );
    return p;
  },
};

export const SAMPLE_IDS = Object.keys(SAMPLES);
export const makeSample = (name, t) => SAMPLES[name](t);
