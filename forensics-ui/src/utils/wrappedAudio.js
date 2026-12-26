const CHORD_PROGRESSION = [
  [261.63, 329.63, 392.0, 493.88, 587.33],
  [220.0, 261.63, 329.63, 392.0, 493.88],
  [174.61, 220.0, 261.63, 329.63, 392.0],
  [196.0, 246.94, 293.66, 392.0, 440.0],
];

const MELODY_PATTERN = [0, 2, 4, 3, 2, 4, 3, 1];

export function createWrappedMusicPlayer() {
  let ctx = null;
  let masterGain = null;
  let filter = null;
  let timerId = null;
  let step = 0;
  let isPlaying = false;
  let isMuted = false;

  const ensureContext = () => {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : 0.08;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1450;
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);
    return true;
  };

  const triggerNote = (freq, duration, peakGain, type = 'triangle', startOffset = 0) => {
    if (!ctx || !filter) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peakGain, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(filter);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  };

  const tick = () => {
    if (!ctx || ctx.state !== 'running' || isMuted) return;
    const chordIdx = Math.floor(step / 8) % CHORD_PROGRESSION.length;
    const beatInBar = step % 8;
    const chord = CHORD_PROGRESSION[chordIdx];

    if (beatInBar === 0) {
      triggerNote(chord[0] / 2, 2.6, 0.24, 'sine');
      triggerNote(chord[1], 2.4, 0.14, 'triangle');
      triggerNote(chord[2], 2.4, 0.12, 'triangle');
    }

    const noteIdx = MELODY_PATTERN[beatInBar] % chord.length;
    const melodyFreq = chord[noteIdx] * (beatInBar % 4 === 2 ? 2 : 1);
    triggerNote(melodyFreq, 0.52, 0.14, 'sine');

    step += 1;
  };

  const start = async () => {
    if (!ensureContext()) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (isPlaying) return true;
    isPlaying = true;
    tick();
    timerId = window.setInterval(tick, 360);
    return true;
  };

  const setMuted = (muted) => {
    isMuted = Boolean(muted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.08, ctx.currentTime, 0.05);
    }
  };

  const stop = () => {
    isPlaying = false;
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (ctx) {
      const toClose = ctx;
      ctx = null;
      masterGain = null;
      filter = null;
      toClose.close().catch(() => {});
    }
  };

  return {
    start,
    setMuted,
    stop,
    getState: () => ({ isPlaying, isMuted }),
  };
}
