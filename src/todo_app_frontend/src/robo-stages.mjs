/**
 * ロボの 冒険の 5 つの 面。course = 出て くる ものの 順、foe.rows = 強敵の 手順（ブロックと 同じ 形）
 */
export const STAGES = [
  {
    id: "field",
    color: "#2f8f4e",
    stars: 1,
    course: ["pit", "mob", "pit", "box", "mob", "pit", "mob", "box", "pit"],
    foe: {
      id: "ball",
      hp: 5,
      turns: 10,
      rows: [{ if: ["n3"], do: "guard" }, { if: ["n2"], do: "rush" }, { do: "open" }]
    }
  },
  {
    id: "canyon",
    color: "#c4622d",
    stars: 2,
    course: ["mob", "low", "pit", "box", "mob+low", "pit", "low", "box", "mob", "low"],
    foe: {
      id: "turtle",
      hp: 12,
      turns: 9,
      rows: [{ if: ["n2"], do: "shot" }, { if: ["wasBeam"], do: "guard" }, { do: "rush" }]
    }
  },
  {
    id: "sky",
    color: "#4a63c8",
    stars: 3,
    course: ["pit", "wide", "mob", "fly", "low", "wide", "fly", "mob+low", "pit", "fly", "wide"],
    foe: {
      id: "bat",
      hp: 14,
      turns: 10,
      rows: [{ if: ["wasKick"], do: "guard" }, { if: ["n3"], do: "shot" }, { do: "air" }]
    }
  },
  {
    id: "plant",
    color: "#7a3fb0",
    stars: 4,
    course: ["zap", "mob", "tall", "pit+zap", "box+low", "zap", "fly", "tall", "mob+low", "pit+zap", "wide"],
    foe: {
      id: "coil",
      hp: 20,
      turns: 13,
      rows: [{ if: ["n4"], do: "charge" }, { if: ["wasKick"], do: "guard" }, { if: ["n2"], do: "shot" }, { do: "air" }]
    }
  },
  {
    id: "castle",
    color: "#b3263a",
    stars: 5,
    course: ["mob+low", "wide", "zap", "fly", "tall", "pit+zap", "box+low", "mob", "wide", "fly", "tall", "zap"],
    foe: {
      id: "king",
      hp: 30,
      turns: 18,
      rows: [{ if: ["n4"], do: "charge" }, { if: ["half", "wasKick"], do: "gair" }, { if: ["wasKick"], do: "guard" }, { if: ["n3"], do: "shot" }, { if: ["wasPunch"], do: "rush" }, { do: "air" }]
    }
  }
];
export const HEARTS = 5;
