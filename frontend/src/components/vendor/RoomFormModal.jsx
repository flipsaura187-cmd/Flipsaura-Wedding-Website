"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";

const POPULAR_AMENITIES = [
  { id: "ac", name: "Air Conditioning (AC)", icon: "❄️" },
  { id: "wifi", name: "High-Speed Wi-Fi", icon: "📶" },
  { id: "tv", name: "Flat-screen / Smart TV", icon: "📺" },
  { id: "bathroom", name: "Attached Private Bathroom", icon: "🚿" },
  { id: "geyser", name: "Geyser / 24x7 Hot Water", icon: "♨️" },
  { id: "breakfast", name: "Complimentary Breakfast", icon: "☕" },
  { id: "room_service", name: "24x7 Room Service", icon: "🛎️" },
  { id: "housekeeping", name: "Daily Housekeeping", icon: "🧹" },
  { id: "kettle", name: "Electric Kettle & Tea Setup", icon: "🫖" },
  { id: "balcony", name: "Balcony / Scenic View", icon: "🌄" },
  { id: "fridge", name: "Mini Refrigerator", icon: "🧊" },
  { id: "work_desk", name: "Work Desk & Chair", icon: "💼" },
  { id: "toiletries", name: "Free Toiletries & Towels", icon: "🧼" },
  { id: "safe", name: "In-Room Electronic Safe", icon: "🔒" },
  { id: "wardrobe", name: "Wardrobe / Clothes Rack", icon: "👗" },
  { id: "bathtub", name: "Luxury Bathtub / Jacuzzi", icon: "🛁" },
];

const ROOM_TYPES = [
  "Deluxe Room",
  "Deluxe AC Room",
  "Super Deluxe Room",
  "Standard Room",
  "Standard AC Room",
  "Standard Non-AC Room",
  "Executive Room",
  "Suite Room",
  "Executive Suite",
  "Family Suite",
  "Resort Cottage",
  "Villa",
  "Honeymoon Suite",
  "Presidential Suite",
  "Villa / Cottage",
  "Dormitory / Shared",
];

const BED_TYPES = [
  "1 King Bed",
  "1 Queen Bed",
  "1 Double Bed",
  "2 Twin Beds",
  "2 Double Beds",
  "1 Single Bed",
  "1 King Bed + 1 Single Bed",
  "1 Double Bed or 2 Single Beds",
  "King Bed + Sofa Bed",
  "2 Queen Beds",
  "3 Single Beds",
  "Bunk Beds",
  "Custom / Extra Bed Available",
];

export default function RoomFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  hotelItems = [],
  preselectedHotelId = "",
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);

  const [form, setForm] = useState({
    hotel: "",
    name: "",
    roomType: "Deluxe Room",
    pricePerNight: "",
    availableRooms: 1,
    maxGuests: 2,
    bedType: "1 King Bed",
    numberOfBeds: 1,
    roomSize: "",
    cancellationPolicy: "Free Cancellation Till Check-in",
    facilities: ["Air Conditioning (AC)", "High-Speed Wi-Fi", "Attached Private Bathroom"],
    description: "",
    images: [],
    active: true,
  });

  const [isCustomRoomType, setIsCustomRoomType] = useState(false);
  const [customRoomTypeInput, setCustomRoomTypeInput] = useState("");
  const [customRoomTypeSelected, setCustomRoomTypeSelected] = useState("");
  const [isCustomBedType, setIsCustomBedType] = useState(false);
  const [customBedTypeInput, setCustomBedTypeInput] = useState("");
  const [customBedsList, setCustomBedsList] = useState([]);

  const [customAmenity, setCustomAmenity] = useState("");
  const [directImageUrl, setDirectImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [showBulkUrlBox, setShowBulkUrlBox] = useState(false);
  const [bulkUrlText, setBulkUrlText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Populate form on edit or open
  useEffect(() => {
    if (!isOpen) return;

    setError("");
    setSuccessMsg("");

    if (initialData) {
      const initRt = initialData.roomType || "Deluxe Room";
      const isCustomRt = Boolean(initRt && !ROOM_TYPES.includes(initRt));
      setIsCustomRoomType(isCustomRt);
      setCustomRoomTypeInput("");
      setCustomRoomTypeSelected(isCustomRt ? initRt : "");

      const initBt = initialData.bedType || "1 King Bed";
      const isCustomBt = Boolean(initBt && !BED_TYPES.includes(initBt));
      setIsCustomBedType(isCustomBt);
      setCustomBedTypeInput("");
      if (isCustomBt && initBt) {
        const splitBeds = initBt.split(" + ").map((s) => s.trim()).filter(Boolean);
        setCustomBedsList(splitBeds.length > 0 ? splitBeds : [initBt]);
      } else {
        setCustomBedsList([]);
      }

      setForm({
        hotel: initialData.hotel?._id || initialData.hotel || "",
        name: initialData.name || "",
        roomType: initRt,
        pricePerNight: initialData.pricePerNight !== undefined ? initialData.pricePerNight : "",
        availableRooms: initialData.availableRooms !== undefined ? initialData.availableRooms : 1,
        maxGuests: initialData.maxGuests !== undefined ? initialData.maxGuests : 2,
        bedType: initBt,
        numberOfBeds: initialData.numberOfBeds || 1,
        roomSize: initialData.roomSize || "",
        cancellationPolicy: initialData.cancellationPolicy || "Free Cancellation Till Check-in",
        facilities: Array.isArray(initialData.facilities) ? initialData.facilities : [],
        description: initialData.description || "",
        images: Array.isArray(initialData.images) ? initialData.images : [],
        active: initialData.active !== undefined ? initialData.active : true,
      });
    } else {
      setIsCustomRoomType(false);
      setCustomRoomTypeInput("");
      setCustomRoomTypeSelected("");
      setIsCustomBedType(false);
      setCustomBedTypeInput("");
      setCustomBedsList([]);

      // Auto-select clicked hotel, or fallback to first available hotel
      const defaultHotelId =
        preselectedHotelId ||
        (hotelItems.length === 1 ? hotelItems[0]._id : (hotelItems[0]?._id || ""));
      setForm({
        hotel: defaultHotelId,
        name: "",
        roomType: "Deluxe Room",
        pricePerNight: "",
        availableRooms: 1,
        maxGuests: 2,
        bedType: "1 King Bed",
        numberOfBeds: 1,
        roomSize: "",
        cancellationPolicy: "Free Cancellation Till Check-in",
        facilities: ["Air Conditioning (AC)", "High-Speed Wi-Fi", "Attached Private Bathroom"],
        description: "",
        images: [],
        active: true,
      });
    }
  }, [isOpen, initialData, hotelItems, preselectedHotelId]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleAmenity = (amenityName) => {
    setForm((prev) => {
      const exists = prev.facilities.includes(amenityName);
      return {
        ...prev,
        facilities: exists
          ? prev.facilities.filter((f) => f !== amenityName)
          : [...prev.facilities, amenityName],
      };
    });
  };

  const handleAddCustomRoomType = () => {
    const val = customRoomTypeInput.trim();
    if (!val) return;
    setCustomRoomTypeSelected(val);
    setForm((prev) => ({
      ...prev,
      roomType: val,
      name: !prev.name || prev.name === prev.roomType ? val : prev.name,
    }));
    setCustomRoomTypeInput("");
  };

  const handleRemoveCustomRoomType = () => {
    setCustomRoomTypeSelected("");
    setForm((prev) => ({
      ...prev,
      roomType: "",
    }));
  };

  const handleAddCustomBed = () => {
    const val = customBedTypeInput.trim();
    if (!val) return;
    if (!customBedsList.includes(val)) {
      const updated = [...customBedsList, val];
      setCustomBedsList(updated);
      setForm((prev) => ({ ...prev, bedType: updated.join(" + ") }));
    }
    setCustomBedTypeInput("");
  };

  const handleRemoveCustomBed = (indexToRemove) => {
    const updated = customBedsList.filter((_, idx) => idx !== indexToRemove);
    setCustomBedsList(updated);
    setForm((prev) => ({
      ...prev,
      bedType: updated.length > 0 ? updated.join(" + ") : "",
    }));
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

  const removeFacility = (amenityName) => {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.filter((f) => f !== amenityName),
    }));
  };

  // Image Upload handler for multiple files via backend directUpload
  const handleMultipleFilesUpload = async (e) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const validFiles = [];
    for (const f of fileList) {
      if (!f.type.startsWith("image/")) {
        setError(t("vendorComponents.roomFormModal.errors.notImageFile", { name: f.name }));
        return;
      }
      if (f.size > 12 * 1024 * 1024) {
        setError(t("vendorComponents.roomFormModal.errors.exceeds12mb", { name: f.name }));
        return;
      }
      validFiles.push(f);
    }

    setUploadingImage(true);
    setUploadProgress({ current: 0, total: validFiles.length });
    setError("");

    try {
      const uploadedUrls = [];
      for (let i = 0; i < validFiles.length; i++) {
        setUploadProgress({ current: i + 1, total: validFiles.length });
        const file = validFiles[i];
        const base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error(t("vendorComponents.roomFormModal.errors.readFileFailed", { name: file.name })));
          reader.readAsDataURL(file);
        });

        const { data } = await api.post("/api/upload/direct", {
          file: base64Data,
          folder: "flipsaura/rooms",
        });

        if (data?.ok && data?.data?.url) {
          uploadedUrls.push(data.data.url);
        } else {
          console.warn("Upload failed for file:", file.name, data?.error);
        }
      }

      if (uploadedUrls.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls],
        }));
        setSuccessMsg(t("vendorComponents.roomFormModal.feedback.uploadedPhotos", { count: uploadedUrls.length }));
        setTimeout(() => setSuccessMsg(""), 3500);
      }
    } catch (uploadErr) {
      console.error("Direct upload error:", uploadErr);
      setError(uploadErr.response?.data?.error || uploadErr.message || t("vendorComponents.roomFormModal.errors.uploadFailed"));
    } finally {
      setUploadingImage(false);
      setUploadProgress({ current: 0, total: 0 });
      e.target.value = "";
    }
  };

  const addDirectImageUrl = () => {
    const trimmed = directImageUrl.trim();
    if (!trimmed) return;

    const potentialUrls = trimmed
      .split(/[\s,]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith("http://") || u.startsWith("https://") || u.startsWith("/"));

    if (potentialUrls.length === 0) {
      setError(t("vendorComponents.roomFormModal.errors.invalidImageUrl"));
      return;
    }

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...potentialUrls],
    }));
    setDirectImageUrl("");
    setError("");
    setSuccessMsg(t("vendorComponents.roomFormModal.feedback.addedPhotoUrls", { count: potentialUrls.length }));
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  const handleAddBulkUrls = () => {
    if (!bulkUrlText.trim()) return;

    const urls = bulkUrlText
      .split(/[\r\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith("http://") || u.startsWith("https://") || u.startsWith("/"));

    if (urls.length === 0) {
      setError(t("vendorComponents.roomFormModal.errors.noValidBulkUrls"));
      return;
    }

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...urls],
    }));
    setBulkUrlText("");
    setShowBulkUrlBox(false);
    setError("");
    setSuccessMsg(t("vendorComponents.roomFormModal.feedback.addedBulkUrls", { count: urls.length }));
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  const makeCoverImage = (index) => {
    if (index === 0) return;
    setForm((prev) => {
      const copy = [...prev.images];
      const [chosen] = copy.splice(index, 1);
      return {
        ...prev,
        images: [chosen, ...copy],
      };
    });
  };

  const moveImage = (index, direction) => {
    setForm((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.images.length) return prev;
      const copy = [...prev.images];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return { ...prev, images: copy };
    });
  };

  const removeImage = (indexToRemove) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const clearAllImages = () => {
    if (!confirm(t("vendorComponents.roomFormModal.confirmClearImages"))) return;
    setForm((prev) => ({ ...prev, images: [] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    // Validation
    if (!form.hotel) {
      setError(t("vendorComponents.roomFormModal.errors.hotelRequired"));
      return;
    }
    if (!form.name.trim()) {
      setError(t("vendorComponents.roomFormModal.errors.nameRequired"));
      return;
    }
    if (form.pricePerNight === "" || Number(form.pricePerNight) < 0) {
      setError(t("vendorComponents.roomFormModal.errors.priceInvalid"));
      return;
    }
    if (Number(form.availableRooms) < 0) {
      setError(t("vendorComponents.roomFormModal.errors.availableNegative"));
      return;
    }
    if (Number(form.maxGuests) < 1) {
      setError(t("vendorComponents.roomFormModal.errors.maxGuestsMin"));
      return;
    }

    const finalRoomType = (isCustomRoomType ? (customRoomTypeSelected.trim() || customRoomTypeInput.trim()) : form.roomType.trim()) || "Deluxe Room";

    const allCustomBeds = [
      ...customBedsList,
      ...(customBedTypeInput.trim() && !customBedsList.includes(customBedTypeInput.trim()) ? [customBedTypeInput.trim()] : []),
    ];
    const finalBedType = (isCustomBedType ? (allCustomBeds.length > 0 ? allCustomBeds.join(" + ") : "") : form.bedType.trim()) || "1 King Bed";

    if (isCustomRoomType && !finalRoomType) {
      setError(t("vendorComponents.roomFormModal.errors.customRoomRequired"));
      return;
    }
    if (isCustomBedType && !finalBedType) {
      setError(t("vendorComponents.roomFormModal.errors.customBedRequired"));
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        hotel: form.hotel,
        name: form.name.trim(),
        roomType: finalRoomType,
        pricePerNight: Number(form.pricePerNight),
        availableRooms: Number(form.availableRooms),
        maxGuests: Number(form.maxGuests),
        bedType: finalBedType,
        numberOfBeds: Number(form.numberOfBeds),
        roomSize: form.roomSize.trim(),
        cancellationPolicy: form.cancellationPolicy.trim(),
        facilities: form.facilities,
        description: form.description.trim(),
        images: form.images,
        active: form.active,
      };

      let response;
      try {
        if (isEdit) {
          response = await api.put(`/api/rooms/${initialData._id}`, payload);
        } else {
          response = await api.post("/api/rooms", payload);
        }
      } catch (reqErr) {
        if (reqErr.response?.status === 404) {
          if (isEdit) {
            response = await api.put(`/api/vendor/rooms/${initialData._id}`, payload);
          } else {
            response = await api.post("/api/vendor/rooms", payload);
          }
        } else {
          throw reqErr;
        }
      }

      if (!response.data?.ok) {
        throw new Error(response.data?.error || t("vendorComponents.roomFormModal.errors.saveRoomFailed"));
      }

      const savedRoom = response.data.data.room;
      setSuccessMsg(isEdit ? t("vendorComponents.roomFormModal.feedback.updated") : t("vendorComponents.roomFormModal.feedback.added"));

      setTimeout(() => {
        if (onSaved) onSaved(savedRoom);
        onClose();
      }, 700);
    } catch (err) {
      console.error("Save room error:", err);
      setError(err.response?.data?.error || err.message || t("vendorComponents.roomFormModal.errors.saveDetailsFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-line flex flex-col max-h-[88vh] sm:max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4.5 border-b border-line bg-surface/50 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center text-base sm:text-xl shadow-2xs shrink-0">
              🛏️
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-base sm:text-2xl font-bold text-wine leading-tight truncate">
                {isEdit ? t("vendorComponents.roomFormModal.editTitle") : t("vendorComponents.roomFormModal.addTitle")}
              </h2>
              <p className="hidden sm:block text-xs text-muted">
                {isEdit
                  ? t("vendorComponents.roomFormModal.editSubtitle")
                  : t("vendorComponents.roomFormModal.addSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0 ml-2"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-6 flex-1">
          {/* Error & Success Messages */}
          {error && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>✅</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* Section 1: Hotel Selection & Basic Room Identity */}
          <div className="space-y-3 sm:space-y-4">
            <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("vendorComponents.roomFormModal.sections.identity")}
            </h3>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {/* Hotel Selector */}
              <div className={isCustomRoomType ? "col-span-2 sm:col-span-1" : ""}>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                  <span className="sm:hidden">{t("vendorComponents.roomFormModal.fields.hotelShort")} <span className="text-rose-500">*</span></span>
                  <span className="hidden sm:inline">{t("vendorComponents.roomFormModal.fields.assignToHotel")} <span className="text-rose-500">*</span></span>
                </label>
                <select
                  name="hotel"
                  value={form.hotel}
                  onChange={handleChange}
                  required
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">-- {t("vendorComponents.roomFormModal.placeholders.selectHotel")} --</option>
                  {hotelItems.map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.title} {h.city ? `(${h.city})` : ""}
                    </option>
                  ))}
                </select>
                {hotelItems.length === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    ⚠️ {t("vendorComponents.roomFormModal.noHotelsHint")}
                  </p>
                )}
              </div>

              {/* Room Type Preset & Custom */}
              <div className={isCustomRoomType ? "col-span-2 sm:col-span-1" : ""}>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="block text-[11px] sm:text-xs font-semibold text-ink truncate">
                    <span className="sm:hidden">{t("vendorComponents.roomFormModal.fields.categoryShort")} <span className="text-rose-500">*</span></span>
                    <span className="hidden sm:inline">{t("vendorComponents.roomFormModal.fields.roomCategoryLabel")} <span className="text-rose-500">*</span></span>
                  </label>
                  {!isCustomRoomType ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomRoomType(true);
                        if (!customRoomTypeSelected && form.roomType && !ROOM_TYPES.includes(form.roomType)) {
                          setCustomRoomTypeSelected(form.roomType);
                        }
                      }}
                      className="text-[10px] sm:text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer shrink-0"
                    >
                      <span className="sm:hidden">+ {t("vendorComponents.itemForm.hotelRooms.customBtn")}</span>
                      <span className="hidden sm:inline">+ {t("vendorComponents.roomFormModal.customCategoryBtn")}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomRoomType(false);
                        const fallbackType = ROOM_TYPES.includes(form.roomType) ? form.roomType : ROOM_TYPES[0];
                        setForm((prev) => ({
                          ...prev,
                          roomType: fallbackType,
                          name: !prev.name || prev.name === customRoomTypeSelected ? fallbackType : prev.name,
                        }));
                      }}
                      className="text-[10px] sm:text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer shrink-0"
                    >
                      ← {t("vendorComponents.itemForm.hotelRooms.presetsBtn")}
                    </button>
                  )}
                </div>

                {!isCustomRoomType ? (
                  <select
                    name="roomType"
                    value={form.roomType}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__custom__") {
                        setIsCustomRoomType(true);
                        const initialCustom = customRoomTypeInput || "";
                        setForm((prev) => ({
                          ...prev,
                          roomType: initialCustom,
                          name: !prev.name || prev.name === prev.roomType ? initialCustom : prev.name,
                        }));
                      } else {
                        setForm((prev) => ({
                          ...prev,
                          roomType: val,
                          name: !prev.name || prev.name === prev.roomType ? val : prev.name,
                        }));
                      }
                    }}
                    className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  >
                    <optgroup label={t("vendorComponents.roomFormModal.popularRoomCategoriesOpt")}>
                      {ROOM_TYPES.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t("vendorComponents.itemForm.hotelRooms.personalizedOpt")}>
                      <option value="__custom__">✨ + {t("vendorComponents.roomFormModal.addCustomRoomCategoryOpt")}</option>
                    </optgroup>
                  </select>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customRoomTypeInput}
                        onChange={(e) => setCustomRoomTypeInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomRoomType();
                          }
                        }}
                        placeholder={t("vendorComponents.roomFormModal.placeholders.customRoomCategory")}
                        autoFocus
                        className="flex-1 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border-2 border-brand-500 bg-white text-ink text-xs sm:text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-500 placeholder:font-normal placeholder:text-muted/60"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomRoomType}
                        className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs transition cursor-pointer flex items-center gap-1 shrink-0 active:scale-95"
                      >
                        + {t("vendorComponents.shared.add")}
                      </button>
                    </div>

                    {customRoomTypeSelected ? (
                      <div className="space-y-1.5 mt-1.5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand-50 border-2 border-brand-300 text-brand-900 font-bold text-xs shadow-xs">
                            <span>👑 {customRoomTypeSelected}</span>
                            <button
                              type="button"
                              onClick={handleRemoveCustomRoomType}
                              className="w-5 h-5 rounded-full bg-rose-100 hover:bg-rose-600 hover:text-white text-rose-700 flex items-center justify-center font-black text-xs cursor-pointer transition ml-1"
                              title={t("vendorComponents.itemForm.hotelRooms.removeCategoryTitle")}
                            >
                              ✕
                            </button>
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-700 font-medium">
                          ✓ {t("vendorComponents.roomFormModal.categoryAddedHint")}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted">
                        {t("vendorComponents.roomFormModal.typeAndAddCategoryHint")}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Room Name / Title */}
              <div className="col-span-2">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.roomDisplayName")} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder={t("vendorComponents.roomFormModal.placeholders.roomDisplayName")}
                  required
                  className="w-full px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
                <p className="hidden sm:block text-[11px] text-muted mt-1">
                  {t("vendorComponents.roomFormModal.displayNameHint")}
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Pricing, Availability & Capacity */}
          <div className="space-y-3 sm:space-y-4 pt-2 border-t border-line">
            <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("vendorComponents.roomFormModal.sections.tariffCapacity")}
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
              {/* Price per night */}
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.priceNight")} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-xs sm:text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    name="pricePerNight"
                    value={form.pricePerNight}
                    onChange={handleChange}
                    placeholder="2500"
                    min="0"
                    step="1"
                    required
                    className="w-full pl-7 sm:pl-8 pr-2.5 sm:pr-3.5 py-2 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              {/* Rooms available */}
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.totalRooms")} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  name="availableRooms"
                  value={form.availableRooms}
                  onChange={handleChange}
                  min="0"
                  placeholder="5"
                  required
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {/* Max guests */}
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.maxGuests")} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  name="maxGuests"
                  value={form.maxGuests}
                  onChange={handleChange}
                  min="1"
                  max="20"
                  placeholder="2"
                  required
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {/* Number of beds */}
              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.numBeds")}
                </label>
                <input
                  type="number"
                  name="numberOfBeds"
                  value={form.numberOfBeds}
                  onChange={handleChange}
                  min="1"
                  max="10"
                  placeholder="1"
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {/* Bed Type */}
              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-ink">
                    {t("vendorComponents.itemForm.hotelRooms.bedConfigLabel")}
                  </label>
                  {!isCustomBedType ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomBedType(true);
                        if (customBedsList.length === 0 && form.bedType && !BED_TYPES.includes(form.bedType)) {
                          const splitBeds = form.bedType.split(" + ").map((s) => s.trim()).filter(Boolean);
                          setCustomBedsList(splitBeds.length > 0 ? splitBeds : [form.bedType]);
                        }
                      }}
                      className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                    >
                      + {t("vendorComponents.roomFormModal.customBedConfigBtn")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomBedType(false);
                        const fallbackBed = BED_TYPES.includes(form.bedType) ? form.bedType : BED_TYPES[0];
                        setForm((prev) => ({ ...prev, bedType: fallbackBed }));
                      }}
                      className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                    >
                      ← {t("vendorComponents.roomFormModal.choosePresetsBtn")}
                    </button>
                  )}
                </div>

                {!isCustomBedType ? (
                  <select
                    name="bedType"
                    value={form.bedType}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__custom__") {
                        setIsCustomBedType(true);
                        const initialCustom = customBedTypeInput || "";
                        setForm((prev) => ({ ...prev, bedType: initialCustom }));
                      } else {
                        setForm((prev) => ({ ...prev, bedType: val }));
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  >
                    <optgroup label={t("vendorComponents.itemForm.hotelRooms.standardBedOpt")}>
                      {BED_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t("vendorComponents.itemForm.hotelRooms.personalizedOpt")}>
                      <option value="__custom__">✨ + {t("vendorComponents.itemForm.hotelRooms.addCustomBedConfig")}</option>
                    </optgroup>
                  </select>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customBedTypeInput}
                        onChange={(e) => setCustomBedTypeInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomBed();
                          }
                        }}
                        placeholder={t("vendorComponents.roomFormModal.placeholders.customBed")}
                        autoFocus
                        className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-brand-500 bg-white text-ink text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-500 placeholder:font-normal placeholder:text-muted/60"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomBed}
                        className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs transition cursor-pointer flex items-center gap-1 shrink-0 active:scale-95"
                      >
                        + {t("vendorComponents.shared.add")}
                      </button>
                    </div>

                    {customBedsList.length > 0 ? (
                      <div className="space-y-1.5 mt-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {customBedsList.map((bed, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand-50 border-2 border-brand-300 text-brand-900 font-bold text-xs shadow-xs animate-in fade-in"
                            >
                              <span>🛏️ {bed}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomBed(idx)}
                                className="w-5 h-5 rounded-full bg-rose-100 hover:bg-rose-600 hover:text-white text-rose-700 flex items-center justify-center font-black text-xs cursor-pointer transition ml-1"
                                title={t("vendorComponents.roomFormModal.removeThisBed")}
                              >
                                ✕
                              </button>
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-emerald-700 font-medium">
                          ✓ {t("vendorComponents.roomFormModal.bedAddedHint")}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted">
                        {t("vendorComponents.roomFormModal.typeBedHint")}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Room Size */}
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.roomSize")}
                </label>
                <input
                  type="text"
                  name="roomSize"
                  value={form.roomSize}
                  onChange={handleChange}
                  placeholder={t("vendorComponents.roomFormModal.placeholders.roomSize")}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {/* Cancellation Policy */}
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("vendorComponents.roomFormModal.fields.cancellationPolicy")}
                </label>
                <input
                  type="text"
                  name="cancellationPolicy"
                  value={form.cancellationPolicy}
                  onChange={handleChange}
                  placeholder={t("vendorComponents.roomFormModal.placeholders.cancellation")}
                  className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-line bg-white text-ink text-xs sm:text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
                <div className="flex flex-wrap gap-1 sm:gap-1.5 mt-1.5">
                  {[
                    "Free Cancellation Till Check-in",
                    "Free Cancellation (Up to 24 hrs)",
                    "Non-Refundable (Best Rate)",
                    "50% Refund Till 48 hrs",
                  ].map((policy) => (
                    <button
                      key={policy}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, cancellationPolicy: policy }))}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition cursor-pointer ${
                        form.cancellationPolicy === policy
                          ? "bg-brand-100 border-brand-400 text-brand-800 font-bold"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {policy}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="col-span-2 flex items-center pt-1 sm:pt-2">
                <label className="relative flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="active"
                    checked={form.active}
                    onChange={handleChange}
                    className="w-5 h-5 rounded-md text-brand-600 focus:ring-brand-500 border-gray-300"
                  />
                  <div>
                    <span className="text-xs font-bold text-ink block">
                      {t("vendorComponents.roomFormModal.activeVisibleTitle")}
                    </span>
                    <span className="text-[11px] text-muted">
                      {t("vendorComponents.roomFormModal.activeVisibleDesc")}
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Section 3: Facilities & Amenities */}
          <div className="space-y-4 pt-2 border-t border-line">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-600" />
                {t("vendorComponents.roomFormModal.sections.facilities")}
              </h3>
              <span className="text-xs text-brand-700 font-semibold">
                {t("vendorComponents.roomFormModal.selectedCount", { count: form.facilities.length })}
              </span>
            </div>

            {/* Quick Toggle Checkbox Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {POPULAR_AMENITIES.map((am) => {
                const isSelected = form.facilities.includes(am.name);
                return (
                  <button
                    key={am.id}
                    type="button"
                    onClick={() => toggleAmenity(am.name)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-medium transition flex items-center gap-2 cursor-pointer ${
                      isSelected
                        ? "bg-brand-50/80 border-brand-500 text-brand-900 font-bold shadow-2xs"
                        : "bg-white border-line text-ink/80 hover:bg-gray-50"
                    }`}
                  >
                    <span className="text-sm shrink-0">{am.icon}</span>
                    <span className="truncate">{am.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Amenity input */}
            <div className="pt-2 flex gap-2">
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
                placeholder={t("vendorComponents.roomFormModal.placeholders.customFacility")}
                className="flex-1 px-3.5 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="button"
                onClick={addCustomAmenity}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-ink text-xs font-semibold transition"
              >
                + {t("vendorComponents.shared.add")}
              </button>
            </div>

            {/* Currently selected amenities chips */}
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
                      onClick={() => removeFacility(fac)}
                      className="text-gray-400 hover:text-rose-600 transition ml-0.5 cursor-pointer"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Section 4: Room Description */}
          <div className="space-y-2 pt-2 border-t border-line">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              {t("vendorComponents.roomFormModal.sections.description")}
            </h3>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              placeholder={t("vendorComponents.roomFormModal.placeholders.description")}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-ink text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500 leading-relaxed"
            />
          </div>

          {/* Section 5: Room Images Upload (Multiple Photos) */}
          <div className="space-y-4 pt-2 border-t border-line">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-600" />
                  {t("vendorComponents.roomFormModal.sections.photosGallery")}
                </h3>
                <p className="text-[11px] text-muted mt-0.5">
                  {t("vendorComponents.roomFormModal.photosHint")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                  {t("admin.hotels.photosCount", { count: form.images.length })}
                </span>
                {form.images.length > 1 && (
                  <button
                    type="button"
                    onClick={clearAllImages}
                    className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                  >
                    {t("vendorComponents.roomFormModal.clearAll")}
                  </button>
                )}
              </div>
            </div>

            {/* Upload & Direct URL Controls */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2.5">
                {/* 1. Multiple Files Device Upload */}
                <label className="flex-1 cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleMultipleFilesUpload}
                    disabled={uploadingImage}
                    className="hidden"
                  />
                  <div className="h-11 px-4 rounded-xl border-2 border-dashed border-brand-300 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs font-bold flex items-center justify-center gap-2 transition shadow-2xs">
                    {uploadingImage ? (
                      <>
                        <div className="w-4 h-4 border-2 border-brand-300 border-t-brand-700 rounded-full animate-spin" />
                        <span>
                          {t("vendorComponents.roomFormModal.uploadingProgress", { current: uploadProgress.current, total: uploadProgress.total })}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-base">📸</span>
                        <span>{t("vendorComponents.roomFormModal.uploadMultipleBtn")}</span>
                      </>
                    )}
                  </div>
                </label>

                {/* 2. Direct Single URL */}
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
                    placeholder={t("vendorComponents.roomFormModal.placeholders.imageUrl")}
                    className="flex-1 px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  />
                  <button
                    type="button"
                    onClick={addDirectImageUrl}
                    className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-ink text-xs font-semibold transition shrink-0 cursor-pointer"
                  >
                    + {t("vendorComponents.shared.add")}
                  </button>
                </div>

                {/* 3. Bulk URLs Toggle */}
                <button
                  type="button"
                  onClick={() => setShowBulkUrlBox(!showBulkUrlBox)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    showBulkUrlBox
                      ? "bg-brand-600 text-white border-brand-600"
                      : "bg-white hover:bg-gray-50 text-ink border-line"
                  }`}
                >
                  <span>📋</span>
                  <span>{t("vendorComponents.roomFormModal.bulkUrlsBtn")}</span>
                </button>
              </div>

              {/* Bulk URLs Textarea */}
              {showBulkUrlBox && (
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900">
                      📋 {t("vendorComponents.roomFormModal.bulkUrlsHeading")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBulkUrlBox(false)}
                      className="text-xs text-amber-700 hover:text-amber-900"
                    >
                      ✕ {t("admin.users.modal.closeBtn")}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={bulkUrlText}
                    onChange={(e) => setBulkUrlText(e.target.value)}
                    placeholder="https://example.com/room-photo-1.jpg&#10;https://example.com/room-photo-2.jpg&#10;https://example.com/room-bathroom.jpg"
                    className="w-full p-2.5 rounded-xl border border-amber-200 bg-white text-xs font-mono text-ink placeholder:text-muted focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddBulkUrls}
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                    >
                      {t("vendorComponents.roomFormModal.addAllUrlsBtn")}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Image Preview Grid with Reorder & Cover Selection */}
            {form.images.length > 0 ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>💡 {t("vendorComponents.coverPhotoGrid.tipText")}</span>
                  <span>{t("vendorComponents.roomFormModal.reorderArrows")}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {form.images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className={`relative aspect-[4/3] rounded-2xl overflow-hidden border-2 bg-gray-50 group shadow-2xs transition-all ${
                        idx === 0
                          ? "border-brand-500 ring-2 ring-brand-200"
                          : "border-line hover:border-brand-300"
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={t("vendorComponents.itemForm.hotelRooms.roomPhotoAlt", { num: idx + 1 })}
                        className="w-full h-full object-cover"
                      />

                      {/* Cover Badge or Photo Number */}
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                        {idx === 0 ? (
                          <span className="bg-brand-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                            ★ {t("vendorComponents.coverPhotoGrid.coverPhotoBadge")}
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
                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-1.5 flex items-center justify-between gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="flex items-center gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => moveImage(idx, -1)}
                              className="w-5 h-5 rounded bg-white/20 hover:bg-white/40 text-white flex items-center justify-center text-[10px] font-bold transition cursor-pointer"
                              title={t("vendorComponents.coverPhotoGrid.moveLeft")}
                            >
                              ←
                            </button>
                          )}
                          {idx < form.images.length - 1 && (
                            <button
                              type="button"
                              onClick={() => moveImage(idx, 1)}
                              className="w-5 h-5 rounded bg-white/20 hover:bg-white/40 text-white flex items-center justify-center text-[10px] font-bold transition cursor-pointer"
                              title={t("vendorComponents.coverPhotoGrid.moveRight")}
                            >
                              →
                            </button>
                          )}
                        </div>

                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => makeCoverImage(idx)}
                            className="text-[10px] text-white hover:text-amber-300 font-bold bg-white/20 hover:bg-white/30 px-1.5 py-0.5 rounded transition cursor-pointer"
                            title={t("vendorComponents.coverPhotoGrid.setPrimaryCover")}
                          >
                            ★ {t("vendorComponents.coverImageField.coverBadge")}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-gray-200 text-center bg-gray-50/50">
                <p className="text-xs text-muted">
                  {t("vendorComponents.roomFormModal.noPhotosYet")}
                </p>
              </div>
            )}
          </div>
        </form>

        {/* Footer Buttons */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-line bg-surface/50 flex items-center justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 sm:flex-initial px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl border border-line hover:bg-gray-100 text-ink font-semibold text-xs sm:text-sm transition"
          >
            {t("admin.common.cancel")}
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || uploadingImage}
            className="flex-[1.5] sm:flex-initial px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-500/20 transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>{t("vendorComponents.roomFormModal.savingRoom")}</span>
              </>
            ) : isEdit ? (
              `${t("vendorComponents.roomFormModal.saveRoomBtn")} →`
            ) : (
              `+ ${t("vendorComponents.roomFormModal.createRoomBtn")}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
