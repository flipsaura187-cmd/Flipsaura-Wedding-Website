import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Crop,
  Heart,
  ImagePlus,
  Lock,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  uploadInvitationMediaFile,
  validateInvitationImageFile,
} from "@/api/invitations";
import BuilderLabelDisclosure from "./BuilderLabelDisclosure";

const GALLERY_CATEGORY_VALUES = [
  "couple",
  "bride",
  "groom",
  "venue",
  "family",
  "ceremony",
  "other",
];

/**
 * Builder Step 6 — Family Details, Entitled Love Story, and Secure Gallery Uploader.
 */
export default function StepFamilyAndGallery({
  content,
  pkgLimits,
  packageName = "Basic",
  isAuthenticated = false,
  apiOffline = false,
  onUpdateContent,
  onRequestUpgrade,
  onRequireLogin,
}) {
  const { t } = useTranslation("invites");
  const family = content.familyDetails || {};
  const loveStory = content.loveStory || { title: t("builderSteps.family.defaultLoveStoryTitle"), narrative: "" };
  const gallery = Array.isArray(content.gallery) ? content.gallery : [];

  const allowLoveStory = Boolean(pkgLimits?.allowLoveStory);
  const allowPhotoCrop = Boolean(pkgLimits?.allowPhotoCrop);
  const maxPhotos = Number(pkgLimits?.maxGalleryPhotos ?? 4);
  const canAddPhotos = gallery.length < maxPhotos;

  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [replacingIndex, setReplacingIndex] = useState(null);
  const [expandedCropIndex, setExpandedCropIndex] = useState(null);

  const updateFamily = (patch) => {
    onUpdateContent({ familyDetails: { ...family, ...patch } });
  };

  const handleGalleryUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!canAddPhotos) {
      setUploadError(
        t("builderSteps.family.limitError", { max: maxPhotos, packageName })
      );
      return;
    }

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      setUploadError(precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setUploadError(t("builderSteps.family.signInUploadError"));
      return;
    }

    setUploadError("");
    setUploading(true);
    setUploadProgress(5);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setUploadProgress);
      const next = [
        ...gallery,
        {
          url: secureUrl,
          caption: "",
          category: "couple",
          focalX: 50,
          focalY: 50,
          zoom: 1,
          order: gallery.length,
        },
      ];
      onUpdateContent({ gallery: next });
    } catch (err) {
      setUploadError(
        err?.message || t("builderSteps.family.uploadFailedError")
      );
    } finally {
      setUploading(false);
    }
  };

  const triggerReplacePhoto = (index) => {
    setReplacingIndex(index);
    replaceInputRef.current?.click();
  };

  const handleReplaceFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const targetIdx = replacingIndex;
    setReplacingIndex(null);
    if (!file || targetIdx === null || targetIdx < 0 || targetIdx >= gallery.length) return;

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      setUploadError(precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setUploadError(t("builderSteps.family.signInReplaceError"));
      return;
    }

    setUploadError("");
    setUploading(true);
    setUploadProgress(5);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setUploadProgress);
      const next = gallery.map((item, i) =>
        i === targetIdx
          ? { ...item, url: secureUrl, focalX: 50, focalY: 50, zoom: 1 }
          : item
      );
      onUpdateContent({ gallery: next });
    } catch (err) {
      setUploadError(
        err?.message || t("builderSteps.family.replaceFailedError")
      );
    } finally {
      setUploading(false);
    }
  };

  const updatePhotoItem = (index, patch) => {
    const next = gallery.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    onUpdateContent({ gallery: next });
  };

  const removePhoto = (index) => {
    const next = gallery
      .filter((_, i) => i !== index)
      .map((item, idx) => ({ ...item, order: idx }));
    if (expandedCropIndex === index) setExpandedCropIndex(null);
    onUpdateContent({ gallery: next });
  };

  const movePhoto = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= gallery.length) return;
    const next = [...gallery];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateContent({
      gallery: next.map((item, idx) => ({ ...item, order: idx })),
    });
  };

  return (
    <div className="space-y-6" data-testid="step-family-gallery">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          {t("builderSteps.family.heading")}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("builderSteps.family.subheading", {
            loveStoryStatus: allowLoveStory
              ? t("builderSteps.family.statusEnabled")
              : t("builderSteps.family.statusUpgrade"),
            count: gallery.length,
            max: maxPhotos,
          })}
        </p>
      </div>

      {/* Family Blessings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-wine">
            {t("builderSteps.family.groomsFamily")}
          </p>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              {t("builderSteps.family.parentsHostsLabel")}
            </label>
            <input
              type="text"
              maxLength={220}
              value={family.groomParents || ""}
              onChange={(e) => updateFamily({ groomParents: e.target.value })}
              placeholder={t("builderSteps.family.parentsPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              {t("builderSteps.family.greetingNoteLabel")}
            </label>
            <input
              type="text"
              maxLength={400}
              value={family.groomFamilyNote || ""}
              onChange={(e) => updateFamily({ groomFamilyNote: e.target.value })}
              placeholder={t("builderSteps.family.groomGreetingPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-wine">
            {t("builderSteps.family.bridesFamily")}
          </p>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              {t("builderSteps.family.parentsHostsLabel")}
            </label>
            <input
              type="text"
              maxLength={220}
              value={family.brideParents || ""}
              onChange={(e) => updateFamily({ brideParents: e.target.value })}
              placeholder={t("builderSteps.family.parentsPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              {t("builderSteps.family.greetingNoteLabel")}
            </label>
            <input
              type="text"
              maxLength={400}
              value={family.brideFamilyNote || ""}
              onChange={(e) => updateFamily({ brideFamilyNote: e.target.value })}
              placeholder={t("builderSteps.family.brideGreetingPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
        </div>
      </div>

      {/* Love Story (Package-Entitled) */}
      <div
        className={`rounded-2xl border p-4 space-y-3 ${
          allowLoveStory
            ? "border-amber-900/15 bg-white"
            : "border-amber-300 bg-amber-50/75"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-wine">
            {allowLoveStory ? (
              <Heart className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 text-amber-700" aria-hidden="true" />
            )}
            <span>{t("builderSteps.family.loveStoryTitle")}</span>
          </div>

          {!allowLoveStory && (
            <button
              type="button"
              onClick={() => onRequestUpgrade?.("premium")}
              className="rounded-lg bg-wine px-3 py-1 text-[11px] font-semibold text-ivory hover:opacity-95"
            >
              {t("builderSteps.family.upgradePremiumBtn")}
            </button>
          )}
        </div>

        {!allowLoveStory ? (
          <p className="text-xs text-amber-950 leading-relaxed">
            {t("builderSteps.family.loveStoryLockedNotice")}
          </p>
        ) : (
          <div className="space-y-3">
            <input
              type="text"
              maxLength={120}
              value={loveStory.title || ""}
              onChange={(e) =>
                onUpdateContent({
                  loveStory: { ...loveStory, title: e.target.value },
                })
              }
              placeholder={t("builderSteps.family.defaultLoveStoryTitle")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
            <textarea
              rows={3}
              maxLength={1500}
              value={loveStory.narrative || ""}
              onChange={(e) =>
                onUpdateContent({
                  loveStory: { ...loveStory, narrative: e.target.value },
                })
              }
              placeholder={t("builderSteps.family.loveStoryPlaceholder")}
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
        )}
      </div>

      {/* Secure Gallery Upload */}
      <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              {t("builderSteps.family.galleryTitle", { count: gallery.length, max: maxPhotos })}
            </p>
            <p className="text-[11px] text-muted">
              {t("builderSteps.family.galleryFormatHint")}
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleGalleryUpload}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading || !canAddPhotos}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-ivory hover:opacity-95 disabled:opacity-50"
          >
            {uploading ? (
              <Upload className="w-3.5 h-3.5 animate-bounce" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {uploading
                ? t("builderSteps.family.uploadingProgress", { progress: uploadProgress })
                : canAddPhotos
                ? t("builderSteps.family.addPhotoBtn")
                : t("builderSteps.family.limitReachedBtn", { max: maxPhotos })}
            </span>
          </button>
        </div>

        {!canAddPhotos && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <span>
              {maxPhotos <= 4
                ? t("builderSteps.family.upgradeMorePhotosBasic")
                : t("builderSteps.family.upgradeMorePhotosPremium")}
            </span>
            <button
              type="button"
              onClick={() => onRequestUpgrade?.(maxPhotos <= 4 ? "premium" : "luxury")}
              className="shrink-0 font-semibold text-wine hover:underline"
            >
              {t("builderSteps.family.upgradeShort")}
            </button>
          </div>
        )}

        {!isAuthenticated && (
          <p className="text-xs text-muted">
            {t("builderSteps.family.guestEditingPrefix")}{" "}
            <button
              type="button"
              onClick={onRequireLogin}
              className="font-semibold text-wine hover:underline"
            >
              {t("builderSteps.family.signInGalleryBtn")}
            </button>
            .
          </p>
        )}

        {apiOffline && (
          <p className="text-[11px] text-amber-800">
            {t("builderSteps.family.apiOfflineNote")}
          </p>
        )}

        {uploadError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}

        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleReplaceFileSelected}
          className="hidden"
        />

        {gallery.length > 0 && (
          <div className="grid grid-cols-1 gap-3">
            {gallery.map((photo, idx) => {
              const fx = Number(photo.focalX ?? 50);
              const fy = Number(photo.focalY ?? 50);
              const zm = Number(photo.zoom ?? 1);
              const isCropOpen = expandedCropIndex === idx;

              return (
                <div
                  key={`${photo.url}-${idx}`}
                  className="rounded-xl border border-amber-900/12 p-3 bg-ivory/40 space-y-2.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-16 w-16 rounded-lg overflow-hidden shrink-0 border border-amber-900/15 bg-champagne/30">
                      <img
                        src={photo.url}
                        alt={photo.caption || t("builderSteps.family.photoAlt", { index: idx + 1 })}
                        className="h-full w-full object-cover"
                        style={{
                          objectPosition: `${fx}% ${fy}%`,
                          transform: zm > 1 ? `scale(${zm})` : undefined,
                          transformOrigin: `${fx}% ${fy}%`,
                        }}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        type="text"
                        maxLength={120}
                        value={photo.caption || ""}
                        onChange={(e) => updatePhotoItem(idx, { caption: e.target.value })}
                        placeholder={t("builderSteps.family.captionPlaceholder")}
                        className="w-full rounded-lg border border-amber-900/15 bg-white px-2.5 py-1.5 text-xs text-espresso"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={t("builderSteps.family.categoryAriaLabel", { index: idx + 1 })}
                          value={photo.category || "couple"}
                          onChange={(e) => updatePhotoItem(idx, { category: e.target.value })}
                          className="rounded-lg border border-amber-900/15 bg-white px-2 py-1 text-[11px] font-medium text-espresso"
                        >
                          {GALLERY_CATEGORY_VALUES.map((val) => (
                            <option key={val} value={val}>
                              {t(`builderSteps.family.categories.${val}`)}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => triggerReplacePhoto(idx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-900/15 bg-white px-2 py-1 text-[11px] font-medium text-espresso hover:bg-champagne/40 disabled:opacity-50"
                        >
                          <RefreshCw className="w-3 h-3 text-wine" aria-hidden="true" />
                          <span>{t("builderSteps.family.replaceBtn")}</span>
                        </button>

                        {allowPhotoCrop ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCropIndex(isCropOpen ? null : idx)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                              isCropOpen
                                ? "border-wine bg-rose-50 text-wine"
                                : "border-amber-900/15 bg-white text-espresso hover:bg-champagne/40"
                            }`}
                          >
                            <Crop className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {isCropOpen
                                ? t("builderSteps.family.hideCropBtn")
                                : t("builderSteps.family.cropBtn")}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRequestUpgrade?.("premium")}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-950 hover:bg-amber-100"
                          >
                            <Lock className="w-3 h-3 text-wine" aria-hidden="true" />
                            <span>{t("builderSteps.family.cropPremiumBtn")}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      {gallery.length > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                            aria-label={t("builderSteps.family.moveUpAria", {
                              defaultValue: `Move photo ${idx + 1} up`,
                              index: idx + 1,
                            })}
                            className="p-1 rounded-lg border border-amber-900/15 bg-white text-espresso hover:bg-champagne/40 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === gallery.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                            aria-label={t("builderSteps.family.moveDownAria", {
                              defaultValue: `Move photo ${idx + 1} down`,
                              index: idx + 1,
                            })}
                            className="p-1 rounded-lg border border-amber-900/15 bg-white text-espresso hover:bg-champagne/40 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        aria-label={t("builderSteps.family.deletePhotoAriaLabel", { index: idx + 1 })}
                        className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg self-end"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {allowPhotoCrop && isCropOpen && (
                    <div className="rounded-lg border border-amber-900/10 bg-white p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-espresso">
                          {t("builderSteps.family.framingZoom")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePhotoItem(idx, { focalX: 50, focalY: 50, zoom: 1 })
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-wine hover:underline"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>{t("builderSteps.family.resetBtn")}</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <label className="space-y-0.5">
                          <span className="flex justify-between text-muted">
                            <span>{t("builderSteps.family.horizontal")}</span>
                            <span>{Math.round(fx)}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={fx}
                            onChange={(e) =>
                              updatePhotoItem(idx, { focalX: Number(e.target.value) })
                            }
                            className="w-full accent-wine"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="flex justify-between text-muted">
                            <span>{t("builderSteps.family.vertical")}</span>
                            <span>{Math.round(fy)}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={fy}
                            onChange={(e) =>
                              updatePhotoItem(idx, { focalY: Number(e.target.value) })
                            }
                            className="w-full accent-wine"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="flex justify-between text-muted">
                            <span>{t("builderSteps.family.zoom")}</span>
                            <span>{zm.toFixed(2)}&times;</span>
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={zm}
                            onChange={(e) =>
                              updatePhotoItem(idx, { zoom: Number(e.target.value) })
                            }
                            className="w-full accent-wine"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BuilderLabelDisclosure
        title={t("builderSteps.family.sectionLabelsTitle", {
          defaultValue: "Customize Story, Family & Gallery Headings",
        })}
        hint={t("builderSteps.family.sectionLabelsHint", {
          defaultValue: "Edit story eyebrow, family headings, and gallery section titles",
        })}
        customLabels={content.customLabels}
        onUpdateLabel={(patch) =>
          onUpdateContent({
            customLabels: { ...(content.customLabels || {}), ...patch },
          })
        }
        resetLabel={t("builderSteps.family.resetBtn")}
        fields={[
          {
            key: "loveStoryEyebrow",
            label: t("builderSteps.family.loveStoryEyebrowLabel", { defaultValue: "Love Story Eyebrow" }),
            placeholder: t("renderer.ourChapter"),
            maxLength: 80,
          },
          {
            key: "familyHeading",
            label: t("builderSteps.family.familyHeadingLabel", { defaultValue: "Family Section Heading" }),
            placeholder: t("renderer.familyLove"),
            maxLength: 100,
          },
          {
            key: "groomFamilyLabel",
            label: t("builderSteps.family.groomFamilyTitleLabel", { defaultValue: "Groom's Family Label" }),
            placeholder: t("renderer.groomSide"),
            maxLength: 80,
          },
          {
            key: "brideFamilyLabel",
            label: t("builderSteps.family.brideFamilyTitleLabel", { defaultValue: "Bride's Family Label" }),
            placeholder: t("renderer.brideSide"),
            maxLength: 80,
          },
          {
            key: "galleryEyebrow",
            label: t("builderSteps.family.galleryEyebrowLabel", { defaultValue: "Gallery Eyebrow" }),
            placeholder: t("renderer.capturedMoments"),
            maxLength: 80,
          },
          {
            key: "galleryHeading",
            label: t("builderSteps.family.galleryHeadingLabel", { defaultValue: "Gallery Section Heading" }),
            placeholder: t("renderer.coupleGallery"),
            maxLength: 100,
          },
        ]}
      />
    </div>
  );
}
