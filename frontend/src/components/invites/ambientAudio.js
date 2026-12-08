/**
 * Curated 6-Tune Original Wedding Music Library & Web Audio Synthesizer.
 *
 * 100% original procedural synthesis using the browser Web Audio API:
 * - Zero copyrighted commercial audio or external CDN dependencies
 * - Works reliably offline and in local preview without broken audio links
 * - Cleans up oscillators and timers immediately on pause, track switch, or unmount
 * - Handles browser autoplay restrictions and unsupported Web Audio gracefully
 */

export const CURATED_MUSIC_TRACKS = [
  {
    key: "shehnai-soft",
    name: "Royal Shehnai & Tanpura",
    mood: "Traditional",
    description:
      "Warm ceremonial Raag Bhupali drone paired with festive reed-like chimes.",
    bestFor: "Royal Palace & Classic Weddings",
    synth: {
      padType: "sine",
      harmonicType: "triangle",
      rootFreqs: [261.63, 329.63, 392.0],
      melodyFreqs: [523.25, 587.33, 659.25, 783.99, 659.25],
      intervalMs: 2800,
      chimeType: "triangle",
      chimeDecay: 2.0,
      masterLevel: 0.045,
    },
  },
  {
    key: "sitar-velvet",
    name: "Evening Sitar & Santoor",
    mood: "Classical",
    description:
      "Graceful Indian classical strings with soft Raag Yaman plucks and warm resonance.",
    bestFor: "Sangeet, Mehendi & Heritage Venues",
    synth: {
      padType: "sine",
      harmonicType: "triangle",
      rootFreqs: [220.0, 277.18, 329.63],
      melodyFreqs: [440.0, 493.88, 554.37, 659.25, 739.99, 659.25],
      intervalMs: 2400,
      chimeType: "sine",
      chimeDecay: 2.4,
      masterLevel: 0.045,
    },
  },
  {
    key: "sufi-moonlight",
    name: "Mehfil Moonlight Chimes",
    mood: "Soulful",
    description:
      "Ethereal twilight ambience blending velvet chords and gentle acoustic shimmer.",
    bestFor: "Nikah, Walima & Starlight Evenings",
    synth: {
      padType: "sine",
      harmonicType: "sine",
      rootFreqs: [196.0, 293.66, 392.0],
      melodyFreqs: [392.0, 440.0, 493.88, 587.33, 493.88],
      intervalMs: 3200,
      chimeType: "sine",
      chimeDecay: 2.6,
      masterLevel: 0.042,
    },
  },
  {
    key: "romantic-piano",
    name: "Ivory Grand Piano",
    mood: "Romantic",
    description:
      "Modern editorial romance featuring tender arpeggiated piano notes in warm C major.",
    bestFor: "Floral, Minimalist & Reception Suites",
    synth: {
      padType: "sine",
      harmonicType: "triangle",
      rootFreqs: [261.63, 329.63, 493.88],
      melodyFreqs: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25],
      intervalMs: 1900,
      chimeType: "sine",
      chimeDecay: 1.8,
      masterLevel: 0.044,
    },
  },
  {
    key: "flute-serenade",
    name: "Bansuri Garden Serenade",
    mood: "Serene",
    description:
      "Peaceful daytime melody with airy bamboo flute harmonics and delicate temple bells.",
    bestFor: "Haldi, Garden & Daytime Ceremonies",
    synth: {
      padType: "sine",
      harmonicType: "sine",
      rootFreqs: [293.66, 369.99, 440.0],
      melodyFreqs: [587.33, 659.25, 739.99, 880.0, 739.99],
      intervalMs: 2600,
      chimeType: "sine",
      chimeDecay: 2.3,
      masterLevel: 0.042,
    },
  },
  {
    key: "royal-harp",
    name: "Heritage Palace Harp",
    mood: "Regal",
    description:
      "Regal cinematic elegance with cascading golden harp arpeggios and rich sustain.",
    bestFor: "Grand Palaces & Luxury Folios",
    synth: {
      padType: "triangle",
      harmonicType: "sine",
      rootFreqs: [246.94, 311.13, 369.99],
      melodyFreqs: [493.88, 622.25, 739.99, 987.77, 739.99, 622.25],
      intervalMs: 1750,
      chimeType: "triangle",
      chimeDecay: 2.1,
      masterLevel: 0.042,
    },
  },
];

export const CURATED_MUSIC_LABELS = Object.fromEntries(
  CURATED_MUSIC_TRACKS.map((t) => [t.key, t.name])
);

export const APPROVED_MUSIC_TRACK_KEYS = new Set(
  CURATED_MUSIC_TRACKS.map((t) => t.key)
);

export function getMusicTrackByKey(trackKey) {
  const clean = String(trackKey || "").trim();
  return (
    CURATED_MUSIC_TRACKS.find((t) => t.key === clean) || CURATED_MUSIC_TRACKS[0]
  );
}

export function createAmbientSoundscapeController() {
  let ctx = null;
  let gainNode = null;
  let oscNodes = [];
  let timer = null;
  let cleanupTimer = null;
  let playing = false;
  let activeTrackKey = null;

  const stop = () => {
    playing = false;
    activeTrackKey = null;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }

    const oldOscs = oscNodes;
    oscNodes = [];

    if (gainNode && ctx) {
      try {
        gainNode.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
      } catch {
        // Ignore teardown errors
      }
    }

    cleanupTimer = setTimeout(() => {
      oldOscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped
        }
      });
      cleanupTimer = null;
    }, 260);
  };

  const start = async (trackKey = "shehnai-soft") => {
    const track = getMusicTrackByKey(trackKey);

    if (playing && activeTrackKey === track.key) {
      return { ok: true, trackKey: track.key };
    }
    if (playing && activeTrackKey !== track.key) {
      stop();
    }

    if (typeof window === "undefined") {
      return { ok: false, error: "Audio playback requires a browser environment." };
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return {
        ok: false,
        error: "Web Audio playback is not supported in this browser.",
      };
    }

    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (ctx.state !== "running") {
        return {
          ok: false,
          error:
            "Browser autoplay was blocked. Click Play again to start audio.",
        };
      }

      const { synth } = track;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(
        synth.masterLevel,
        ctx.currentTime + 0.9
      );
      masterGain.connect(ctx.destination);
      gainNode = masterGain;

      oscNodes = synth.rootFreqs.map((freq, idx) => {
        const osc = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        osc.type = idx === 0 ? synth.padType : synth.harmonicType;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        voiceGain.gain.setValueAtTime(idx === 0 ? 0.48 : 0.2, ctx.currentTime);
        osc.connect(voiceGain);
        voiceGain.connect(masterGain);
        osc.start();
        return osc;
      });

      const playMelodicNote = (freq) => {
        if (!ctx || !gainNode) return;
        try {
          const chime = ctx.createOscillator();
          const env = ctx.createGain();
          chime.type = synth.chimeType;
          chime.frequency.setValueAtTime(freq, ctx.currentTime);
          env.gain.setValueAtTime(0.0001, ctx.currentTime);
          env.gain.linearRampToValueAtTime(0.036, ctx.currentTime + 0.07);
          env.gain.exponentialRampToValueAtTime(
            0.0001,
            ctx.currentTime + synth.chimeDecay
          );
          chime.connect(env);
          env.connect(gainNode);
          chime.start();
          chime.stop(ctx.currentTime + synth.chimeDecay + 0.1);
        } catch {
          // Ignore intermittent scheduler error
        }
      };

      // Play an immediate gentle welcome note so audition feels responsive right away
      playMelodicNote(synth.melodyFreqs[0]);

      let step = 1;
      timer = setInterval(() => {
        if (!playing || !ctx || !gainNode) return;
        playMelodicNote(synth.melodyFreqs[step % synth.melodyFreqs.length]);
        step++;
      }, synth.intervalMs);

      playing = true;
      activeTrackKey = track.key;
      return { ok: true, trackKey: track.key };
    } catch (err) {
      stop();
      const blocked = err?.name === "NotAllowedError";
      return {
        ok: false,
        error: blocked
          ? "Browser autoplay was blocked. Click Play to listen."
          : "Could not start audio playback on this device.",
      };
    }
  };

  return {
    start,
    stop,
    isPlaying: () => playing,
    getCurrentTrackKey: () => activeTrackKey,
    destroy: () => {
      stop();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
