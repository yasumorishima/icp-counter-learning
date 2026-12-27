/**
 * ロボの 冒険の 音。すべて その場で 作る（音の ファイルは 使わない）
 */
export function createSound() {
  let ctx = null, on = true, out, noise, song = null, at = 0, beat = 0, timer = 0;
  const api = {
    /** 音符ボタンの 今の 向きに そろえる */
    set(v) {
      if (on === v) return;
      on = v;
      if (ctx) out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.02);
    },
    rest() { if (ctx && ctx.state === "running") ctx.suspend(); },
    back() { if (ctx && ctx.state === "suspended") ctx.resume(); },
    wake
  };
  function wake() {
    if (!ctx) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!C) return;
      try {
        ctx = new C();
      } catch {
        return;
      }
      out = ctx.createGain();
      out.gain.value = on ? 0.8 : 0;
      const lim = ctx.createDynamicsCompressor();
      out.connect(lim).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const d = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        last = 0.6 * last + 0.4 * w;
        d[i] = last * 1.6;
      }
    }
    if (ctx.state === "suspended") ctx.resume();
  }
  const T = () => ctx.currentTime;
  const tone = (f0, f1, at3, len, vol, type = "sine") => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = T() + at3;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 8e-3);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.03);
  };
  const hiss = (freq, q, at3, len, vol, type = "bandpass", f1 = freq) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = T() + at3;
    s.buffer = noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (f1 !== freq) f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + len + 0.02);
  };
  const tune = (list, vol = 0.12, type = "square") => {
    let t = 0;
    for (const [n, len] of list) {
      if (n) {
        const f = 440 * 2 ** ((n - 69) / 12);
        tone(f, f, t, len * 1.15, vol, type);
        tone(f * 2, f * 2, t, len, vol * 0.25, "sine");
      }
      t += len;
    }
  };
  const play = {
    jump: (big) => {
      tone(big ? 300 : 380, big ? 980 : 820, 0, big ? 0.26 : 0.18, 0.13, "square");
    },
    land: () => {
      hiss(300, 0.8, 0, 0.07, 0.5);
      tone(150, 80, 0, 0.07, 0.3);
    },
    slide: () => hiss(700, 0.7, 0, 0.4, 0.35, "bandpass", 300),
    skid: () => hiss(1500, 1.5, 0, 0.22, 0.3, "bandpass", 700),
    scan: () => tone(1320, 1760, 0, 0.06, 0.06, "triangle"),
    beam: (p) => {
      tone(1700, 260, 0, p ? 0.34 : 0.18, 0.16, "sawtooth");
      tone(880, 190, 0, p ? 0.36 : 0.2, 0.14, "square");
    },
    boom: () => {
      hiss(900, 0.6, 0, 0.26, 0.9, "lowpass", 120);
      tone(170, 45, 0, 0.24, 0.5);
    },
    bigboom: () => {
      for (let i = 0; i < 4; i++) {
        hiss(1200, 0.5, i * 0.09, 0.6, 1, "lowpass", 90);
        tone(140 - i * 18, 32, i * 0.09, 0.5, 0.55);
      }
    },
    hit: (n) => {
      hiss(1800, 0.8, 0, 0.09, 1);
      tone(n > 2 ? 200 : 320, 70, 0, 0.18, 0.6, "square");
    },
    hurt: () => {
      tone(420, 110, 0, 0.26, 0.24, "sawtooth");
      hiss(800, 0.8, 0, 0.12, 0.7);
    },
    fall: () => tone(880, 120, 0, 0.6, 0.18, "triangle"),
    chute: () => tune([[72, 0.08], [76, 0.08], [79, 0.14]], 0.1, "triangle"),
    clang: () => {
      tone(2100, 1900, 0, 0.16, 0.16, "triangle");
      tone(3170, 3e3, 0, 0.12, 0.1, "square");
    },
    crack: () => {
      hiss(2600, 1.2, 0, 0.12, 1);
      hiss(1300, 1.2, 0.05, 0.16, 0.7);
    },
    whiff: () => hiss(500, 0.7, 0, 0.2, 0.26, "bandpass", 1500),
    guard: () => {
      tone(330, 330, 0, 0.09, 0.14, "square");
      tone(262, 262, 0.08, 0.12, 0.14, "square");
    },
    rise: () => tone(240, 760, 0, 0.34, 0.12, "triangle"),
    dive: () => tone(900, 240, 0, 0.28, 0.14, "sawtooth"),
    dash: () => hiss(380, 0.6, 0, 0.26, 0.5, "bandpass", 1500),
    shot: () => {
      tone(500, 160, 0, 0.16, 0.2, "square");
      hiss(700, 0.7, 0, 0.12, 0.5);
    },
    charge: () => {
      for (let i = 0; i < 5; i++) tone(180 + i * 70, 230 + i * 80, i * 0.08, 0.1, 0.12, "sawtooth");
    },
    smash: () => {
      hiss(260, 0.6, 0, 0.5, 1, "lowpass");
      tone(110, 36, 0, 0.45, 0.6);
    },
    stomp: () => {
      hiss(200, 0.6, 0, 0.3, 1, "lowpass");
      tone(90, 34, 0, 0.3, 0.6);
    },
    barrier: () => {
      tone(520, 1040, 0, 0.16, 0.12, "sine");
      tone(780, 1560, 0.03, 0.18, 0.1, "sine");
    },
    reflect: () => {
      tone(1200, 2400, 0, 0.14, 0.18, "triangle");
      hiss(2400, 1.6, 0, 0.08, 0.5);
    },
    load: () => {
      for (let i = 0; i < 6; i++) tone(330 * 1.19 ** i, 330 * 1.19 ** i, i * 0.055, 0.08, 0.11, "square");
    },
    warn: () => {
      for (let i = 0; i < 3; i++) {
        tone(660, 660, i * 0.26, 0.12, 0.14, "square");
        tone(494, 494, i * 0.26 + 0.13, 0.12, 0.14, "square");
      }
    },
    off: () => tone(520, 90, 0, 0.28, 0.16, "sawtooth"),
    coin: () => {
      tone(1568, 1568, 0, 0.05, 0.07, "square");
      tone(2093, 2093, 0.05, 0.1, 0.07, "square");
    },
    win: () => tune([[72, 0.12], [72, 0.06], [72, 0.06], [76, 0.18], [74, 0.12], [76, 0.12], [79, 0.24], [77, 0.12], [79, 0.12], [84, 0.6]], 0.15),
    lose: () => tune([[67, 0.2], [65, 0.2], [63, 0.2], [60, 0.5]], 0.11, "triangle"),
    tap: () => tone(880, 1180, 0, 0.06, 0.1, "triangle"),
    put: () => {
      tone(520, 780, 0, 0.07, 0.2, "triangle");
      hiss(1800, 2, 0, 0.03, 0.3);
    },
    unlock: () => tune([[76, 0.08], [79, 0.08], [83, 0.08], [88, 0.3]], 0.12)
  };
  const SONG = {
    run: { len: 0.19, lead: [72, 0, 76, 79, 0, 76, 74, 72, 69, 0, 72, 76, 0, 74, 0, 0, 65, 0, 69, 72, 0, 69, 67, 65, 67, 0, 71, 74, 79, 0, 77, 74], bass: [48, 45, 41, 43] },
    boss: { len: 0.165, lead: [69, 69, 0, 72, 0, 69, 75, 74, 0, 69, 69, 0, 67, 0, 69, 0, 65, 65, 0, 69, 0, 65, 72, 71, 0, 68, 71, 0, 76, 0, 74, 71], bass: [45, 45, 41, 40] }
  };
  const soft = (n, t, len, vol, type) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = 440 * 2 ** ((n - 69) / 12);
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(1e-4, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  };
  const tick = () => {
    if (!song || !ctx || ctx.state !== "running" || api.hold?.()) {
      at = 0;
      return;
    }
    const q = SONG[song];
    if (at < T()) at = T() + 0.06;
    while (at < T() + 0.3) {
      const i = beat % q.lead.length, b = q.bass[Math.floor(i / 8)];
      if (q.lead[i]) soft(q.lead[i], at, q.len * 1.5, 0.045, "square");
      soft(b + (i % 2 ? 12 : 0), at, q.len * 0.9, 0.11, "triangle");
      if (i % 4 === 2) hiss(5200, 0.8, at - T(), 0.05, 0.12, "highpass");
      if (i % 4 === 0) tone(120, 45, at - T(), 0.09, 0.22);
      beat++;
      at += q.len;
    }
  };
  api.music = (name) => {
    song = name;
    beat = 0;
    at = 0;
    if (name && !timer) timer = setInterval(tick, 100);
    if (!name) {
      clearInterval(timer);
      timer = 0;
    }
  };
  for (const k in play) api[k] = (...a) => {
    if (ctx && ctx.state === "running") {
      try {
        play[k](...a);
      } catch {
      }
    }
  };
  return api;
}
