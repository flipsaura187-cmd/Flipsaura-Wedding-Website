"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "@/compat/navigation";
import Image from "@/compat/Image";
import api from "@/api/axios";
import axios from "axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";

export const POPULAR_ROOM_FACILITIES = [
  "Air Conditioning (AC)",
  "High-Speed Wi-Fi",
  "Attached Private Bathroom",
  "Geyser / 24x7 Hot Water",
  "Flat-screen / Smart TV",
  "Free Breakfast",
  "Room Service",
  "Electric Kettle / Tea Maker",
  "Balcony / City View",
  "Daily Housekeeping",
  "Mini Bar / Refrigerator",
  "Wardrobe / Closet",
];

export const ROOM_TYPES = [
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

export const BED_TYPES = [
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

export default function ItemForm({ onSaved, initialData = null, categories, initialLocation = null }) {
  const { t } = useTranslation("dashboard");
  const router = useRouter();
  const isEdit = !!initialData?._id;
  const [form, setForm] = useState({
    title: "",
    slug: "",
    category: "",
    about: "",
    description: "",
    specifications: [{ key: "", value: "" }],
    facilities: [],
    images: [""],
    price: "",
    city: "",
    contactPhone: "",
    contactEmail: "",
    capacity: "",
    active: true,
    featured: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  // Hotel Rooms state for when category is "hotels"
  const [rooms, setRooms] = useState([]);
  const [uploadingRoomIdx, setUploadingRoomIdx] = useState(null);
  const [customAmenityInputs, setCustomAmenityInputs] = useState({});
  const [roomUrlInputs, setRoomUrlInputs] = useState({});

  const selectedCategory = categories?.find(
    (c) => String(c?._id || c?.id) === String(form.category)
  );
  const isHotelCategory = Boolean(
    selectedCategory?.slug === "hotels" ||
    (selectedCategory?.name || "").toLowerCase().includes("hotel")
  );

  // Auto-initialize 1 room when category is Hotels and rooms is empty
  useEffect(() => {
    if (isHotelCategory && rooms.length === 0 && !initialData?._id) {
      setRooms([
        {
          name: form.title ? `${form.title} - Deluxe AC Room` : "Deluxe AC Room",
          roomType: "Deluxe Room",
          pricePerNight: form.price ? Number(form.price) : 2500,
          availableRooms: 5,
          maxGuests: 2,
          bedType: "1 King Bed",
          numberOfBeds: 1,
          facilities: [
            "Air Conditioning (AC)",
            "High-Speed Wi-Fi",
            "Attached Private Bathroom",
            "Geyser / 24x7 Hot Water",
            "Flat-screen / Smart TV",
          ],
          description: "",
          images: form.images?.filter((u) => u && u.trim()) || [],
          active: true,
        },
      ]);
    }
  }, [isHotelCategory, form.title]);

  // Load existing rooms when editing an item
  useEffect(() => {
    if (initialData?._id) {
      const catId = initialData.category?._id || initialData.category;
      const cat = categories?.find((c) => String(c._id) === String(catId));
      if (cat?.slug === "hotels" || (cat?.name || "").toLowerCase().includes("hotel")) {
        api.get(`/api/rooms?hotelId=${initialData._id}`)
          .then((res) => {
            if (res.data?.ok && res.data.data?.rooms?.length > 0) {
              setRooms(res.data.data.rooms);
            }
          })
          .catch(() => {});
      }
    }
  }, [initialData, categories]);

  const addRoom = () => {
    setRooms((prev) => [
      ...prev,
      {
        name: `Room Type ${prev.length + 1}`,
        roomType: "Deluxe Room",
        pricePerNight: form.price ? Number(form.price) : 2500,
        availableRooms: 5,
        maxGuests: 2,
        bedType: "1 King Bed",
        numberOfBeds: 1,
        facilities: [
          "Air Conditioning (AC)",
          "High-Speed Wi-Fi",
          "Attached Private Bathroom",
        ],
        description: "",
        images: [],
        active: true,
      },
    ]);
  };

  const removeRoom = (idx) => {
    setRooms((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateRoom = (idx, field, value) => {
    setRooms((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const toggleRoomFacility = (idx, facName) => {
    setRooms((prev) => {
      const copy = [...prev];
      const curFacilities = copy[idx].facilities || [];
      const exists = curFacilities.includes(facName);
      copy[idx] = {
        ...copy[idx],
        facilities: exists
          ? curFacilities.filter((f) => f !== facName)
          : [...curFacilities, facName],
      };
      return copy;
    });
  };

  const addRoomCustomAmenity = (idx) => {
    const customText = (customAmenityInputs[idx] || "").trim();
    if (!customText) return;
    setRooms((prev) => {
      const copy = [...prev];
      const curFacilities = copy[idx].facilities || [];
      if (!curFacilities.includes(customText)) {
        copy[idx] = {
          ...copy[idx],
          facilities: [...curFacilities, customText],
        };
      }
      return copy;
    });
    setCustomAmenityInputs((prev) => ({ ...prev, [idx]: "" }));
  };

  const handleRoomImageUpload = async (idx, file) => {
    if (!file) return;
    setUploadingRoomIdx(idx);
    try {
      const url = await uploadFile(file, "flipsaura/rooms");
      if (!url) throw new Error(t("vendorComponents.coverImageField.uploadFailed"));

      setRooms((prev) => {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          images: [...(copy[idx].images || []), url],
        };
        return copy;
      });
    } catch (err) {
      console.error(err);
      setError(err.message || t("vendorComponents.itemForm.errors.uploadRoomFailed"));
    } finally {
      setUploadingRoomIdx(null);
    }
  };

  const addRoomImageUrl = (idx) => {
    const url = (roomUrlInputs[idx] || "").trim();
    if (!url) return;
    setRooms((prev) => {
      const copy = [...prev];
      copy[idx] = {
        ...copy[idx],
        images: [...(copy[idx].images || []), url],
      };
      return copy;
    });
    setRoomUrlInputs((prev) => ({ ...prev, [idx]: "" }));
  };

  const removeRoomImage = (roomIdx, imgIdx) => {
    setRooms((prev) => {
      const copy = [...prev];
      copy[roomIdx] = {
        ...copy[roomIdx],
        images: (copy[roomIdx].images || []).filter((_, i) => i !== imgIdx),
      };
      return copy;
    });
  };

  useEffect(() => {
    if (initialData) {
      setForm({
        title: initialData.title || "",
        slug: initialData.slug || "",
        category: initialData.category?._id || initialData.category || "",
        about: initialData.about || "",
        description: initialData.description || "",
        specifications: initialData.specifications?.length
          ? initialData.specifications
          : [{ key: "", value: "" }],
        facilities: initialData.facilities?.length ? initialData.facilities : [],
        images: initialData.images?.length ? initialData.images : [""],
        price: initialData.price || "",
        city: initialData.city || "",
        contactPhone: initialData.contactPhone || "",
        contactEmail: initialData.contactEmail || "",
        capacity: initialData.capacity || "",
        active: initialData.active !== undefined ? initialData.active : true,
        featured: initialData.featured || false,
      });
    } else if (initialLocation) {
      setForm((prev) => ({
        ...prev,
        city: initialLocation.city || prev.city || "",
      }));
    }
  }, [initialData, initialLocation]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSpecChange = (idx, field, value) => {
    const updated = [...form.specifications];
    updated[idx][field] = value;
    setForm((prev) => ({ ...prev, specifications: updated }));
  };

  const addSpec = () =>
    setForm((prev) => ({ ...prev, specifications: [...prev.specifications, { key: "", value: "" }] }));

  const removeSpec = (idx) =>
    setForm((prev) => ({ ...prev, specifications: prev.specifications.filter((_, i) => i !== idx) }));

  const uploadImage = async (file) => {
    setUploading(true);
    try {
      const url = await uploadFile(file, "flipsaura/items");
      if (!url) throw new Error(t("vendorComponents.coverImageField.uploadFailed"));

      const newImages = [...form.images];
      const lastIndex = newImages.length - 1;
      if (newImages[lastIndex] === "") {
        newImages[lastIndex] = url;
        newImages.push("");
      } else {
        newImages.push(url, "");
      }
      setForm((prev) => ({ ...prev, images: newImages.filter((u) => u !== "") }));
    } catch (err) {
      setError(err.message || t("vendorComponents.itemForm.errors.uploadImageFailed"));
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) uploadImage(file);
    e.target.value = "";
  };

  const handleImageChange = (idx, value) => {
    const updated = [...form.images];
    updated[idx] = value;
    setForm((prev) => ({ ...prev, images: updated }));
  };

  const addImage = () => setForm((prev) => ({ ...prev, images: [...prev.images, ""] }));

  const removeImage = (idx) =>
    setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const payload = {
      ...form,
      price: Number(form.price),
      capacity: form.capacity ? Number(form.capacity) : undefined,
      specifications: form.specifications.filter((s) => s.key && s.value),
      facilities: (form.facilities || []).filter((f) => f && f.name?.trim()),
      images: form.images.filter((url) => url.trim()),
      rooms: isHotelCategory
        ? rooms.filter((r) => r && r.name && r.name.trim())
        : undefined,
    };

    try {
      const url = isEdit ? `/api/items/${initialData._id}` : "/api/items";
      const method = isEdit ? "PUT" : "POST";
      const { data } =
        method === "PUT" ? await api.put(url, payload) : await api.post(url, payload);
      if (!data.ok) throw new Error(data.error || t("admin.categories.errors.generic"));
      if (onSaved) onSaved(data.data.item);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm text-ink placeholder:text-muted/60 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500";
  const labelClass = "block text-xs font-semibold text-ink/80 mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="border-b border-brand-100 pb-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink">
          {isEdit ? t("vendorComponents.itemForm.editTitle") : t("vendorComponents.itemForm.createTitle")}
        </h2>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.titleLabel")}</label>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.slugLabel")}</label>
          <input
            name="slug"
            value={form.slug}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.categoryLabel")}</label>
          <select
            name="category"
            value={form.category}
            onChange={handleChange}
            required
            className={inputClass}
          >
            <option value="">{t("vendorComponents.itemForm.placeholders.selectCategory")}</option>
            {categories?.map((item, index) => (
              <option key={index} value={item?._id}>
                {item?.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.priceLabel")}</label>
          <input
            name="price"
            type="number"
            value={form.price}
            onChange={handleChange}
            required
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.hotelLocationModal.cityLabel")}</label>
          <input
            name="city"
            value={form.city}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.contactPhoneLabel")}</label>
          <input
            name="contactPhone"
            value={form.contactPhone}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.contactEmailLabel")}</label>
          <input
            name="contactEmail"
            type="email"
            value={form.contactEmail}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.capacityLabel")}</label>
          <input
            name="capacity"
            type="number"
            value={form.capacity}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div className="flex items-center gap-6 pt-2">
          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-ink">
            <input
              name="active"
              type="checkbox"
              checked={form.active}
              onChange={handleChange}
              className="w-4 h-4 accent-brand-600 rounded cursor-pointer"
            />
            {t("admin.common.active")}
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-ink">
            <input
              name="featured"
              type="checkbox"
              checked={form.featured}
              onChange={handleChange}
              className="w-4 h-4 accent-brand-600 rounded cursor-pointer"
            />
            {t("admin.common.featured")}
          </label>
        </div>
      </div>

      <CoverImageField
        images={form.images}
        onChange={(nextImgs) => {
          const blanks = form.images.filter((u) => !u || !u.trim());
          setForm((prev) => ({
            ...prev,
            images: nextImgs.length > 0 ? [...nextImgs, ...blanks] : blanks.length > 0 ? blanks : [""],
          }));
        }}
        uploadFolder="flipsaura/items"
        label={t("vendorComponents.itemForm.coverField.label")}
        subtitle={t("vendorComponents.itemForm.coverField.subtitle")}
      />

      <div>
        <label className={labelClass}>{t("vendorComponents.itemForm.fields.aboutLabel")}</label>
        <textarea
          name="about"
          rows="2"
          value={form.about}
          onChange={handleChange}
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass}>{t("vendorComponents.homeSetupServiceForm.fields.fullDescLabel")}</label>
        <textarea
          name="description"
          rows="4"
          value={form.description}
          onChange={handleChange}
          className={inputClass}
        />
      </div>


      {/* Facilities & Amenities */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className={labelClass}>{t("vendorComponents.itemForm.fields.amenitiesLabel")}</label>
          <span className="text-[11px] text-muted">
            {t("vendorComponents.itemForm.amenitiesInheritHint")}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(form.facilities || []).map((fac, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-50 border border-brand-200 text-xs font-semibold text-brand-700"
            >
              <span>✓ {fac.name}</span>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    facilities: prev.facilities.filter((_, i) => i !== idx),
                  }))
                }
                className="text-rose-500 hover:text-rose-700 ml-1 text-xs cursor-pointer"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            id="newItemFacilityInput"
            placeholder={t("vendorComponents.itemForm.placeholders.addSpecificAmenity")}
            className={inputClass}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const val = e.currentTarget.value.trim();
                if (val) {
                  setForm((prev) => ({
                    ...prev,
                    facilities: [
                      ...(prev.facilities || []),
                      { name: val, group: "Popular Amenities", highlight: false },
                    ],
                  }));
                  e.currentTarget.value = "";
                }
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById("newItemFacilityInput");
              if (el && el.value.trim()) {
                setForm((prev) => ({
                  ...prev,
                  facilities: [
                    ...(prev.facilities || []),
                    { name: el.value.trim(), group: "Popular Amenities", highlight: false },
                  ],
                }));
                el.value = "";
              }
            }}
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold shrink-0 hover:bg-brand-700 transition cursor-pointer"
          >
            + {t("vendorComponents.shared.add")}
          </button>
        </div>
      </div>

      {/* Hotel Rooms Section - ONLY when category is Hotels */}
      {isHotelCategory && (
        <div className="space-y-4 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-purple-50/50 via-white to-brand-50/30 border-2 border-purple-200/80 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-purple-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🏨</span>
                <h3 className="font-serif text-lg font-bold text-wine">
                  {t("vendorComponents.itemForm.hotelRooms.title")}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800">
                  {t("vendorComponents.itemForm.hotelRooms.roomTypesCount", { count: rooms.length })}
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                {t("vendorComponents.itemForm.hotelRooms.desc")}
              </p>
            </div>
            <button
              type="button"
              onClick={addRoom}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition cursor-pointer self-start sm:self-auto"
            >
              <span>+</span>
              <span>{t("vendorComponents.itemForm.hotelRooms.addAnotherRoom")}</span>
            </button>
          </div>

          {rooms.length === 0 ? (
            <div className="p-6 text-center border-2 border-dashed border-purple-200 rounded-xl bg-white/60">
              <p className="text-sm text-muted mb-3">{t("vendorComponents.itemForm.hotelRooms.empty")}</p>
              <button
                type="button"
                onClick={addRoom}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition"
              >
                + {t("vendorComponents.itemForm.hotelRooms.addFirstRoom")}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {rooms.map((room, rIdx) => (
                <div
                  key={rIdx}
                  className="p-4 sm:p-5 rounded-xl bg-white border border-purple-100 shadow-xs space-y-4"
                >
                  {/* Room Card Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center">
                        {rIdx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-ink">
                        {room.name || t("vendorComponents.itemForm.hotelRooms.roomTypeN", { num: rIdx + 1 })}
                      </h4>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-semibold border border-purple-200">
                        {room.roomType || "Deluxe Room"}
                      </span>
                      <span className="text-xs font-bold text-wine">
                        ₹{room.pricePerNight ? Number(room.pricePerNight).toLocaleString("en-IN") : 0} {t("admin.hotels.perNight")}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={room.active !== false}
                          onChange={(e) => updateRoom(rIdx, "active", e.target.checked)}
                          className="w-3.5 h-3.5 accent-brand-600 rounded cursor-pointer"
                        />
                        {t("admin.common.active")}
                      </label>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRoom(rIdx)}
                          className="text-rose-500 hover:text-rose-700 text-xs font-bold px-2 py-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                        >
                          ✕ {t("vendorComponents.coverImageField.remove")}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Room Fields Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    <div>
                      <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.roomNameLabel")}</label>
                      <input
                        type="text"
                        placeholder={t("vendorComponents.itemForm.hotelRooms.roomNamePlaceholder")}
                        value={room.name || ""}
                        onChange={(e) => updateRoom(rIdx, "name", e.target.value)}
                        className={inputClass}
                        required
                      />
                    </div>

                    {/* Room Type */}
                    <div>
                      {(() => {
                        const isCustomRt = Boolean(room.isCustomRoomType || (room.roomType && !ROOM_TYPES.includes(room.roomType)));
                        return (
                          <>
                            <div className="flex items-center justify-between mb-1">
                              <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.roomTypeLabel")}</label>
                              {!isCustomRt ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateRoom(rIdx, "isCustomRoomType", true);
                                    if (!room.roomType || ROOM_TYPES.includes(room.roomType)) {
                                      updateRoom(rIdx, "roomType", "");
                                    }
                                  }}
                                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                                >
                                  + {t("vendorComponents.itemForm.hotelRooms.customBtn")}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateRoom(rIdx, "isCustomRoomType", false);
                                    const fallback = ROOM_TYPES.includes(room.roomType) ? room.roomType : ROOM_TYPES[0];
                                    updateRoom(rIdx, "roomType", fallback);
                                  }}
                                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                                >
                                  ← {t("vendorComponents.itemForm.hotelRooms.presetsBtn")}
                                </button>
                              )}
                            </div>

                            {!isCustomRt ? (
                              <select
                                value={room.roomType || "Deluxe Room"}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === "__custom__") {
                                    updateRoom(rIdx, "isCustomRoomType", true);
                                    updateRoom(rIdx, "roomType", "");
                                  } else {
                                    updateRoom(rIdx, "roomType", val);
                                  }
                                }}
                                className={inputClass}
                              >
                                <optgroup label={t("vendorComponents.itemForm.hotelRooms.popularCategoriesOpt")}>
                                  {ROOM_TYPES.map((rt) => (
                                    <option key={rt} value={rt}>
                                      {rt}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label={t("vendorComponents.itemForm.hotelRooms.personalizedOpt")}>
                                  <option value="__custom__">✨ + {t("vendorComponents.itemForm.hotelRooms.addCustomRoomType")}</option>
                                </optgroup>
                              </select>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    placeholder={t("vendorComponents.itemForm.hotelRooms.customRoomPlaceholder")}
                                    value={room.roomType || ""}
                                    onChange={(e) => updateRoom(rIdx, "roomType", e.target.value)}
                                    className={`${inputClass} border-brand-500 bg-white font-semibold flex-1`}
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (room.roomType?.trim()) {
                                        updateRoom(rIdx, "roomType", room.roomType.trim());
                                      }
                                    }}
                                    className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shrink-0 cursor-pointer"
                                  >
                                    + {t("vendorComponents.shared.add")}
                                  </button>
                                </div>
                                {room.roomType?.trim() && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-50 border border-brand-300 text-brand-900 font-bold text-xs shadow-xs">
                                      <span>👑 {room.roomType.trim()}</span>
                                      <button
                                        type="button"
                                        onClick={() => updateRoom(rIdx, "roomType", "")}
                                        className="w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 hover:text-white text-rose-700 flex items-center justify-center font-black text-xs cursor-pointer transition ml-1"
                                        title={t("vendorComponents.itemForm.hotelRooms.removeCategoryTitle")}
                                      >
                                        ✕
                                      </button>
                                    </span>
                                    <span className="text-[11px] text-emerald-700 font-medium">✓ {t("vendorComponents.itemForm.hotelRooms.addedBadge")}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    <div>
                      <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.pricePerNightLabel")}</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 2500"
                        value={room.pricePerNight || ""}
                        onChange={(e) => updateRoom(rIdx, "pricePerNight", e.target.value)}
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.availableRoomsLabel")}</label>
                      <input
                        type="number"
                        min="1"
                        placeholder="e.g. 5"
                        value={room.availableRooms || 1}
                        onChange={(e) => updateRoom(rIdx, "availableRooms", e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.maxGuestsLabel")}</label>
                      <input
                        type="number"
                        min="1"
                        placeholder="e.g. 2"
                        value={room.maxGuests || 2}
                        onChange={(e) => updateRoom(rIdx, "maxGuests", e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    {/* Bed Configuration */}
                    <div>
                      {(() => {
                        const isCustomBt = Boolean(room.isCustomBedType || (room.bedType && !BED_TYPES.includes(room.bedType)));
                        return (
                          <>
                            <div className="flex items-center justify-between mb-1">
                              <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.bedConfigLabel")}</label>
                              {!isCustomBt ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateRoom(rIdx, "isCustomBedType", true);
                                    if (!room.bedType || BED_TYPES.includes(room.bedType)) {
                                      updateRoom(rIdx, "bedType", "");
                                    }
                                  }}
                                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                                >
                                  + {t("vendorComponents.itemForm.hotelRooms.customBtn")}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateRoom(rIdx, "isCustomBedType", false);
                                    const fallback = BED_TYPES.includes(room.bedType) ? room.bedType : BED_TYPES[0];
                                    updateRoom(rIdx, "bedType", fallback);
                                  }}
                                  className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 underline cursor-pointer"
                                >
                                  ← {t("vendorComponents.itemForm.hotelRooms.presetsBtn")}
                                </button>
                              )}
                            </div>

                            {!isCustomBt ? (
                              <select
                                value={room.bedType || "1 King Bed"}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === "__custom__") {
                                    updateRoom(rIdx, "isCustomBedType", true);
                                    updateRoom(rIdx, "bedType", "");
                                  } else {
                                    updateRoom(rIdx, "bedType", val);
                                  }
                                }}
                                className={inputClass}
                              >
                                <optgroup label={t("vendorComponents.itemForm.hotelRooms.standardBedOpt")}>
                                  {BED_TYPES.map((b) => (
                                    <option key={b} value={b}>
                                      {b}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label={t("vendorComponents.itemForm.hotelRooms.personalizedOpt")}>
                                  <option value="__custom__">✨ + {t("vendorComponents.itemForm.hotelRooms.addCustomBedConfig")}</option>
                                </optgroup>
                              </select>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    placeholder={t("vendorComponents.itemForm.hotelRooms.customBedPlaceholder")}
                                    value={room.bedType || ""}
                                    onChange={(e) => updateRoom(rIdx, "bedType", e.target.value)}
                                    className={`${inputClass} border-brand-500 bg-white font-semibold flex-1`}
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (room.bedType?.trim()) {
                                        updateRoom(rIdx, "bedType", room.bedType.trim());
                                      }
                                    }}
                                    className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shrink-0 cursor-pointer"
                                  >
                                    + {t("vendorComponents.shared.add")}
                                  </button>
                                </div>
                                {room.bedType?.trim() && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-50 border border-brand-300 text-brand-900 font-bold text-xs shadow-xs">
                                      <span>🛏️ {room.bedType.trim()}</span>
                                      <button
                                        type="button"
                                        onClick={() => updateRoom(rIdx, "bedType", "")}
                                        className="w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 hover:text-white text-rose-700 flex items-center justify-center font-black text-xs cursor-pointer transition ml-1"
                                        title={t("vendorComponents.itemForm.hotelRooms.removeBedTitle")}
                                      >
                                        ✕
                                      </button>
                                    </span>
                                    <span className="text-[11px] text-emerald-700 font-medium">✓ {t("vendorComponents.itemForm.hotelRooms.addedBadge")}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Room Description */}
                  <div>
                    <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.roomDescLabel")}</label>
                    <textarea
                      rows="2"
                      placeholder={t("vendorComponents.itemForm.hotelRooms.roomDescPlaceholder")}
                      value={room.description || ""}
                      onChange={(e) => updateRoom(rIdx, "description", e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {/* Room Amenities */}
                  <div className="space-y-2">
                    <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.roomFacilitiesLabel")}</label>
                    <div className="flex flex-wrap gap-1.5">
                      {POPULAR_ROOM_FACILITIES.map((fac) => {
                        const isChecked = (room.facilities || []).includes(fac);
                        return (
                          <button
                            key={fac}
                            type="button"
                            onClick={() => toggleRoomFacility(rIdx, fac)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer border ${
                              isChecked
                                ? "bg-purple-600 text-white border-purple-600 shadow-2xs"
                                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-purple-50 hover:border-purple-200"
                            }`}
                          >
                            {isChecked ? "✓ " : "+ "}
                            {fac}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Amenities added by vendor */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(room.facilities || [])
                        .filter((f) => !POPULAR_ROOM_FACILITIES.includes(f))
                        .map((customFac, cIdx) => (
                          <span
                            key={cIdx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-50 text-purple-800 border border-purple-200"
                          >
                            <span>✓ {customFac}</span>
                            <button
                              type="button"
                              onClick={() => toggleRoomFacility(rIdx, customFac)}
                              className="text-rose-500 hover:text-rose-700 ml-1 cursor-pointer font-bold"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                    </div>

                    {/* Add Custom Amenity input */}
                    <div className="flex gap-2 max-w-md pt-1">
                      <input
                        placeholder={t("vendorComponents.itemForm.hotelRooms.addOtherAmenityPlaceholder")}
                        value={customAmenityInputs[rIdx] || ""}
                        onChange={(e) =>
                          setCustomAmenityInputs((prev) => ({
                            ...prev,
                            [rIdx]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addRoomCustomAmenity(rIdx);
                          }
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-ink focus:outline-none focus:border-purple-500"
                      />
                      <button
                        type="button"
                        onClick={() => addRoomCustomAmenity(rIdx)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold shrink-0 hover:bg-slate-900 transition cursor-pointer"
                      >
                        + {t("vendorComponents.shared.add")}
                      </button>
                    </div>
                  </div>

                  {/* Room Photos */}
                  <div className="space-y-2 pt-1 border-t border-slate-100">
                    <label className={labelClass}>{t("vendorComponents.itemForm.hotelRooms.roomPhotosLabel")}</label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 text-xs font-semibold hover:bg-purple-100 cursor-pointer transition">
                        <span>📷</span>
                        <span>{uploadingRoomIdx === rIdx ? t("vendorComponents.coverImageField.uploading") : t("vendorComponents.itemForm.hotelRooms.uploadRoomPhoto")}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingRoomIdx === rIdx}
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) handleRoomImageUpload(rIdx, file);
                            e.target.value = "";
                          }}
                          className="hidden"
                        />
                      </label>

                      <div className="flex gap-2 flex-1 max-w-sm">
                        <input
                          placeholder={t("vendorComponents.itemForm.hotelRooms.pasteUrlPlaceholder")}
                          value={roomUrlInputs[rIdx] || ""}
                          onChange={(e) =>
                            setRoomUrlInputs((prev) => ({
                              ...prev,
                              [rIdx]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addRoomImageUrl(rIdx);
                            }
                          }}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-ink focus:outline-none focus:border-purple-500"
                        />
                        <button
                          type="button"
                          onClick={() => addRoomImageUrl(rIdx)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold shrink-0 hover:bg-slate-900 transition cursor-pointer"
                        >
                          + {t("vendorComponents.itemForm.hotelRooms.addUrlBtn")}
                        </button>
                      </div>
                    </div>

                    {/* Previews */}
                    {room.images && room.images.length > 0 && (
                      <div className="flex flex-wrap gap-2.5 pt-2">
                        {room.images.map((imgUrl, imgIdx) => (
                          <div
                            key={imgIdx}
                            className="relative w-20 h-20 rounded-xl overflow-hidden border border-purple-200 bg-slate-100 group shadow-2xs"
                          >
                            <Image
                              src={imgUrl}
                              alt={t("vendorComponents.itemForm.hotelRooms.roomPhotoAlt", { num: imgIdx + 1 })}
                              fill
                              className="object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeRoomImage(rIdx, imgIdx)}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center opacity-90 hover:opacity-100 shadow-sm cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Images */}
      <div className="space-y-3">
        <label className={labelClass}>{t("vendorComponents.itemForm.imagesSectionLabel")}</label>
        <div className="flex items-center gap-3">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
            className="text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
          />
          {uploading && <span className="text-xs text-brand-600 font-medium">{t("vendorComponents.coverImageField.uploading")}</span>}
        </div>

        {form.images.some((u) => u && u.trim()) && (
          <CoverPhotoGrid
            images={form.images.filter((u) => u && u.trim())}
            onChange={(nextImgs) => {
              const blanks = form.images.filter((u) => !u || !u.trim());
              setForm((prev) => ({
                ...prev,
                images: nextImgs.length > 0 ? [...nextImgs, ...blanks] : blanks.length > 0 ? blanks : [""],
              }));
            }}
            aspectClass="aspect-[4/3]"
            gridClass="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5"
            altPrefix={t("vendorComponents.itemForm.itemPhotoAlt")}
          />
        )}

        <div className="space-y-2">
          {form.images.map((url, idx) =>
            url !== "" ? null : (
              <div key={idx} className="flex items-center gap-3 bg-surface p-2 rounded-xl border border-brand-100">
                <input
                  placeholder={t("vendorComponents.itemForm.hotelRooms.pasteUrlPlaceholder")}
                  value={url}
                  onChange={(e) => handleImageChange(idx, e.target.value)}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="text-rose-600 hover:text-rose-800 text-lg font-bold px-2 ml-auto"
                >
                  ✕
                </button>
              </div>
            )
          )}
        </div>

        <button
          type="button"
          onClick={addImage}
          className="px-3 py-1.5 rounded-lg border border-brand-200 text-brand-700 hover:bg-brand-50 text-xs font-semibold transition"
        >
          + {t("vendorComponents.itemForm.addUrlField")}
        </button>
        <p className="text-[11px] text-muted">
          {t("vendorComponents.itemForm.imagesTip")}
        </p>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-brand-100">
        <button
          type="button"
          className="px-5 py-2.5 rounded-xl border border-brand-200 text-ink hover:bg-brand-50 text-sm font-semibold transition"
          onClick={() => onSaved && onSaved(null)}
        >
          {t("admin.common.cancel")}
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-7 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition disabled:opacity-50"
        >
          {loading ? t("admin.eventForm.saving") : isEdit ? t("vendorComponents.itemForm.updateItemBtn") : t("vendorComponents.itemForm.createItemBtn")}
        </button>
      </div>
    </form>
  );
}
