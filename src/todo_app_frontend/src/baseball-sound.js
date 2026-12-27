/**
 * ブロック野球の 音。すべて その場で 作る（音の ファイルは 使わない）
 */

export function createSound() {
  let ctx = null, on = true, out, crowdGain, noise;
  const api = {
    /** 音符ボタンの 今の 向きに そろえる */
    set(v) {
      if (on === v) return;
      on = v;
      if (ctx) out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.02);
    },
    /** 画面を 離れた・隠れた ときは、歓声も 止める */
    rest() {
      if (ctx && ctx.state === "running") ctx.suspend();
    },
    /** もどって きた とき。まだ 1 度も 鳴らして いなければ 何も しない */
    back() {
      if (ctx && ctx.state === "suspended") ctx.resume();
    },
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
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
      src.buffer = noise;
      src.loop = true;
      f.type = "bandpass";
      f.frequency.value = 760;
      f.Q.value = 0.5;
      f2.type = "lowpass";
      f2.frequency.value = 1900;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.03;
      src.connect(f).connect(f2).connect(crowdGain).connect(out);
      src.start();
    }
    if (ctx.state === "suspended") ctx.resume();
  }
  const T = () => ctx.currentTime;
  const tone = (f0, f1, at, len, vol, type = "sine") => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = T() + at;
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
  const hiss = (freq, q, at, len, vol, type = "bandpass", f1 = freq) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = T() + at;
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
    crowd: (v) => crowdGain.gain.setTargetAtTime(0.025 + 0.42 * v * v, T(), v > 0.5 ? 0.12 : 0.7),
    throw: () => hiss(900, 0.8, 0, 0.2, 0.12, "bandpass", 2200),
    think: () => {
      tone(1320, 1320, 0, 0.06, 0.1, "triangle");
      tone(1760, 1760, 0.07, 0.09, 0.1, "triangle");
    },
    whiff: () => hiss(500, 0.7, 0, 0.24, 0.3, "bandpass", 1700),
    mitt: () => {
      hiss(520, 0.9, 0, 0.09, 1.1);
      tone(190, 80, 0, 0.1, 0.5);
    },
    catch: () => {
      hiss(620, 0.9, 0, 0.1, 1);
      tone(220, 90, 0, 0.1, 0.45);
    },
    tip: () => {
      hiss(2600, 2, 0, 0.05, 0.6);
      tone(900, 700, 0, 0.05, 0.2, "triangle");
    },
    crack: (v, bunt) => {
      if (bunt) {
        tone(520, 300, 0, 0.07, 0.35, "triangle");
        hiss(1500, 1, 0, 0.05, 0.5);
        return;
      }
      hiss(2400, 0.8, 0, 0.07, 1.5 * v);
      hiss(900, 1.2, 0, 0.13, 1.1 * v);
      tone(1250, 420, 0, 0.1, 0.55 * v, "triangle");
      tone(210, 70, 0, 0.16, 0.6 * v);
    },
    strike: () => {
      tone(330, 330, 0.05, 0.1, 0.12, "square");
      tone(494, 494, 0.14, 0.16, 0.12, "square");
    },
    good: () => tune([[72, 0.08], [76, 0.08], [79, 0.16]], 0.11),
    sad: () => tune([[64, 0.12], [60, 0.2]], 0.09, "triangle"),
    run: () => tune([[79, 0.07], [84, 0.07], [88, 0.18]], 0.12),
    score: (me) => me ? tune([[67, 0.1], [72, 0.1], [76, 0.1], [79, 0.1], [84, 0.3]], 0.13) : tune([[67, 0.12], [63, 0.12], [60, 0.26]], 0.1, "triangle"),
    slide: () => hiss(420, 0.6, 0, 0.32, 0.35, "bandpass", 240),
    dash: () => {
      for (let i = 0; i < 5; i++) hiss(300, 1, i * 0.09, 0.05, 0.4);
    },
    homer: (me) => me ? tune([[67, 0.12], [67, 0.12], [72, 0.24], [71, 0.12], [72, 0.12], [76, 0.24], [74, 0.12], [76, 0.12], [79, 0.5]], 0.14) : tune([[60, 0.15], [63, 0.15], [67, 0.15], [66, 0.5]], 0.12, "sawtooth"),
    boom: () => {
      for (let i = 0; i < 4; i++) {
        hiss(160, 0.7, i * 0.2, 0.4, 1, "lowpass");
        hiss(3e3, 0.6, i * 0.2 + 0.05, 0.4, 0.12);
      }
    },
    start: () => tune([[60, 0.13], [64, 0.13], [67, 0.13], [72, 0.26], [67, 0.13], [72, 0.4]], 0.13),
    change: () => tune([[72, 0.1], [74, 0.1], [76, 0.1], [79, 0.22]], 0.1),
    win: () => tune([[72, 0.12], [72, 0.06], [72, 0.06], [76, 0.18], [74, 0.12], [76, 0.12], [79, 0.24], [77, 0.12], [79, 0.12], [84, 0.6]], 0.15),
    lose: () => tune([[67, 0.2], [65, 0.2], [63, 0.2], [60, 0.5]], 0.11, "triangle"),
    tap: () => tone(880, 1180, 0, 0.06, 0.1, "triangle"),
    put: () => {
      tone(520, 780, 0, 0.07, 0.2, "triangle");
      hiss(1800, 2, 0, 0.03, 0.3);
    },
    unlock: () => tune([[76, 0.08], [79, 0.08], [83, 0.08], [88, 0.3]], 0.12)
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
