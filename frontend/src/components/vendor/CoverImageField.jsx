"use client";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadFile } from "@/lib/uploadHelper";

export default function CoverImageField({
  images = [],
  onChange,
  uploadFolder = "flipsaura/items",
  label,
  subtitle,
}) {
  const { t } = useTranslation("dashboard");
  const resolvedLabel = label ?? t("vendorComponents.coverImageField.defaultLabel");
  const resolvedSubtitle = subtitle ?? t("vendorComponents.coverImageField.defaultSubtitle");
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [err, setErr] = useState("");

  const cleanImages = Array.isArray(images) ? images.filter((u) => u && String(u).trim()) : [];
  const coverUrl = cleanImages[0] || "";

  const setAsFirst = (newUrl) => {
    if (!newUrl || !onChange) return;
    const rest = cleanImages.filter((u) => u !== newUrl);
    onChange([newUrl, ...rest]);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr("");
    try {
      const url = await uploadFile(file, uploadFolder);
      if (!url) throw new Error(t("vendorComponents.coverImageField.uploadFailed"));
      setAsFirst(url);
    } catch (error) {
      setErr(error?.response?.data?.error || error?.message || t("vendorComponents.coverImageField.coverUploadFailed"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/")) {
      setErr(t("vendorComponents.coverImageField.invalidUrl"));
      return;
    }
    setErr("");
    setAsFirst(trimmed);
    setUrlInput("");
  };

  const handleRemoveCover = () => {
    if (!onChange || cleanImages.length === 0) return;
    onChange(cleanImages.slice(1));
  };

  return (
    <div className="p-3 sm:p-4 rounded-2xl border border-dashed border-brand-200 bg-brand-50/30 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Cover Preview Thumbnail */}
        <div className="relative w-24 h-20 rounded-xl overflow-hidden border border-brand-200 bg-white flex items-center justify-center shrink-0 shadow-2xs">
          {coverUrl ? (
            <>
              <img src={coverUrl} alt={t("vendorComponents.coverImageField.coverPreviewAlt")} className="w-full h-full object-cover" />
              <span className="absolute top-1 left-1 bg-brand-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow">
                ★ {t("vendorComponents.coverImageField.coverBadge")}
              </span>
            </>
          ) : (
            <div className="flex flex-col items-center text-gray-400 text-[10px]">
              <span className="text-xl">🖼️</span>
              <span>{t("vendorComponents.coverImageField.noCover")}</span>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink">
              {resolvedLabel}
            </p>
            <p className="text-[11px] text-gray-500">{resolvedSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition cursor-pointer shadow-2xs">
              <span>{uploading ? `⏳ ${t("vendorComponents.coverImageField.uploading")}` : coverUrl ? `📷 ${t("vendorComponents.coverImageField.changeCover")}` : `📷 ${t("vendorComponents.coverImageField.uploadCover")}`}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>

            {coverUrl && (
              <button
                type="button"
                onClick={handleRemoveCover}
                className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition cursor-pointer"
              >
                ✕ {t("vendorComponents.coverImageField.remove")}
              </button>
            )}

            <div className="flex-1 min-w-[180px] flex gap-1.5">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder={t("vendorComponents.coverImageField.pasteUrlPlaceholder")}
                className="flex-1 px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand-400"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold transition cursor-pointer shrink-0"
              >
                {t("vendorComponents.coverImageField.setBtn")}
              </button>
            </div>
          </div>

          {err && <p className="text-[11px] text-rose-600 font-medium">{err}</p>}
        </div>
      </div>

      {/* Quick switch among already-uploaded photos */}
      {cleanImages.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-brand-100/70">
          <span className="text-[10px] font-semibold text-gray-500 shrink-0 mr-1">
            {t("vendorComponents.coverImageField.switchCover")}
          </span>
          {cleanImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => setAsFirst(img)}
              className={`relative w-10 h-8 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition ${
                idx === 0
                  ? "border-brand-600 ring-1 ring-brand-300"
                  : "border-gray-200 opacity-75 hover:opacity-100"
              }`}
              title={idx === 0 ? t("vendorComponents.coverImageField.currentCover") : t("vendorComponents.coverImageField.clickToSetCover")}
            >
              <img src={img} alt={t("vendorComponents.coverImageField.optionAlt", { num: idx + 1 })} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
