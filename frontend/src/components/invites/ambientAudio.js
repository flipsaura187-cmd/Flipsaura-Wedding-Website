/**
 * Lightweight, dependency-free Web Audio synthesizer creating gentle ceremonial drone chimes
 * strictly upon explicit user interaction when curated track files aren't supplied.
 * Zero external network calls, cleans up oscillators immediately on mute or unmount.
 */

export const CURATED_MUSIC_LABELS = {
  "shehnai-soft": "Royal Shehnai & Tanpura",
  "sitar-velvet": "Evening Sitar & Santoor",
  "sufi-moonlight": "Mehfil Moonlight Chimes",
};

export function createAmbientSoundscapeController() {
  let ctx = null;
  let gainNode = null;
  let oscNodes = [];
  let timer = null;
  let playing = false;

  const stop = () => {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (gainNode && ctx) {
      try {
        gainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
      } catch {
        // Ignore teardown errors
      }
    }
    setTimeout(() => {
      oscNodes.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped
        }
      });
      oscNodes = [];
    }, 320);
  };

  const start = async (trackKey = "shehnai-soft") => {
    if (playing) return true;
    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 1.2);
      masterGain.connect(ctx.destination);
      gainNode = masterGain;

      // Soft warm Raag Yaman / Bhupali harmonic pad frequencies (Hz)
      const rootFreqs =
        trackKey === "sufi-moonlight"
          ? [196.0, 293.66, 392.0]
          : trackKey === "sitar-velvet"
          ? [220.0, 277.18, 329.63]
          : [261.63, 329.63, 392.0];

      oscNodes = rootFreqs.map((freq, idx) => {
        const osc = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        voiceGain.gain.setValueAtTime(idx === 0 ? 0.5 : 0.22, ctx.currentTime);
        osc.connect(voiceGain);
        voiceGain.connect(masterGain);
        osc.start();
        return osc;
      });

      // Subtle melodic bell pluck every 3.4s without jarring volume
      const scaleNotes = rootFreqs.map((f) => f * 2);
      let step = 0;
      timer = setInterval(() => {
        if (!playing || !ctx || !gainNode) return;
        try {
          const chime = ctx.createOscillator();
          const env = ctx.createGain();
          chime.type = "sine";
          chime.frequency.setValueAtTime(scaleNotes[step % scaleNotes.length], ctx.currentTime);
          env.gain.setValueAtTime(0.0001, ctx.currentTime);
          env.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.08);
          env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.2);
          chime.connect(env);
          env.connect(gainNode);
          chime.start();
          chime.stop(ctx.currentTime + 2.3);
          step++;
        } catch {
          // Ignore intermittent scheduler issue
        }
      }, 3400);

      playing = true;
      return true;
    } catch {
      stop();
      return false;
    }
  };

  return {
    start,
    stop,
    destroy: () => {
      stop();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
