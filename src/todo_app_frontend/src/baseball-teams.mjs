/**
 * ブロック野球の チーム。相手の 5 チームも こどもと 同じ ブロックで 動く（弱い 順）
 */

const line = (names, con, pow, spd, lefts = []) => names.map((name, i) => ({
  name,
  no: i + 1,
  left: lefts.includes(i + 1),
  con: con + [0.04, 0.04, 0.06, 0.03, 0, 0, -0.03, -0.05, -0.05][i],
  pow: pow + [-0.12, -0.08, 0.08, 0.2, 0.12, 0, -0.05, -0.1, -0.15][i],
  spd: spd + [0.22, 0.12, 0.05, -0.12, -0.05, 0, 0.08, 0, 0.05][i]
}));
/** 名前は 出す ときに いまの ことばで 引く（name = 辞書の キーと 数） */
const robots = (id) => Array.from({ length: 9 }, (_, i) => ["bb_r_" + id, i + 1]);
const kids = Array.from({ length: 9 }, (_, i) => ["bb_k_" + (i + 1)]);
export const HOME = {
  id: "home",
  kind: "kid",
  color: "#e5342b",
  color2: "#ffffff",
  dark: "#8d1712",
  players: line(kids, 0.52, 0.5, 0.5, [2, 5, 7]),
  speed: 0.5,
  control: 0.72,
  arm: 0.5,
  glove: 0.985,
  range: 0.5
};
export const TEAMS = [
  {
    id: "tin",
    stars: 1,
    kind: "tin",
    color: "#f08c1e",
    color2: "#fff3d6",
    dark: "#8a4708",
    sky: "day",
    players: line(robots("tin"), 0.6, 0.62, 0.25),
    speed: 0.3,
    control: 0.5,
    arm: 0.3,
    glove: 0.9,
    range: 0.25,
    reads: 0,
    bat: [{ do: "power" }],
    pitch: [{ do: "straight", to: "mid" }],
    run: [{ do: "stop" }],
    field: [{ do: "to1" }]
  },
  {
    id: "heavy",
    stars: 2,
    kind: "heavy",
    color: "#2f7d4f",
    color2: "#e9f7d8",
    dark: "#143d25",
    sky: "noon",
    players: line(robots("heavy"), 0.58, 0.7, 0.12, [4]),
    speed: 0.35,
    control: 0.68,
    arm: 0.1,
    glove: 0.965,
    range: 0.35,
    reads: 0.05,
    bat: [{ if: ["ball"], do: "take" }, { do: "power" }],
    pitch: [{ if: ["first"], do: "straight", to: "out" }, { do: "curve", to: "mid" }],
    run: [{ do: "stop" }],
    field: [{ if: ["on1"], do: "to2" }, { do: "to1" }]
  },
  {
    id: "quick",
    stars: 3,
    kind: "quick",
    color: "#f4c20d",
    color2: "#25304a",
    dark: "#7a5c00",
    sky: "sunset",
    players: line(robots("quick"), 0.6, 0.42, 0.74, [1, 2, 7]),
    speed: 0.45,
    control: 0.74,
    arm: 0.6,
    glove: 0.98,
    range: 0.72,
    reads: 0.15,
    bat: [{ if: ["ball"], do: "take" }, { if: ["first"], do: "bunt" }, { if: ["out"], do: "push" }, { if: ["in"], do: "pull" }, { do: "meet" }],
    pitch: [{ if: ["s2"], do: "curve", to: "low" }, { if: ["first"], do: "straight", to: "high" }, { do: "straight", to: "in" }],
    run: [{ if: ["on1"], do: "steal" }, { do: "go" }],
    field: [{ if: ["on1"], do: "to2" }, { do: "to1" }]
  },
  {
    id: "eye",
    stars: 4,
    kind: "eye",
    color: "#6b3fd4",
    color2: "#d9f6ff",
    dark: "#33186f",
    sky: "dusk",
    players: line(robots("eye"), 0.7, 0.62, 0.55, [3, 5, 6]),
    speed: 0.64,
    control: 0.85,
    arm: 0.65,
    glove: 0.985,
    range: 0.6,
    reads: 1.1,
    bat: [{ if: ["ball"], do: "take" }, { if: ["curve"], do: "wait" }, { if: ["mid"], do: "power" }, { if: ["in"], do: "pull" }, { if: ["out"], do: "push" }, { do: "meet" }],
    pitch: [{ if: ["b3"], do: "straight", to: "mid" }, { if: ["s2"], do: "curve", to: "ball" }, { if: ["aS"], do: "curve", to: "out" }, { if: ["first"], do: "straight", to: "out" }, { do: "straight", to: "low" }],
    run: [{ if: ["on1", "fast"], do: "steal" }, { do: "norm" }],
    field: [{ if: ["on3"], do: "home" }, { if: ["on1"], do: "to2" }, { do: "to1" }]
  },
  {
    id: "king",
    stars: 5,
    kind: "king",
    color: "#1b1d26",
    color2: "#ffcf3a",
    dark: "#000000",
    sky: "night",
    players: line(robots("king"), 0.72, 0.82, 0.62, [1, 4, 8]),
    speed: 0.9,
    control: 0.92,
    arm: 0.85,
    glove: 0.99,
    range: 0.8,
    reads: 0.6,
    bat: [{ if: ["ball"], do: "take" }, { if: ["curve"], do: "wait" }, { if: ["mid"], do: "power" }, { if: ["in"], do: "pull" }, { if: ["out"], do: "push" }, { do: "meet" }],
    pitch: [{ if: ["s2"], do: "fork", to: "low" }, { if: ["first"], do: "straight", to: "in" }, { if: ["aS"], do: "curve", to: "out" }, { do: "straight", to: "high" }],
    run: [{ if: ["on1", "fast"], do: "steal" }, { if: ["deep"], do: "go" }, { do: "norm" }],
    field: [{ if: ["on3"], do: "home" }, { if: ["on1"], do: "to2" }, { if: ["slug"], do: "fback" }, { do: "to1" }]
  }
];
