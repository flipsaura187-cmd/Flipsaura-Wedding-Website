import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Lock,
  Music,
  Pause,
  Play,
  Volume2,
} from "lucide-react";
import {
  CURATED_MUSIC_TRACKS,
  createAmbientSoundscapeController,
  getMusicTrackByKey,
} from "../ambientAudio";

/**
 * In-Builder Curated 6-Tune Wedding Music Library & Live Audition Player.
 *
 * - Basic (₹299): Locked state showcasing the 6 curated tracks with an upgrade CTA.
 * - Premium (₹499) & Luxury (₹699): Full access to enable/disable background music,
 *   audition any of the 6 original wedding tunes via Web Audio, and save selection to draft.
 */
export default function MusicLibraryPicker({
  value = { enabled: false, trackKey: "shehnai-soft" },
  allowMusic = false,
  onChange,
  onRequestUpgrade,
}) {
  const enabled = Boolean(allowMusic && value?.enabled);
  const selectedTrack = getMusicTrackByKey(value?.trackKey);

  const [auditionTrackKey, setAuditionTrackKey] = useState(null);
  const [audioError, setAudioError] = useState("");
  const controllerRef = useRef(null);

  const stopAudition = () => {
    if (controllerRef.current) {
      controllerRef.current.stop();
    }
    setAuditionTrackKey(null);
  };

  useEffect(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!allowMusic) {
      stopAudition();
      setAudioError("");
    }
  }, [allowMusic]);

  const handleToggleEnabled = (nextEnabled) => {
    if (!allowMusic) return;
    if (!nextEnabled) {
      stopAudition();
    }
    setAudioError("");
    onChange?.({
      enabled: nextEnabled,
      trackKey: selectedTrack.key,
    });
  };

  const handleSelectTrack = (trackKey) => {
    if (!allowMusic) return;
    setAudioError("");
    onChange?.({
      enabled: true,
      trackKey,
    });
    if (auditionTrackKey && auditionTrackKey !== trackKey) {
      void handleAuditionToggle(trackKey);
    }
  };

  const handleAuditionToggle = async (trackKey, event) => {
    event?.stopPropagation();
    if (!allowMusic) return;
    setAudioError("");

    if (auditionTrackKey === trackKey) {
      stopAudition();
      return;
    }

    if (!controllerRef.current) {
      controllerRef.current = createAmbientSoundscapeController();
    }

    const res = await controllerRef.current.start(trackKey);
    if (res?.ok) {
      setAuditionTrackKey(trackKey);
    } else {
      setAuditionTrackKey(null);
      setAudioError(
        res?.error ||
          "Unable to play preview audio in this browser. Please click Play again."
      );
    }
  };

  if (!allowMusic) {
    return (
      <div
        className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-3"
        data-testid="music-library-locked"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>Curated Wedding Music Library (6 Tunes)</span>
            </p>
            <p className="mt-0.5 text-[11px] text-amber-950/80">
              Add ceremonial background music with in-builder audition &amp; guest sound dock. Available in Premium (₹499) and Luxury (₹699).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRequestUpgrade?.("premium")}
            data-testid="music-unlock-premium-btn"
            className="shrink-0 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-ivory hover:opacity-95"
          >
            Unlock Premium (₹499)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 opacity-75">
          {CURATED_MUSIC_TRACKS.map((track) => (
            <div
              key={track.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-900/15 bg-white/70 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-espresso truncate">
                  {track.name}
                </p>
                <p className="text-[10px] text-muted truncate">
                  {track.mood} &bull; {track.bestFor}
                </p>
              </div>
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4"
      data-testid="music-library-picker"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-espresso flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>Curated Wedding Music Library (6 Tunes)</span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            Audition any original ceremonial track below and pick the soundtrack for your invitation.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-amber-900/15 bg-ivory/70 px-3 py-1.5 cursor-pointer select-none">
          <span className="text-xs font-semibold text-espresso">
            {enabled ? "Music Enabled" : "Music Off"}
          </span>
          <input
            type="checkbox"
            aria-label="Enable background music"
            data-testid="music-enable-toggle"
            checked={enabled}
            onChange={(e) => handleToggleEnabled(e.target.checked)}
            className="h-4 w-4 accent-wine"
          />
        </label>
      </div>

      {audioError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
          <span>{audioError}</span>
        </div>
      )}

      {auditionTrackKey && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-wine/20 bg-rose-50/70 px-3 py-2 text-xs text-espresso">
          <div className="flex items-center gap-2 min-w-0">
            <Volume2 className="w-4 h-4 shrink-0 text-wine animate-pulse" aria-hidden="true" />
            <span className="truncate font-medium">
              Auditioning:{" "}
              <strong>{getMusicTrackByKey(auditionTrackKey).name}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={stopAudition}
            className="shrink-0 rounded-lg border border-wine/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-wine hover:bg-rose-50"
          >
            Stop
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {CURATED_MUSIC_TRACKS.map((track) => {
          const isSelected = enabled && selectedTrack.key === track.key;
          const isAuditioning = auditionTrackKey === track.key;

          return (
            <div
              key={track.key}
              role="button"
              tabIndex={0}
              data-testid={`music-track-card-${track.key}`}
              onClick={() => handleSelectTrack(track.key)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectTrack(track.key);
                }
              }}
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer space-y-2 ${
                isSelected
                  ? "border-wine bg-rose-50/70 ring-1 ring-wine/35"
                  : "border-amber-900/15 bg-ivory/40 hover:bg-champagne/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold text-espresso">
                      {track.name}
                    </p>
                    <span className="rounded-full bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                      {track.mood}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted leading-snug">
                    {track.description}
                  </p>
                </div>

                {isSelected && (
                  <span
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-wine text-ivory"
                    aria-label="Selected track"
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-900/10">
                <span className="text-[10px] text-muted truncate">
                  {track.bestFor}
                </span>
                <button
                  type="button"
                  data-testid={`audition-track-${track.key}`}
                  aria-label={
                    isAuditioning
                      ? `Pause ${track.name} preview`
                      : `Play ${track.name} preview`
                  }
                  onClick={(e) => handleAuditionToggle(track.key, e)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    isAuditioning
                      ? "bg-wine text-ivory"
                      : "border border-amber-900/20 bg-white text-espresso hover:bg-champagne/50"
                  }`}
                >
                  {isAuditioning ? (
                    <>
                      <Pause className="w-3 h-3" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-wine" aria-hidden="true" />
                      <span>Audition</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-muted">
        Original BEPLANR ceremonial synthesis — royalty-free, zero external audio buffering, and guest-controlled for mobile autoplay compliance.
      </p>
    </div>
  );
}
