/**
 * 練習。いっしょに ブロックを つないで、1 つずつ 作品を 作る。段階ごとに 8 つ。
 *
 * steps の 書きかた（> で 区切る。番号は 1 から 数えた 手順）
 *   mo_move            前の ブロックの 下に つなぐ      mo_move under 3   3 番の 下に
 *   mo_move in         前の ブロックの 中に 入れる      mo_move in 3      3 番の 中に
 *   se_key slot:COND   前の ブロックの 穴に はめる      va_get slot:A of 7
 *   ev_key top         新しい ならびを 作る
 *   set N=10 / pick KEY=left   数を かえる / えらぶ（of 3 で 3 番の ブロック）。!far で 説明（pw_far）
 *   go / again / tap / key space   始める / もう一度 / キャラクターを 押す / キーを 押す
 * 手順どおりに 作った ものが 本当に 動くかは tests/program-lessons.test.mjs が 見る。
 */
const row = (id, cast, back, steps, more) => ({ id, cast, back, steps: parse(steps), ...more });

function parse(text) {
  let last = -1; // さいごに 並べた ブロック（穴に はめた ものは 数えない）
  let any = -1;
  return text.split(" > ").map((line, i) => {
    const [head, ...rest] = line.split(" "), why = (rest.find(w => w[0] === "!") || "").slice(1);
    const ref = word => { const at = rest.indexOf(word); return at >= 0 && /^\d+$/.test(rest[at + 1] || "") ? Number(rest[at + 1]) - 1 : null; };
    if (["go", "again", "tap"].includes(head)) return { do: head };
    if (head === "key") return { do: "key", key: rest[0] };
    if (head === "set" || head === "pick") {
      const [name, to] = rest[0].split("=");
      return { [head]: name, to, of: ref("of") ?? any, why };
    }
    const slot = (rest.find(w => w.startsWith("slot:")) || "").slice(5);
    const step = slot ? { add: head, how: slot, of: ref("of") ?? last }
      : rest.includes("in") ? { add: head, how: "DO", of: ref("in") ?? last }
        : rest.includes("top") || last < 0 ? { add: head, how: "top", of: null } : { add: head, how: "next", of: ref("under") ?? last };
    any = i;
    if (!slot) last = i;
    return step;
  });
}

export const LESSONS = {
  low: [
    row("walk", "robot", "grass", "ev_flag > mo_move > go > set STEPS=100 !far > again"),
    row("talk", "cat", "room", "ev_click > lo_sayfor > so_play > pick SOUND=meow > tap"),
    row("spin", "star", "night", "ev_flag > ct_repeat > mo_right in > go > set TIMES=24 of 2 !round > again"),
    row("grow", "mushroom", "forest", "ev_click > ct_repeat > lo_changesize in > so_play under 2 > tap"),
    row("drive", "racecar", "road", "ev_flag > ct_forever > mo_move in > mo_bounce > go", { at: { y: -60 } }),
    row("jump", "frog", "farm", "ev_key > so_play > pick SOUND=ribbit > mo_move > set STEPS=40 !far > key space"),
    row("hide", "ghost", "castlehill", "ev_click > lo_hide > ct_wait > mo_goto > lo_show > tap"),
    row("party", "dancer", "hall", "ev_flag > ct_forever > lo_next in > so_play > pick SOUND=clap > ct_wait > go"),
  ],
  mid: [
    row("bounce", "robot", "grass", "ev_flag > ct_forever > mo_move in > mo_bounce > go"),
    row("arrows", "car", "road", "ev_key > pick KEY=right > mo_changex > ev_key top > pick KEY=left > mo_changex > set N=-10 !minus > key right", { at: { y: -60 } }),
    row("follow", "fish", "sea", "ev_flag > ct_forever > mo_towards in > mo_move > set STEPS=5 !slow > go"),
    row("fly", "bee", "sky", "ev_flag > ct_forever > ct_if in > se_key slot:COND > mo_changey in 3 > mo_changey under 3 > set N=-4 !minusdown > go > key space"),
    row("score", "star", "space", "ev_click > va_change > so_start > pick SOUND=coin > mo_goto > tap", { score: true }),
    row("mouse", "pencil", "white", "ev_flag > pe_down > ct_forever > mo_goto in > pick TO=_mouse > go", { at: { size: 40, rot: "none" } }),
    row("ask", "owl", "forest", "ev_flag > se_ask > lo_sayfor > se_answer slot:TEXT > go"),
    row("melody", "bird", "night", "ev_flag > so_note > so_note > pick NOTE=62 > so_note > pick NOTE=64 > go"),
  ],
  high: [
    row("square", "robot", "white", "ev_flag > pe_down > ct_repeat > mo_move in > mo_right > set TIMES=4 of 3 !sides > set STEPS=100 of 4 !long > set DEG=90 of 5 !corner > go"),
    row("circle", "pencil", "white", "ev_flag > pe_down > ct_repeat > mo_move in > mo_right > set TIMES=36 of 3 !small > set STEPS=15 of 4 > set DEG=10 of 5 !all360 > go", { at: { size: 40, rot: "none" } }),
    row("stamp", "butterfly", "white", "ev_flag > ct_repeat > mo_goto in > lo_changeeffect > pe_stamp > go"),
    row("table", "bear", "classroom", "ev_flag > va_set > ct_repeat > set TIMES=9 > va_change in 3 > lo_sayfor > op_mul slot:TEXT > va_get slot:A of 7 > set B=7 of 7 !seven > go", { score: true }),
    row("random", "dice", "room", "ev_click > lo_sayfor > op_random slot:TEXT > set B=6 !dice > tap"),
    row("spiral", "pencil", "white", "ev_flag > va_set > pe_down > ct_repeat > set TIMES=40 > mo_move in 4 > va_get slot:STEPS > mo_right under 6 > set DEG=90 > va_change > set VALUE=4 > go", { score: true }),
    row("clones", "snowflake", "snow", "ev_flag > ct_forever > ct_clone in > ct_wait > ct_clone_start top > mo_goto > ct_wait > ct_delete > go"),
    row("message", "trumpet", "hall", "ev_flag > lo_sayfor > ev_send > ev_receive top > ct_repeat > lo_changesize in > so_start under 5 > pick SOUND=fanfare > go"),
  ],
};
