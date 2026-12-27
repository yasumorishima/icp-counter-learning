/**
 * ブロックの 一覧。形と、中に 入る もの だけを 書く（ことばは i18n-program の pb_〜）。
 *
 * 1 行 = [種類, 形, ...中身]
 *   形   hat ぼうし / do 並べる / cap ここで 終わり / val 値（まる） / yes はい・いいえ（ろっかく）
 *   中身 "名前:num=10" 数 / "名前:text=pd_hello" 文字（= の うしろは ことばの キー） / "名前:note=60"
 *        "名前:yes" はい・いいえを 入れる 穴 / "名前:in" 中に 並べる 穴
 *        "名前:menu/key=space" えらぶ もの
 * 並べた 順が、そのまま 文の 中の %1 %2 … に なる。
 */
export const CATEGORIES = [
  { id: "motion", color: "#2f6fde", blocks: [
    ["mo_move", "do", "STEPS:num=10"],
    ["mo_right", "do", "DEG:num=15"],
    ["mo_left", "do", "DEG:num=15"],
    ["mo_goto", "do", "TO:menu/place=_random"],
    ["mo_gotoxy", "do", "X:num=0", "Y:num=0"],
    ["mo_glide", "do", "SEC:num=1", "TO:menu/place=_random"],
    ["mo_glidexy", "do", "SEC:num=1", "X:num=0", "Y:num=0"],
    ["mo_point", "do", "DEG:num=90"],
    ["mo_towards", "do", "TO:menu/place=_mouse"],
    ["mo_changex", "do", "N:num=10"],
    ["mo_setx", "do", "N:num=0"],
    ["mo_changey", "do", "N:num=10"],
    ["mo_sety", "do", "N:num=0"],
    ["mo_bounce", "do"],
    ["mo_rot", "do", "STYLE:menu/rot=flip"],
    ["mo_x", "val"],
    ["mo_y", "val"],
    ["mo_dir", "val"],
  ] },
  { id: "looks", color: "#7a4fe0", blocks: [
    ["lo_sayfor", "do", "TEXT:text=pd_hello", "SEC:num=2"],
    ["lo_say", "do", "TEXT:text=pd_hello"],
    ["lo_thinkfor", "do", "TEXT:text=pd_hmm", "SEC:num=2"],
    ["lo_think", "do", "TEXT:text=pd_hmm"],
    ["lo_costume", "do", "COSTUME:menu/costume"],
    ["lo_costume_num", "do", "N:num=1"],
    ["lo_next", "do"],
    ["lo_backdrop", "do", "BACKDROP:menu/backdrop"],
    ["lo_nextbackdrop", "do"],
    ["lo_changesize", "do", "N:num=10"],
    ["lo_setsize", "do", "N:num=100"],
    ["lo_changeeffect", "do", "EFFECT:menu/effect=color", "N:num=25"],
    ["lo_seteffect", "do", "EFFECT:menu/effect=color", "N:num=0"],
    ["lo_cleareffects", "do"],
    ["lo_show", "do"],
    ["lo_hide", "do"],
    ["lo_layer", "do", "WHERE:menu/layer=front"],
    ["lo_layerby", "do", "N:num=1", "WAY:menu/way=forward"],
    ["lo_costumeno", "val"],
    ["lo_backdropno", "val"],
    ["lo_size", "val"],
  ] },
  { id: "sound", color: "#b0379f", blocks: [
    ["so_play", "do", "SOUND:menu/sound=pop"],
    ["so_start", "do", "SOUND:menu/sound=pop"],
    ["so_stop", "do"],
    ["so_note", "do", "NOTE:note=60", "BEATS:num=0.5"],
    ["so_rest", "do", "BEATS:num=0.5"],
    ["so_tempo", "do", "N:num=120"],
    ["so_changevol", "do", "N:num=-10"],
    ["so_setvol", "do", "N:num=100"],
    ["so_vol", "val"],
  ] },
  { id: "events", color: "#f7bd2d", dark: true, blocks: [
    ["ev_flag", "hat"],
    ["ev_key", "hat", "KEY:menu/key=space"],
    ["ev_click", "hat"],
    ["ev_backdrop", "hat", "BACKDROP:menu/backdrop"],
    ["ev_timer", "hat", "SEC:num=10"],
    ["ev_receive", "hat", "MSG:menu/msg"],
    ["ev_send", "do", "MSG:menu/msg"],
    ["ev_sendwait", "do", "MSG:menu/msg"],
  ] },
  { id: "control", color: "#b85a00", blocks: [
    ["ct_wait", "do", "SEC:num=1"],
    ["ct_repeat", "do", "TIMES:num=10", "DO:in"],
    ["ct_forever", "cap", "DO:in"],
    ["ct_if", "do", "COND:yes", "DO:in"],
    ["ct_ifelse", "do", "COND:yes", "DO:in", "ELSE:in"],
    ["ct_waituntil", "do", "COND:yes"],
    ["ct_until", "do", "COND:yes", "DO:in"],
    ["ct_stop", "do", "WHAT:menu/stop=all"],
    ["ct_clone_start", "hat"],
    ["ct_clone", "do", "WHO:menu/clone=_self"],
    ["ct_delete", "cap"],
  ] },
  { id: "sensing", color: "#13789c", blocks: [
    ["se_touching", "yes", "WHAT:menu/touch=_mouse"],
    ["se_touchcolor", "yes", "COLOR:menu/color=#ef4444"],
    ["se_distance", "val", "TO:menu/distance=_mouse"],
    ["se_ask", "do", "TEXT:text=pd_name"],
    ["se_answer", "val"],
    ["se_key", "yes", "KEY:menu/key=space"],
    ["se_mousedown", "yes"],
    ["se_mousex", "val"],
    ["se_mousey", "val"],
    ["se_timer", "val"],
    ["se_resettimer", "do"],
    ["se_of", "val", "WHO:menu/sprite", "WHAT:menu/attr=x"],
    ["se_now", "val", "WHAT:menu/now=hour"],
  ] },
  { id: "operators", color: "#26803a", blocks: [
    ["op_add", "val", "A:num=", "B:num="],
    ["op_sub", "val", "A:num=", "B:num="],
    ["op_mul", "val", "A:num=", "B:num="],
    ["op_div", "val", "A:num=", "B:num="],
    ["op_random", "val", "A:num=1", "B:num=10"],
    ["op_gt", "yes", "A:text=", "B:text=#50"],
    ["op_lt", "yes", "A:text=", "B:text=#50"],
    ["op_eq", "yes", "A:text=", "B:text=#50"],
    ["op_and", "yes", "A:yes", "B:yes"],
    ["op_or", "yes", "A:yes", "B:yes"],
    ["op_not", "yes", "A:yes"],
    ["op_join", "val", "A:text=pd_apple", "B:text=pd_banana"],
    ["op_letter", "val", "TEXT:text=pd_apple", "N:num=1"],
    ["op_length", "val", "TEXT:text=pd_apple"],
    ["op_contains", "yes", "A:text=pd_apple", "B:text=pd_ri"],
    ["op_mod", "val", "A:num=", "B:num="],
    ["op_round", "val", "A:num="],
    ["op_math", "val", "A:num=", "FN:menu/math=abs"],
  ] },
  { id: "variables", color: "#c2500e", blocks: [
    ["va_get", "val", "VAR:menu/var"],
    ["va_set", "do", "VAR:menu/var", "VALUE:text=#0"],
    ["va_change", "do", "VAR:menu/var", "VALUE:num=1"],
    ["va_show", "do", "VAR:menu/var"],
    ["va_hide", "do", "VAR:menu/var"],
  ] },
  { id: "lists", color: "#ad3b22", blocks: [
    ["li_get", "val", "LIST:menu/list"],
    ["li_add", "do", "LIST:menu/list", "ITEM:text=pd_apple"],
    ["li_delete", "do", "LIST:menu/list", "INDEX:num=1"],
    ["li_clear", "do", "LIST:menu/list"],
    ["li_insert", "do", "LIST:menu/list", "INDEX:num=1", "ITEM:text=pd_apple"],
    ["li_replace", "do", "LIST:menu/list", "INDEX:num=1", "ITEM:text=pd_apple"],
    ["li_item", "val", "LIST:menu/list", "INDEX:num=1"],
    ["li_index", "val", "LIST:menu/list", "ITEM:text=pd_apple"],
    ["li_length", "val", "LIST:menu/list"],
    ["li_contains", "yes", "LIST:menu/list", "ITEM:text=pd_apple"],
    ["li_show", "do", "LIST:menu/list"],
    ["li_hide", "do", "LIST:menu/list"],
  ] },
  { id: "pen", color: "#0a7a66", blocks: [
    ["pe_clear", "do"],
    ["pe_stamp", "do"],
    ["pe_down", "do"],
    ["pe_up", "do"],
    ["pe_color", "do", "COLOR:menu/color=#38bdf8"],
    ["pe_changecolor", "do", "N:num=10"],
    ["pe_size", "do", "N:num=4"],
    ["pe_changesize", "do", "N:num=1"],
  ] },
  // 中身は 作った ブロックに 合わせて 変わる（program-editor）
  { id: "mine", color: "#c92f55", blocks: [] },
];

/** 舞台には 出さない ブロック（場所や 形が 無い） */
export const NOT_FOR_STAGE = new Set([
  ...CATEGORIES[0].blocks.map(b => b[0]),
  "lo_sayfor", "lo_say", "lo_thinkfor", "lo_think", "lo_changesize", "lo_setsize", "lo_show", "lo_hide",
  "lo_layer", "lo_layerby", "lo_size", "lo_costume", "lo_costume_num", "lo_next", "lo_costumeno",
  "se_touching", "se_touchcolor", "se_distance", "ct_clone_start", "ct_delete",
  "pe_stamp", "pe_down", "pe_up", "pe_color", "pe_changecolor", "pe_size", "pe_changesize",
]);

/** えらぶ ものが 決まって いる もの。ことばは pm_〜 */
export const MENUS = {
  rot: ["flip", "none", "all"],
  effect: ["color", "ghost", "bright"],
  layer: ["front", "back"],
  way: ["forward", "backward"],
  stop: ["all", "this", "other"],
  attr: ["x", "y", "dir", "costume", "size", "volume"],
  now: ["year", "month", "date", "day", "hour", "minute", "second"],
  math: ["abs", "floor", "ceil", "sqrt", "sin", "cos", "tan", "asin", "acos", "atan", "ln", "log", "exp", "pow10"],
  sound: ["pop", "coin", "jump", "boing", "laser", "hit", "win", "lose", "drum", "clap", "bell", "meow",
    "woof", "tweet", "moo", "ribbit", "quack", "roar", "buzz", "engine", "horn", "siren", "whistle", "splash", "drip", "wind", "thunder", "magic", "powerup", "down", "step", "door", "camera", "snare", "hat", "chord", "fanfare", "question", "wrong", "chime"],
};

export const KEYS = ["space", "up", "down", "left", "right", "enter", "any",
  ..."abcdefghijklmnopqrstuvwxyz0123456789"];

/** ペンと お絵かきの 色。ことばは pc_〜 */
export const COLORS = [
  ["#1f2937", "black"], ["#ffffff", "white"], ["#94a3b8", "gray"], ["#ef4444", "red"],
  ["#f97316", "orange"], ["#fbbf24", "yellow"], ["#22c55e", "green"], ["#38bdf8", "sky"],
  ["#2563eb", "blue"], ["#a855f7", "purple"], ["#f472b6", "pink"], ["#92400e", "brown"],
];

/** "名前:num=10" を 読む */
export function parseArg(text) {
  const [, name, kind, menu, init] = /^(\w+):(\w+)(?:\/(\w+))?(?:=(.*))?$/.exec(text);
  return { name, kind, menu, init: init === undefined ? "" : init };
}

export const ALL_BLOCKS = CATEGORIES.flatMap(c => c.blocks.map(([type, shape, ...args]) => ({
  type, shape, category: c.id, args: args.map(parseArg),
})));
