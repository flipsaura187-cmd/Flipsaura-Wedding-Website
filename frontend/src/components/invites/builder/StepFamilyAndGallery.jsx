import { useRef, useState } from "react";
import {
  AlertCircle,
  Heart,
  ImagePlus,
  Lock,
  Trash2,
  Upload,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  uploadInvitationMediaFile,
  validateInvitationImageFile,
} from "@/api/invitations";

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
  const { t } = useTranslation();
  const family = content.familyDetails || {};
  const loveStory = content.loveStory || { title: "Our Love Story", narrative: "" };
  const gallery = Array.isArray(content.gallery) ? content.gallery : [];

  const allowLoveStory = Boolean(pkgLimits?.allowLoveStory);
  const maxPhotos = Number(pkgLimits?.maxGalleryPhotos ?? 4);
  const canAddPhotos = gallery.length < maxPhotos;

  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  const updateFamily = (patch) => {
    onUpdateContent({ familyDetails: { ...family, ...patch } });
  };

  const handleGalleryUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!canAddPhotos) {
      setUploadError(t("invites.builder.galleryLimitError", {
        maxPhotos,
        packageName,
      }));
      return;
    }

    const precheck = validateInvitationImageFile(file);
    if (!precheck.valid) {
      setUploadError(precheck.reason);
      return;
    }

    if (!isAuthenticated) {
      setUploadError(t("invites.builder.signInGalleryUpload"));
      return;
    }

    setUploadError("");
    setUploading(true);
    setUploadProgress(5);
    try {
      const secureUrl = await uploadInvitationMediaFile(file, setUploadProgress);
      const next = [
        ...gallery,
        { url: secureUrl, caption: "", order: gallery.length },
      ];
      onUpdateContent({ gallery: next });
    } catch (err) {
      setUploadError(
        err?.message || t("invites.builder.galleryUploadFailed")
      );
    } finally {
      setUploading(false);
    }
  };

  const updateCaption = (index, caption) => {
    const next = gallery.map((item, i) =>
      i === index ? { ...item, caption } : item
    );
    onUpdateContent({ gallery: next });
  };

  const removePhoto = (index) => {
    const next = gallery
      .filter((_, i) => i !== index)
      .map((item, idx) => ({ ...item, order: idx }));
    onUpdateContent({ gallery: next });
  };

  return (
    <div className="space-y-6" data-testid="step-family-gallery">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-espresso">
          Family &amp; Gallery
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          {t("invites.builder.familyGalleryIntro", {
            loveStory: allowLoveStory
              ? t("invites.builder.enabled")
              : t("invites.builder.upgradeFeature"),
            photoCount: gallery.length,
            maxPhotos,
          })}
        </p>
      </div>

      {/* Family Blessings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-wine">
            Groom&apos;s Family
          </p>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Parents / Hosts Names
            </label>
            <input
              type="text"
              maxLength={220}
              value={family.groomParents || ""}
              onChange={(e) => updateFamily({ groomParents: e.target.value })}
              placeholder="Mrs. & Mr. Surname"
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Family Greeting Note
            </label>
            <input
              type="text"
              maxLength={400}
              value={family.groomFamilyNote || ""}
              onChange={(e) => updateFamily({ groomFamilyNote: e.target.value })}
              placeholder="Warmly inviting you"
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-900/15 bg-white p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-wine">
            Bride&apos;s Family
          </p>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Parents / Hosts Names
            </label>
            <input
              type="text"
              maxLength={220}
              value={family.brideParents || ""}
              onChange={(e) => updateFamily({ brideParents: e.target.value })}
              placeholder="Mrs. & Mr. Surname"
              className="w-full rounded-xl border border-amber-900/20 px-3 py-2 text-sm text-espresso"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Family Greeting Note
            </label>
            <input
              type="text"
              maxLength={400}
              value={family.brideFamilyNote || ""}
              onChange={(e) => updateFamily({ brideFamilyNote: e.target.value })}
              placeholder="Cordially welcoming your blessings"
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
            <span>Our Love Story</span>
          </div>

          {!allowLoveStory && (
            <button
              type="button"
              onClick={() => onRequestUpgrade?.("premium")}
              className="rounded-lg bg-wine px-3 py-1 text-[11px] font-semibold text-ivory hover:opacity-95"
            >
              Upgrade to Premium (&#8377;599)
            </button>
          )}
        </div>

        {!allowLoveStory ? (
          <p className="text-xs text-amber-950 leading-relaxed">
            Our Love Story narrative section is disabled on the <strong>Basic (₹299)</strong> plan. Upgrade to <strong>Premium</strong> or <strong>Luxury (₹599)</strong> to include your couple story.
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
              placeholder="Our Love Story"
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
              placeholder="Share how you met and your favorite milestone together..."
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
              {t("invites.builder.coupleGallery", {
                count: gallery.length,
                max: maxPhotos,
              })}
            </p>
            <p className="text-[11px] text-muted">
              Only JPEG, PNG, or WEBP files up to 5 MB via signed Cloudinary upload.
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
                ? t("invites.builder.uploading", { progress: uploadProgress })
                : canAddPhotos
                ? "Add Gallery Photo"
                : t("invites.builder.limitReached", { max: maxPhotos })}
            </span>
          </button>
        </div>

        {!canAddPhotos && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <span>
              Upgrade to {maxPhotos <= 4 ? "Premium (10 photos) or Luxury (20 photos)" : "Luxury (20 photos)"} to upload more photos.
            </span>
            <button
              type="button"
              onClick={() => onRequestUpgrade?.(maxPhotos <= 4 ? "premium" : "luxury")}
              className="shrink-0 font-semibold text-wine hover:underline"
            >
              Upgrade
            </button>
          </div>
        )}

        {!isAuthenticated && (
          <p className="text-xs text-muted">
            Guest editing keeps your text saved locally.{" "}
            <button
              type="button"
              onClick={onRequireLogin}
              className="font-semibold text-wine hover:underline"
            >
              Sign in to upload gallery photos
            </button>
            .
          </p>
        )}

        {apiOffline && (
          <p className="text-[11px] text-amber-800">
            Note: Gallery uploads require live backend connectivity to issue Cloudinary upload signatures.
          </p>
        )}

        {uploadError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-wine mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}

        {gallery.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gallery.map((photo, idx) => (
              <div
                key={`${photo.url}-${idx}`}
                className="flex items-center gap-3 rounded-xl border border-amber-900/12 p-2.5 bg-ivory/40"
              >
                <img
                  src={photo.url}
                  alt={photo.caption || `Gallery photo ${idx + 1}`}
                  className="h-14 w-14 rounded-lg object-cover shrink-0 border border-amber-900/10"
                />
                <input
                  type="text"
                  maxLength={120}
                  value={photo.caption || ""}
                  onChange={(e) => updateCaption(idx, e.target.value)}
                  placeholder="Optional caption"
                  className="min-w-0 flex-1 rounded-lg border border-amber-900/15 bg-white px-2.5 py-1.5 text-xs text-espresso"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(idx)}
                  aria-label={t("invites.builder.deleteGalleryPhoto", {
                    number: idx + 1,
                  })}
                  className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
