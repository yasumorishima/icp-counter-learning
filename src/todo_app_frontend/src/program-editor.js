/**
 * ブロックを 並べる ところ。部品は Blockly（Apache-2.0・同梱）で、見た目は Scratch 3 と 同じ zelos。
 *
 * ここが 足して いる もの: ふりがな、えらぶ ものの 中身（キャラクター・変数・メッセージ…）、自分の ブロック。
 * 動かすのは program-vm。ここは 並べた 結果（JSON）を わたすだけ。
 */
import * as Blockly from "blockly/core";
import * as En from "blockly/msg/en";
import * as Ja from "blockly/msg/ja";
import { registerContinuousToolbox } from "@blockly/continuous-toolbox";
import { currentLang, t, tm } from "./i18n";
import { plain, setRuby } from "./ruby";
import { LEVELS } from "./program-levels.mjs";
import { ALL_BLOCKS, CATEGORIES, COLORS, KEYS, MENUS, NOT_FOR_STAGE } from "./program-blocks.mjs";

const YOMI_ROOM = 8;
const YOMI_PX = 8;
const MARK = /(?:｜([^｜《》]+)|([一-龥々〆]+))《([^《》]*)》/g;

/** いま 編集して いる もの。program.js が 入れる */
let ctx = null;

const rubyOn = () => currentLang() === "ja" && document.documentElement.dataset.ruby !== "off";

// --- ふりがな ---------------------------------------------------------------

const ruler = document.createElement("canvas").getContext("2d");

/** SVG の 字の 上に 読みを 置く。字と 読みの 位置は 幅を 測って 合わせる */
function addYomi(text, marked, top) {
  const parent = text.parentNode;
  parent.querySelectorAll(":scope > .pg-yomi").forEach(e => e.remove());
  if (!rubyOn()) return;
  const cs = getComputedStyle(text);
  ruler.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const width = s => ruler.measureText(s).width;
  const whole = plain(marked), full = width(whole);
  let x = Number(text.getAttribute("x")) || 0;
  if (cs.textAnchor === "middle") x -= full / 2;
  let before = "", at = 0;
  for (const m of marked.matchAll(MARK)) {
    before += marked.slice(at, m.index);
    const kanji = m[1] || m[2], w = width(kanji), left = x + width(before);
    const e = document.createElementNS("http://www.w3.org/2000/svg", "text");
    e.setAttribute("class", "pg-yomi");
    e.setAttribute("aria-hidden", "true");
    e.setAttribute("x", left + w / 2);
    e.setAttribute("y", top);
    // となりの 読みと かさならない ように、長い 読みは つめる
    const most = w + 7;
    if (m[3].length * YOMI_PX > most) { e.setAttribute("textLength", most); e.setAttribute("lengthAdjust", "spacingAndGlyphs"); }
    e.textContent = m[3];
    parent.append(e);
    before += kanji;
    at = m.index + m[0].length;
  }
}

class RubyLabel extends Blockly.FieldLabel {
  static fromJson(o) { return new this(Blockly.utils.parsing.replaceMessageReferences(o.text), undefined, o); }
  getText_() { return plain(this.getValue() || ""); }
  render_() {
    super.render_();
    if (!rubyOn() || !this.textElement_) return;
    this.size_ = new Blockly.utils.Size(this.size_.width, this.size_.height + YOMI_ROOM);
    this.textElement_.setAttribute("y", Number(this.textElement_.getAttribute("y")) + YOMI_ROOM);
    addYomi(this.textElement_, this.getValue() || "", YOMI_ROOM);
  }
}

class RubyDropdown extends Blockly.FieldDropdown {
  render_() {
    super.render_();
    const e = this.textElement_;
    if (!e) return;
    const option = this.getOptions(true).find(o => o[1] === this.getValue());
    const marked = option && option[0] instanceof HTMLElement ? option[0].dataset.marked : "";
    if (marked && rubyOn() && MARK.test(marked)) { MARK.lastIndex = 0; e.setAttribute("y", Number(e.getAttribute("y")) + 4); }
    MARK.lastIndex = 0;
    addYomi(e, marked || "", Number(e.getAttribute("y")) - (parseFloat(getComputedStyle(e).fontSize) || 16) * 0.92);
  }
}

/** えらぶ ものの 1 行。漢字が あれば ふりがな付き */
function choice(marked, value) {
  const name = plain(marked);
  if (name === marked) return [name || " ", value];
  const e = document.createElement("span");
  setRuby(e, marked);
  e.dataset.marked = marked;
  e.title = name;
  return [e, value, name];
}
/** 人が 付けた 名前は そのまま 出す */
const named = (name, value) => [name || "?", value];

// --- えらぶ ものの 中身 -------------------------------------------------------

const others = () => ctx.project.sprites.filter(s => !s.isStage && s !== ctx.sprite).map(s => named(s.name, s.id));
const none = list => (list.length ? list : [choice(tm("pg_none"), "_none")]);
const swatch = ([hex, name]) => [{
  src: "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><circle cx="14" cy="14" r="12" fill="${hex}" stroke="#fff" stroke-width="2.5"/><circle cx="14" cy="14" r="13.3" fill="none" stroke="#64748b"/></svg>`),
  width: 28, height: 28, alt: t("pc_" + name),
}, hex];

/** 全角で 打った 数も 受ける。スマホの 窓には 数の キーボードを 出す */
let asksNumber = false;
export const askedNumber = () => { const v = asksNumber; asksNumber = false; return v; };
class HalfNumber extends Blockly.FieldNumber {
  doClassValidation_(v) { return super.doClassValidation_(typeof v === "string" ? v.normalize("NFKC").replace(/[−ー]/g, "-").replace(/。/g, ".").trim() : v); }
  showEditor_(...args) { asksNumber = true; super.showEditor_(...args); }
}

const DYNAMIC = {
  place: () => [choice(tm("pm_random"), "_random"), choice(tm("pm_mouse"), "_mouse"), ...others()],
  distance: () => [choice(tm("pm_mouse"), "_mouse"), ...others()],
  touch: () => [choice(tm("pm_mouse"), "_mouse"), choice(tm("pm_edge"), "_edge"), ...others()],
  clone: () => none([...(ctx.sprite.isStage ? [] : [choice(tm("pm_self"), "_self")]), ...others()]),
  sprite: () => none(ctx.project.sprites.filter(s => !s.isStage).map(s => named(s.name, s.id))),
  costume: () => none(ctx.sprite.costumes.map(c => named(c.name, c.id))),
  backdrop: () => none(ctx.project.sprites[0].costumes.map(c => named(c.name, c.id))),
  key: () => KEYS.map(k => (k.length > 1 ? choice(tm("pm_key_" + k), k) : [k, k])),
  color: () => COLORS.map(swatch),
  msg: () => [...ctx.project.msgs.map(m => named(m.name, m.id)), choice(tm("pg_newMsg"), "_new")],
  var: () => varMenu(false),
  list: () => varMenu(true),
};
const mineVars = list => ctx.project.vars.filter(v => v.list === list && (!v.sprite || v.sprite === ctx.sprite.id));
function varMenu(list) {
  const vars = mineVars(list).map(v => named(v.name, v.id));
  return vars.length ? [...vars, choice(tm("pg_renameVar"), "_rename"), choice(tm("pg_deleteVar"), "_delete")] : none([]);
}

function dropdown(menu) {
  const fixed = MENUS[menu];
  const field = new RubyDropdown(fixed ? () => fixed.map(v => choice(tm(`pm_${menu}_${v}`), v)) : DYNAMIC[menu]);
  field.setValidator(function pick(value) {
    if (!["_new", "_rename", "_delete"].includes(value)) return value;
    const now = this.getValue();
    // 窓が 閉じてから 入れる。今の 値は そのまま
    setTimeout(async () => {
      if (value === "_new") {
        const id = await ctx.newMsg();
        if (id && !this.disposed) this.setValue(id);
      } else if (value === "_rename") await ctx.renameVar(now);
      else await ctx.deleteVar(now);
    }, 0);
    return null;
  });
  return field;
}

/** ど〜高い シ。60 が まん中の ド */
function noteMenu() {
  const out = [];
  for (let n = 48; n <= 84; n += 1) {
    const name = tm("pn_" + (n % 12));
    out.push(choice(n < 60 ? tm("pn_low", name) : n >= 72 ? tm("pn_high", name) : name, String(n)));
  }
  return out;
}

// --- ブロックの 定義 ----------------------------------------------------------

const VALUE = ["Number", "String"];
let defined = false;

function defineBlocks() {
  if (defined) return;
  defined = true;
  registerContinuousToolbox();
  Blockly.FlyoutButton.TEXT_MARGIN_X = 16;
  Blockly.FlyoutButton.TEXT_MARGIN_Y = 17;
  Blockly.fieldRegistry.unregister("field_label");
  Blockly.fieldRegistry.register("field_label", RubyLabel);

  const input = (type, make, style) => {
    Blockly.Blocks[type] = { init() {
      this.appendDummyInput().appendField(make(), "V");
      this.setOutput(true, VALUE);
      this.setStyle(style);
      this.setShadow(true);
    } };
  };
  input("in_num", () => new HalfNumber(""), "field");
  input("in_text", () => new Blockly.FieldTextInput(""), "field");
  input("in_note", () => new RubyDropdown(noteMenu), "sound");

  for (const spec of ALL_BLOCKS) {
    Blockly.Blocks[spec.type] = { init() {
      const args = spec.args.map(a => {
        if (a.kind === "in") return { type: "input_statement", name: a.name };
        if (a.kind === "menu") return { type: "field_pg_menu", name: a.name, menu: a.menu };
        return { type: "input_value", name: a.name, ...(a.kind === "yes" ? { check: "Boolean" } : {}) };
      });
      this.jsonInit({ message0: tm("pb_" + spec.type), args0: args, inputsInline: true, style: spec.category + (spec.shape === "hat" ? "_hat" : "") });
      shape(this, spec.shape);
      if (spec.category === "events") Blockly.utils.dom.addClass(this.getSvgRoot(), "pg-dark");
      for (const a of spec.args) if (a.kind === "menu" && a.init) this.setFieldValue(a.init, a.name);
    } };
  }
  Blockly.fieldRegistry.register("field_pg_menu", { fromJson: o => dropdown(o.menu) });

  // 自分の ブロック。名前と 入れる ものは extraState に 持つ
  Blockly.Blocks.my_def = {
    init() { this.setStyle("mine_hat"); this.setNextStatement(true); this.info = { id: "", name: "", params: [] }; },
    saveExtraState() { return { ...this.info }; },
    loadExtraState(s) {
      this.info = { id: s.id, name: s.name, params: [...s.params], warp: !!s.warp };
      if (this.getInput("HEAD")) this.removeInput("HEAD");
      const head = this.appendDummyInput("HEAD").appendField(new RubyLabel(tm("pb_my_def"))).appendField(new Blockly.FieldLabel(s.name));
      s.params.forEach(p => head.appendField(new Blockly.FieldLabel("[" + p + "]")));
    },
    customContextMenu(items) {
      items.push({ text: rubyItem("pg_editBlock"), enabled: true, callback: () => ctx.editBlock(this.info.id) });
    },
  };
  Blockly.Blocks.my_call = {
    init() { this.setStyle("mine"); this.setInputsInline(true); shape(this, "do"); this.info = { id: "", name: "", params: [] }; },
    saveExtraState() { return { ...this.info }; },
    loadExtraState(s) {
      this.info = { id: s.id, name: s.name, params: [...s.params] };
      if (!this.getInput("HEAD")) this.appendDummyInput("HEAD").appendField(new Blockly.FieldLabel(s.name));
      s.params.forEach((p, i) => { if (!this.getInput("ARG" + i)) this.appendValueInput("ARG" + i); });
    },
    customContextMenu(items) {
      items.push({ text: rubyItem("pg_editBlock"), enabled: true, callback: () => ctx.editBlock(this.info.id) });
    },
  };
  Blockly.Blocks.my_arg = { init() {
    this.appendDummyInput().appendField(new Blockly.FieldLabelSerializable(""), "NAME");
    this.setOutput(true, null);
    this.setStyle("mine");
  } };

  contextMenus();
}

function shape(block, kind) {
  if (kind === "val") block.setOutput(true, VALUE);
  else if (kind === "yes") block.setOutput(true, "Boolean");
  else {
    if (kind !== "hat") block.setPreviousStatement(true);
    if (kind !== "cap") block.setNextStatement(true);
  }
}

function rubyItem(key, ...args) {
  const e = document.createElement("span");
  setRuby(e, tm(key, ...args));
  return e;
}

/** 右クリック・長押しの 品書き。こどもに 要る ものだけに する */
function contextMenus() {
  const { registry } = Blockly.ContextMenuRegistry;
  const all = Object.values(registry.registeredItems ? Object.fromEntries(registry.registeredItems) : {}).map(i => i.id);
  all.forEach(id => registry.unregister(id));
  const S = Blockly.ContextMenuRegistry.ScopeType;
  const add = (id, scopeType, weight, displayText, preconditionFn, callback) => registry.register({ id, scopeType, weight, displayText, preconditionFn, callback });
  const count = b => b.getDescendants(false).filter(x => !x.isShadow()).length - (b.getNextBlock() ? b.getNextBlock().getDescendants(false).filter(x => !x.isShadow()).length : 0);
  add("pg_dup", S.BLOCK, 1, () => rubyItem("pg_dup"), ({ block }) => (block.isDeletable() && block.isMovable() && !block.isInFlyout ? "enabled" : "hidden"), ({ block }) => {
    const data = block.toCopyData();
    if (data) Blockly.clipboard.paste(data, block.workspace);
  });
  add("pg_del", S.BLOCK, 2, ({ block }) => (count(block) > 1 ? rubyItem("pg_deleteBlocks", count(block)) : rubyItem("pg_deleteBlock")),
    ({ block }) => (block.isDeletable() && !block.isInFlyout ? "enabled" : "hidden"), ({ block }) => {
      Blockly.Events.setGroup(true);
      block.dispose(true, true);
      Blockly.Events.setGroup(false);
    });
  add("pg_clean", S.WORKSPACE, 1, () => rubyItem("pg_cleanup"), ({ workspace }) => (workspace.getTopBlocks(false).length > 1 ? "enabled" : "disabled"), ({ workspace }) => workspace.cleanUp());
  add("pg_undo", S.WORKSPACE, 2, () => rubyItem("pg_undo"), ({ workspace }) => (workspace.getUndoStack().length ? "enabled" : "disabled"), ({ workspace }) => workspace.undo(false));
  add("pg_redo", S.WORKSPACE, 3, () => rubyItem("pg_redo"), ({ workspace }) => (workspace.getRedoStack().length ? "enabled" : "disabled"), ({ workspace }) => workspace.undo(true));
}

// --- 引き出し（ブロックの 棚） --------------------------------------------------

const shadowOf = a => {
  const V = a.init[0] === "#" ? a.init.slice(1) : a.kind === "text" && a.init ? t(a.init) : a.init;
  return { shadow: { type: "in_" + a.kind, fields: { V: a.kind === "num" && V !== "" ? Number(V) : V } } };
};
const shelfBlock = spec => ({
  kind: "block", type: spec.type,
  inputs: Object.fromEntries(spec.args.filter(a => ["num", "text", "note"].includes(a.kind)).map(a => [a.name, shadowOf(a)])),
});
const button = (key, run) => ({ kind: "button", text: t(key), callbackkey: run });

function shelf(id) {
  const specs = ALL_BLOCKS.filter(b => b.category === id && LEVELS[ctx.level()].blocks.has(b.type) && !(ctx.sprite.isStage && NOT_FOR_STAGE.has(b.type)));
  if (id === "variables" || id === "lists") {
    const list = id === "lists", vars = mineVars(list);
    const make = button(list ? "pg_newList" : "pg_newVar", list ? "newList" : "newVar");
    if (!vars.length) return [make];
    const [get, ...rest] = specs;
    const key = list ? "LIST" : "VAR";
    return [make, ...vars.map(v => ({ ...shelfBlock(get), fields: { [key]: v.id } })), ...rest.map(s => ({ ...shelfBlock(s), fields: { [key]: vars[0].id } }))];
  }
  if (id === "mine") {
    const out = [button("pg_newBlock", "newBlock")];
    const params = new Set();
    for (const d of defsOf(ctx.sprite)) {
      out.push({ kind: "block", type: "my_call", extraState: { id: d.id, name: d.name, params: d.params },
        inputs: Object.fromEntries(d.params.map((_, i) => ["ARG" + i, { shadow: { type: "in_text", fields: { V: "" } } }])) });
      d.params.forEach(p => params.add(p));
    }
    params.forEach(p => out.push({ kind: "block", type: "my_arg", fields: { NAME: p } }));
    return out;
  }
  return specs.map(shelfBlock);
}

export function defsOf(sprite) {
  const tops = (sprite.blocks && sprite.blocks.blocks && sprite.blocks.blocks.blocks) || [];
  return tops.filter(b => b.type === "my_def").map(b => b.extraState);
}

const toolbox = () => ({
  kind: "categoryToolbox",
  contents: CATEGORIES.filter(c => (c.id === "mine" ? LEVELS[ctx.level()].mine : c.blocks.some(b => LEVELS[ctx.level()].blocks.has(b[0])))).map(c => ({ kind: "category", name: t("pk_" + c.id), colour: c.color, custom: "pg_" + c.id, cssconfig: { container: "blocklyToolboxCategoryContainer pg-cat" } })),
});

/** 棚の 見出しと ボタン、種類の 名前にも ふりがなを 付ける */
function dressShelf(ws) {
  const words = new Map();
  for (const key of [...CATEGORIES.map(c => "pk_" + c.id), "pg_newVar", "pg_newList", "pg_newBlock"]) words.set(t(key), tm(key));
  ws.getInjectionDiv().querySelectorAll(".blocklyToolboxCategoryLabel").forEach(e => {
    const marked = words.get(e.textContent);
    if (marked) setRuby(e, marked);
  });
  const flyout = ws.getFlyout();
  if (!flyout) return;
  flyout.getWorkspace().getCanvas().querySelectorAll(".blocklyFlyoutButton text, .blocklyFlyoutLabel text").forEach(e => {
    const marked = words.get(e.textContent);
    if (marked) addYomi(e, marked, Number(e.getAttribute("y")) - (parseFloat(getComputedStyle(e).fontSize) || 16) * 0.9);
  });
}

// --- 作業場 ------------------------------------------------------------------

function theme() {
  const dark = document.documentElement.dataset.theme === "dark";
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  const shade = (hex, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  const styles = { field: { colourPrimary: "#ffffff", colourSecondary: "#ffffff", colourTertiary: "#8a93a6" } };
  for (const c of CATEGORIES) {
    const s = { colourPrimary: c.color, colourSecondary: shade(c.color, 0.86), colourTertiary: shade(c.color, 0.68) };
    styles[c.id] = s;
    styles[c.id + "_hat"] = { ...s, hat: "cap" };
  }
  return Blockly.Theme.defineTheme("pg" + (dark ? "dark" : "light"), {
    base: Blockly.Themes.Zelos, name: "pg" + (dark ? "dark" : "light"), blockStyles: styles, categoryStyles: {},
    componentStyles: {
      workspaceBackgroundColour: v("--card"), toolboxBackgroundColour: v("--card"), toolboxForegroundColour: v("--ink"),
      flyoutBackgroundColour: v("--seg-bg"), flyoutForegroundColour: v("--ink"), flyoutOpacity: 1,
      scrollbarColour: v("--dim"), scrollbarOpacity: 0.5, insertionMarkerColour: dark ? "#ffffff" : "#000000", insertionMarkerOpacity: 0.3,
    },
    fontStyle: { family: v("--font"), weight: "700", size: 12 }, startHats: false,
  });
}

/**
 * host に 作業場を 作る。c = { project, sprite, onChange, onRun, newMsg, renameVar, deleteVar, newVar, newBlock, editBlock }
 * 返す もの: いまの 並びを 取り出す・入れかえる・光らせる など
 */
export function openEditor(host, c, { small }) {
  const over = new AbortController();
  ctx = c;
  defineBlocks();
  Blockly.setLocale(currentLang() === "ja" ? Ja : En);
  const ws = Blockly.inject(host, {
    toolbox: { kind: "categoryToolbox", contents: [] }, renderer: "zelos", theme: theme(), media: "blockly/", sounds: false, trashcan: false,
    plugins: { toolbox: "ContinuousToolbox", flyoutsVerticalToolbox: "ContinuousFlyout",
      // ContinuousMetrics は、閉じて いる 棚の 幅も 引いて しまう。棚を 閉じる スマホでは ふつうの ものを 使う
      ...(small ? {} : { metricsManager: "ContinuousMetrics" }) },
    grid: { spacing: 28, length: 2, colour: getComputedStyle(document.documentElement).getPropertyValue("--line-strong").trim(), snap: false },
    zoom: { controls: false, wheel: false, pinch: true, startScale: LEVELS[c.level()].scale * (small ? 0.94 : 1), maxScale: 1.6, minScale: 0.35, scaleSpeed: 1.2 },
    move: { scrollbars: true, drag: true, wheel: true },
  });
  for (const cat of CATEGORIES) ws.registerToolboxCategoryCallback("pg_" + cat.id, () => shelf(cat.id));
  for (const [key, run] of [["newVar", () => c.newVar(false)], ["newList", () => c.newVar(true)], ["newBlock", () => c.newBlock()]]) ws.registerButtonCallback(key, run);

  const flyout = ws.getFlyout();
  const open = flyout.show.bind(flyout);
  // 種類ごとの 中身は ここで 広げる（Blockly に 任せると、種類の 数だけ 警告が 出る）
  flyout.show = items => {
    open(items.flatMap(i => (i.custom ? shelf(i.custom.slice(3)) : [i])));
    dressShelf(ws);
    c.onShelf(true);
  };
  const hide = flyout.hide.bind(flyout);
  let hiding = false;
  flyout.hide = () => {
    hide();
    c.onShelf(false);
    // 棚を 閉じたら 種類も えらんで いない 形に もどす（同じ 種類を もう 一度 押しても 開く）
    const box = ws.getToolbox();
    if (small && !hiding && box && box.getSelectedItem()) { hiding = true; box.clearSelection(); hiding = false; }
  };
  ws.updateToolbox(toolbox());
  // ブロックを 1 つ 動かす たびに 棚を 作り直さない。中身が 変わる ときだけ refresh() で 直す
  ws.getToolbox().refreshSelection = () => {};
  flyout.autoClose = !!small;
  // 棚は すぐ その 種類へ 飛ぶ。すべって いる 途中に 押すと、ちがう ブロックを つかんで しまう
  flyout.scrollAnimationFraction = 1;
  flyout.show(ws.getToolbox().getInitialFlyoutContents());
  if (small) flyout.hide();
  // 棚が 閉じて いるのに 種類が えらばれた ままだと、押しても 外れる だけで 開かない（開いた 直後が そうだった）
  host.addEventListener("pointerdown", e => {
    if (small && !flyout.isVisible() && e.target.closest(".blocklyToolboxCategory")) { hiding = true; ws.getToolbox().clearSelection(); hiding = false; }
  }, { capture: true, signal: over.signal });

  let loading = false;
  const load = sprite => {
    loading = true;
    Blockly.Events.disable();
    ws.clear();
    try {
      if (sprite.blocks) Blockly.serialization.workspaces.load(sprite.blocks, ws);
    } catch (error) {
      console.error("ブロックを 並べられません", error);
    }
    Blockly.Events.enable();
    ws.clearUndo();
    if (ws.getTopBlocks(false).length) {
      // 左上の ブロックが 見える ところから 始める
      const box = ws.getBlocksBoundingBox();
      ws.scroll(20 - box.left * ws.scale, (small ? 86 : 20) - box.top * ws.scale); // スマホは 右上の 小さい 舞台の 下から 始める
    } else ws.scroll(0, 0);
    loading = false;
  };
  const save = () => {
    const json = Blockly.serialization.workspaces.save(ws);
    return json.blocks ? { blocks: json.blocks } : null;
  };
  const refresh = () => {
    if (flyout.isVisible()) flyout.show(ws.getToolbox().getInitialFlyoutContents());
  };

  // 棚の ブロックは、押すだけでも 出せる。さいごに さわった 並びの 下に くっつく
  let lastId = null, aim = null;
  const put = (block, group) => {
    Blockly.renderManagement.triggerQueuedRenders(ws);
    Blockly.Events.setGroup(group || true);
    const near = ws.getBlockById(lastId), told = aim && aim.type === block.type;
    if (small) flyout.hide();
    const area = ws.getMetricsManager().getViewMetrics(true);
    const boxes = ws.getTopBlocks(false).filter(b => b !== block).map(b => b.getBoundingRectangle());
    const bottom = boxes.length ? Math.max(...boxes.map(b => b.bottom)) + 40 : area.top + (small ? 90 : 30);
    const mine = block.previousConnection || block.outputConnection;
    const spot = told ? aim.spot : freeSpot(near, block);
    if (mine && spot && (!spot.targetBlock() || spot.targetBlock().isShadow() || told)) spot.connect(mine);
    else {
      const at = block.getRelativeToSurfaceXY();
      if (block.getParent()) block.unplug();
      block.moveBy((near && near !== block ? near.getRootBlock().getRelativeToSurfaceXY().x : area.left + 30) - at.x, bottom - at.y);
    }
    Blockly.Events.setGroup(false);
    lastId = block.id;
    Blockly.renderManagement.triggerQueuedRenders(ws);
    ws.resizeContents();
    show(block);
  };
  /** ブロックが 見えない 所に あれば、見える 所まで 動かす。
   *  作業場は スマホの 画面より 下まで 続く ことが あるので、作業場では なく 画面に 見えて いる 所で 決める */
  const show = block => {
    const area = host.getBoundingClientRect(), bar = ws.getToolbox().getWidth();
    const top = Math.max(area.top, 0), bottom = Math.min(area.bottom, innerHeight);
    const r = block.getSvgRoot().getBoundingClientRect(), low = Math.min(r.bottom, r.top + 56), left = area.left + bar + (small ? 0 : flyout.getWidth());
    // 小さい 舞台と ＋− の ボタンの 下に かくれて いても 押せない
    const under = [...host.parentNode.parentNode.querySelectorAll(".pg-zoom, .pg-side")].some(e => {
      const o = e.getBoundingClientRect();
      return o.width && r.left + 60 > o.left && r.left < o.right && low > o.top && r.top < o.bottom;
    });
    if (bottom - top < 120 || (!under && r.top >= top && low <= bottom - 8 && r.left >= left && r.left <= area.right - 60)) return;
    ws.scroll(ws.scrollX + left + 30 - r.left, ws.scrollY + top + Math.max(small ? 90 : 30, (bottom - top) * 0.35) - r.top);
  };
  const copyOf = b => Blockly.serialization.blocks.append(Blockly.serialization.blocks.save(b, { saveIds: false }), ws, { recordUndo: true });
  flyout.getWorkspace().addChangeListener(e => {
    if (e.type !== Blockly.Events.CLICK || e.targetType !== "block") return;
    const block = flyout.getWorkspace().getBlockById(e.blockId);
    if (block) put(copyOf(block.getRootBlock()));
  });
  // C の 形の くぼみなど、ブロックの 絵が 無い 所を 押しても 出せる ように する
  const shelfSvg = flyout.getWorkspace().getParentSvg();
  let from = null;
  shelfSvg.addEventListener("pointerdown", e => { from = e.target.closest(".blocklyDraggable, .blocklyFlyoutButton") ? null : { x: e.clientX, y: e.clientY }; }, true);
  shelfSvg.addEventListener("pointerup", e => {
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) return;
    const hit = flyout.getWorkspace().getTopBlocks(false).find(b => {
      const r = b.getSvgRoot().getBoundingClientRect();
      return from.x >= r.left && from.x <= r.right && from.y >= r.top && from.y <= r.bottom;
    });
    if (hit) setTimeout(() => put(copyOf(hit)), 0);
  }, true);
  // 自動で 閉じる 棚（スマホ）では、押すと Blockly が 自分で ブロックを 作る。引っぱって いなければ、置き場所だけ 決めて やる
  let pressed = false;
  // 棚を 送った だけの ときは 立てた ままに しない（あとの「元に戻す」を、押して 出した ものと まちがえる）
  addEventListener("pointerup", () => setTimeout(() => { pressed = false; }, 300), { capture: true, signal: over.signal });
  flyout.getWorkspace().getParentSvg().addEventListener("pointerdown", () => { pressed = small; }, true);

  ws.addChangeListener(e => {
    if (loading) return;
    if (pressed && e.type === Blockly.Events.BLOCK_CREATE) {
      pressed = false;
      const block = ws.getBlockById(e.blockId);
      if (block && !ws.isDragging()) { put(block, e.group); return; }
    }
    if (e.blockId && [Blockly.Events.BLOCK_MOVE, Blockly.Events.BLOCK_CREATE, Blockly.Events.CLICK].includes(e.type)) lastId = e.blockId;
    if (e.type === Blockly.Events.CLICK && e.targetType === "block") {
      const block = ws.getBlockById(e.blockId);
      if (block) c.onRun(Blockly.serialization.blocks.save(block.getRootBlock()), block.getRootBlock().getSvgRoot());
      return;
    }
    if (e.isUiEvent) return;
    c.onChange();
  });
  load(c.sprite);

  let lit = [];
  return {
    ws, save, refresh, show,
    /** 案内が、つぎの ブロックの 行き先を 決める */
    aim: a => { aim = a; },
    open: sprite => { ctx.sprite = sprite; load(sprite); refresh(); },
    /** ほかの ところで 名前が 変わった とき、いまの 並びを 読み直す */
    reload: () => { const s = ws.scale, x = ws.scrollX, y = ws.scrollY; load(ctx.sprite); ws.setScale(s); ws.scroll(x, y); refresh(); },
    undo: redo => { pressed = false; ws.undo(redo); },
    zoom: way => ws.zoomCenter(way),
    resize: () => Blockly.svgResize(ws),
    empty: () => !ws.getAllBlocks(false).length,
    glow: ids => {
      if (ids.length === lit.length && ids.every(i => lit.includes(i))) return;
      lit.filter(i => !ids.includes(i)).forEach(i => { const b = ws.getBlockById(i); if (b) b.getSvgRoot().classList.remove("pg-lit"); });
      ids.forEach(i => { const b = ws.getBlockById(i); if (b) b.getSvgRoot().classList.add("pg-lit"); });
      lit = ids;
    },
    hide: () => Blockly.hideChaff(),
    close: () => { over.abort(); Blockly.hideChaff(); ws.dispose(); },
  };
}

/** 押して 出した ブロックを つなぐ 所。さいごに さわった ブロックの 中か 下。はい・いいえは 空いて いる 穴 */
function freeSpot(near, block) {
  let on = near;
  while (on && on.outputConnection) on = on.getParent();
  if (!on || on === block) return null;
  if (block.outputConnection) {
    const hole = on.inputList.find(i => i.connection && !i.connection.targetBlock() && (i.connection.getCheck() || []).includes("Boolean"));
    return hole && (block.outputConnection.getCheck() || []).includes("Boolean") ? hole.connection : null;
  }
  if (!block.previousConnection) return null;
  const mouth = on.getInput("DO");
  return mouth && !mouth.connection.targetBlock() ? mouth.connection : on.lastConnectionInStack(true);
}

/** 窓で 名前などを 聞く ときに、Blockly の 標準の 窓（window.prompt）を 使わない */
export function setPrompt(fn) { Blockly.dialog.setPrompt(fn); }
