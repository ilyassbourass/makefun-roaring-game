// Every sound in the game is synthesised here with the Web Audio API from oscillators and
// noise buffers: no sound files, nothing to download. The audio context is created lazily on
// the first real click or key press; if a browser has no Web Audio the calls quietly do nothing.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let sweepSource = null;
  let sweepGain = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      const length = Math.floor(ctx.sampleRate * 1.2);
      noise = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.18 * white) / 1.18;
        data[i] = last * 3.2;
      }
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  /** A stone knocking a stone: a low triangle thump plus a short burst of band-passed noise. */
  function knock(strength = 0.5) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const click = c.createOscillator();
    const gain = c.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(110 + 60 * strength, t);
    click.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5 * (0.4 + strength), t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    click.connect(gain).connect(master);
    click.start(t);
    click.stop(t + 0.24);
    const hiss = c.createBufferSource();
    hiss.buffer = noise;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900 + 900 * strength;
    band.Q.value = 0.9;
    const hissGain = c.createGain();
    hissGain.gain.setValueAtTime(0.35 * (0.3 + strength), t);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    hiss.connect(band).connect(hissGain).connect(master);
    hiss.start(t);
    hiss.stop(t + 0.14);
  }

  /** The release off the hand: a soft band-passed swish whose pitch rises with the weight. */
  function release(power = 0.4) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noise;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(500 + 400 * power, t);
    band.Q.value = 1.2;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    src.connect(band).connect(gain).connect(master);
    src.start(t);
    src.stop(t + 0.28);
  }

  /** The brooms: a looping hiss while sweeping, faded in and out. */
  function setSweep(on) {
    const c = ensure();
    if (!c) return;
    try {
      if (on && !sweepSource) {
        sweepSource = c.createBufferSource();
        sweepSource.buffer = noise;
        sweepSource.loop = true;
        const band = c.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 2100;
        band.Q.value = 0.7;
        sweepGain = c.createGain();
        sweepGain.gain.value = 0.0001;
        sweepSource.connect(band).connect(sweepGain).connect(master);
        sweepSource.start();
        sweepGain.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.08);
      } else if (!on && sweepSource) {
        const source = sweepSource;
        const gain = sweepGain;
        sweepSource = null;
        sweepGain = null;
        gain.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.1);
        setTimeout(() => {
          try {
            source.stop();
          } catch {
            // already stopped
          }
        }, 220);
      }
    } catch {
      // audio is decoration only
    }
  }

  /** The end is scored: a little rising chime, two notes (one point) or three (two or more). */
  function chime(points = 1) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const notes = points >= 2 ? [523.25, 659.25, 783.99] : [523.25, 659.25];
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t + i * 0.11;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  return { unlock, knock, release, setSweep, chime };
}
