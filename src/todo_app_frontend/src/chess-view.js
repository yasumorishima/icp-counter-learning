/** チェスの 駒の 絵（自前の SVG）。文字の ♞ は 端末に よって 絵文字に なったり 豆腐に なったり するので 使わない */
import { WHITE, colorOf, typeOf } from "./chess-rules.mjs";

const FOOT = '<path d="M11 43v-3q0-3.5 4-3.5h18q4 0 4 3.5v3z"/>';
const SHAPES = {
  1: '<path d="M18.5 21h11v3.5h-2.3q.8 7.5 5.8 12H15q5-4.5 5.8-12h-2.3z"/><circle cx="24" cy="14.5" r="6.5"/>',
  2: '<path d="M16 36.5c0-7 7-9.5 6.5-15-3 2.3-6 2.5-9 5.7-1.8 1.9-5 .6-4.5-2.2.9-4.5 4-7 5-11l.3-7 4.7 3.5c9.5-1.5 17 7 15.5 26z"/><path class="ch-line" d="M26 13.5c4 3 6 8 5.8 15"/><circle class="ch-dot" cx="18.8" cy="16.3" r="1.5"/>',
  3: '<path d="M20 30h8q.6 4 4.5 6.5h-17q3.9-2.5 4.5-6.5z"/><path d="M24 9.5q9.5 7.5 7.5 14.5-1 3.5-4 4h-7q-3-.5-4-4-2-7 7.5-14.5z"/><path d="M17.5 27.5h13V31h-13z"/><circle cx="24" cy="7.5" r="2.8"/><path class="ch-line" d="M27.5 15l-4.5 6.5"/>',
  4: '<path d="M17 20h14l1.5 16.5h-17z"/><path d="M12.5 8h5.5v4h3.5V8h5v4H30V8h5.5v9l-4 4h-15l-4-4z"/>',
  5: '<path d="M9.5 15.5l6 8.5 1.5-13 7 11 7-11 1.5 13 6-8.5-4.5 16-1 5h-18l-1-5z"/><path class="ch-line" d="M15 31q9-2.5 18 0"/><circle cx="9" cy="14" r="2.5"/><circle cx="17" cy="9.5" r="2.5"/><circle cx="31" cy="9.5" r="2.5"/><circle cx="39" cy="14" r="2.5"/>',
  6: '<path d="M22.3 3.5h3.4v3h3v3.4h-3V15h-3.4V9.9h-3V6.5h3z"/><path d="M24 17.5q3-4 8-3.5 6.5 1 6 7.5-.5 5-5 9.5l-.5 5.5h-17L15 31q-4.5-4.5-5-9.5-.5-6.5 6-7.5 5-.5 8 3.5z"/><path class="ch-line" d="M24 18v10M15.5 31q8.5-2.5 17 0"/>',
};

/** p は 正が 白、負が 黒 */
export const pieceSvg = p =>
  `<svg class="ch-pc${colorOf(p) === WHITE ? "" : " is-black"}" viewBox="0 0 48 48" aria-hidden="true">${SHAPES[typeOf(p)]}${FOOT}</svg>`;
