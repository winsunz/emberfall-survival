// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created on the first user gesture (browsers demand it);
// every effect is a short oscillator/noise burst through one master gain.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crackleTimer = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.5, 70);
    },
    mine() {
      noise(0.06, 0.4, 2400);
      tone(520, 0.06, 'square', 0.16, 300);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.4, 990);
    },
    craft() {
      tone(520, 0.1, 'triangle', 0.4);
      setTimeout(() => tone(780, 0.14, 'triangle', 0.4), 90);
    },
    build() {
      noise(0.12, 0.45, 700);
      tone(220, 0.12, 'triangle', 0.35, 160);
    },
    swing() {
      noise(0.08, 0.25, 1600);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.5, 70);
      noise(0.15, 0.35, 500);
    },
    eat() {
      tone(440, 0.07, 'sine', 0.35, 560);
      setTimeout(() => tone(560, 0.07, 'sine', 0.3, 700), 80);
    },
    heal() {
      tone(520, 0.18, 'sine', 0.35, 780);
    },
    beastDie() {
      tone(180, 0.4, 'square', 0.3, 40);
    },
    growl() {
      tone(70, 0.7, 'sawtooth', 0.35, 48);
      tone(93, 0.7, 'sawtooth', 0.22, 60);
    },
    caw() {
      tone(900, 0.09, 'square', 0.18, 500);
      setTimeout(() => tone(820, 0.08, 'square', 0.15, 480), 110);
    },
    nightfall() {
      tone(196, 0.5, 'sine', 0.3, 130);
      tone(147, 0.8, 'sine', 0.25, 98);
    },
    dawn() {
      tone(262, 0.3, 'sine', 0.3, 392);
      setTimeout(() => tone(392, 0.4, 'sine', 0.3, 523), 200);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.4), i * 160));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sawtooth', 0.25), i * 200));
    },
    uiClick() {
      tone(880, 0.05, 'sine', 0.25);
    },
    denied() {
      tone(160, 0.12, 'square', 0.25, 120);
    },
    /** A campfire crackle pop; call it from the game loop near a fire. */
    crackle(dt, nearFire) {
      if (!ctx || muted || !nearFire) return;
      crackleTimer -= dt;
      if (crackleTimer <= 0) {
        crackleTimer = 0.25 + Math.random() * 0.8;
        noise(0.05, 0.12 + Math.random() * 0.1, 3000);
      }
    },
  };
}
