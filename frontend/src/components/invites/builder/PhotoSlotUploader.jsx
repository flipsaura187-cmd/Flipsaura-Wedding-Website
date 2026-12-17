import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Crop,
  ImagePlus,
  Lock,
  Move,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  ZoomIn,
} from "lucide-react";
import {
  uploadInvitationMediaFile,
  validateInvitationImageFile,
} from "@/api/invitations";

/**
 * Reusable Cloudinary-backed Photo Slot Uploader with live preview,
 * drag-to-reposition focal framing, zoom control, replace, and remove actions.
 */
export default function PhotoSlotUploader({
  label,
  hint = "",
  description = "",
  value = { url: "", focalX: 50, focalY: 50, zoom: 1 },
  aspectClass = "aspect-square",
  locked = false,
  allowCrop = true,
  isAuthenticated = false,
  apiOffline = false,
  onChange,
  onRequestUpgrade,
  onRequireLogin,
  testId = "photo-slot-uploader",
}) {
  const { t } = useTranslation("invites");
  const resolvedHint = hint || description;
  const fileInputRef = useRef(null);
  const frameRef = useRef(null);
  const dragStateRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [showCropControls, setShowCropControls] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");

  useEffect(() => {
    return () => {
      if (localPreviewUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const url = String(value?.url || "").trim();
  const displayUrl = localPreviewUrl || url;
  const focalX = Number.isFinite(Number(value?.focalX)) ? Number(value.focalX) : 50;
  const focalY = Number.isFinite(Number(value?.focalY)) ? Number(value.focalY) : 50;
  const zoom = Number.isFinite(Number(value?.zoom)) ? Number(value.zoom) : 1;

  const emit = (patch) => {
    onChange?.({
      url,
      focalX,
      focalY,
      zoom,
      ...patch,
    });
  };

  const clearLocalPreview = () => {
    setLocalPreviewUrl((prev) => {
      if (prev && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(prev);
      }
      return "";
    });
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || locked) return;

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      setError(precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setError(t("builder.photoSlot.errSignIn"));
      return;
    }

    clearLocalPreview();
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      setLocalPreviewUrl(URL.createObjectURL(file));
    }

    setError("");
    setUploading(true);
    setProgress(8);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setProgress);
      clearLocalPreview();
      emit({ url: secureUrl, focalX: 50, focalY: 50, zoom: 1 });
    } catch (err) {
      clearLocalPreview();
      setError(
        err?.message || t("builder.photoSlot.errUpload")
      );
    } finally {
      setUploading(false);
    }
  };

  const handlePointerDown = (e) => {
    if (!allowCrop || !url || !frameRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origFocalX: focalX,
      origFocalY: focalY,
      rect: frameRef.current.getBoundingClientRect(),
    };
  };

  const handlePointerMove = (e) => {
    const st = dragStateRef.current;
    if (!st) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const nextX = Math.min(100, Math.max(0, Math.round(st.origFocalX - (dx / Math.max(st.rect.width, 1)) * 100)));
    const nextY = Math.min(100, Math.max(0, Math.round(st.origFocalY - (dy / Math.max(st.rect.height, 1)) * 100)));
    emit({ focalX: nextX, focalY: nextY });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  if (locked) {
    return (
      <div
        className="rounded-2xl border border-amber-300/80 bg-amber-50/75 p-4 space-y-2.5"
        data-testid={`${testId}-locked`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 shrink-0 text-amber-800" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider text-espresso truncate">
              {label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRequestUpgrade?.("premium")}
            className="shrink-0 rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-ivory hover:opacity-95"
          >
            {t("builder.photoSlot.unlockPremium")}
          </button>
        </div>
        <p className="text-xs text-amber-950/90 leading-relaxed">
          {resolvedHint || t("builder.photoSlot.lockedDefaultHint")}
        </p>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3"
      data-testid={testId}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
            {label}
          </p>
          {resolvedHint && (
            <p className="mt-0.5 text-[11px] text-muted">{resolvedHint}</p>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelected}
          className="hidden"
          aria-label={t("builder.photoSlot.uploadAria", { label })}
        />

        {displayUrl ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-900/20 bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-champagne/60 disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3 text-wine" aria-hidden="true" />
              <span>{t("builder.photoSlot.replace")}</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => {
                setShowCropControls(false);
                clearLocalPreview();
                emit({ url: "", focalX: 50, focalY: 50, zoom: 1 });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
              aria-label={t("builder.photoSlot.removeAria", { label })}
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>{t("builder.photoSlot.remove")}</span>
            </button>
          </div>
        ) : null}
      </div>

      {!displayUrl ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-amber-900/25 bg-ivory/60 px-4 py-5 text-center">
          <ImagePlus className="w-6 h-6 text-wine/80 mb-2" aria-hidden="true" />
          <p className="text-xs font-medium text-espresso">
            {t("builder.photoSlot.formatHint")}
          </p>
          {isAuthenticated ? (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-ivory hover:opacity-95 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {uploading
                  ? t("builder.photoSlot.uploading", { progress })
                  : t("builder.photoSlot.uploadLabel", { label })}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequireLogin}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-wine/30 bg-white px-3.5 py-2 text-xs font-semibold text-wine hover:bg-rose-50"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("builder.photoSlot.signInToUpload")}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-full ${aspectClass} max-h-56 overflow-hidden rounded-xl border border-amber-900/15 bg-champagne/30 select-none ${
              allowCrop ? "cursor-grab active:cursor-grabbing touch-none" : ""
            }`}
          >
            <img
              src={displayUrl}
              alt={label}
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-75"
              style={{
                objectPosition: `${focalX}% ${focalY}%`,
                transform: zoom > 1 ? `scale(${zoom})` : undefined,
                transformOrigin: `${focalX}% ${focalY}%`,
              }}
            />
            {uploading && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-espresso/45 text-xs font-semibold text-ivory backdrop-blur-[1px]">
                {t("builder.photoSlot.uploading", { progress })}
              </div>
            )}
            {allowCrop && (
              <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-espresso/75 px-2.5 py-1 text-[10px] font-medium text-ivory backdrop-blur-sm">
                <Move className="w-3 h-3" aria-hidden="true" />
                <span>{t("builder.photoSlot.dragToReposition")}</span>
              </div>
            )}
          </div>

          {allowCrop && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowCropControls((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-wine hover:underline"
                >
                  <Crop className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {showCropControls
                      ? t("builder.photoSlot.hideCropZoom")
                      : t("builder.photoSlot.adjustCropZoom")}
                  </span>
                </button>

                {(focalX !== 50 || focalY !== 50 || zoom !== 1) && (
                  <button
                    type="button"
                    onClick={() => emit({ focalX: 50, focalY: 50, zoom: 1 })}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-espresso"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{t("builder.photoSlot.reset")}</span>
                  </button>
                )}
              </div>

              {showCropControls && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-amber-900/10 bg-ivory/70 p-3">
                  <label className="block text-[11px] font-medium text-espresso">
                    <span className="flex justify-between mb-1">
                      <span>{t("builder.photoSlot.horizontal")}</span>
                      <span className="text-muted">{Math.round(focalX)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={focalX}
                      onChange={(e) => emit({ focalX: Number(e.target.value) })}
                      className="w-full accent-wine"
                    />
                  </label>
                  <label className="block text-[11px] font-medium text-espresso">
                    <span className="flex justify-between mb-1">
                      <span>{t("builder.photoSlot.vertical")}</span>
                      <span className="text-muted">{Math.round(focalY)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={focalY}
                      onChange={(e) => emit({ focalY: Number(e.target.value) })}
                      className="w-full accent-wine"
                    />
                  </label>
                  <label className="block text-[11px] font-medium text-espresso">
                    <span className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center gap-1">
                        <ZoomIn className="w-3 h-3 text-wine" aria-hidden="true" />
                        {t("builder.photoSlot.zoom")}
                      </span>
                      <span className="text-muted">{zoom.toFixed(2)}×</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => emit({ zoom: Number(e.target.value) })}
                      className="w-full accent-wine"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
          {!allowCrop && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/75 px-3 py-1.5 text-[11px] text-amber-950">
              <span>{t("builder.photoSlot.cropLockedHint")}</span>
              <button
                type="button"
                onClick={() => onRequestUpgrade?.("premium")}
                className="shrink-0 font-semibold text-wine hover:underline"
              >
                {t("builder.photoSlot.upgrade")}
              </button>
            </div>
          )}
        </div>
      )}

      {apiOffline && !url && (
        <p className="text-[11px] text-amber-800">
          {t("builder.photoSlot.offlineNote")}
        </p>
      )}

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne">
          <div
            className="h-full bg-wine transition-all duration-150"
            style={{ width: `${Math.max(progress, 10)}%` }}
          />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
