"use client";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";

const PRICING_MODELS = [
  { value: "per_event", labelKey: "perEvent" },
  { value: "per_day", labelKey: "perDay" },
  { value: "per_hour", labelKey: "perHour" },
  { value: "per_unit", labelKey: "perUnit" },
  { value: "custom_quotation", labelKey: "customQuotation" },
];

export default function HomeSetupServiceForm({
  isOpen,
  onClose,
  onSaved,
  mainCategory,
  subcategory,
  initialData = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    name: initialData?.name || "",
    shortDescription: initialData?.shortDescription || "",
    description: initialData?.description || "",
    pricingModel: initialData?.pricingModel || "per_event",
    startingPrice: initialData?.startingPrice || "",
    additionalCharges: initialData?.additionalCharges || "",
    minimumBookingQty: initialData?.minimumBookingQty || "",
    isAvailable: initialData?.isAvailable !== false,
    customizationAvailable: initialData?.customizationAvailable || false,
    setupCharge: initialData?.setupCharge || "",
    dismantlingCharge: initialData?.dismantlingCharge || "",
    transportationCharge: initialData?.transportationCharge || "",
    additionalNotes: initialData?.additionalNotes || "",
    status: initialData?.status || "draft",
  });

  const [images, setImages] = useState(initialData?.images || []);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleChange = (field, value) =>
    setForm((f) => ({ ...f, [field]: value }));

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingImages(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of files) {
        const url = await uploadFile(file, "flipsaura/homesetup");
        if (url) {
          uploaded.push(url);
        }
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err) {
      console.error("HomeSetup image upload error:", err);
      setError(err.response?.data?.error || err.message || t("vendorComponents.homeSetupServiceForm.errors.uploadFailed"));
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (idx) =>
    setImages((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (statusOverride) => {
    if (!form.name.trim()) {
      setError(t("vendorComponents.homeSetupServiceForm.errors.nameRequired"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        mainCategory,
        subcategory,
        images,
        coverImageIndex: 0,
        startingPrice: Number(form.startingPrice) || 0,
        minimumBookingQty: form.minimumBookingQty ? Number(form.minimumBookingQty) : undefined,
        setupCharge: form.setupCharge ? Number(form.setupCharge) : undefined,
        dismantlingCharge: form.dismantlingCharge ? Number(form.dismantlingCharge) : undefined,
        transportationCharge: form.transportationCharge ? Number(form.transportationCharge) : undefined,
        status: statusOverride || form.status,
      };

      if (isEdit) {
        await api.put(`/api/vendor/home-setup-v2/services/${initialData._id}`, payload);
      } else {
        await api.post("/api/vendor/home-setup-v2/services", payload);
      }
      onSaved();
    } catch (err) {
      const status = err?.response?.status;
      const serverMsg = String(err?.response?.data?.error || err?.message || "");
      if (status === 413 || /entity too large|payload too large/i.test(serverMsg)) {
        setError("Service photos or details exceed the 10MB upload limit. Please remove large photos and upload again.");
      } else {
        setError(serverMsg || t("vendorComponents.homeSetupServiceForm.errors.saveFailed"));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl border border-amber-200 my-4 max-h-[95vh] flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 rounded-t-3xl flex-shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-900">
                {isEdit ? t("vendorComponents.homeSetupServiceForm.editTitle") : t("vendorComponents.homeSetupServiceForm.addTitle")}
              </h2>
              <p className="text-xs text-amber-700 mt-0.5">
                <span className="font-semibold">{mainCategory}</span>
                {subcategory && subcategory !== mainCategory && (
                  <span> → {subcategory}</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-amber-600 hover:text-rose-600 font-bold text-xl leading-none flex-shrink-0 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t("vendorComponents.homeSetupServiceForm.basicInfo")}</h3>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t("vendorComponents.homeSetupServiceForm.fields.nameLabel")} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder={t("vendorComponents.homeSetupServiceForm.placeholders.name", { target: subcategory || mainCategory })}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">{t("vendorComponents.homeSetupServiceForm.fields.shortDescLabel")}</label>
              <input
                type="text"
                value={form.shortDescription}
                onChange={(e) => handleChange("shortDescription", e.target.value)}
                placeholder={t("vendorComponents.homeSetupServiceForm.placeholders.shortDesc")}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">{t("vendorComponents.homeSetupServiceForm.fields.fullDescLabel")}</label>
              <textarea
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder={t("vendorComponents.homeSetupServiceForm.placeholders.fullDesc")}
                rows={3}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </div>

            <CoverImageField
              images={images}
              onChange={setImages}
              uploadFolder="flipsaura/homesetup"
              label={t("vendorComponents.homeSetupServiceForm.coverField.label")}
              subtitle={t("vendorComponents.homeSetupServiceForm.coverField.subtitle")}
            />
          </div>

          {/* Pricing */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t("vendorComponents.homeSetupServiceForm.pricingSection")}</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">{t("vendorComponents.homeSetupServiceForm.fields.pricingModelLabel")}</label>
                <select
                  value={form.pricingModel}
                  onChange={(e) => handleChange("pricingModel", e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {PRICING_MODELS.map((m) => (
                    <option key={m.value} value={m.value}>{t(`vendorComponents.homeSetupServiceForm.pricingModels.${m.labelKey}`)}</option>
                  ))}
                </select>
              </div>

              {form.pricingModel !== "custom_quotation" && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {t("vendorComponents.homeSetupServiceForm.fields.startingPriceLabel")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.startingPrice}
                    onChange={(e) => handleChange("startingPrice", e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {t("vendorComponents.homeSetupServiceForm.fields.setupChargeLabel")} <span className="text-gray-400 font-normal">({t("vendorComponents.shared.optional")})</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.setupCharge}
                  onChange={(e) => handleChange("setupCharge", e.target.value)}
                  placeholder="e.g. 1000"
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {t("vendorComponents.homeSetupServiceForm.fields.transportChargeLabel")} <span className="text-gray-400 font-normal">({t("vendorComponents.shared.optional")})</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.transportationCharge}
                  onChange={(e) => handleChange("transportationCharge", e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t("vendorComponents.homeSetupServiceForm.fields.additionalChargesLabel")} <span className="text-gray-400 font-normal">({t("vendorComponents.shared.optional")})</span>
              </label>
              <input
                type="text"
                value={form.additionalCharges}
                onChange={(e) => handleChange("additionalCharges", e.target.value)}
                placeholder={t("vendorComponents.homeSetupServiceForm.placeholders.additionalCharges")}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          {/* Photos */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t("vendorComponents.homeSetupServiceForm.photosSection")}</h3>

            {/* Image grid */}
            {images.length > 0 && (
              <CoverPhotoGrid
                images={images}
                onChange={setImages}
                aspectClass="aspect-square"
                gridClass="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                altPrefix={t("vendorComponents.homeSetupServiceForm.servicePhotoAlt")}
              />
            )}

            <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 cursor-pointer hover:bg-amber-50 transition-colors">
              <span className="text-2xl">{uploadingImages ? "⏳" : "📷"}</span>
              <span className="text-sm font-semibold text-amber-800">
                {uploadingImages ? t("vendorComponents.coverImageField.uploading") : t("vendorComponents.homeSetupServiceForm.clickToUploadPhotos")}
              </span>
              <span className="text-xs text-amber-600">
                {t("vendorComponents.homeSetupServiceForm.uploadHint")}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleImageUpload}
                disabled={uploadingImages}
              />
            </label>
          </div>

          {/* Availability & Options */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t("vendorComponents.homeSetupServiceForm.availabilitySection")}</h3>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => handleChange("isAvailable", e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                <span className="text-sm font-medium text-gray-700">{t("vendorComponents.homeSetupServiceForm.currentlyAvailable")}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.customizationAvailable}
                  onChange={(e) => handleChange("customizationAvailable", e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                <span className="text-sm font-medium text-gray-700">{t("vendorComponents.homeSetupServiceForm.customizationAvailable")}</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {t("vendorComponents.homeSetupServiceForm.fields.additionalNotesLabel")} <span className="text-gray-400 font-normal">({t("vendorComponents.shared.optional")})</span>
              </label>
              <textarea
                value={form.additionalNotes}
                onChange={(e) => handleChange("additionalNotes", e.target.value)}
                placeholder={t("vendorComponents.homeSetupServiceForm.placeholders.additionalNotes")}
                rows={2}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-amber-100 flex items-center justify-between gap-3 bg-gray-50/50 rounded-b-3xl flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors cursor-pointer"
          >
            {t("admin.common.cancel")}
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSubmit("draft")}
              disabled={saving || uploadingImages}
              className="px-4 py-2 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? t("admin.eventForm.saving") : t("vendorComponents.homeSetupServiceForm.saveDraft")}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit("published")}
              disabled={saving || uploadingImages}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? t("vendorComponents.homeSetupServiceForm.publishing") : isEdit ? t("vendorComponents.homeSetupServiceForm.updatePublish") : t("vendorComponents.homeSetupServiceForm.publishBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

