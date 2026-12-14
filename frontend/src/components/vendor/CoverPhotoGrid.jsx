"use client";
import { useTranslation } from "react-i18next";

export default function CoverPhotoGrid({
  images = [],
  onChange,
  aspectClass = "aspect-[4/3]",
  gridClass = "grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3",
  coverLabel,
  coverBtnLabel,
  tipText,
  altPrefix,
  extraAction = null,
}) {
  const { t } = useTranslation("dashboard");
  const resolvedCoverLabel = coverLabel ?? `★ ${t("vendorComponents.coverPhotoGrid.coverPhotoBadge")}`;
  const resolvedCoverBtnLabel = coverBtnLabel ?? `★ ${t("vendorComponents.coverImageField.coverBadge")}`;
  const resolvedTipText = tipText ?? t("vendorComponents.coverPhotoGrid.tipText");
  const resolvedAltPrefix = altPrefix ?? t("vendorComponents.coverPhotoGrid.photoAltPrefix");
  if (!Array.isArray(images) || images.length === 0) return null;

  const makeCover = (index) => {
    if (index <= 0 || index >= images.length || !onChange) return;
    const copy = [...images];
    const [chosen] = copy.splice(index, 1);
    onChange([chosen, ...copy]);
  };

  const moveImage = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length || !onChange) return;
    const copy = [...images];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    onChange(copy);
  };

  const removeImage = (index) => {
    if (!onChange) return;
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>💡 {resolvedTipText}</span>
        <span>{t("vendorComponents.coverPhotoGrid.reorderHint")}</span>
      </div>

      <div className={gridClass}>
        {images.map((imgUrl, idx) => (
          <div
            key={`${imgUrl}-${idx}`}
            className={`relative ${aspectClass} rounded-xl sm:rounded-2xl overflow-hidden border-2 bg-gray-50 group shadow-2xs transition-all ${
              idx === 0
                ? "border-brand-500 ring-2 ring-brand-200"
                : "border-gray-200 hover:border-brand-300"
            }`}
          >
            <img
              src={imgUrl}
              alt={`${resolvedAltPrefix} ${idx + 1}`}
              className="w-full h-full object-cover"
            />

            {/* Cover Badge or Photo Number */}
            <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
              {idx === 0 ? (
                <span className="bg-brand-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                  {resolvedCoverLabel}
                </span>
              ) : (
                <span className="bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                  #{idx + 1}
                </span>
              )}
            </div>

            {/* Remove Button top-right */}
            <button
              type="button"
              onClick={() => removeImage(idx)}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center text-xs font-bold shadow transition cursor-pointer opacity-90 group-hover:opacity-100"
              title={t("vendorComponents.coverPhotoGrid.removeImage")}
            >
              ✕
            </button>

            {/* Bottom Controls Bar */}
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent p-1.5 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <div className="flex items-center gap-1">
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => moveImage(idx, -1)}
                    className="w-5 h-5 rounded bg-white/25 hover:bg-white/45 text-white flex items-center justify-center text-[10px] font-bold transition cursor-pointer"
                    title={t("vendorComponents.coverPhotoGrid.moveLeft")}
                  >
                    ←
                  </button>
                )}
                {idx < images.length - 1 && (
                  <button
                    type="button"
                    onClick={() => moveImage(idx, 1)}
                    className="w-5 h-5 rounded bg-white/25 hover:bg-white/45 text-white flex items-center justify-center text-[10px] font-bold transition cursor-pointer"
                    title={t("vendorComponents.coverPhotoGrid.moveRight")}
                  >
                    →
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                {extraAction ? extraAction(imgUrl, idx) : null}
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => makeCover(idx)}
                    className="text-[10px] text-white hover:text-amber-300 font-bold bg-white/25 hover:bg-white/35 px-1.5 py-0.5 rounded transition cursor-pointer"
                    title={t("vendorComponents.coverPhotoGrid.setPrimaryCover")}
                  >
                    {resolvedCoverBtnLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
