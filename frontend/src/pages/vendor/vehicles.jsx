"use client";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorServices,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { useTranslation } from "react-i18next";

const QUICK_SERVICE_CITIES = [
  "Patna",
  "Danapur",
  "Bihta",
  "Gaya",
  "Muzaffarpur",
  "Bhagalpur",
  "Darbhanga",
  "Aurangabad",
  "Jamshedpur",
  "Ranchi",
];

export default function VendorVehiclesPage() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const vehicles = vendorState.vehicles?.data || [];
  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, ["vehicles"])
  );
  const [activeServiceFilter, setActiveServiceFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [error, setError] = useState("");
  const [areaInput, setAreaInput] = useState("");

  const initialForm = {
    name: "",
    brand: "",
    model: "",
    vehicleType: "",
    supportedServices: ["normal", "wedding", "rental"],
    registrationNumber: "",
    seatingCapacity: 4,
    fuelType: "diesel",
    transmission: "manual",
    images: [],
    city: "Patna",
    pickupLocation: "",
    serviceArea: "",
    serviceAreas: [],
    description: "",
    featuresStr: "Air Conditioning, Music System, GPS Tracking",
    rentalPricing: {
      pricePerHour: 500,
      pricePerDay: 4000,
      minDurationHours: 4,
      maxDurationDays: 30,
      securityDeposit: 3000,
      includedKmPerDay: 200,
      extraKmRate: 15,
      rentalTerms: "Valid ID and driving license required for self-drive.",
    },
    transportPricing: {
      pricingType: "fixed",
      baseTripPrice: 3500,
      perKmRate: 18,
      driverAllowance: 400,
      transportNotes: "Chauffeur included for event duration.",
    },
    normalPricing: {
      pricingType: "fixed",
      baseTripPrice: 2000,
      perKmRate: 15,
      driverAllowance: 300,
      transportNotes: "City & outstation trips with driver.",
    },
    availabilityStatus: "available",
  };

  const [form, setForm] = useState(initialForm);
  const [scheduleVehicle, setScheduleVehicle] = useState(null);

  const loadVehicles = async (force = true) => {
    try {
      if (!force && hasFreshVendorKeys(vendorState, ["vehicles"])) {
        setLoading(false);
        return;
      }
      if (force) dispatch(invalidateVendorServices());
      else setLoading(true);
      await dispatch(fetchVendorData({ keys: ["vehicles"], force, userId }));
    } catch (err) {
      console.error("Failed to load owner vehicles:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles(false);
  }, [userId]);

  const openAddModal = (preselectedServices = null) => {
    const services =
      Array.isArray(preselectedServices) && preselectedServices.length > 0
        ? preselectedServices
        : activeServiceFilter === "rental"
        ? ["rental"]
        : activeServiceFilter === "wedding"
        ? ["wedding"]
        : activeServiceFilter === "normal"
        ? ["normal"]
        : ["normal", "wedding", "rental"];
    setEditingId(null);
    setAreaInput("");
    setForm({
      ...initialForm,
      supportedServices: services,
    });
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (v) => {
    const parsedAreas =
      Array.isArray(v.serviceAreas) && v.serviceAreas.length > 0
        ? v.serviceAreas
        : typeof v.serviceArea === "string" && v.serviceArea.trim()
        ? v.serviceArea.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
    const rawSvcs = Array.isArray(v.supportedServices) ? v.supportedServices : [];
    const normalizedSvcs = Array.from(
      new Set(
        rawSvcs.flatMap((s) => (s === "transport" ? ["normal", "wedding"] : [s]))
      )
    );
    setEditingId(v._id);
    setAreaInput("");
    setForm({
      ...v,
      vehicleType: v.vehicleType || "",
      supportedServices: normalizedSvcs.length > 0 ? normalizedSvcs : ["normal", "wedding", "rental"],
      serviceAreas: parsedAreas,
      featuresStr: (v.features || []).join(", "),
      rentalPricing: { ...initialForm.rentalPricing, ...(v.rentalPricing || {}) },
      transportPricing: { ...initialForm.transportPricing, ...(v.transportPricing || {}) },
      normalPricing: { ...initialForm.normalPricing, ...(v.normalPricing || v.transportPricing || {}) },
    });
    setError("");
    setModalOpen(true);
  };

  const addServiceArea = (rawVal) => {
    const parts = String(rawVal || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setForm((prev) => {
      const next = Array.from(new Set([...(prev.serviceAreas || []), ...parts]));
      return {
        ...prev,
        serviceAreas: next,
        serviceArea: next.join(", "),
      };
    });
    setAreaInput("");
  };

  const removeServiceArea = (place) => {
    setForm((prev) => {
      const next = (prev.serviceAreas || []).filter((p) => p !== place);
      return {
        ...prev,
        serviceAreas: next,
        serviceArea: next.join(", "),
      };
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImg(true);
      const url = await uploadFile(file, "flipsaura/vehicles");
      setForm((prev) => ({
        ...prev,
        images: [...(prev.images || []), url],
      }));
    } catch (err) {
      alert(t("vendor.vehicles.uploadFailed") + err.message);
    } finally {
      setUploadingImg(false);
    }
  };

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!Array.isArray(form.supportedServices) || form.supportedServices.length === 0) {
      setError(t("vendor.vehicles.errSelectService"));
      return;
    }
    const resolvedVehicleType = String(form.vehicleType || "").trim();
    if (!resolvedVehicleType) {
      setError(t("vendor.vehicles.errEnterVehicleType"));
      return;
    }
    setBusy(true);

    try {
      const pendingAreas = areaInput.trim()
        ? areaInput.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const finalAreas = Array.from(
        new Set([...(form.serviceAreas || []), ...pendingAreas])
      );

      const payload = {
        ...form,
        vehicleType: resolvedVehicleType,
        serviceAreas: finalAreas,
        serviceArea: finalAreas.join(", ") || form.serviceArea || "",
        name: form.name || `${form.brand} ${form.model}`,
        features: form.featuresStr
          ? form.featuresStr.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
        seatingCapacity: Number(form.seatingCapacity),
        rentalPricing: {
          ...form.rentalPricing,
          pricePerHour: Number(form.rentalPricing.pricePerHour || 0),
          pricePerDay: Number(form.rentalPricing.pricePerDay || 0),
          securityDeposit: Number(form.rentalPricing.securityDeposit || 0),
          includedKmPerDay: Number(form.rentalPricing.includedKmPerDay || 0),
          extraKmRate: Number(form.rentalPricing.extraKmRate || 0),
        },
        transportPricing: {
          ...form.transportPricing,
          baseTripPrice: Number(form.transportPricing.baseTripPrice || 0),
          driverAllowance: Number(form.transportPricing.driverAllowance || 0),
          perKmRate: Number(form.transportPricing.perKmRate || 0),
        },
        normalPricing: {
          ...form.normalPricing,
          baseTripPrice: Number(form.normalPricing?.baseTripPrice || 0),
          driverAllowance: Number(form.normalPricing?.driverAllowance || 0),
          perKmRate: Number(form.normalPricing?.perKmRate || 0),
        },
      };

      if (editingId) {
        await api.put(`/api/vehicles/${editingId}`, payload);
      } else {
        await api.post("/api/vehicles", payload);
      }

      setModalOpen(false);
      loadVehicles();
    } catch (err) {
      setError(err.response?.data?.error || err.message || t("vendor.vehicles.errSaveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === "available" ? "maintenance" : "available";
    try {
      await api.patch(`/api/vehicles/${id}/status`, { availabilityStatus: nextStatus });
      loadVehicles();
    } catch (err) {
      alert(t("vendor.vehicles.errToggleStatus") + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm(t("vendor.vehicles.deactivateConfirm"))) return;
    try {
      await api.delete(`/api/vehicles/${id}`);
      loadVehicles();
    } catch (err) {
      alert(t("vendor.vehicles.errDeactivate") + err.message);
    }
  };

  const hasService = (v, cat) => {
    const svcs = Array.isArray(v?.supportedServices) ? v.supportedServices : [];
    if (cat === "normal") return svcs.includes("normal") || svcs.includes("transport");
    if (cat === "wedding") return svcs.includes("wedding") || svcs.includes("transport");
    return svcs.includes(cat);
  };

  const normalCount = vehicles.filter((v) => hasService(v, "normal")).length;
  const weddingCount = vehicles.filter((v) => hasService(v, "wedding")).length;
  const rentalCount = vehicles.filter((v) => hasService(v, "rental")).length;
  const filteredVehicles =
    activeServiceFilter === "all"
      ? vehicles
      : vehicles.filter((v) => hasService(v, activeServiceFilter));

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendor/items"))}
            className="text-xs font-medium text-brand-700 hover:text-brand-900 mb-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            {t("common.back")}
          </button>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, color: "#111827" }}>{t("vendor.vehicles.title")}</h1>
          <p style={{ margin: 0, color: "#6B7280", fontSize: 14 }}>
            {t("vendor.vehicles.subtitle")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal()}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer flex items-center gap-2"
        >
          <span>+</span> {t("vendor.vehicles.addNewBtn")}
        </button>
      </div>

      {/* 3 Transport & Vehicle Categories: Normal / Wedding / Rental */}
      <div className="grid grid-cols-2 sm:grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4 mb-5 sm:mb-6">
        {/* Category 1: Normal Ride / Outstation */}
        <div
          className={`rounded-xl sm:rounded-2xl border-2 p-3 sm:p-5 transition-all bg-white flex flex-col justify-between gap-2.5 sm:gap-4 ${
            activeServiceFilter === "normal"
              ? "border-sky-600 shadow-md ring-2 ring-sky-100"
              : "border-sky-100 hover:border-sky-300 shadow-2xs"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-lg sm:text-2xl shrink-0">
                  🚕
                </div>
                <div className="min-w-0">
                  <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider text-sky-800 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                    {t("vendor.vehicles.cat1Badge")}
                  </span>
                  <h3 className="font-serif text-[13px] leading-snug sm:text-lg font-bold text-ink sm:mt-1">
                    <span className="sm:hidden">{t("vendor.vehicles.cat1TitleShort")}</span>
                    <span className="hidden sm:inline">{t("vendor.vehicles.cat1Title")}</span>
                  </h3>
                </div>
              </div>
              <span className="text-[10px] sm:text-xs font-bold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-gray-100 text-ink shrink-0">
                {normalCount}<span className="hidden sm:inline"> {t("vendor.vehicles.listedSuffix")}</span>
              </span>
            </div>
            <p className="hidden sm:block text-xs text-muted mt-2.5 leading-relaxed">
              {t("vendor.vehicles.cat1Desc")}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => openAddModal(["normal"])}
              className="flex-1 py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] sm:text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              <span className="sm:hidden">{t("vendor.vehicles.addNormalShort")}</span>
              <span className="hidden sm:inline">{t("vendor.vehicles.addNormalBtn")}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveServiceFilter((prev) => (prev === "normal" ? "all" : "normal"))
              }
              className={`py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                activeServiceFilter === "normal"
                  ? "bg-sky-50 border-sky-500 text-sky-800"
                  : "bg-white border-gray-200 text-ink hover:bg-gray-50"
              }`}
            >
              {activeServiceFilter === "normal" ? (
                <>
                  <span className="sm:hidden">{t("vendor.vehicles.activeFilterShort")}</span>
                  <span className="hidden sm:inline">{t("vendor.vehicles.showingNormal")}</span>
                </>
              ) : (
                t("vendor.vehicles.viewOnlyBtn")
              )}
            </button>
          </div>
        </div>

        {/* Category 2: Wedding Transport */}
        <div
          className={`rounded-xl sm:rounded-2xl border-2 p-3 sm:p-5 transition-all bg-white flex flex-col justify-between gap-2.5 sm:gap-4 ${
            activeServiceFilter === "wedding"
              ? "border-emerald-600 shadow-md ring-2 ring-emerald-100"
              : "border-emerald-100 hover:border-emerald-300 shadow-2xs"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-lg sm:text-2xl shrink-0">
                  💒
                </div>
                <div className="min-w-0">
                  <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    {t("vendor.vehicles.cat2Badge")}
                  </span>
                  <h3 className="font-serif text-[13px] leading-snug sm:text-lg font-bold text-ink sm:mt-1">
                    <span className="sm:hidden">{t("vendor.vehicles.cat2TitleShort")}</span>
                    <span className="hidden sm:inline">{t("vendor.vehicles.cat2Title")}</span>
                  </h3>
                </div>
              </div>
              <span className="text-[10px] sm:text-xs font-bold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-gray-100 text-ink shrink-0">
                {weddingCount}<span className="hidden sm:inline"> {t("vendor.vehicles.listedSuffix")}</span>
              </span>
            </div>
            <p className="hidden sm:block text-xs text-muted mt-2.5 leading-relaxed">
              {t("vendor.vehicles.cat2Desc")}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => openAddModal(["wedding"])}
              className="flex-1 py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              <span className="sm:hidden">{t("vendor.vehicles.addWeddingShort")}</span>
              <span className="hidden sm:inline">{t("vendor.vehicles.addWeddingBtn")}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveServiceFilter((prev) => (prev === "wedding" ? "all" : "wedding"))
              }
              className={`py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                activeServiceFilter === "wedding"
                  ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                  : "bg-white border-gray-200 text-ink hover:bg-gray-50"
              }`}
            >
              {activeServiceFilter === "wedding" ? (
                <>
                  <span className="sm:hidden">{t("vendor.vehicles.activeFilterShort")}</span>
                  <span className="hidden sm:inline">{t("vendor.vehicles.showingWedding")}</span>
                </>
              ) : (
                t("vendor.vehicles.viewOnlyBtn")
              )}
            </button>
          </div>
        </div>

        {/* Category 3: Rental */}
        <div
          className={`col-span-2 sm:col-span-1 rounded-xl sm:rounded-2xl border-2 p-3 sm:p-5 transition-all bg-white flex flex-col justify-between gap-2.5 sm:gap-4 ${
            activeServiceFilter === "rental"
              ? "border-brand-600 shadow-md ring-2 ring-brand-100"
              : "border-rose-100 hover:border-brand-300 shadow-2xs"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-lg sm:text-2xl shrink-0">
                  ⏱️
                </div>
                <div className="min-w-0">
                  <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-200">
                    {t("vendor.vehicles.cat3Badge")}
                  </span>
                  <h3 className="font-serif text-[13px] leading-snug sm:text-lg font-bold text-ink sm:mt-1">
                    <span className="sm:hidden">{t("vendor.vehicles.cat3TitleShort")}</span>
                    <span className="hidden sm:inline">{t("vendor.vehicles.cat3Title")}</span>
                  </h3>
                </div>
              </div>
              <span className="text-[10px] sm:text-xs font-bold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-gray-100 text-ink shrink-0">
                {rentalCount}<span className="hidden sm:inline"> {t("vendor.vehicles.listedSuffix")}</span>
              </span>
            </div>
            <p className="hidden sm:block text-xs text-muted mt-2.5 leading-relaxed">
              {t("vendor.vehicles.cat3Desc")}
            </p>
          </div>

          <div className="flex flex-row items-stretch sm:items-center gap-1.5 sm:gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => openAddModal(["rental"])}
              className="flex-1 py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-[11px] sm:text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              <span className="sm:hidden">{t("vendor.vehicles.addRentalShort")}</span>
              <span className="hidden sm:inline">{t("vendor.vehicles.addRentalBtn")}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveServiceFilter((prev) => (prev === "rental" ? "all" : "rental"))
              }
              className={`py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                activeServiceFilter === "rental"
                  ? "bg-brand-50 border-brand-500 text-brand-700"
                  : "bg-white border-gray-200 text-ink hover:bg-gray-50"
              }`}
            >
              {activeServiceFilter === "rental" ? (
                <>
                  <span className="sm:hidden">{t("vendor.vehicles.activeFilterShort")}</span>
                  <span className="hidden sm:inline">{t("vendor.vehicles.showingRental")}</span>
                </>
              ) : (
                t("vendor.vehicles.viewOnlyBtn")
              )}
            </button>
          </div>
        </div>
      </div>

      {activeServiceFilter !== "all" && (
        <div className="mb-4 flex items-center justify-between bg-gray-50 border border-gray-200 px-4 py-2 rounded-xl text-xs">
          <span className="text-ink font-medium">
            {t("vendor.vehicles.filteredByLabel")}{" "}
            <b>
              {activeServiceFilter === "rental"
                ? t("vendor.vehicles.cat3Title")
                : activeServiceFilter === "normal"
                ? t("vendor.vehicles.cat1Title")
                : t("vendor.vehicles.cat2Title")}
            </b>
          </span>
          <button
            type="button"
            onClick={() => setActiveServiceFilter("all")}
            className="text-brand-700 font-semibold hover:underline cursor-pointer"
          >
            {t("vendor.vehicles.showAllVehicles", { count: vehicles.length })}
          </button>
        </div>
      )}

      {/* Vehicles Table / Cards */}
      {loading ? (
        <div style={{ padding: "60px 0", textAlign: "center", color: "#666" }}>
          {t("vendor.vehicles.loading")}
        </div>
      ) : filteredVehicles.length === 0 ? (
        <div
          style={{
            background: "#fff",
            padding: "48px 20px",
            borderRadius: 16,
            textAlign: "center",
            border: "1px dashed #D1D5DB",
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 12 }}>🚗</div>
          <h3 style={{ margin: "0 0 8px", color: "#374151" }}>
            {activeServiceFilter === "rental"
              ? t("vendor.vehicles.emptyRental")
              : activeServiceFilter === "transport"
              ? t("vendor.vehicles.emptyWedding")
              : t("vendor.vehicles.emptyDefault")}
          </h3>
          <p style={{ color: "#6B7280", margin: "0 0 20px", fontSize: 14 }}>
            {t("vendor.vehicles.emptyHint")}
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
          >
            {t("vendor.vehicles.addFirstBtn")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-1 gap-2.5 sm:gap-4">
          {filteredVehicles.map((v) => (
            <div
              key={v._id}
              className="bg-white rounded-xl sm:rounded-[14px] border border-gray-200 p-2.5 sm:p-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2.5 sm:gap-4 shadow-2xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
                <img
                  src={
                    v.images && v.images.length > 0
                      ? v.images[0]
                      : "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?q=80&w=300&auto=format&fit=crop"
                  }
                  alt={v.name}
                  className="w-full h-24 sm:w-[90px] sm:h-[65px] rounded-lg object-cover bg-gray-100 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-1 flex-wrap">
                    <h3 className="m-0 text-[13px] sm:text-[17px] font-bold text-gray-900 truncate sm:whitespace-normal">
                      {v.name}
                    </h3>
                    <span
                      className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-xl font-bold"
                      style={{
                        background: v.availabilityStatus === "available" ? "#ECFDF5" : "#FEF3C7",
                        color: v.availabilityStatus === "available" ? "#065F46" : "#92400E",
                      }}
                    >
                      {v.availabilityStatus === "available" ? t("vendor.vehicles.statusOperational") : t("vendor.vehicles.statusMaintenance")}
                    </span>

                    <span
                      className="text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-xl font-bold"
                      style={{
                        background:
                          v.verificationStatus === "verified"
                            ? "#ECFDF5"
                            : v.verificationStatus === "rejected"
                            ? "#FEE2E2"
                            : "#FEF3C7",
                        color:
                          v.verificationStatus === "verified"
                            ? "#065F46"
                            : v.verificationStatus === "rejected"
                            ? "#991B1B"
                            : "#92400E",
                      }}
                    >
                      <span className="sm:hidden">
                        {v.verificationStatus === "verified"
                          ? `✓ ${t("common.approved")}`
                          : v.verificationStatus === "rejected"
                          ? `✕ ${t("common.rejected")}`
                          : `⏳ ${t("common.pending")}`}
                      </span>
                      <span className="hidden sm:inline">
                        {v.verificationStatus === "verified"
                          ? t("vendor.vehicles.approvedByAdmin")
                          : v.verificationStatus === "rejected"
                          ? t("vendor.vehicles.rejectedByAdmin")
                          : t("vendor.vehicles.pendingAdminApproval")}
                      </span>
                    </span>
                  </div>

                  <div className="text-[11px] sm:text-[13px] text-gray-500 truncate sm:whitespace-normal">
                    <span className="sm:hidden">{v.vehicleType} · 📍 {v.city}</span>
                    <span className="hidden sm:inline">
                      {t("vendor.vehicles.plateLabel")} <b>{v.registrationNumber}</b> · {t("vendor.vehicles.typeLabel")} <b style={{ textTransform: "capitalize" }}>{v.vehicleType}</b> · 👥 {t("vendor.vehicles.seatsCount", { count: v.seatingCapacity })} · 📍 {v.city}
                    </span>
                  </div>
                  {(v.serviceArea || v.serviceAreas?.length > 0 || v.pickupLocation) && (
                    <div className="hidden sm:block text-xs text-gray-600 mt-0.5">
                      {t("vendor.vehicles.serviceAreasLabel")} <b>{v.serviceAreas?.length > 0 ? v.serviceAreas.join(", ") : v.serviceArea || v.city}</b>
                      {v.pickupLocation ? ` · ${t("vendor.vehicleBookings.pickupLabel")} ${v.pickupLocation}` : ""}
                    </div>
                  )}
                  <div className="hidden sm:block text-xs text-gray-400 mt-0.5">
                    {t("vendor.vehicles.servicesLabel")} {v.supportedServices?.join(" & ")} · {t("vendor.vehicles.activeBookingsLabel")} <b>{v.activeBookingsCount || 0}</b>
                  </div>

                  {v.verificationStatus === "rejected" && v.rejectionReason && (
                    <div className="hidden sm:block mt-1.5 px-2.5 py-1 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                      <b>{t("vendor.vehicles.adminNoticeLabel")}</b> {v.rejectionReason}
                    </div>
                  )}

                  {v.verificationStatus === "pending" && (
                    <div className="hidden sm:block mt-1 text-[11px] text-amber-600">
                      {t("vendor.vehicles.pendingReviewNotice")}
                    </div>
                  )}
                </div>
              </div>

              {/* Pricing & Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mt-auto sm:mt-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                <div className="text-left sm:text-right sm:mr-2 flex sm:block items-center gap-2 flex-wrap">
                  {v.rentalPricing?.pricePerDay > 0 && (
                    <div className="text-xs sm:text-sm font-bold text-brand-700">
                      ₹{v.rentalPricing.pricePerDay}/{t("vendor.vehicles.unitDay")}
                    </div>
                  )}
                  {v.normalPricing?.baseTripPrice > 0 && (
                    <div className="text-[11px] sm:text-xs text-sky-700 font-semibold">
                      ₹{v.normalPricing.baseTripPrice}/{t("vendor.vehicles.unitNormal")}
                    </div>
                  )}
                  {v.transportPricing?.baseTripPrice > 0 && (
                    <div className="text-[11px] sm:text-xs text-gray-500">
                      ₹{v.transportPricing.baseTripPrice}/{t("vendor.vehicles.unitWedding")}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setScheduleVehicle(v)}
                    className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] sm:text-xs font-bold cursor-pointer"
                  >
                    📅 Availability
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStatus(v._id, v.availabilityStatus)}
                    className="hidden sm:inline-block px-3 py-1.5 rounded-md border border-gray-300 bg-white text-xs font-semibold cursor-pointer"
                  >
                    {v.availabilityStatus === "available" ? t("vendor.vehicles.setMaintenanceBtn") : t("vendor.vehicles.setAvailableBtn")}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(v)}
                    className="btn btn-ghost flex-1 sm:flex-initial py-1 sm:py-1.5 px-2 sm:px-3 text-[11px] sm:text-xs"
                  >
                    {t("common.edit")} ✏️
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(v._id)}
                    className="py-1 sm:py-1.5 px-2 sm:px-2.5 rounded-md border border-red-300 bg-white text-red-600 text-[11px] sm:text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ============================================================ */}
      {/* ADD / EDIT VEHICLE MODAL */}
      {/* ============================================================ */}
      {modalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              width: "100%",
              maxWidth: 780,
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "28px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>
                {editingId ? t("vendor.vehicles.modalEditTitle") : t("vendor.vehicles.modalAddTitle")}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ border: "none", background: "transparent", fontSize: 20, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {error && (
              <div style={{ background: "#FEE2E2", color: "#991B1B", padding: "10px 14px", borderRadius: 8, marginBottom: 16, fontSize: 13 }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Category & Basic Specs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3.5">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldBrand")}
                  </label>
                  <input
                    required
                    placeholder={t("vendor.vehicles.placeholderBrand")}
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldModel")}
                  </label>
                  <input
                    required
                    placeholder={t("vendor.vehicles.placeholderModel")}
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldVehicleType")}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t("vendor.vehicles.placeholderVehicleType")}
                    value={form.vehicleType}
                    onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", background: "#fff" }}
                  />
                </div>
              </div>

              {/* Plate Number & Seating & City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3.5">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldPlate")}
                  </label>
                  <input
                    required
                    placeholder={t("vendor.vehicles.placeholderPlate")}
                    value={form.registrationNumber}
                    onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldSeats")}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.seatingCapacity}
                    onChange={(e) => setForm({ ...form, seatingCapacity: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicles.fieldBaseCity")}
                  </label>
                  <input
                    required
                    placeholder={t("vendor.vehicles.placeholderBaseCity")}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>
              </div>

              <div className="mb-3.5">
                <CoverImageField
                  images={form.images}
                  onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                  uploadFolder="flipsaura/vehicles"
                  label={t("vendor.vehicles.coverImageLabel")}
                  subtitle={t("vendor.vehicles.coverImageSubtitle")}
                />
              </div>

              {/* Service Areas & Pickup Locations */}
              <div style={{ marginBottom: 16, background: "#FFF8FA", padding: "12px 14px", borderRadius: 10, border: "1px solid #F3D9E4" }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#8B1E3F", display: "block", marginBottom: 6 }}>
                  📍 {t("vendor.vehicles.serviceLocationsTitle")}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr] gap-2.5 mb-2.5">
                  <div>
                    <label style={{ fontSize: 11, color: "#6B7280", display: "block", marginBottom: 3 }}>
                      {t("vendor.vehicles.fieldPickupPoint")}
                    </label>
                    <input
                      placeholder={t("vendor.vehicles.placeholderPickupPoint")}
                      value={form.pickupLocation || ""}
                      onChange={(e) => setForm({ ...form, pickupLocation: e.target.value })}
                      style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 11, color: "#6B7280", display: "block", marginBottom: 3 }}>
                      {t("vendor.vehicles.fieldAddCities")}
                    </label>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        placeholder={t("vendor.vehicles.placeholderAddCities")}
                        value={areaInput}
                        onChange={(e) => setAreaInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            addServiceArea(areaInput);
                          }
                        }}
                        style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                      />
                      <button
                        type="button"
                        onClick={() => addServiceArea(areaInput)}
                        className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {t("common.addBtn")}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Selected locations chips */}
                {form.serviceAreas?.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                    {form.serviceAreas.map((place) => (
                      <span
                        key={place}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: "#fff",
                          border: "1px solid #E63F87",
                          color: "#8B1E3F",
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        <span>📍 {place}</span>
                        <button
                          type="button"
                          onClick={() => removeServiceArea(place)}
                          style={{ border: "none", background: "transparent", color: "#B91C1C", cursor: "pointer", fontWeight: 700, padding: 0 }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick-pick city chips */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: "#6B7280", marginRight: 2 }}>{t("vendor.vehicles.quickAddLabel")}</span>
                  {QUICK_SERVICE_CITIES.map((cityName) => {
                    const added = (form.serviceAreas || []).includes(cityName);
                    return (
                      <button
                        key={cityName}
                        type="button"
                        onClick={() => (added ? removeServiceArea(cityName) : addServiceArea(cityName))}
                        style={{
                          padding: "2px 8px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                          border: added ? "1px solid #8B1E3F" : "1px solid #D1D5DB",
                          background: added ? "#FFE6F0" : "#FFFFFF",
                          color: added ? "#8B1E3F" : "#4B5563",
                        }}
                      >
                        {added ? `✓ ${cityName}` : `+ ${cityName}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Supported Services */}
              <div style={{ marginBottom: 16, background: "#F9FAFB", padding: "12px 16px", borderRadius: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#374151", display: "block", marginBottom: 8 }}>
                  {t("vendor.vehicles.supportedServicesLabel")}
                </label>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={form.supportedServices.includes("normal")}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? Array.from(new Set([...form.supportedServices, "normal"]))
                          : form.supportedServices.filter((s) => s !== "normal");
                        setForm({ ...form, supportedServices: next });
                      }}
                    />
                    🚕 {t("vendor.vehicles.supportedNormal")}
                  </label>

                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={form.supportedServices.includes("wedding")}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? Array.from(new Set([...form.supportedServices, "wedding"]))
                          : form.supportedServices.filter((s) => s !== "wedding");
                        setForm({ ...form, supportedServices: next });
                      }}
                    />
                    💒 {t("vendor.vehicles.cat2Title")}
                  </label>

                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={form.supportedServices.includes("rental")}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? Array.from(new Set([...form.supportedServices, "rental"]))
                          : form.supportedServices.filter((s) => s !== "rental");
                        setForm({ ...form, supportedServices: next });
                      }}
                    />
                    ⏱️ {t("vendor.vehicles.supportedRental")}
                  </label>
                </div>
              </div>

              {/* Rental Pricing Configuration */}
              {form.supportedServices.includes("rental") && (
                <div style={{ border: "1px solid #F3D9E4", borderRadius: 10, padding: 14, marginBottom: 16, background: "#FFFCFD" }}>
                  <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "var(--pink-700, #8B1E3F)" }}>
                    {t("vendor.vehicles.rentalPricingTitle")}
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPricePerDay")}</label>
                      <input
                        type="number"
                        value={form.rentalPricing.pricePerDay}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            rentalPricing: { ...form.rentalPricing, pricePerDay: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPricePerHour")}</label>
                      <input
                        type="number"
                        value={form.rentalPricing.pricePerHour}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            rentalPricing: { ...form.rentalPricing, pricePerHour: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldSecurityDeposit")}</label>
                      <input
                        type="number"
                        value={form.rentalPricing.securityDeposit}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            rentalPricing: { ...form.rentalPricing, securityDeposit: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldIncludedKm")}</label>
                      <input
                        type="number"
                        value={form.rentalPricing.includedKmPerDay}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            rentalPricing: { ...form.rentalPricing, includedKmPerDay: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldExtraKmRate")}</label>
                      <input
                        type="number"
                        value={form.rentalPricing.extraKmRate}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            rentalPricing: { ...form.rentalPricing, extraKmRate: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Normal Ride Pricing Configuration */}
              {form.supportedServices.includes("normal") && (
                <div style={{ border: "1px solid #BAE6FD", borderRadius: 10, padding: 14, marginBottom: 16, background: "#F7FBFF" }}>
                  <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "#075985" }}>
                    🚕 {t("vendor.vehicles.normalPricingTitle")}
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 10 }}>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPricingType")}</label>
                      <select
                        value={form.normalPricing?.pricingType || "fixed"}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            normalPricing: { ...(form.normalPricing || {}), pricingType: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc", background: "#fff" }}
                      >
                        <option value="fixed">{t("vendor.vehicles.pricingTypeFixed")}</option>
                        <option value="per_km">{t("vendor.vehicles.pricingTypePerKm")}</option>
                        <option value="quote">{t("vendor.vehicles.pricingTypeQuote")}</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldBaseTripPrice")}</label>
                      <input
                        type="number"
                        value={form.normalPricing?.baseTripPrice ?? 0}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            normalPricing: { ...(form.normalPricing || {}), baseTripPrice: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPerKmRate")}</label>
                      <input
                        type="number"
                        value={form.normalPricing?.perKmRate ?? 0}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            normalPricing: { ...(form.normalPricing || {}), perKmRate: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldDriverAllowance")}</label>
                      <input
                        type="number"
                        value={form.normalPricing?.driverAllowance ?? 0}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            normalPricing: { ...(form.normalPricing || {}), driverAllowance: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Wedding Transport Pricing Configuration */}
              {form.supportedServices.includes("wedding") && (
                <div style={{ border: "1px solid #BBF7D0", borderRadius: 10, padding: 14, marginBottom: 16, background: "#F9FEFB" }}>
                  <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "#166534" }}>
                    {t("vendor.vehicles.weddingPricingTitle")}
                  </h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 10 }}>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPricingType")}</label>
                      <select
                        value={form.transportPricing.pricingType}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transportPricing: { ...form.transportPricing, pricingType: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc", background: "#fff" }}
                      >
                        <option value="fixed">{t("vendor.vehicles.pricingTypeFixed")}</option>
                        <option value="per_km">{t("vendor.vehicles.pricingTypePerKm")}</option>
                        <option value="quote">{t("vendor.vehicles.pricingTypeQuote")}</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldBaseTripPrice")}</label>
                      <input
                        type="number"
                        value={form.transportPricing.baseTripPrice}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transportPricing: { ...form.transportPricing, baseTripPrice: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldPerKmRate")}</label>
                      <input
                        type="number"
                        value={form.transportPricing.perKmRate}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transportPricing: { ...form.transportPricing, perKmRate: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: "#666", display: "block" }}>{t("vendor.vehicles.fieldDriverAllowance")}</label>
                      <input
                        type="number"
                        value={form.transportPricing.driverAllowance}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transportPricing: { ...form.transportPricing, driverAllowance: e.target.value },
                          })
                        }
                        style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "#666", display: "block", marginBottom: 2 }}>
                      {t("vendor.vehicles.fieldTransportNotes")}
                    </label>
                    <input
                      placeholder={t("vendor.vehicles.placeholderTransportNotes")}
                      value={form.transportPricing.transportNotes || ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          transportPricing: { ...form.transportPricing, transportNotes: e.target.value },
                        })
                      }
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc", fontSize: 13 }}
                    />
                  </div>
                </div>
              )}

              {/* Image Upload */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 6 }}>
                  {t("vendor.vehicles.fieldVehicleImages")}
                </label>
                {Array.isArray(form.images) && form.images.length > 0 && (
                  <div className="mb-3">
                    <CoverPhotoGrid
                      images={form.images}
                      onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                      aspectClass="aspect-[4/3]"
                      gridClass="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                      altPrefix="Vehicle"
                    />
                  </div>
                )}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <label
                    style={{
                      border: "1px dashed #9CA3AF",
                      padding: "10px 14px",
                      borderRadius: 8,
                      fontSize: 12,
                      cursor: "pointer",
                      color: "#4B5563",
                    }}
                  >
                    {uploadingImg ? t("common.uploading") : t("vendor.vehicles.uploadPhotoBtn")}
                    <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />
                  </label>
                </div>
              </div>

              {/* Features & Description */}
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                  {t("vendor.vehicles.fieldFeatures")}
                </label>
                <input
                  placeholder={t("vendor.vehicles.placeholderFeatures")}
                  value={form.featuresStr}
                  onChange={(e) => setForm({ ...form, featuresStr: e.target.value })}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", display: "block", marginBottom: 4 }}>
                  {t("vendor.vehicles.fieldDescription")}
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={t("vendor.vehicles.placeholderDescription")}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium transition-colors cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {busy ? t("common.saving") : editingId ? t("vendor.vehicles.updateVehicleBtn") : t("vendor.vehicles.createVehicleBtn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Vehicle Availability Schedule Modal */}
      {scheduleVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setScheduleVehicle(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl border border-purple-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-purple-100 bg-gradient-to-r from-indigo-700 via-purple-700 to-brand-600 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-serif text-base sm:text-lg font-bold truncate">
                  🚗 {scheduleVehicle.name}
                </h3>
                <p className="text-xs text-purple-100 truncate">
                  Mark Available or Busy dates for this vehicle
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleVehicle(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-sm font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <MusicAvailabilityCalendar
                itemId={scheduleVehicle._id}
                endpoint={`/api/vehicles/${scheduleVehicle._id}/schedule`}
                mode="vendor"
                initialAvailability={{
                  busyDates: scheduleVehicle.unavailableDates || [],
                  bookedDates: scheduleVehicle.bookedDates || [],
                }}
                onScheduleSaved={() => loadVehicles(true)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
