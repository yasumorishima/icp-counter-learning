/**
 * 学年の 段階。棚に 出す ブロック・お手本を かえる。練習は program-lessons。
 *
 * 段階で かわるのは 棚に 見えて いる ものだけ。並べた ブロックは、段階を かえても そのまま 動く。
 */
import { ALL_BLOCKS } from "./program-blocks.mjs";

const LOW = `ev_flag ev_click ev_key mo_move mo_right mo_left mo_goto mo_bounce
  lo_sayfor lo_next lo_changesize lo_setsize lo_show lo_hide lo_nextbackdrop so_play ct_wait ct_repeat ct_forever`;
const MID = `mo_gotoxy mo_glide mo_glidexy mo_point mo_towards mo_changex mo_setx mo_changey mo_sety mo_rot
  lo_say lo_think lo_thinkfor lo_costume lo_backdrop lo_changeeffect lo_cleareffects so_start so_stop so_note so_rest
  ev_backdrop ev_receive ev_send ct_if ct_ifelse ct_waituntil ct_stop
  se_touching se_touchcolor se_key se_mousedown se_ask se_answer op_add op_sub op_mul op_random op_gt op_lt op_eq
  va_get va_set va_change va_show va_hide pe_clear pe_stamp pe_down pe_up pe_color pe_size`;
const words = s => s.split(/\s+/).filter(Boolean);

export const LEVEL_IDS = ["low", "mid", "high"];

/** scale = ブロックの 大きさ。mine = 自分の ブロックを 作れる */
export const LEVELS = {
  low: {
    blocks: new Set(words(LOW)), scale: 0.95, mine: false,
    samples: ["dance", "touch", "walk", "race", "aquarium", "band", "balloon"],
  },
  mid: {
    blocks: new Set([...words(LOW), ...words(MID)]), scale: 0.85, mine: false,
    samples: ["catch", "maze", "quiz", "draw", "flap", "dodge", "mole", "keys"],
  },
  high: {
    blocks: new Set(ALL_BLOCKS.map(b => b.type)), scale: 0.8, mine: true,
    samples: ["pattern", "shoot", "piano", "snow", "breakout", "clock", "guess", "tree"],
  },
};
