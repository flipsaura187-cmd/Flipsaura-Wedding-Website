"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";

const POPULAR_HOTEL_AMENITIES = [
  "Free High-Speed Wi-Fi",
  "Air Conditioning (AC)",
  "24x7 Front Desk",
  "Banquet & Wedding Hall",
  "Power Backup / Generator",
  "Free Dedicated Parking",
  "In-house Restaurant & Dining",
  "24-Hour Room Service",
  "Elevator / Lift",
  "CCTV Surveillance & Security",
  "Swimming Pool",
  "Doctor on Call",
  "Lawn & Garden Area",
  "Conference / Meeting Room",
  "Luggage Storage",
  "Daily Housekeeping",
];

const COMMON_CITIES = [
  "Daudnagar",
  "Aurangabad",
  "Patna",
  "Gaya",
  "Dehri on Sone",
  "Sasaram",
  "Jamshedpur",
  "Ranchi",
  "Bodh Gaya",
  "Muzaffarpur",
  "Bhagalpur",
  "Darbhanga",
  "Varanasi",
  "Kolkata",
  "Delhi NCR",
];

export default function AdminHotelFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
  initialLocation = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);

  const [form, setForm] = useState({
    title: "",
    ownerName: "",
    contactPhone: "",
    contactEmail: "",
    address: "",
    city: "Daudnagar",
    state: "Bihar",
    pincode: "",
    price: "",
    about: "",
    description: "",
    facilities: [
      "Free High-Speed Wi-Fi",
      "Air Conditioning (AC)",
      "24x7 Front Desk",
      "Power Backup / Generator",
      "Daily Housekeeping",
    ],
    images: [],
    sourceUrl: "",
    hotelPaymentConfig: {
      mode: "full",
      advanceType: "percentage",
      advanceValue: 30,
    },
    active: true,
    featured: false,
  });

  const [customAmenity, setCustomAmenity] = useState("");
  const [directImageUrl, setDirectImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSuccessMsg("");

    if (initialData) {
      const extractedFacilities = Array.isArray(initialData.facilities)
        ? initialData.facilities.map((f) => (typeof f === "string" ? f : f.name || ""))
        : [];

      setForm({
        title: initialData.title || "",
        ownerName: initialData.vendor?.vendorProfile?.ownerName || initialData.vendor?.name || "",
        contactPhone: initialData.contactPhone || initialData.vendor?.phone || "",
        contactEmail: initialData.contactEmail || initialData.vendor?.email || "",
        address: initialData.vendor?.vendorProfile?.address || "",
        city: initialData.city || initialData.vendor?.vendorProfile?.city || "Daudnagar",
        state: initialData.state || initialData.vendor?.vendorProfile?.state || "Bihar",
        pincode: initialData.vendor?.vendorProfile?.pincode || "",
        price: initialData.price !== undefined ? initialData.price : "",
        about: initialData.about || "",
        description: initialData.description || "",
        facilities: extractedFacilities.length > 0 ? extractedFacilities : ["Free High-Speed Wi-Fi", "Air Conditioning (AC)"],
        images: Array.isArray(initialData.images) ? initialData.images : [],
        sourceUrl: initialData.sourceUrl || "",
        hotelPaymentConfig: {
          mode: initialData.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
          advanceType: initialData.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
          advanceValue:
            initialData.hotelPaymentConfig?.advanceValue !== undefined
              ? initialData.hotelPaymentConfig.advanceValue
              : initialData.hotelPaymentConfig?.advanceType === "fixed"
              ? 2000
              : 30,
        },
        active: initialData.active !== undefined ? initialData.active : true,
        featured: initialData.featured || false,
      });
    } else {
      setForm({
        title: "",
        ownerName: "",
        contactPhone: "",
        contactEmail: "",
        address: initialLocation?.localities || "",
        city: initialLocation?.city || "Daudnagar",
        state: initialLocation?.state || "Bihar",
        pincode: initialLocation?.pincode || "",
        price: "",
        about: "",
        description: "",
        facilities: [
          "Free High-Speed Wi-Fi",
          "Air Conditioning (AC)",
          "24x7 Front Desk",
          "Power Backup / Generator",
          "Daily Housekeeping",
        ],
        images: [],
        sourceUrl: "",
        hotelPaymentConfig: {
          mode: "full",
          advanceType: "percentage",
          advanceValue: 30,
        },
        active: true,
        featured: false,
      });
    }
  }, [isOpen, initialData, initialLocation]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleAmenity = (name) => {
    setForm((prev) => {
      const exists = prev.facilities.includes(name);
      return {
        ...prev,
        facilities: exists ? prev.facilities.filter((f) => f !== name) : [...prev.facilities, name],
      };
    });
  };

  const addCustomAmenity = () => {
    const trimmed = customAmenity.trim();
    if (!trimmed) return;
    if (!form.facilities.includes(trimmed)) {
      setForm((prev) => ({
        ...prev,
        facilities: [...prev.facilities, trimmed],
      }));
    }
    setCustomAmenity("");
  };

  const removeAmenity = (name) => {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.filter((f) => f !== name),
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setUploadingImage(true);
    setError("");

    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) continue;
        const url = await uploadFile(file, "flipsaura/hotels");
        if (url) uploadedUrls.push(url);
      }

      if (uploadedUrls.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls],
        }));
      }
    } catch (err) {
      console.error("Hotel upload error:", err);
      setError(err.message || t("adminComponents.hotelForm.errUpload"));
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const addDirectImageUrl = () => {
    const trimmed = directImageUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/")) {
      setError(t("adminComponents.shared.errInvalidImageUrl"));
      return;
    }

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
    }));
    setDirectImageUrl("");
    setError("");
  };

  const removeImage = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!form.title.trim()) {
      setError(t("adminComponents.hotelForm.errNameRequired"));
      return;
    }
    if (!form.city.trim()) {
      setError(t("adminComponents.hotelForm.errCityRequired"));
      return;
    }

    setSubmitting(true);

    try {
      const addressValue =
        form.address.trim() ||
        initialLocation?.localities?.trim() ||
        form.city.trim() ||
        "";

      const payload = {
        title: form.title.trim(),
        ownerName: form.ownerName.trim(),
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim(),
        address: addressValue,
        city: form.city.trim(),
        state: form.state.trim() || "Bihar",
        pincode: form.pincode.trim(),
        price: form.price !== "" ? Number(form.price) : 0,
        about: form.about.trim(),
        description: form.description.trim(),
        facilities: form.facilities,
        images: form.images,
        sourceUrl: form.sourceUrl.trim(),
        hotelPaymentConfig: {
          mode: form.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
          advanceType: form.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
          advanceValue: Number(form.hotelPaymentConfig?.advanceValue || 0),
        },
        active: form.active,
        featured: form.featured,
      };

      let res;
      const endpoint = isVendor ? `/api/vendor/hotels` : `/api/admin/hotels`;
      if (isEdit) {
        res = await api.put(`${endpoint}/${initialData._id}`, payload);
      } else {
        res = await api.post(endpoint, payload);
      }

      if (!res.data?.ok) {
        throw new Error(res.data?.error || t("adminComponents.hotelForm.errSave"));
      }

      const savedHotel = res.data.data.hotel;
      setSuccessMsg(isEdit ? t("adminComponents.hotelForm.updatedSuccess") : t("adminComponents.hotelForm.createdSuccess"));

      setTimeout(() => {
        if (onSaved) onSaved(savedHotel);
        onClose();
      }, 700);
    } catch (err) {
      console.error("Save hotel error:", err);
      const rawError = err.response?.data?.error || err.message || t("adminComponents.hotelForm.errSave");
      const friendlyError =
        rawError === "Route not found"
          ? t("adminComponents.hotelForm.errRouteNotFound")
          : rawError;
      setError(friendlyError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-line flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4.5 border-b border-line bg-surface/50 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center text-lg sm:text-xl shadow-2xs shrink-0">
              🏨
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg sm:text-2xl font-bold text-wine leading-tight truncate">
                {isEdit ? t("adminComponents.hotelForm.editTitle") : t("adminComponents.hotelForm.createTitle")}
              </h2>
              <p className="text-[11px] sm:text-xs text-muted truncate">
                {isEdit
                  ? t("adminComponents.hotelForm.editSubtitle")
                  : t("adminComponents.hotelForm.createSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("admin.users.modal.closeBtn")}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0 ml-2"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6 flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>✅</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* Section 1: Property Name & Pricing */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("adminComponents.hotelForm.sec1Title")}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.hotelForm.nameLabel")} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder={t("adminComponents.hotelForm.namePlaceholder")}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.hotelForm.priceNightLabel")}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    placeholder="2500"
                    min="0"
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <p className="text-[11px] text-muted mt-1">
                  {t("adminComponents.hotelForm.priceNightHint")}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.hotelForm.sourceUrlLabel")}
                </label>
                <input
                  type="url"
                  name="sourceUrl"
                  value={form.sourceUrl}
                  onChange={handleChange}
                  placeholder={t("adminComponents.hotelForm.sourceUrlPlaceholder")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
                <p className="text-[11px] text-muted mt-1">
                  {t("adminComponents.hotelForm.sourceUrlHint")}
                </p>
              </div>

              <div className="md:col-span-2">
                <CoverImageField
                  images={form.images}
                  onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                  uploadFolder="flipsaura/hotels"
                  label={t("adminComponents.hotelForm.coverPhotoLabel")}
                  subtitle={t("adminComponents.hotelForm.coverPhotoSubtitle")}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Contact Information & Vendor Details */}
          <div className="space-y-4 pt-2 border-t border-line">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("adminComponents.hotelForm.sec2Title")}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.hotelForm.ownerNameLabel")}
                </label>
                <input
                  type="text"
                  name="ownerName"
                  value={form.ownerName}
                  onChange={handleChange}
                  placeholder={t("adminComponents.hotelForm.ownerNamePlaceholder")}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.hotelForm.phoneLabel")}
                </label>
                <input
                  type="tel"
                  name="contactPhone"
                  value={form.contactPhone}
                  onChange={handleChange}
                  placeholder="e.g. +91 9876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.shared.contactEmail")}
                </label>
                <input
                  type="email"
                  name="contactEmail"
                  value={form.contactEmail}
                  onChange={handleChange}
                  placeholder="hotel@domain.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Address & Location */}
          <div className="space-y-4 pt-2 border-t border-line">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("adminComponents.hotelForm.sec3Title")}
            </h3>

            {(initialLocation?.localities || form.address) && (
              <div className="text-xs text-brand-700 bg-brand-50/70 border border-brand-200 px-3.5 py-2 rounded-xl flex items-center gap-2">
                <span>📍</span>
                <span>
                  {t("adminComponents.hotelForm.localityAreaPrefix")}{" "}
                  <strong>{initialLocation?.localities || form.address}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              <div className="sm:col-span-2 md:col-span-1">
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.shared.cityDistrict")} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="city-options"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  placeholder="e.g. Daudnagar, Aurangabad"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
                <datalist id="city-options">
                  {COMMON_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.shared.state")}
                </label>
                <input
                  type="text"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  placeholder="Bihar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.shared.pincode")}
                </label>
                <input
                  type="text"
                  name="pincode"
                  value={form.pincode}
                  onChange={handleChange}
                  placeholder="824143"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Description */}
          <div className="space-y-3 pt-2 border-t border-line">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("adminComponents.hotelForm.sec4Title")}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminComponents.hotelForm.shortOverviewLabel")}
              </label>
              <input
                type="text"
                name="about"
                value={form.about}
                onChange={handleChange}
                placeholder={t("adminComponents.hotelForm.shortOverviewPlaceholder")}
                className="w-full px-3.5 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminComponents.hotelForm.detailedDescLabel")}
              </label>
              <textarea
                name="description"
                rows={3}
                value={form.description}
                onChange={handleChange}
                placeholder={t("adminComponents.hotelForm.detailedDescPlaceholder")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500 leading-relaxed"
              />
            </div>
          </div>

          {/* Section 5: Hotel Facilities / Amenities */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-600" />
                {t("adminComponents.hotelForm.sec5Title")}
              </h3>
              <span className="text-xs text-brand-700 font-semibold">
                {t("adminComponents.shared.selectedCount", { count: form.facilities.length })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {POPULAR_HOTEL_AMENITIES.map((amenity) => {
                const isSelected = form.facilities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-medium transition flex items-center gap-2 cursor-pointer ${
                      isSelected
                        ? "bg-brand-50 border-brand-500 text-brand-900 font-bold shadow-2xs"
                        : "bg-white border-line text-ink/80 hover:bg-gray-50"
                    }`}
                  >
                    <span>{isSelected ? "✓" : "+"}</span>
                    <span className="truncate">{amenity}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customAmenity}
                onChange={(e) => setCustomAmenity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomAmenity();
                  }
                }}
                placeholder={t("adminComponents.hotelForm.customAmenityPlaceholder")}
                className="flex-1 px-3.5 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="button"
                onClick={addCustomAmenity}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-ink text-xs font-semibold transition cursor-pointer"
              >
                + {t("vendorComponents.shared.add")}
              </button>
            </div>

            {form.facilities.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {form.facilities.map((fac, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-900 border border-brand-200 text-xs font-medium"
                  >
                    <span>✓ {fac}</span>
                    <button
                      type="button"
                      onClick={() => removeAmenity(fac)}
                      className="text-gray-400 hover:text-rose-600 transition ml-0.5 cursor-pointer"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Section 6: Photos & Gallery */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-600" />
                {t("adminComponents.hotelForm.sec6Title")}
              </h3>
              <span className="text-xs text-muted">
                {t("adminComponents.shared.imagesCount", { count: form.images.length })}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <label className="flex-1 cursor-pointer">
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={uploadingImage}
                  className="hidden"
                />
                <div className="h-11 px-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-2xs">
                  {uploadingImage ? (
                    <>
                      <div className="w-4 h-4 border-2 border-brand-300 border-t-brand-700 rounded-full animate-spin" />
                      <span>{t("adminComponents.shared.uploadingPhoto")}</span>
                    </>
                  ) : (
                    <>
                      <span>📁</span>
                      <span>{t("adminComponents.hotelForm.uploadFromDevice")}</span>
                    </>
                  )}
                </div>
              </label>

              <div className="flex-1 flex gap-2">
                <input
                  type="url"
                  value={directImageUrl}
                  onChange={(e) => setDirectImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addDirectImageUrl();
                    }
                  }}
                  placeholder={t("adminComponents.shared.pasteImageUrl")}
                  className="flex-1 px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="button"
                  onClick={addDirectImageUrl}
                  className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-ink text-xs font-semibold transition cursor-pointer"
                >
                  {t("adminComponents.shared.addUrl")}
                </button>
              </div>
            </div>

            {form.images.length > 0 && (
              <CoverPhotoGrid
                images={form.images}
                onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                gridClass="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2"
                altPrefix={t("adminComponents.hotelForm.altPrefix")}
              />
            )}
          </div>

          {/* Section 6.5: Booking Payment Configuration (Hotels) */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div>
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-brand-100 text-brand-700 text-xs flex items-center justify-center">₹</span>
                Booking Payment Configuration
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Control whether guests pay 100% upfront or pay an advance now and the remaining balance after checkout.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    hotelPaymentConfig: { ...prev.hotelPaymentConfig, mode: "full" },
                  }))
                }
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  form.hotelPaymentConfig?.mode !== "advance"
                    ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500"
                    : "border-line bg-white hover:border-brand-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Full Payment (100% Upfront)</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      form.hotelPaymentConfig?.mode !== "advance"
                        ? "border-brand-600 bg-brand-600"
                        : "border-gray-300"
                    }`}
                  >
                    {form.hotelPaymentConfig?.mode !== "advance" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Guest pays the full stay amount online while booking.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    hotelPaymentConfig: {
                      mode: "advance",
                      advanceType: prev.hotelPaymentConfig?.advanceType || "percentage",
                      advanceValue:
                        Number(prev.hotelPaymentConfig?.advanceValue || 0) > 0
                          ? prev.hotelPaymentConfig.advanceValue
                          : 30,
                    },
                  }))
                }
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  form.hotelPaymentConfig?.mode === "advance"
                    ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500"
                    : "border-line bg-white hover:border-brand-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Advance + Remaining at Checkout</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      form.hotelPaymentConfig?.mode === "advance"
                        ? "border-brand-600 bg-brand-600"
                        : "border-gray-300"
                    }`}
                  >
                    {form.hotelPaymentConfig?.mode === "advance" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Guest pays configured advance online; remaining is collected after stay via Online, Cash, or UPI.
                </p>
              </button>
            </div>

            {form.hotelPaymentConfig?.mode === "advance" && (
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Advance Type</label>
                    <select
                      value={form.hotelPaymentConfig?.advanceType || "percentage"}
                      onChange={(e) => {
                        const nextType = e.target.value === "fixed" ? "fixed" : "percentage";
                        setForm((prev) => ({
                          ...prev,
                          hotelPaymentConfig: {
                            ...prev.hotelPaymentConfig,
                            advanceType: nextType,
                            advanceValue: nextType === "fixed" ? 2000 : 30,
                          },
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    >
                      <option value="percentage">Percentage of Total (%)</option>
                      <option value="fixed">Fixed Booking Amount (₹)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {form.hotelPaymentConfig?.advanceType === "fixed"
                        ? "Fixed Advance Amount (₹)"
                        : "Advance Percentage (%)"}
                    </label>
                    <input
                      type="number"
                      min={form.hotelPaymentConfig?.advanceType === "fixed" ? 1 : 1}
                      max={form.hotelPaymentConfig?.advanceType === "fixed" ? undefined : 99}
                      value={form.hotelPaymentConfig?.advanceValue ?? ""}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setForm((prev) => ({
                          ...prev,
                          hotelPaymentConfig: {
                            ...prev.hotelPaymentConfig,
                            advanceValue: Number.isFinite(val) ? val : 0,
                          },
                        }));
                      }}
                      placeholder={form.hotelPaymentConfig?.advanceType === "fixed" ? "e.g. 2000" : "e.g. 30"}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>

                {(() => {
                  const sampleTotal = Number(form.price || 0) > 0 ? Number(form.price) : 5000;
                  const advType = form.hotelPaymentConfig?.advanceType;
                  const advVal = Number(form.hotelPaymentConfig?.advanceValue || 0);
                  const advPreview =
                    advType === "fixed"
                      ? Math.min(sampleTotal, Math.max(0, Math.round(advVal)))
                      : Math.min(sampleTotal, Math.max(0, Math.round((sampleTotal * advVal) / 100)));
                  const remPreview = Math.max(0, sampleTotal - advPreview);
                  return (
                    <div className="text-[11px] bg-white border border-amber-200/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-ink">
                      <span className="font-medium text-muted">
                        Example on ₹{sampleTotal.toLocaleString("en-IN")} stay:
                      </span>
                      <div className="flex flex-wrap items-center gap-3 font-semibold">
                        <span className="text-emerald-700">
                          Advance Online: ₹{advPreview.toLocaleString("en-IN")}
                        </span>
                        <span className="text-amber-700">
                          Due After Checkout: ₹{remPreview.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Section 7: Status Toggles */}
          <div className="pt-2 border-t border-line flex flex-wrap items-center gap-4 sm:gap-6">
            <label className="relative flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="active"
                checked={form.active}
                onChange={handleChange}
                className="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500 border-gray-300"
              />
              <span className="text-xs font-bold text-ink">{t("adminComponents.shared.activeListing")}</span>
            </label>

            <label className="relative flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="featured"
                checked={form.featured}
                onChange={handleChange}
                className="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500 border-gray-300"
              />
              <span className="text-xs font-bold text-ink">{t("adminComponents.hotelForm.featuredProperty")}</span>
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-line bg-surface/50 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-line hover:bg-gray-100 text-ink font-semibold text-sm transition text-center cursor-pointer"
          >
            {t("admin.common.cancel")}
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || uploadingImage}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm shadow-md shadow-brand-500/20 transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>{t("adminComponents.hotelForm.savingHotel")}</span>
              </>
            ) : isEdit ? (
              `${t("adminComponents.hotelForm.saveChangesBtn")} →`
            ) : (
              `+ ${t("adminComponents.hotelForm.createBtn")}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
