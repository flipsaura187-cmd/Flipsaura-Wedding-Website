import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Lock,
  Music,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  uploadInvitationMediaFile,
  validateInvitationImageFile,
} from "@/api/invitations";
import {
  APPROVED_FONT_PAIRINGS,
  APPROVED_PALETTE_ACCENTS,
} from "./builderSchema";

/**
 * Builder Step 5 — Template Switching, Approved Design Settings, Cover Photo & Personal Message.
 */
export default function StepDesignPersonalization({
  draft,
  templates = [],
  pkgLimits,
  isAuthenticated = false,
  apiOffline = false,
  onSelectTemplate,
  onUpdateDesign,
  onUpdateContent,
  onReplayPreview,
  onRequestUpgrade,
  onRequireLogin,
}) {
  const { content, designPreferences } = draft;
  const allowMusic = Boolean(pkgLimits?.allowMusic);
  const fileInputRef = useRef(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleCoverFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      setUploadError(precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setUploadError(
        "Sign in to upload cover photos securely to your invitation storage."
      );
      return;
    }

    setUploadError("");
    setUploading(true);
    setUploadProgress(5);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setUploadProgress);
      onUpdateContent({ coverImageUrl: secureUrl });
    } catch (err) {
      setUploadError(
        err?.message ||
          "Could not upload cover image. Secure backend upload storage may be offline."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="step-design-personalization">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          Design &amp; Personalization
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Switch templates anytime without losing your details, choose approved palette and font pairings, and craft your personal note.
        </p>
      </div>

      {/* Switch Template */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          Selected Template Style
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {templates.map((tpl) => {
            const active = tpl.slug === draft.templateSlug;
            return (
              <button
                key={tpl.slug}
                type="button"
                onClick={() => onSelectTemplate?.(tpl)}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-wine bg-rose-50/70 ring-1 ring-wine/40"
                    : "border-amber-900/15 bg-white hover:bg-champagne/40"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-espresso truncate">
                    {tpl.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {tpl.category} &bull;{" "}
                    {tpl.animationStyle === "gates"
                      ? "3D Gates"
                      : tpl.animationStyle === "envelope"
                      ? "Envelope"
                      : "Classic"}
                  </p>
                </div>
                {active && (
                  <Check className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Approved Accent Colors */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          Approved Palette Accents
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          {APPROVED_PALETTE_ACCENTS.map((preset) => {
            const selected =
              designPreferences?.primaryWine === preset.primaryWine &&
              designPreferences?.accentGold === preset.accentGold;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateDesign({
                    primaryWine: preset.primaryWine,
                    accentGold: preset.accentGold,
                  })
                }
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                  selected
                    ? "border-wine bg-rose-50/70 font-semibold text-wine"
                    : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/40"
                }`}
              >
                <span className="flex items-center -space-x-1 shrink-0">
                  <span
                    className="h-5 w-5 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: preset.primaryWine }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: preset.accentGold }}
                  />
                </span>
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Approved Typography Pairings */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-2">
          Typography Pairing
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {APPROVED_FONT_PAIRINGS.map((font) => {
            const active = designPreferences?.headingFont === font.headingFont;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => onUpdateDesign({ headingFont: font.headingFont })}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? "border-wine bg-rose-50/70 font-semibold text-wine"
                    : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/40"
                }`}
              >
                {font.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Secure Cover Image Upload */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              Cover Portrait (Optional)
            </p>
            <p className="text-[11px] text-muted">
              JPEG, PNG, or WEBP up to 5 MB via verified Cloudinary upload. Leave blank to show curated BEPLANR vector art.
            </p>
          </div>

          {content.coverImageUrl && (
            <button
              type="button"
              onClick={() => onUpdateContent({ coverImageUrl: "" })}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleCoverFileSelected}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-ivory px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-60"
          >
            {uploading ? (
              <Upload className="w-3.5 h-3.5 animate-bounce text-wine" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            )}
            <span>
              {uploading ? `Uploading (${uploadProgress}%)...` : "Upload Cover Image"}
            </span>
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              onClick={onRequireLogin}
              className="text-xs font-semibold text-wine hover:underline"
            >
              Sign in to enable uploads &rarr;
            </button>
          )}
        </div>

        {apiOffline && (
          <p className="text-[11px] text-amber-800">
            Note: Live upload signatures require the backend API &amp; Cloudinary configuration.
          </p>
        )}

        {uploadError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Personal Invitation Message */}
      <div>
        <label
          htmlFor="builder-personal-message"
          className="block text-xs font-semibold uppercase tracking-wider text-espresso mb-1.5"
        >
          Personal Closing Message
        </label>
        <textarea
          id="builder-personal-message"
          rows={3}
          maxLength={1000}
          value={content.personalMessage || ""}
          onChange={(e) => onUpdateContent({ personalMessage: e.target.value })}
          placeholder="Your warm blessings and presence mean more to us than any gift."
          className="w-full rounded-xl border border-amber-900/20 bg-white px-3.5 py-2.5 text-sm text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
        />
      </div>

      {/* Opening Animation & Curated Music Preferences */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-900/15 bg-white p-3.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              <span>Opening Intro Cover</span>
            </p>
            <button
              type="button"
              onClick={onReplayPreview}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Replay Live Intro</span>
            </button>
          </div>
          <input
            type="checkbox"
            aria-label="Enable opening intro animation"
            checked={Boolean(content.openingAnimationEnabled ?? true)}
            onChange={(e) =>
              onUpdateContent({ openingAnimationEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-wine"
          />
        </div>

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
            allowMusic
              ? "border-amber-900/15 bg-white"
              : "border-amber-300 bg-amber-50/70"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              {allowMusic ? (
                <Music className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span>Music Setting</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {allowMusic
                ? "Included in your plan"
                : "Requires Premium (₹499) or Luxury (₹699)"}
            </p>
          </div>
          {allowMusic ? (
            <div className="flex items-center gap-2">
              {Boolean(content.music?.enabled) && (
                <select
                  aria-label="Curated music track"
                  value={content.music?.trackKey || "shehnai-soft"}
                  onChange={(e) =>
                    onUpdateContent({
                      music: {
                        enabled: true,
                        trackKey: e.target.value,
                      },
                    })
                  }
                  className="rounded-lg border border-amber-900/20 bg-ivory px-2 py-1 text-[11px] font-medium text-espresso"
                >
                  <option value="shehnai-soft">Royal Shehnai</option>
                  <option value="sitar-velvet">Evening Sitar</option>
                  <option value="sufi-moonlight">Mehfil Chimes</option>
                </select>
              )}
              <input
                type="checkbox"
                aria-label="Enable background music preference"
                checked={Boolean(content.music?.enabled)}
                onChange={(e) =>
                  onUpdateContent({
                    music: {
                      ...(content.music || { trackKey: "shehnai-soft" }),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-wine"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestUpgrade?.("premium")}
              className="rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-ivory"
            >
              Upgrade
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
