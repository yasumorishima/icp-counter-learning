/**
 * プログラミングの 実行エンジンの 検算。画面も Blockly も 使わず、ブロックを 並べて 動かして 結果を 見る。
 * 答えは Scratch 3 の 動きかた（向き・はね返り・くり返しの 順番・分身・メッセージ）から 手で 出した。
 */
import { VM, REPORTERS, STATEMENTS, HATS, boundsOf, compare, hexToHsv, hsvToHex, toStr, wrapDir, MAX_CLONES } from "../src/todo_app_frontend/src/program-vm.mjs";
import { ALL_BLOCKS, CATEGORIES, COLORS, KEYS, MENUS, NOT_FOR_STAGE } from "../src/todo_app_frontend/src/program-blocks.mjs";
import { SAMPLE_IDS, blankProject, makeSample, mk, sheet, chain, castSprite } from "../src/todo_app_frontend/src/program-samples.mjs";
import { LIMIT, check as checkProject, fromFile, toFile } from "../src/todo_app_frontend/src/program-store.mjs";
import { BACKDROP_IDS, CAST, SOUNDS, artOf, hasArt } from "../src/todo_app_frontend/src/program-art.mjs";
import { programEn, programJa } from "../src/todo_app_frontend/src/i18n-program.js";
import { plain } from "../src/todo_app_frontend/src/ruby.js";

let bad = 0, done = 0;
const ok = (name, cond, got = "") => {
  done += 1;
  if (cond) return;
  bad += 1;
  console.log("FAIL  " + name + (got === "" ? "" : "  → " + JSON.stringify(got)));
};
const eq = (name, got, want) => ok(name + " = " + JSON.stringify(want), Object.is(got, want) || JSON.stringify(got) === JSON.stringify(want), got);
const t = key => plain(programJa[key]);

/** 時計を 手で 進める 端末。1 コマ = 1/30 秒 */
function world(build, io = {}) {
  const p = blankProject(t);
  const robot = p.sprites[1];
  const w = { now: 1000, p, robot, log: [], rand: [], ops: 0 };
  build(w, robot, p);
  w.vm = new VM(p, {
    clock: () => { w.ops += 1; return w.now + (w.ops % 5000) / 5000; },
    random: () => (w.rand.length ? w.rand.shift() : 0.5),
    mask: () => ({ w: 40, h: 40, l: 0, t: 0, r: 40, b: 40, alpha: null }),
    playSound: id => { w.log.push("sound " + id); return 0.5; },
    playNote: (n, s) => w.log.push(`note ${n} ${s.toFixed(2)}`),
    penLine: (...a) => w.log.push("line " + a.map(v => (typeof v === "number" ? Math.round(v) : v)).join(" ")),
    penClear: () => w.log.push("clear"), stamp: () => w.log.push("stamp"),
    ...io,
  });
  w.run = (frames = 1) => { for (let i = 0; i < frames; i += 1) { w.now += 1000 / 30; w.vm.frame(); } return w; };
  w.t = w.vm.target(robot.id);
  return w;
}
/** 「始める」の 下に 並べて 走らせる */
const go = (blocks, frames = 1, more = () => {}) => {
  const w = world((x, robot, p) => { more(x, robot, p); robot.blocks = sheet([mk("ev_flag"), ...(typeof blocks === "function" ? blocks(x) : blocks)]); });
  w.vm.flag();
  return w.run(frames);
};
const withVar = (id, value, more = {}) => (x, robot, p) => p.vars.push({ id, name: id, sprite: null, list: Array.isArray(value), show: true, value, ...more });
const rounded = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// --- ブロックの 一覧と 実行エンジンが 食い違わないか ---
for (const b of ALL_BLOCKS) {
  const has = b.shape === "hat" ? HATS.has(b.type) : b.shape === "val" || b.shape === "yes" ? !!REPORTERS[b.type] : !!STATEMENTS[b.type];
  ok("動かしかたが ある: " + b.type, has);
  for (const dict of [programEn, programJa]) {
    const text = dict["pb_" + b.type] || "";
    const used = [...text.replace(/%%/g, "").matchAll(/%(\d)/g)].map(m => Number(m[1])).sort();
    eq("文の 穴の 数: " + b.type, used, b.args.map((_, i) => i + 1));
  }
  for (const a of b.args) if (a.kind === "text" && a.init && a.init[0] !== "#") ok("はじめの 文字: " + b.type, a.init in programJa, a.init);
}
const listed = new Set(ALL_BLOCKS.map(b => b.type));
for (const type of [...Object.keys(STATEMENTS), ...Object.keys(REPORTERS), ...HATS]) {
  ok("一覧に ある: " + type, listed.has(type) || /^(in_|my_)/.test(type));
}
eq("種類の 名前が かさならない", listed.size, ALL_BLOCKS.length);
for (const type of NOT_FOR_STAGE) ok("舞台に 出さない ものが 実在する: " + type, listed.has(type));
for (const [menu, values] of Object.entries(MENUS)) for (const v of values) ok("えらぶ ものの ことば: " + menu + "_" + v, ("pm_" + menu + "_" + v) in programJa);
for (const c of CATEGORIES) ok("種類の ことば: " + c.id, ("pk_" + c.id) in programJa);
for (const [hex, name] of COLORS) { ok("色の ことば: " + name, ("pc_" + name) in programJa); eq("色が 行って もどる", hsvToHex(hexToHsv(hex)), hex); }
for (const k of KEYS.filter(x => x.length > 1)) ok("キーの ことば: " + k, ("pm_key_" + k) in programJa);
for (const s of MENUS.sound) ok("音が ある: " + s, !!SOUNDS[s]);
for (const c of CAST) { ok("キャラクターの 名前: " + c.id, ("pa_" + c.id) in programJa); for (const a of c.arts) ok("絵が ある: " + a, hasArt(a) && !/undefined|NaN/.test(artOf(a).svg)); }
for (const b of BACKDROP_IDS) ok("背景の 名前: " + b, ("pa_" + b) in programJa && !/undefined|NaN/.test(artOf(b).svg));

// --- 値 ---
eq("0.1 + 0.2 の 見せかた", toStr(0.1 + 0.2), "0.3");
eq("向き 270 は -90", wrapDir(270), -90);
eq("向き -180 は 180", wrapDir(-180), 180);
ok("数は 数として くらべる", compare("10", "9") > 0);
ok("文字は 文字として、大小の 区別なし", compare("Apple", "apple") === 0);
ok("全角の 数字も 数", compare("１２", 12) === 0);
const val = (type, ...a) => { const w = world(() => {}); return w.vm.runBlock(w.robot.id, mk(type, ...a)); };
eq("7 ÷ 2", val("op_div", 7, 2), 3.5);
eq("-1 を 10 で わった 余り", val("op_mod", -1, 10), 9);
eq("四捨五入", val("op_round", 2.5), 3);
eq("sin 30", val("op_math", 30, "sin"), 0.5);
eq("乱数 整数", val("op_random", 1, 10), 6);
eq("乱数 小数", val("op_random", 1, 2.5), 1.75);
eq("文字の 数（漢字）", val("op_length", "日本語"), 3);
eq("2 番目の 文字", val("op_letter", "りんご", 2), "ん");
eq("つなげる", val("op_join", "a", 1), "a1");
eq("入って いる", val("op_contains", "Apple", "PP"), true);
eq("空の はい・いいえは いいえ", val("op_not"), true);

// --- 動き ---
let w = go([mk("mo_move", 10)]);
ok("右へ 10 歩", near(w.t.x, 10) && near(w.t.y, 0), [w.t.x, w.t.y]);
w = go([mk("mo_point", 0), mk("mo_move", 10)]);
ok("0 度は 上", near(w.t.x, 0) && near(w.t.y, 10), [w.t.x, w.t.y]);
w = go([mk("mo_right", 90), mk("mo_move", 5), mk("mo_left", 180)]);
ok("右に 回すと 下", near(w.t.y, -5) && w.t.dir === 0, [w.t.y, w.t.dir]);
w = go([mk("mo_gotoxy", 9999, 0)]);
eq("外へ 出きらない", w.t.x, 240 + 20 - 15);
w = go([mk("mo_rot", "none"), mk("mo_gotoxy", 235, 0), mk("mo_bounce")]);
ok("右の はしで はね返る", w.t.dir === -90 && w.t.x === 220, [w.t.dir, w.t.x]);
w = go([mk("mo_rot", "none"), mk("mo_point", 45), mk("mo_gotoxy", 0, 175), mk("mo_bounce")]);
ok("上の はしで ななめに はね返る", near(w.t.dir, 135) && w.t.y === 160, [w.t.dir, w.t.y]);
w = go([mk("mo_glidexy", 1, 100, 50)], 15);
ok("すべる 途中", w.t.x > 40 && w.t.x < 60, w.t.x);
w.run(20);
eq("すべり終わり", [w.t.x, w.t.y], [100, 50]);
w = world(() => {});
w.vm.mouse.x = 0; w.vm.mouse.y = 100;
w.vm.runBlock(w.robot.id, mk("mo_towards", "_mouse"));
w.run();
eq("マウスへ 向ける（真上）", w.t.dir, 0);

// --- 流れ ---
w = go([mk("ct_repeat", 4, [mk("mo_changex", 1)])], 1);
eq("画面が 変わる くり返しは 1 コマに 1 まわり", w.t.x, 1);
w.run(5);
eq("4 回で 終わる", [w.t.x, w.vm.running], [4, false]);
w = go([mk("ct_repeat", 1000, [mk("va_change", "n", 1)])], 1, withVar("n", 0, { show: false }));
eq("画面が 変わらない くり返しは 1 コマで 進む", w.vm.getVar(w.t, "n"), 1000);
w = go([mk("ct_wait", 0.5), mk("mo_setx", 7)], 14);
eq("0.5 秒 待って いる", w.t.x, 0);
w.run(3);
eq("待ち終わった", w.t.x, 7);
w = go([mk("ct_ifelse", mk("op_gt", 3, "2"), [mk("mo_setx", 1)], [mk("mo_setx", 2)])]);
eq("もし なら", w.t.x, 1);
w = go([mk("ct_ifelse", undefined, [mk("mo_setx", 1)], [mk("mo_setx", 2)])]);
eq("空の もし は でなければ", w.t.x, 2);
w = go([mk("ct_repeat", 3, [mk("ct_stop", "this"), mk("mo_setx", 9)]), mk("mo_setx", 5)], 5);
eq("この 並びを 止める", [w.t.x, w.vm.running], [0, false]);
w = go([mk("ct_until", mk("op_gt", mk("mo_x"), "3"), [mk("mo_changex", 1)])], 10);
eq("まで くり返す", w.t.x, 4);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("mo_changex", 1)])], [mk("ev_flag"), mk("ct_wait", 0.1), mk("ct_stop", "other")]); });
w.vm.flag(); w.run(30);
ok("ほかの 並びを 止める", w.t.x < 8 && !w.vm.running, w.t.x);
w = go([mk("ct_forever", [])], 3);
ok("空の ずっと でも 止まらない", w.vm.running);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), mk("mo_changex", 1), mk("ct_wait", 1)]); });
w.vm.flag(); w.run(2); w.vm.flag(); w.run(2);
eq("もう一度 押すと 最初から（2 本に ならない）", [w.t.x, w.vm.threads.length], [2, 1]);

// --- メッセージ・分身 ---
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), mk("ev_sendwait", "m1"), mk("mo_changex", 100)], [mk("ev_receive", "m1"), mk("ct_wait", 0.3), mk("mo_changex", 1)]); });
w.vm.flag(); w.run(5);
eq("受け取った ほうが 終わるまで 待つ", w.t.x, 0);
w.run(10);
eq("終わったら 進む", w.t.x, 101);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), mk("ct_repeat", 3, [mk("ct_clone", "_self")])], [mk("ct_clone_start"), mk("mo_changex", 10), mk("ct_wait", 0.5), mk("ct_delete")]); });
w.vm.flag(); w.run(6);
eq("分身が 3 つ、元は 動かない", [w.vm.targets.length, w.t.x], [5, 0]);
w.run(25);
eq("分身が 消えた", [w.vm.targets.length, w.vm.running], [2, false]);
w = go([mk("ct_forever", [mk("ct_clone", "_self")])], 400);
eq("分身は 決めた 数まで", w.vm.targets.filter(x => x.isClone).length, MAX_CLONES);
w.vm.stopAll();
eq("止めると 分身も 消える", w.vm.targets.length, 2);
w = world((x, robot, p) => {
  p.vars.push({ id: "mine", name: "mine", sprite: robot.id, list: false, show: false, value: 5 });
  robot.blocks = sheet([mk("ev_flag"), mk("ct_clone", "_self")], [mk("ct_clone_start"), mk("va_change", "mine", 1)]);
});
w.vm.flag(); w.run(2);
eq("自分だけの 変数は 分身ごと", [w.t.locals.get("mine"), w.vm.targets.find(x => x.isClone).locals.get("mine")], [5, 6]);

// --- 変数・リスト ---
w = go([mk("va_set", "n", "5"), mk("va_change", "n", 0.1), mk("va_change", "n", 0.2)], 3, withVar("n", 0));
eq("変数 5 + 0.1 + 0.2", w.vm.getVar(w.t, "n"), 5.3);
w = go([mk("li_add", "l", "x"), mk("li_insert", "l", 1, "first"), mk("li_replace", "l", 2, "two"), mk("li_delete", "l", 3)], 2, withVar("l", ["a", "b"]));
eq("リストの 足す・入れる・変える・消す", w.vm.listOf(w.t, "l"), ["first", "two", "x"]);
eq("リストの 何番目か", w.vm.runBlock(w.robot.id, mk("li_index", "l", "TWO")), 2);
eq("無い 番号は から", w.vm.runBlock(w.robot.id, mk("li_item", "l", 9)), "");
eq("長さ", w.vm.runBlock(w.robot.id, mk("li_length", "l")), 3);
w.vm.store();
eq("保存で 作品に もどす", w.p.vars[0].value, ["first", "two", "x"]);

// --- 自分の ブロック ---
const def = (params, body, warp = false) => chain([{ type: "my_def", id: "d", extraState: { id: "f", name: "f", params, warp } }, ...body]);
const call = (...values) => ({ type: "my_call", id: "c" + Math.random(), extraState: { id: "f", name: "f", params: ["n"] }, inputs: Object.fromEntries(values.map((v, i) => ["ARG" + i, { block: v }])) });
const num = v => ({ type: "in_num", id: "n" + v, fields: { V: v } });
const arg = { type: "my_arg", id: "a", fields: { NAME: "n" } };
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), call(num(3)), mk("mo_changey", 1)], [def(["n"], [mk("mo_changex", arg), mk("ct_stop", "this"), mk("mo_changex", 100)])]); });
w.vm.flag(); w.run(3);
eq("入れた ものが 使え、中で 止めても 外は 続く", [w.t.x, w.t.y], [3, 1]);
w = world((x, robot) => {
  robot.blocks = sheet([mk("ev_flag"), call(num(5))], [def(["n"], [mk("ct_if", mk("op_gt", arg, "0"), [mk("mo_changex", arg), call(mk("op_sub", arg, 1))])])]);
});
w.vm.flag(); w.run(12);
eq("自分を 呼ぶ（5+4+3+2+1）", [w.t.x, w.vm.running], [15, false]);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), call(num(1))], [def(["n"], [call(num(1))])]); });
w.vm.flag(); w.run(5);
ok("終わらない 呼び出しでも 落ちない", true);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_flag"), call(num(1))], [def(["n"], [mk("ct_repeat", 50, [mk("mo_changex", 1)])], true)]); });
w.vm.flag(); w.run(1);
eq("描かずに 動かすと 1 コマで 終わる", w.t.x, 50);

// --- 見た目・調べる・音・ペン ---
w = go([mk("lo_sayfor", "hi", 0.2)], 2);
eq("言って いる", w.t.say.text, "hi");
w.run(8);
eq("言い終わった", w.t.say, null);
w = go([mk("lo_next"), mk("lo_next"), mk("lo_next")]);
eq("絵は 最後の 次が 最初", w.t.costume, 1);
w = go([mk("lo_seteffect", "ghost", 150), mk("lo_setsize", 9999)]);
eq("すけるは 100 まで、大きさは 500 まで", [w.t.effects.ghost, w.t.size], [100, 500]);
w = go([mk("se_ask", "?"), mk("lo_say", mk("se_answer"))], 3);
eq("聞いて 待つ", [w.vm.asking.text, w.vm.running], ["?", true]);
w.vm.answerWith("はい"); w.run(2);
eq("答えを 使える", w.t.say.text, "はい");
w = world((x, robot, p) => {
  const cat = castSprite("cat", t, { x: 30 });
  p.sprites.push(cat);
  x.cat = cat;
});
eq("さわって いる", w.vm.runBlock(w.robot.id, mk("se_touching", w.cat.id)), true);
w.vm.target(w.cat.id).x = 41;
eq("はなれて いる", w.vm.runBlock(w.robot.id, mk("se_touching", w.cat.id)), false);
eq("長さ", w.vm.runBlock(w.robot.id, mk("se_distance", w.cat.id)), 41);
eq("ほかの ものの x", w.vm.runBlock(w.robot.id, mk("se_of", w.cat.id, "x")), 41);
w.vm.target(w.cat.id).visible = false;
w.vm.target(w.cat.id).x = 0;
eq("かくれた ものには さわらない", w.vm.runBlock(w.robot.id, mk("se_touching", w.cat.id)), false);
w.vm.target(w.cat.id).visible = true;
eq("押すと 手前の もの", w.vm.pick(0, 0).id, w.cat.id);
eq("何も 無い ところは 舞台", w.vm.pick(200, 100).isStage, true);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_key", "space"), mk("mo_changex", 1)], [mk("ev_key", "any"), mk("mo_changey", 1)]); });
w.vm.keyDown("a"); w.run(2); w.vm.keyUp("a"); w.vm.keyDown("space"); w.run(2);
eq("キーが 押された とき", [w.t.x, w.t.y], [1, 2]);
w = go([mk("so_tempo", 120), mk("so_note", 60, 1), mk("so_play", "pop"), mk("mo_setx", 1)], 14);
eq("テンポ 120 の 1 拍は 0.5 秒", w.log, ["note 60 0.50"]);
w.run(18);
eq("音が 終わってから 次へ", [w.log.length, w.t.x], [2, 1]);
w = go([mk("pe_color", "#ef4444"), mk("pe_down"), mk("mo_changex", 50), mk("pe_up"), mk("mo_changex", 50)], 4);
eq("ペンは 下ろして いる 間だけ", w.log, ["line 0 0 0 0 #ef4444 2", "line 0 0 50 0 #ef4444 2"]);
w = world((x, robot) => { robot.blocks = sheet([mk("ev_timer", 0.5), mk("mo_changex", 1)]); });
w.vm.flag(); w.run(40);
eq("タイマーは こえた ときに 1 回だけ", w.t.x, 1);
w = go([mk("lo_nextbackdrop")], 2, (x, robot, p) => { p.sprites[0].costumes.push({ id: "bb", name: "b", art: "sky" }); });
eq("次の 背景", w.vm.stage.costume, 1);
eq("90 度 回した ときの 四角", rounded(boundsOf({ x: 0, y: 0, dir: 180, size: 100, rot: "all" }, { w: 40, h: 20, l: 0, t: 0, r: 40, b: 20 })), { left: -10, right: 10, bottom: -20, top: 20 });

// --- お手本 ---
for (const lang of [programJa, programEn]) {
  for (const id of SAMPLE_IDS) {
    const p = makeSample(id, key => { ok("お手本の ことば: " + key, key in lang, key); return plain(lang[key] || ""); });
    const again = fromFile(toFile(p));
    ok("お手本を 書き出して 読める: " + id, again && again.sprites.length === p.sprites.length);
    const x = { now: 0, ops: 0 };
    const vm = new VM(again, { clock: () => { x.ops += 1; return x.now + (x.ops % 5000) / 5000; } });
    vm.flag();
    for (let i = 0; i < 90; i += 1) { x.now += 1000 / 30; vm.frame(); if (vm.asking) vm.answerWith("12"); }
    // 何も しないと 早く 終わる ゲームは、終わりの ことばを 言って いれば よい
    ok("お手本が 3 秒 動く（か、終わりまで 進む）: " + id, vm.running || id === "pattern" || id === "tree" || vm.targets.some(s => s.say));
  }
}
{
  // りんごキャッチ: 30 秒で 終わって 点が 出る
  const p = makeSample("catch", t);
  const x = { now: 0, ops: 0 };
  const vm = new VM(p, { clock: () => { x.ops += 1; return x.now + (x.ops % 5000) / 5000; }, random: () => 0.5 });
  vm.flag();
  for (let i = 0; i < 30 * 34; i += 1) { x.now += 1000 / 30; vm.frame(); }
  const cat = vm.targets.find(s => s.say);
  ok("りんごキャッチが 終わる", !vm.running && cat && /おしまい/.test(cat.say.text), cat && cat.say);
  ok("真下に 居れば りんごが 取れる", vm.globals.get(p.vars[0].id) >= 20, vm.globals.get(p.vars[0].id));
}

// --- 読みこみの 守り ---
const base = () => JSON.parse(JSON.stringify(makeSample("walk", t)));
ok("ふつうの 作品は 読める", checkProject(base()));
const broken = {
  "知らない ブロック": p => { p.sprites[1].blocks.blocks.blocks[0].type = "evil"; },
  "外の 絵": p => { p.sprites[1].costumes[0] = { id: "x", name: "x", png: "https://example.com/a.png" }; },
  "知らない 絵": p => { p.sprites[1].costumes[0].art = "constructor"; },
  "番号に タグ": p => { p.sprites[1].id = "<img>"; },
  "舞台が 無い": p => { p.sprites.shift(); },
  "絵が 無い": p => { p.sprites[1].costumes = []; },
};
for (const [name, hurt] of Object.entries(broken)) { const p = base(); hurt(p); eq("通さない: " + name, checkProject(p), null); }
eq("ちがう ファイルは 通さない", fromFile('{"kind":"x"}'), null);
eq("こわれた ファイルは 通さない", fromFile("{"), null);
ok("書き出して 読むと 別の 作品に なる", (() => { const p = base(); return fromFile(toFile(p)).id !== p.id; })());

{
  // 作った ものは かならず 開ける: 描き込んだ 大きな 絵、上限までの キャラクター
  const p = base();
  p.sprites[1].costumes[0] = { id: "c", name: "絵", png: "data:image/png;base64," + "A".repeat(1500000) };
  while (p.sprites.length < LIMIT.sprites) p.sprites.push({ ...p.sprites[1], id: "s" + p.sprites.length, costumes: base().sprites[1].costumes });
  ok("大きな 絵と 上限の 数の キャラクターでも 開ける", checkProject(p));
  // 倍に し続けても 止まらない
  p.sprites = base().sprites;
  p.vars = [{ id: "v1", name: "s", sprite: null, list: false, show: true, value: "ab" }];
  p.sprites[1].blocks = sheet([mk("ev_flag"), mk("ct_forever", [mk("va_set", "v1", mk("op_join", mk("va_get", "v1"), mk("va_get", "v1")))])]);
  const x = { now: 0 }, vm = new VM(p, { clock: () => x.now, random: () => 0.5 });
  vm.flag();
  for (let i = 0; i < 90; i += 1) { x.now += 1000 / 30; vm.frame(); }
  ok("ことばは 1 万字で 止まる", String(vm.globals.get("v1")).length === 10000, String(vm.globals.get("v1")).length);
  vm.asking = { target: vm.targets[1] };
  vm.answerWith("１２");
  eq("全角の 数字の 答えも 数に なる", vm.answer, "12");
}

console.log(`${done - bad}/${done} 項目`);
if (bad) process.exit(1);
