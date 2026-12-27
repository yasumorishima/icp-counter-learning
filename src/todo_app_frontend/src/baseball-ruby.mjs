/**
 * canvas に ふりがな付きの 文を 描く。「ふりがな」を 消して いる ときは 描かない
 */

const TOKEN = /([\u4e00-\u9fff々]+)《([^》]+)》|([^\u4e00-\u9fff々《》]+|[\u4e00-\u9fff々])/g;
export const parts = (text) => [...text.matchAll(TOKEN)].map((m) => m[1] ? { t: m[1], r: m[2] } : { t: m[3], r: "" });
export const plain = (text) => text.replace(/《[^》]+》/g, "");
export const FONT = '"Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,IPAPGothic,sans-serif';
export function rubyText(ctx, text, x, y, size, { align = "left", fill = "#fff", stroke = null, width = 0, weight = 800, rt = 0.46 } = {}) {
  const quiet = document.documentElement.dataset.ruby === "off", list = parts(quiet ? plain(text) : text), small = Math.max(8, size * rt);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  const big = `${weight} ${size}px ${FONT}`, sm = `${weight} ${small}px ${FONT}`;
  let total = 0;
  for (const p of list) {
    ctx.font = big;
    p.w = ctx.measureText(p.t).width;
    if (p.r) {
      ctx.font = sm;
      p.rw = ctx.measureText(p.r).width;
      p.w = Math.max(p.w, p.rw * 0.98);
    }
    total += p.w;
  }
  let at = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  for (const pass of stroke ? [0, 1] : [1]) {
    let cx = at;
    for (const p of list) {
      const put = pass ? (s, a, b) => {
        ctx.fillStyle = fill;
        ctx.fillText(s, a, b);
      } : (s, a, b, w) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = w;
        ctx.strokeText(s, a, b);
      };
      ctx.font = big;
      put(p.t, cx + p.w / 2, y, width);
      if (p.r) {
        ctx.font = sm;
        put(p.r, cx + p.w / 2, y - size * 0.92, Math.max(2, width * 0.6));
      }
      cx += p.w;
    }
  }
  return total;
}
