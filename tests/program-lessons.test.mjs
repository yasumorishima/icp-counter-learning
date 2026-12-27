/**
 * プログラミングの 練習が、手順どおりに 作ると 本当に 動くかを 見る。
 *  - 出て くる ブロックが、その 段階の 棚に ある
 *  - 手順の とおりに 組んだ ものを 走らせると、何かが 起きる
 *  - 説明の ことばが ある（英語・日本語）
 */
import { VM } from "../src/todo_app_frontend/src/program-vm.mjs";
import { ALL_BLOCKS, MENUS } from "../src/todo_app_frontend/src/program-blocks.mjs";
import { CAST, BACKDROP_IDS, SOUNDS } from "../src/todo_app_frontend/src/program-art.mjs";
import { LESSONS } from "../src/todo_app_frontend/src/program-lessons.mjs";
import { LEVELS, LEVEL_IDS } from "../src/todo_app_frontend/src/program-levels.mjs";
import { SAMPLE_IDS, finishedLesson, introProject, lessonProject, mk } from "../src/todo_app_frontend/src/program-samples.mjs";
import { programEn, programJa } from "../src/todo_app_frontend/src/i18n-program.js";

let ok = 0, bad = 0;
const check = (name, pass, more = "") => { if (pass) ok += 1; else { bad += 1; console.log("FAIL  " + name + " " + more); } };
const SPEC = new Map(ALL_BLOCKS.map(b => [b.type, b]));
const t = key => programJa[key] || key;
const has = key => !!programEn[key] && !!programJa[key];

for (const level of LEVEL_IDS) {
  check(level + " に 練習が 8 つ", LESSONS[level].length === 8);
  check(level + " の お手本が ある", LEVELS[level].samples.every(s => SAMPLE_IDS.includes(s)));
  for (const lesson of LESSONS[level]) {
    const name = level + "/" + lesson.id;
    check(name + " の 名前と 終わりの ことば", has("pl_" + lesson.id) && has("pl_" + lesson.id + "End"));
    check(name + " の 絵", CAST.some(c => c.id === lesson.cast) && BACKDROP_IDS.includes(lesson.back));
    const p = lessonProject(lesson, t), s = p.sprites[1], v = p.vars[0];
    if (!p.msgs.length) p.msgs.push({ id: "m1", name: "m" });
    const made = [], tops = [];
    let last = null;
    lesson.steps.forEach((step, i) => {
      if (step.add) {
        const spec = SPEC.get(step.add);
        check(`${name} ${i + 1}: ${step.add} が 棚に ある`, !!spec && LEVELS[level].blocks.has(step.add));
        check(`${name} ${i + 1}: 説明`, has("pw_" + step.add));
        const b = mk(step.add, ...spec.args.map(a => (a.kind === "menu" ? { var: v && v.id, msg: "m1" }[a.menu] : ["num", "text", "note"].includes(a.kind) ? a.init.replace(/^#/, "") : undefined)));
        made[i] = b;
        const on = made[step.of];
        if (step.how === "top") { tops.push(b); b.x = 0; b.y = tops.length * 300; } else if (step.how === "next") {
          check(`${name} ${i + 1}: 下に つなげる 形`, SPEC.get(on.type).shape !== "cap" && !on.next && spec.shape !== "hat");
          on.next = { block: b };
        } else {
          check(`${name} ${i + 1}: 穴が ある`, SPEC.get(on.type).args.some(a => a.name === step.how));
          on.inputs[step.how] = { ...on.inputs[step.how], block: b };
        }
      } else if (step.do) last = step;
      else {
        const b = made[step.of], key = step.set || step.pick, arg = SPEC.get(b.type).args.find(a => a.name === key);
        check(`${name} ${i + 1}: ${key} を かえられる`, !!arg);
        if (step.why) check(`${name} ${i + 1}: 説明 ${step.why}`, has("pw_" + step.why));
        if (arg.kind === "menu") {
          check(`${name} ${i + 1}: ${step.to} が えらべる`, !MENUS[arg.menu] || MENUS[arg.menu].includes(step.to));
          check(`${name} ${i + 1}: もとと ちがう`, b.fields[key] !== step.to);
          b.fields[key] = step.to;
        } else {
          check(`${name} ${i + 1}: もとと ちがう`, String(b.inputs[key].shadow.fields.V) !== step.to);
          b.inputs[key].shadow.fields.V = step.to;
        }
      }
    });
    check(name + " は さいごに 動かす", lesson.steps.at(-1).do !== undefined);
    // 作る 前に 見せる お手本が、手順どおりに 作った ものと 同じ
    const plainOf = (x, own) => JSON.stringify(x, (k, y) => (["id", "x", "y"].includes(k) ? undefined : y)).replaceAll(own.v || "-", "V").replaceAll(own.m, "M").replaceAll("pd_", "");
    const shown = finishedLesson(lesson, k => k), sv = shown.vars[0];
    check(name + " の お手本は、作る ものと 同じ", plainOf(shown.sprites[1].blocks.blocks.blocks, { v: sv && sv.id, m: shown.msgs[0].id }) === plainOf(tops, { v: v && v.id, m: "m1" }));
    // 走らせて、見える か 聞こえる ものが かわる ことを 見る
    s.blocks = { blocks: { languageVersion: 0, blocks: tops } };
    let clock = 0, ops = 0, sounds = 0, lines = 0, stamps = 0;
    const vm = new VM(p, { clock: () => { ops += 1; return clock + (ops % 5000) / 5000; }, mask: () => ({ w: 40, h: 40, l: 0, t: 0, r: 40, b: 40, alpha: null }), touchingColor: () => false, random: Math.random,
      playSound: () => { sounds += 1; return 0.1; }, playNote: () => { sounds += 1; }, stopSounds() {}, setVolume() {}, penLine: () => { lines += 1; }, penClear() {}, stamp: () => { stamps += 1; } });
    const me = vm.target(s.id), look = () => JSON.stringify([me.x, me.y, me.dir, me.size, me.costume, me.visible, me.say, me.effects, vm.targets.length, sounds, lines, stamps]);
    vm.mouse.x = 100; vm.mouse.y = 60;
    const seen = new Set([look()]);
    if (last.do === "tap") vm.click(me); else { vm.flag(); if (last.do === "key") vm.keyDown(last.key); }
    for (let i = 0; i < 90; i += 1) { clock += 1000 / 30; vm.frame(); if (vm.asking) vm.answerWith("a"); seen.add(look()); }
    check(name + " が 動く", seen.size > 1);
  }
}
{
  // はじめて 開いた 子に 見せる 動き。ブロックが 1 つずつ 光り、最後まで 進む
  const p = introProject(t), s = p.sprites[1];
  let clock = 0;
  const vm = new VM(p, { clock: () => clock, mask: () => ({ w: 40, h: 40, l: 0, t: 0, r: 40, b: 40, alpha: null }), touchingColor: () => false, random: Math.random,
    playSound: () => 0.1, playNote() {}, stopSounds() {}, setVolume() {}, penLine() {}, penClear() {}, stamp() {} });
  vm.slow = 0.5;
  const lit = [], from = vm.target(s.id).x;
  vm.flag();
  for (let i = 0; i < 400 && vm.running; i += 1) { clock += 1000 / 30; vm.frame(); if (lit.at(-1) !== vm.at) lit.push(vm.at); }
  check("はじめの お手本: 6 つの ブロックが 上から 1 回ずつ 光って、終わる", lit.length === 6 && new Set(lit).size === 6 && !vm.running, lit.join());
  check("はじめの お手本: ロボットが 進む", vm.target(s.id).x > from + 200);
}
check("どの お手本にも 段階が ある", SAMPLE_IDS.every(s => LEVEL_IDS.some(l => LEVELS[l].samples.includes(s))));
check("どの 音にも 名前が ある", Object.keys(SOUNDS).every(s => MENUS.sound.includes(s) && has("pm_sound_" + s)));
check("どの 絵にも 名前が ある", [...CAST.map(c => c.id), ...BACKDROP_IDS].every(c => has("pa_" + c)));
console.log(`${ok}/${ok + bad} 項目`);
if (bad) process.exit(1);
