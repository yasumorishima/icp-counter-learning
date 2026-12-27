/**
 * 「作り方」の 案内。はじめての こどもが、手を 動かしながら 1 つ目の 作品を 作る。
 *
 * 説明を 読ませる のではなく、つぎに さわる 所を 光らせて、できたら 自分で つぎへ 進む。
 * 引っぱる ところでは 手の 絵が 動いて、どこから どこへ かを 見せる。
 * 作る ものは program-lessons。段階ごとに 8 つ あり、できた ものには しるしが 付く。
 */
import * as Blockly from "blockly/core";
import { currentLang, tm } from "./i18n";
import { plain, setRuby } from "./ruby";
import { say, stopSpeech, watchVoice } from "./voice";
import { CATEGORIES } from "./program-blocks.mjs";
import { LESSONS } from "./program-lessons.mjs";
import { LEVEL_IDS } from "./program-levels.mjs";

const HAND = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 25V9a4 4 0 0 1 8 0v11l12 3a5 5 0 0 1 4 6l-2 9a7 7 0 0 1-7 6H22a8 8 0 0 1-6-3L7 30a4 4 0 0 1 6-5z" fill="#fff" stroke="#26324a" stroke-width="3" stroke-linejoin="round"/></svg>';
const div = name => { const e = document.createElement("div"); e.className = name; return e; };

/** ブロックの 中の、数や えらぶ ところ。穴に 入って いる 数は、その 中の 欄 */
const fieldOf = (block, name) => { const own = block.getField(name); if (own) return own; const b = block.getInputTargetBlock(name); return b && b.isShadow() ? b.getField("V") : null; };
/** えらぶ ものの 名前（ふりがな付き） */
const wordOf = (field, value) => { const o = field.getOptions(true).find(x => x[1] === value); return !o ? value : o[0] instanceof HTMLElement ? o[0].dataset.marked : o[0]; };
const onScreen = (ws, c) => Blockly.utils.svgMath.wsToScreenCoordinates(ws, new Blockly.utils.Coordinate(c.x, c.y));
/** block を spot に つなぐには、どれだけ 動かせば よいか */
function gap(block, spot) {
  const from = onScreen(block.workspace, block.previousConnection || block.outputConnection), to = onScreen(spot.getSourceBlock().workspace, spot);
  return { x: to.x - from.x, y: to.y - from.y };
}

/**
 * app = { root, card, editor(), small(), tab(), level(), setLevel(id), spriteBox(), hero(), onSamples(), onStart(lesson), onDone(lesson), onEnd(), onCard() }
 * card は 案内の 文を 出す 箱
 */
export class Guide {
  constructor(app) {
    this.app = app;
    this.mode = ""; // "ask" 学年を 聞く / "do" 手順 / "end" できた
    this.key = "";
    this.timer = 0;
  }

  get on() { return this.mode !== ""; }

  /** 学年を 聞いて から 始める */
  ask() { this.mode = "ask"; this.key = ""; this.run(); }

  start(lesson) {
    this.lesson = lesson;
    this.app.onStart(lesson);
    this.mode = "do";
    this.at = this.passed = 0; // passed = ここまでの「始める」などは 終わった
    this.key = this.row = "";
    this.sent = -1;
    this.waits = 0;
    this.run();
  }

  end() {
    if (!this.on) return;
    this.mode = this.key = "";
    clearInterval(this.timer);
    this.timer = 0;
    this.app.editor().aim(null);
    stopSpeech();
    if (this.voice) this.voice.stop();
    this.voice = null;
    this.app.card.replaceChildren();
    this.app.card.classList.add("is-hidden");
    this.ring.remove();
    this.hand.remove();
    this.ring = this.hand = null;
    this.app.onEnd();
  }

  /** 「始める」「キャラクター」「キー」が 押された */
  did(what, key) {
    if (this.mode !== "do") return;
    const p = this.lesson.steps[this.at];
    if (p && p.do && (p.do === "again" ? "go" : p.do) === what && (what !== "key" || p.key === key)) this.passed = this.at + 1;
  }

  run() {
    this.app.card.classList.remove("is-hidden");
    if (!this.ring) {
      this.ring = div("pg-ring");
      this.hand = div("pg-hand");
      this.hand.innerHTML = HAND;
      for (const e of [this.ring, this.hand]) e.setAttribute("aria-hidden", "true");
      document.body.append(this.ring, this.hand);
    }
    if (!this.voice) this.voice = watchVoice(currentLang() === "ja" ? "ja-JP" : "en-US", yes => this.app.card.classList.toggle("no-voice", !yes));
    if (!this.timer) this.timer = setInterval(() => this.look(), 150);
    this.look();
  }

  /** いまの 画面を 見て、言う ことと 光らせる 所を 決める */
  look() {
    if (this.mode === "ask") { this.tell("ask", [tm("pg_gAsk")]); this.point(null); return; }
    if (this.mode === "end") { this.tell("end", [tm("pl_" + this.lesson.id + "End")]); this.point(null); return; }
    if (this.mode !== "do") return;
    const editor = this.app.editor(), { ws } = editor;
    if (ws.isDragging()) { this.point(null); return; }

    // 練習の 主役で ない もの（舞台など）を えらんで いる ときは、もどして もらう
    const who = this.app.hero();
    if (who === null) { this.end(); return; }
    if (who) {
      if (this.app.small() && this.app.tab() !== "stage") { this.tab("stage", "pg_gStage"); return; }
      this.tell("who", [tm("pg_gWho")]);
      this.point(who);
      return;
    }

    // 上から たどって、まだ できて いない さいしょの 手順を さがす。消したら その 手順へ もどる
    const { steps } = this.lesson, made = [], used = new Set();
    let at = 0;
    for (; at < steps.length; at += 1) {
      const p = steps[at];
      if (p.add) {
        const on = made[p.of];
        const b = p.how === "top" ? ws.getTopBlocks(true).find(x => x.type === p.add && !used.has(x.id)) : p.how === "next" ? on.getNextBlock() : on.getInputTargetBlock(p.how);
        if (!b || b.type !== p.add) break;
        made[at] = b;
        used.add(b.id);
      } else if (p.do) { if (this.passed <= at) break; } else { const f = fieldOf(made[p.of], p.set || p.pick); if (!f || String(f.getValue()) !== p.to) break; }
    }
    this.at = at;
    editor.aim(null);
    if (at === steps.length) { this.mode = "end"; this.app.onDone(this.lesson); this.look(); return; }

    const p = steps[at];
    if (p.do) { this.act(p); return; }
    // スマホで 舞台を 見て いる ときは、先に「ブロック」へ もどって もらう
    if (this.app.small() && this.app.tab() !== "blocks") { this.tab("blocks", "pg_gBack"); return; }
    if (p.set || p.pick) {
      const field = fieldOf(made[p.of], p.set || p.pick);
      if (!field) {
        // 数を 書く 所に ほかの ブロックが はまって いる
        const other = made[p.of].getInputTargetBlock(p.set || p.pick);
        this.tell("out" + at, [tm("pg_gOut")]);
        editor.show(other);
        this.point(other.getSvgRoot(), { x: 0, y: 120 });
        return;
      }
      this.tell("set" + at, [p.set ? tm("pg_gSet", p.to) : tm("pg_gPick", wordOf(field, p.to)), ...(p.why ? [tm("pw_" + p.why)] : [])]);
      editor.show(field.getSourceBlock());
      this.point(field.getSvgRoot());
      return;
    }
    const on = made[p.of], why = tm("pw_" + p.add);
    const spot = !on ? null : p.how === "next" ? on.nextConnection : on.getInput(p.how).connection;
    editor.aim({ type: p.add, spot });
    const loose = spot && ws.getTopBlocks(false).find(b => b.type === p.add && !used.has(b.id));
    if (loose) {
      editor.show(loose);
      this.tell("near" + at, [tm("pg_gNear")]);
      this.point(loose.getSvgRoot(), gap(loose, spot));
      return;
    }
    this.shelf(ws, p, at, spot, why);
  }

  /** 動かして もらう 手順 */
  act(p) {
    if (p.do === "go" || p.do === "again") { this.tell(p.do + this.at, [tm(p.do === "go" ? "pg_gGo" : "pg_gAgain")]); this.point(this.app.root.querySelector("#pg-flag")); return; }
    if (this.app.small() && this.app.tab() !== "stage") { this.tab("stage", "pg_gStage"); return; }
    if (p.do === "tap") { this.tell("tap" + this.at, [tm("pg_gTouch")]); this.point(this.app.spriteBox()); return; }
    this.tell("key" + this.at, [tm("pg_gKey", tm("pm_key_" + p.key))]);
    const key = this.app.root.querySelector(".pg-key.is-" + p.key);
    this.point(key && key.offsetWidth ? key : null);
  }

  tab(name, key) {
    this.tell("tab" + name, [tm(key)]);
    this.point(this.app.root.querySelector(`.pg-tabs [data-tab="${name}"]`));
  }

  /** 棚から 出して もらう。種類が ちがう ところなら、先に 種類を 押して もらう */
  shelf(ws, p, at, spot, why) {
    const flyout = ws.getFlyout(), area = this.app.root.querySelector("#pg-ws").getBoundingClientRect();
    const block = flyout.isVisible() && flyout.getWorkspace().getTopBlocks(false).find(b => b.type === p.add);
    const r = block && block.getSvgRoot().getBoundingClientRect();
    if (r && r.top >= area.top - 2 && r.top + Math.min(r.height, 60) <= Math.min(area.bottom, innerHeight)) {
      // 棚が 送られて いる 途中は 指さない（押す ころには ちがう ブロックが そこに 来て いる）
      const still = this.shelfAt === r.top;
      this.shelfAt = r.top;
      if (!still) { this.point(null); return; }
      // スマホは 棚が 作業場を おおうので、押して 出す
      const tap = this.app.small();
      this.tell("add" + at + tap, [tm(tap ? "pg_gTap" : "pg_gDrag"), why]);
      this.point(block.getSvgRoot(), tap ? null : spot ? gap(block, spot) : { x: flyout.getWorkspace().getParentSvg().getBoundingClientRect().right + 40 - r.left, y: area.top + area.height * (at ? 0.6 : 0.15) - r.top });
      return;
    }
    const word = tm("pk_" + CATEGORIES.find(c => c.blocks.some(b => b[0] === p.add)).id);
    // 種類は 合って いるのに 見えない（下の ほうに ある）ときは、棚を そこまで 送る
    const now = ws.getToolbox().getSelectedItem();
    if (block && now && now.getName() === plain(word) && this.sent !== at) {
      this.sent = at;
      flyout.scrollTo(Math.max(0, block.getRelativeToSurfaceXY().y - 50));
      return;
    }
    if (this.sent === at && block && this.waits < 8) { this.waits += 1; return; }
    this.sent = -1;
    this.waits = 0;
    this.tell("choose" + at, [tm("pg_gChoose", word)]);
    const row = [...this.app.root.querySelectorAll(".blocklyToolboxCategory")].find(e => e.textContent === plain(word));
    if (!row) return;
    if (this.row !== at) { this.row = at; row.scrollIntoView({ block: "nearest" }); }
    this.point(row);
  }

  tell(key, lines) {
    if (this.key === key) return;
    // キーを 押して もらう 前に、キーが 舞台へ 届く ように する（ブロックの 上だと、ブロックを 移る キーに なる）
    if (key.startsWith("key")) this.app.focusStage();
    this.key = key;
    stopSpeech();
    const button = (marked, run, name = "") => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-ghost " + name;
      setRuby(b, marked);
      b.addEventListener("click", run);
      return b;
    };
    const text = div("pg-guide-text");
    if (this.mode === "do") {
      const n = this.lesson.steps.length, step = div("pg-guide-step"), now = document.createElement("b"), all = document.createElement("span");
      now.textContent = this.at + 1;
      all.textContent = " / " + n;
      step.append(now, all);
      text.append(step);
    }
    const said = div("pg-guide-said");
    said.setAttribute("role", "status");
    said.append(...lines.map((line, i) => { const e = document.createElement("p"); if (i) e.className = "is-why"; setRuby(e, line); return e; }));
    text.append(said);
    const row = div("pg-guide-btns");
    // 声を 持たない 端末では「読んで聞く」を 出さない
    row.append(button(tm("pg_gHear"), () => say(lines.map(plain).join(" ")), "pg-hear"));
    if (this.mode === "ask") {
      row.prepend(...LEVEL_IDS.map(id => button(tm("pg_level_" + id), () => { this.app.setLevel(id); this.start(LESSONS[id][0]); }, "pg-main-btn")));
      row.append(button(tm("pg_gSkip"), () => { this.app.setLevel("low"); this.end(); }));
    } else if (this.mode === "end") {
      const all = LESSONS[this.app.level()], next = all[all.indexOf(this.lesson) + 1];
      if (next) row.append(button(tm("pg_gNext"), () => this.start(next), "pg-main-btn"));
      row.append(button(tm("pg_gMore"), () => this.end(), next ? "" : "pg-main-btn"), button(tm("pg_gSamples"), () => { this.end(); this.app.onSamples(); }));
    } else row.append(button(tm("pg_gStop"), () => this.end()));
    this.app.card.replaceChildren(text, row);
    this.app.card.dataset.key = key;
    this.app.onCard();
  }

  /** e（部品か 四角）を 光らせる。to = { x, y } だけ 手を 動かして 見せる */
  point(e, to = null) {
    if (!this.ring) return;
    const r = e && (e.getBoundingClientRect ? e.getBoundingClientRect() : e);
    const show = !!r && r.width > 0 && !document.querySelector("dialog[open]");
    this.ring.classList.toggle("is-on", show);
    this.hand.classList.toggle("is-on", show);
    if (!show) return;
    const pad = 5;
    Object.assign(this.ring.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    const x = to ? r.left + 10 : r.left + Math.min(r.width * 0.6, 90), y = to ? r.top + Math.min(r.height * 0.45, 24) : r.top + Math.min(r.height * 0.55, 40);
    this.hand.classList.toggle("is-drag", !!to);
    this.hand.style.left = x + "px";
    this.hand.style.top = y + "px";
    this.hand.style.setProperty("--dx", (to ? to.x : 0) + "px");
    this.hand.style.setProperty("--dy", (to ? to.y : 0) + "px");
  }
}
