/**
 * ブロック野球で 負けた ときの ひとこと。試合の 記録から いちばん 効きそうな 1 つを 選ぶ
 */

const NAMES = { mid: "bb_p_mid", low: "bb_p_low", high: "bb_p_high", in: "bb_p_in", out: "bb_p_out", ball: "bb_p_ball" };

/** 負けた ときの ひとこと。[辞書の キー, 数…] で 返す（文に する のは 画面の 側） */
export function advice(g, prog, lv) {
  const [me, they] = g.log, out = [];
  const has = (k, c) => prog[k].some((r) => r.if?.includes(c));
  const look = (list, key, w = 1) => {
    const n = list.length, h = list.filter((r) => r.hit).length;
    if (n >= 4 && h / n < 0.34) out.push([(n - h * 2) * w, key, n, h]);
  };
  const swung = me.filter((r) => r.act !== "take" && r.act !== "bunt");
  if (lv >= 1 && !has("bat", "curve")) look(swung.filter((r) => r.type === "curve"), "bb_adCurve", 1.6);
  if (lv >= 3 && !has("bat", "fork")) look(swung.filter((r) => r.type === "fork"), "bb_adFork", 1.4);
  look(swung.filter((r) => r.region === "in" && r.act !== "pull"), "bb_adIn");
  look(swung.filter((r) => r.region === "out" && r.act !== "push"), "bb_adOut");
  const chase = swung.filter((r) => r.region === "ball").length;
  if (chase >= 4) out.push([chase * 1.3, "bb_adChase", chase]);
  const hits = they.filter((r) => r.hit);
  if (hits.length >= 4) {
    const count = {};
    for (const r of hits) count[r.to] = (count[r.to] || 0) + 1;
    const [to, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    const again = hits.filter((r) => r.same).length;
    // 同じ 球を 読んで くる 相手の ときだけ
    if (g.teams[1].reads >= 0.5 && again >= hits.length * 0.5) out.push([again * 1.5, lv >= 1 ? "bb_adSame1" : "bb_adSame0", hits.length, again]);
    else out.push([n * 1.2, "bb_adPlace", { key: NAMES[to] }, n]);
  }
  const bunts = they.filter((r) => r.act === "bunt" && r.hit).length;
  if (bunts >= 2 && lv >= 2 && !prog.field.some((r) => r.do === "fin")) out.push([bunts * 3, "bb_adBunt", bunts]);
  if (lv >= 1 && g.teams[1].arm < 0.2 && !prog.run.some((r) => r.do === "steal")) out.push([4.5, "bb_adSteal"]);
  out.sort((a, b) => b[0] - a[0]);
  return out.length ? out[0].slice(1) : ["bb_adLook"];
}
