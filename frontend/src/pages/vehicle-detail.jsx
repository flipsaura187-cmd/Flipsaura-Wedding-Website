"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useRouter, useSearchParams } from "@/compat/navigation";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

const PLACEHOLDER_OWNER_RE =
  /^(rttyuijkl|qwerty|wertyui|poiuyt|asdfgh|zxcvbn|test|dummy|admin\s*test)$/i;

function getSafeOwnerDisplayName(vehicle, fallback) {
  const candidates = [
    vehicle?.owner?.vendorProfile?.businessName,
    vehicle?.owner?.name,
  ];
  for (const raw of candidates) {
    const clean = String(raw || "").trim();
    if (clean && !PLACEHOLDER_OWNER_RE.test(clean)) {
      return clean;
    }
  }
  return fallback;
}

export default function VehicleDetailPage() {
  const { t } = useTranslation("listings");
  const { id } = useParams();
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [error, setError] = useState("");

  // Service Tabs: "normal" | "wedding" | "rental"
  const [activeTab, setActiveTab] = useState(() => {
    const qService = String(sp?.get("service") || "").toLowerCase();
    if (["normal", "wedding", "rental"].includes(qService)) return qService;
    if (qService === "transport") return "wedding";
    return "normal";
  });

  // Rental Form State (Service A)
  const [rentalForm, setRentalForm] = useState({
    startDate: "",
    startTime: "10:00",
    endDate: "",
    endTime: "10:00",
    pickupLocation: "",
    returnLocation: "",
    selfDrive: true,
  });

  // Transport Form State (Service B)
  const [transportForm, setTransportForm] = useState({
    tripType: "one_way",
    travelDate: "",
    pickupTime: "09:00",
    returnDate: "",
    returnTime: "18:00",
    pickupAddress: "",
    destinationAddress: "",
    passengers: 1,
    specialNotes: "",
  });

  // Contact Info
  const [contact, setContact] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
  });

  // Dynamic Availability & Pricing states
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availResult, setAvailResult] = useState(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const vehicleSeoMeta = useMemo(() => {
    if (error && !vehicle) {
      return {
        title: "Vehicle Not Found | Beplanr",
        description: "The requested wedding transport vehicle could not be found on Beplanr.",
        noindex: true,
      };
    }
    if (!vehicle) return null;
    const vName = vehicle.name || vehicle.title || "Wedding Vehicle";
    const city = vehicle.city || "Bihar";
    const canonical = `${CANONICAL_ORIGIN}/vehicles/${vehicle._id}`;
    const description =
      (vehicle.description || "").trim().slice(0, 160) ||
      `Book ${vName} (${vehicle.vehicleType || "Wedding Transport"}) in ${city} on Beplanr with transparent pricing and verified drivers.`;
    const firstImg = Array.isArray(vehicle.images) && vehicle.images[0] ? vehicle.images[0] : "";
    const ogImage = firstImg.startsWith("http")
      ? firstImg
      : firstImg.startsWith("/")
      ? `${CANONICAL_ORIGIN}${firstImg}`
      : `${CANONICAL_ORIGIN}/images/categories/transport.jpg`;
    return {
      title: `${vName} — Wedding Transport in ${city} | Beplanr`,
      description,
      canonical,
      ogImage,
      jsonLdId: "vehicle-detail-schema",
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "Vehicles", item: `${CANONICAL_ORIGIN}/vehicles` },
              { "@type": "ListItem", position: 3, name: vName, item: canonical },
            ],
          },
          {
            "@type": "Service",
            name: vName,
            description,
            url: canonical,
            image: ogImage,
            areaServed: `${city}, Bihar, India`,
            provider: { "@type": "Organization", name: "Beplanr", url: `${CANONICAL_ORIGIN}/` },
          },
        ],
      },
    };
  }, [vehicle, error]);

  usePageMeta(vehicleSeoMeta);

  useEffect(() => {
    if (user) {
      setContact((prev) => ({
        name: prev.name || user.name || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    const fetchVehicle = async () => {
      try {
        setLoading(true);
        const { data } = await api.get(`/api/vehicles/${id}`);
        if (data?.ok && data.data?.vehicle) {
          const v = data.data.vehicle;
          setVehicle(v);
          setRentalForm((prev) => ({
            ...prev,
            pickupLocation: v.pickupLocation || v.city || "",
            returnLocation: v.pickupLocation || v.city || "",
          }));
          // Set initial active tab based on URL preference & supported services
          const svcs = Array.isArray(v.supportedServices) ? v.supportedServices : [];
          const hasNormal = svcs.includes("normal") || svcs.includes("transport");
          const hasWedding = svcs.includes("wedding") || svcs.includes("transport");
          const hasRental = svcs.includes("rental");
          const qService = String(sp?.get("service") || "").toLowerCase();

          if (qService === "rental" && hasRental) setActiveTab("rental");
          else if ((qService === "wedding" || qService === "transport") && hasWedding) setActiveTab("wedding");
          else if (qService === "normal" && hasNormal) setActiveTab("normal");
          else if (hasNormal) setActiveTab("normal");
          else if (hasWedding) setActiveTab("wedding");
          else if (hasRental) setActiveTab("rental");
        } else {
          setError(t("vehicleDetail.notFoundTitle"));
        }
      } catch (err) {
        setError(err.response?.data?.error || err.message || t("vehicleDetail.loadFailed"));
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchVehicle();
  }, [id]);

  // Real-time rental availability & pricing calculation
  useEffect(() => {
    if (activeTab !== "rental" || !rentalForm.startDate || !rentalForm.endDate || !vehicle) {
      setAvailResult(null);
      return;
    }

    const startIso = `${rentalForm.startDate}T${rentalForm.startTime || "00:00"}:00`;
    const endIso = `${rentalForm.endDate}T${rentalForm.endTime || "00:00"}:00`;

    if (new Date(startIso) >= new Date(endIso)) {
      setAvailResult({ available: false, error: t("vehicleDetail.errors.endAfterStart") });
      return;
    }

    let isCancelled = false;
    const check = async () => {
      try {
        setCheckingAvail(true);
        const res = await api.get(
          `/api/vehicles/${vehicle._id}/check-availability?serviceType=RENTAL&startDate=${startIso}&endDate=${endIso}`
        );
        if (!isCancelled && res.data?.ok) {
          setAvailResult(res.data.data);
        }
      } catch (err) {
        if (!isCancelled) {
          setAvailResult({ available: false, error: err.response?.data?.error || t("vehicleDetail.errors.availCheckFailed") });
        }
      } finally {
        if (!isCancelled) setCheckingAvail(false);
      }
    };

    const debounce = setTimeout(check, 350);
    return () => {
      isCancelled = true;
      clearTimeout(debounce);
    };
  }, [rentalForm.startDate, rentalForm.startTime, rentalForm.endDate, rentalForm.endTime, activeTab, vehicle]);

  // Handle Booking Submission
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    if (!contact.name || !contact.email || !contact.phone) {
      setError(t("vehicleDetail.errors.contactRequired"));
      return;
    }

    try {
      setBookingBusy(true);

      let payload = {
        serviceType: activeTab === "rental" ? "RENTAL" : "TRANSPORT",
        customerName: contact.name,
        customerEmail: contact.email,
        customerPhone: contact.phone,
      };

      if (activeTab === "rental") {
        if (!rentalForm.startDate || !rentalForm.endDate) {
          setError(t("vehicleDetail.errors.rentalDatesRequired"));
          setBookingBusy(false);
          return;
        }

        const startIso = `${rentalForm.startDate}T${rentalForm.startTime}:00`;
        const endIso = `${rentalForm.endDate}T${rentalForm.endTime}:00`;

        payload.rentalDetails = {
          startDate: startIso,
          endDate: endIso,
          pickupLocation: rentalForm.pickupLocation,
          returnLocation: rentalForm.returnLocation,
          selfDrive: rentalForm.selfDrive,
        };
      } else {
        if (!transportForm.travelDate || !transportForm.pickupAddress || !transportForm.destinationAddress) {
          setError(t("vehicleDetail.errors.transportFieldsRequired"));
          setBookingBusy(false);
          return;
        }

        payload.transportDetails = {
          bookingPurpose: activeTab === "normal" ? "normal" : "wedding",
          tripType: transportForm.tripType,
          travelDate: `${transportForm.travelDate}T${transportForm.pickupTime}:00`,
          pickupTime: transportForm.pickupTime,
          returnDate:
            transportForm.tripType === "round_trip" && transportForm.returnDate
              ? `${transportForm.returnDate}T${transportForm.returnTime}:00`
              : null,
          returnTime: transportForm.returnTime,
          pickupAddress: transportForm.pickupAddress,
          destinationAddress: transportForm.destinationAddress,
          passengers: Number(transportForm.passengers || 1),
          specialNotes: transportForm.specialNotes,
        };
      }

      const { data } = await api.post(`/api/vehicles/${vehicle._id}/book`, payload);
      if (data.ok && data.data?.booking) {
        setBookingSuccess(data.data.booking);
      } else {
        setError(data.error || t("vehicleDetail.errors.bookingFailed"));
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || t("vehicleDetail.errors.submitFailed"));
    } finally {
      setBookingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: "100px 20px", textAlign: "center" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>🚗</div>
        <p style={{ color: "#666", fontSize: 16 }}>{t("vehicleDetail.loading")}</p>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="container" style={{ padding: "80px 20px", textAlign: "center" }}>
        <h2>{t("vehicleDetail.notFoundTitle")}</h2>
        <p style={{ color: "#888" }}>{error || t("vehicleDetail.notFoundDesc")}</p>
        <Link href="/vehicles" to="/vehicles" className="btn btn-primary" style={{ marginTop: 20 }}>
          ← {t("vehicleDetail.backToFleet")}
        </Link>
      </div>
    );
  }

  const images = vehicle.images && vehicle.images.length > 0
    ? vehicle.images
    : ["https://images.unsplash.com/photo-1549399542-7e3f8b79c341?q=80&w=1200&auto=format&fit=crop"];

  const svcs = Array.isArray(vehicle.supportedServices) ? vehicle.supportedServices : [];
  const supportsNormal = svcs.includes("normal") || svcs.includes("transport");
  const supportsWedding = svcs.includes("wedding") || svcs.includes("transport");
  const supportsRental = svcs.includes("rental");

  const activeTripPricing =
    activeTab === "normal" &&
    ((vehicle.normalPricing?.baseTripPrice || 0) > 0 ||
      (vehicle.normalPricing?.perKmRate || 0) > 0 ||
      vehicle.normalPricing?.pricingType === "quote")
      ? vehicle.normalPricing
      : vehicle.transportPricing;

  return (
    <div style={{ background: "#F9FAFB", minHeight: "100vh", padding: "32px 0 80px" }}>
      <div className="container" style={{ maxWidth: 1240, margin: "0 auto", padding: "0 16px" }}>
        {/* Breadcrumb Navigation */}
        <nav style={{ fontSize: 13, color: "#6B7280", marginBottom: 20, display: "flex", gap: 8, alignItems: "center" }}>
          <Link href="/" to="/" style={{ color: "#6B7280", textDecoration: "none" }}>{t("common.home")}</Link>
          <span>/</span>
          <Link href="/vehicles" to="/vehicles" style={{ color: "#6B7280", textDecoration: "none" }}>{t("vehicleDetail.vehiclesBreadcrumb")}</Link>
          <span>/</span>
          <span style={{ color: "var(--pink-700, #8B1E3F)", fontWeight: 600 }}>{vehicle.name}</span>
        </nav>

        {/* Success Modal / Banner */}
        {bookingSuccess && (
          <div
            style={{
              background: "#ECFDF5",
              border: "1px solid #A7F3D0",
              borderRadius: 16,
              padding: "32px 24px",
              marginBottom: 32,
              textAlign: "center",
              boxShadow: "0 10px 25px rgba(16, 185, 129, 0.1)",
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
            <h2 style={{ color: "#065F46", margin: "0 0 8px", fontSize: 24, fontWeight: 800 }}>
              {t("vehicleDetail.success.title")}
            </h2>
            <p style={{ color: "#047857", fontSize: 16, maxWidth: 600, margin: "0 auto 16px" }}>
              {t("vehicleDetail.success.bodyPrefix")} <b>{vehicle.name}</b> {t("vehicleDetail.success.bodyMiddle")}{" "}
              <b style={{ background: "#D1FAE5", padding: "3px 8px", borderRadius: 6 }}>
                {bookingSuccess.bookingRef}
              </b>.
            </p>
            <p style={{ color: "#065F46", fontSize: 14, margin: "0 0 24px" }}>
              {t("vehicleDetail.success.subtext")}
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/account" to="/account" className="btn btn-primary" style={{ padding: "10px 24px" }}>
                {t("vehicleDetail.success.viewBookings")}
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setBookingSuccess(null)}
                style={{ padding: "10px 20px" }}
              >
                {t("vehicleDetail.success.closeAndView")}
              </button>
            </div>
          </div>
        )}

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,1fr)] gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN: Vehicle Presentation & Details */}
          <div>
            {/* Header Titles */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--pink-700, #8B1E3F)", textTransform: "uppercase" }}>
                  {vehicle.brand} · {vehicle.vehicleType.replace("_", " ")}
                </span>
                <span style={{ background: "#F3F4F6", color: "#374151", fontSize: 12, padding: "2px 8px", borderRadius: 6, fontWeight: 600 }}>
                  📍 {vehicle.city}
                </span>
                <span style={{ color: "#D97706", fontWeight: 700, fontSize: 13 }}>
                  ★ {vehicle.rating || "5.0"} {t("vehicleDetail.reviewsCount", { count: vehicle.reviewsCount || 12 })}
                </span>
              </div>
              <h1 style={{ fontSize: "2.2rem", fontWeight: 800, margin: 0, color: "#111827", lineHeight: 1.2 }}>
                {vehicle.name}
              </h1>
            </div>

            {/* Image Gallery */}
            <div style={{ background: "#fff", borderRadius: 16, overflow: "hidden", border: "1px solid #E5E7EB", marginBottom: 32 }}>
              <div style={{ width: "100%", height: 420, background: "#111", overflow: "hidden", position: "relative" }}>
                <img
                  src={cldUrl(images[activeImageIdx], "f_auto,q_auto,w_1000")}
                  alt={vehicle.name}
                  decoding="async"
                  fetchPriority="high"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>

              {/* Thumbnails */}
              {images.length > 1 && (
                <div style={{ display: "flex", gap: 10, padding: 12, overflowX: "auto", background: "#F9FAFB" }}>
                  {images.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveImageIdx(i)}
                      style={{
                        width: 80,
                        height: 56,
                        borderRadius: 8,
                        overflow: "hidden",
                        padding: 0,
                        border: activeImageIdx === i ? "2px solid var(--pink-700, #8B1E3F)" : "2px solid transparent",
                        cursor: "pointer",
                        opacity: activeImageIdx === i ? 1 : 0.7,
                      }}
                    >
                      <img
                        src={cldUrl(img, "f_auto,q_auto,w_200")}
                        alt={`${vehicle?.name || "Wedding vehicle"} photo ${i + 1}`}
                        width={80}
                        height={56}
                        loading="lazy"
                        decoding="async"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Specs Grid */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: "24px",
                border: "1px solid #E5E7EB",
                marginBottom: 32,
              }}
            >
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 16px", color: "#111827" }}>
                {t("vehicleDetail.specs.title")}
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 16 }}>
                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.category")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827", textTransform: "capitalize" }}>
                    {vehicle.vehicleType.replace("_", " ")}
                  </div>
                </div>

                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.seating")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>
                    👥 {t("vehicleDetail.specs.passengers", { count: vehicle.seatingCapacity })}
                  </div>
                </div>

                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.fuelType")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827", textTransform: "capitalize" }}>
                    ⛽ {vehicle.fuelType}
                  </div>
                </div>

                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.transmission")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827", textTransform: "capitalize" }}>
                    ⚙️ {vehicle.transmission}
                  </div>
                </div>

                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.registration")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>
                    🔒 {vehicle.registrationNumber}
                  </div>
                </div>

                <div style={{ background: "#F9FAFB", padding: 12, borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>{t("vehicleDetail.specs.location")}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>
                    📍 {vehicle.city}
                  </div>
                </div>
              </div>

              {/* Features List */}
              {vehicle.features && vehicle.features.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", marginBottom: 10 }}>
                    {t("vehicleDetail.specs.highlights")}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {vehicle.features.map((feat, idx) => (
                      <span
                        key={idx}
                        style={{
                          background: "#EEF2FF",
                          color: "#3730A3",
                          padding: "6px 12px",
                          borderRadius: 20,
                          fontSize: 13,
                          fontWeight: 500,
                        }}
                      >
                        ✓ {feat}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Description & Overview */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: "24px",
                border: "1px solid #E5E7EB",
                marginBottom: 32,
              }}
            >
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 12px", color: "#111827" }}>
                {t("vehicleDetail.about.title")}
              </h3>
              <p style={{ fontSize: 15, color: "#4B5563", lineHeight: 1.7, margin: 0 }}>
                {vehicle.description || t("vehicleDetail.about.defaultDesc")}
              </p>

              {vehicle.serviceArea && (
                <div style={{ marginTop: 16, padding: "12px 16px", background: "#F9FAFB", borderRadius: 8, fontSize: 13, color: "#4B5563" }}>
                  <b>{t("vehicleDetail.about.serviceArea")}</b> {vehicle.serviceArea}
                </div>
              )}
            </div>

            {/* Provider Profile Card */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: "24px",
                border: "1px solid #E5E7EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 16,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    background: "var(--pink-50, #FDF2F4)",
                    color: "var(--pink-700, #8B1E3F)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 22,
                    fontWeight: 700,
                  }}
                >
                  🚘
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h4 style={{ margin: 0, fontSize: 16, color: "#111827" }}>
                      {getSafeOwnerDisplayName(vehicle, t("vehicleDetail.provider.partnerFallback"))}
                    </h4>
                    <span style={{ fontSize: 12, background: "#ECFDF5", color: "#065F46", padding: "2px 8px", borderRadius: 12, fontWeight: 600 }}>
                      ✓ {t("vehicleDetail.provider.verifiedOwner")}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#6B7280" }}>
                    {t("vehicleDetail.provider.pickupAndDocs", { location: vehicle.pickupLocation || vehicle.city })}
                  </p>
                </div>
              </div>

              <div style={{ fontSize: 13, color: "#6B7280" }}>
                {t("vehicleDetail.provider.guarantee")}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Interactive Booking Card */}
          <div style={{ position: "sticky", top: 24 }}>
            <div
              style={{
                background: "#fff",
                borderRadius: 20,
                border: "1px solid #E5E7EB",
                boxShadow: "0 12px 36px rgba(0,0,0,0.08)",
                overflow: "hidden",
              }}
            >
              {/* Service Tab Switcher: Normal / Wedding / Rental */}
              <div style={{ display: "flex", borderBottom: "1px solid #E5E7EB", background: "#F9FAFB" }}>
                {supportsNormal && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("normal")}
                    style={{
                      flex: 1,
                      padding: "14px 8px",
                      border: "none",
                      background: activeTab === "normal" ? "#fff" : "transparent",
                      color: activeTab === "normal" ? "#075985" : "#6B7280",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                      borderBottom: activeTab === "normal" ? "2px solid #0284C7" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    🚕 {t("vehicleDetail.booking.tabNormal")}
                  </button>
                )}

                {supportsWedding && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("wedding")}
                    style={{
                      flex: 1,
                      padding: "14px 8px",
                      border: "none",
                      background: activeTab === "wedding" ? "#fff" : "transparent",
                      color: activeTab === "wedding" ? "var(--pink-700, #8B1E3F)" : "#6B7280",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                      borderBottom: activeTab === "wedding" ? "2px solid var(--pink-700, #8B1E3F)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    💒 {t("vehicleDetail.booking.tabWedding")}
                  </button>
                )}

                {supportsRental && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("rental")}
                    style={{
                      flex: 1,
                      padding: "14px 8px",
                      border: "none",
                      background: activeTab === "rental" ? "#fff" : "transparent",
                      color: activeTab === "rental" ? "#065F46" : "#6B7280",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                      borderBottom: activeTab === "rental" ? "2px solid #059669" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    ⏱️ {t("vehicleDetail.booking.tabRental")}
                  </button>
                )}
              </div>

              {/* Form Body */}
              <div style={{ padding: "24px" }}>
                {error && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 8,
                      background: "#FEE2E2",
                      color: "#991B1B",
                      fontSize: 13,
                      marginBottom: 16,
                      border: "1px solid #FCA5A5",
                    }}
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleBookingSubmit}>
                  {vehicle?._id && (
                    <div style={{ marginBottom: 16 }}>
                      <MusicAvailabilityCalendar
                        itemId={vehicle._id}
                        endpoint={`/api/vehicles/${vehicle._id}/schedule`}
                        mode="customer"
                        compact={true}
                        selectedDate={
                          activeTab === "rental"
                            ? rentalForm.startDate
                            : transportForm.travelDate
                        }
                        onSelectDate={(d) => {
                          if (activeTab === "rental") {
                            setRentalForm((prev) => ({
                              ...prev,
                              startDate: d || "",
                              endDate:
                                prev.endDate && d && prev.endDate >= d
                                  ? prev.endDate
                                  : d || "",
                            }));
                          } else {
                            setTransportForm((prev) => ({
                              ...prev,
                              travelDate: d || "",
                            }));
                          }
                        }}
                        initialAvailability={vehicle.scheduleAvailability || null}
                      />
                    </div>
                  )}

                  {/* TAB 1: RENT FOR A PERIOD */}
                  {activeTab === "rental" && (
                    <div>
                      {/* Price header */}
                      <div style={{ marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid #F3F4F6" }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                          <span style={{ fontSize: 26, fontWeight: 800, color: "var(--pink-700, #8B1E3F)" }}>
                            ₹{vehicle.rentalPricing?.pricePerDay?.toLocaleString("en-IN") || 0}
                          </span>
                          <span style={{ color: "#6B7280", fontSize: 14 }}>{t("common.perDay")}</span>
                          {vehicle.rentalPricing?.pricePerHour > 0 && (
                            <span style={{ color: "#9CA3AF", fontSize: 13 }}>
                              {t("vehicleDetail.booking.orPerHour", { price: vehicle.rentalPricing.pricePerHour })}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                          {t("vehicleDetail.booking.includedKm", {
                            km: vehicle.rentalPricing?.includedKmPerDay || 200,
                            rate: vehicle.rentalPricing?.extraKmRate || 15,
                          })}
                        </div>
                      </div>

                      {/* Date & Time Pickers */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.startDate")}
                          </label>
                          <input
                            type="date"
                            required
                            min={new Date().toISOString().split("T")[0]}
                            value={rentalForm.startDate}
                            onChange={(e) => setRentalForm({ ...rentalForm, startDate: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.startTime")}
                          </label>
                          <input
                            type="time"
                            value={rentalForm.startTime}
                            onChange={(e) => setRentalForm({ ...rentalForm, startTime: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.endDate")}
                          </label>
                          <input
                            type="date"
                            required
                            min={rentalForm.startDate || new Date().toISOString().split("T")[0]}
                            value={rentalForm.endDate}
                            onChange={(e) => setRentalForm({ ...rentalForm, endDate: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.endTime")}
                          </label>
                          <input
                            type="time"
                            value={rentalForm.endTime}
                            onChange={(e) => setRentalForm({ ...rentalForm, endTime: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                      </div>

                      {/* Pickup & Return */}
                      <div style={{ marginBottom: 12 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                          {t("vehicleDetail.booking.pickupDelivery")}
                        </label>
                        <input
                          type="text"
                          value={rentalForm.pickupLocation}
                          onChange={(e) => setRentalForm({ ...rentalForm, pickupLocation: e.target.value })}
                          placeholder={t("vehicleDetail.booking.pickupDeliveryPlaceholder")}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                      </div>

                      {/* Self Drive Toggle */}
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                        <input
                          type="checkbox"
                          id="selfDrive"
                          checked={rentalForm.selfDrive}
                          onChange={(e) => setRentalForm({ ...rentalForm, selfDrive: e.target.checked })}
                          style={{ width: 16, height: 16, accentColor: "var(--pink-700, #8B1E3F)" }}
                        />
                        <label htmlFor="selfDrive" style={{ fontSize: 13, color: "#374151", cursor: "pointer" }}>
                          {t("vehicleDetail.booking.selfDriveLabel")}
                        </label>
                      </div>

                      {/* Availability Check Feedback */}
                      {checkingAvail && (
                        <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 12, textAlign: "center" }}>
                          {t("vehicleDetail.booking.checkingAvailability")}
                        </div>
                      )}

                      {availResult && (
                        <div
                          style={{
                            padding: "12px",
                            borderRadius: 8,
                            marginBottom: 16,
                            background: availResult.available ? "#F0FDF4" : "#FEF2F2",
                            border: `1px solid ${availResult.available ? "#BBF7D0" : "#FECACA"}`,
                            fontSize: 13,
                          }}
                        >
                          {availResult.available ? (
                            <div>
                              <div style={{ color: "#166534", fontWeight: 700, marginBottom: 6 }}>
                                ✓ {t("vehicleDetail.booking.availableMsg")}
                              </div>
                              {availResult.pricing && (
                                <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.6 }}>
                                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <span>{t("vehicleDetail.booking.duration")}</span>
                                    <b>{t("vehicleDetail.booking.durationValue", { days: availResult.pricing.durationDays, hours: availResult.pricing.durationHours })}</b>
                                  </div>
                                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <span>{t("vehicleDetail.booking.baseRental")}</span>
                                    <span>₹{availResult.pricing.basePrice?.toLocaleString("en-IN")}</span>
                                  </div>
                                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                                    <span>{t("vehicleDetail.booking.refundableDeposit")}</span>
                                    <span>₹{availResult.pricing.securityDeposit?.toLocaleString("en-IN")}</span>
                                  </div>
                                  <div
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      borderTop: "1px dashed #cbd5e1",
                                      marginTop: 6,
                                      paddingTop: 6,
                                      fontWeight: 800,
                                      color: "var(--pink-700, #8B1E3F)",
                                      fontSize: 14,
                                    }}
                                  >
                                    <span>{t("vehicleDetail.booking.totalEstimate")}</span>
                                    <span>₹{availResult.pricing.totalAmount?.toLocaleString("en-IN")}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div style={{ color: "#991B1B" }}>
                              ✕ {availResult.reason || availResult.error || t("vehicleDetail.booking.unavailableDefault")}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2 & 3: NORMAL TRIP OR WEDDING TRANSPORT */}
                  {(activeTab === "normal" || activeTab === "wedding") && (
                    <div>
                      {/* Price header */}
                      <div style={{ marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid #F3F4F6" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: activeTab === "normal" ? "#0284C7" : "#8B1E3F", marginBottom: 4 }}>
                          {activeTab === "normal" ? `🚕 ${t("vehicleDetail.booking.normalRideHeader")}` : `💒 ${t("vehicleDetail.booking.weddingTransportHeader")}`}
                        </div>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                          {activeTripPricing?.pricingType === "quote" ? (
                            <span style={{ fontSize: 22, fontWeight: 800, color: "var(--pink-700, #8B1E3F)" }}>
                              {t("vehicleDetail.booking.customQuoteTrip")}
                            </span>
                          ) : (
                            <>
                              <span style={{ fontSize: 26, fontWeight: 800, color: "var(--pink-700, #8B1E3F)" }}>
                                ₹{activeTripPricing?.baseTripPrice?.toLocaleString("en-IN") || 0}
                              </span>
                              <span style={{ color: "#6B7280", fontSize: 14 }}>{t("vehicleDetail.booking.perFixedTrip")}</span>
                            </>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                          {t("vehicleDetail.booking.includesChauffeur", { count: vehicle.seatingCapacity })}
                        </div>
                      </div>

                      {/* One way vs Round trip */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                        <button
                          type="button"
                          onClick={() => setTransportForm({ ...transportForm, tripType: "one_way" })}
                          style={{
                            padding: "8px",
                            borderRadius: 8,
                            border: transportForm.tripType === "one_way" ? "2px solid var(--pink-700, #8B1E3F)" : "1px solid #D1D5DB",
                            background: transportForm.tripType === "one_way" ? "var(--pink-50, #FDF2F4)" : "#fff",
                            color: transportForm.tripType === "one_way" ? "var(--pink-700, #8B1E3F)" : "#374151",
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: "pointer",
                          }}
                        >
                          {t("vehicleDetail.booking.oneWayTrip")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransportForm({ ...transportForm, tripType: "round_trip" })}
                          style={{
                            padding: "8px",
                            borderRadius: 8,
                            border: transportForm.tripType === "round_trip" ? "2px solid var(--pink-700, #8B1E3F)" : "1px solid #D1D5DB",
                            background: transportForm.tripType === "round_trip" ? "var(--pink-50, #FDF2F4)" : "#fff",
                            color: transportForm.tripType === "round_trip" ? "var(--pink-700, #8B1E3F)" : "#374151",
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: "pointer",
                          }}
                        >
                          {t("vehicleDetail.booking.roundTrip")}
                        </button>
                      </div>

                      {/* Travel Date & Pickup Time */}
                      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 10, marginBottom: 12 }}>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.travelDate")}
                          </label>
                          <input
                            type="date"
                            required
                            min={new Date().toISOString().split("T")[0]}
                            value={transportForm.travelDate}
                            onChange={(e) => setTransportForm({ ...transportForm, travelDate: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                            {t("vehicleDetail.booking.pickupTime")}
                          </label>
                          <input
                            type="time"
                            value={transportForm.pickupTime}
                            onChange={(e) => setTransportForm({ ...transportForm, pickupTime: e.target.value })}
                            style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                          />
                        </div>
                      </div>

                      {/* If Round Trip: Return date/time */}
                      {transportForm.tripType === "round_trip" && (
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 10, marginBottom: 12 }}>
                          <div>
                            <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                              {t("vehicleDetail.booking.returnDate")}
                            </label>
                            <input
                              type="date"
                              min={transportForm.travelDate || new Date().toISOString().split("T")[0]}
                              value={transportForm.returnDate}
                              onChange={(e) => setTransportForm({ ...transportForm, returnDate: e.target.value })}
                              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                              {t("vehicleDetail.booking.returnTime")}
                            </label>
                            <input
                              type="time"
                              value={transportForm.returnTime}
                              onChange={(e) => setTransportForm({ ...transportForm, returnTime: e.target.value })}
                              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Pickup Address */}
                      <div style={{ marginBottom: 12 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                          {t("vehicleDetail.booking.pickupAddress")}
                        </label>
                        <input
                          type="text"
                          required
                          value={transportForm.pickupAddress}
                          onChange={(e) => setTransportForm({ ...transportForm, pickupAddress: e.target.value })}
                          placeholder={t("vehicleDetail.booking.pickupAddressPlaceholder")}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                      </div>

                      {/* Destination Address */}
                      <div style={{ marginBottom: 12 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                          {activeTab === "normal" ? t("vehicleDetail.booking.destNormalLabel") : t("vehicleDetail.booking.destWeddingLabel")}
                        </label>
                        <input
                          type="text"
                          required
                          value={transportForm.destinationAddress}
                          onChange={(e) => setTransportForm({ ...transportForm, destinationAddress: e.target.value })}
                          placeholder={activeTab === "normal" ? t("vehicleDetail.booking.destNormalPlaceholder") : t("vehicleDetail.booking.destWeddingPlaceholder")}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                      </div>

                      {/* Passenger count */}
                      <div style={{ marginBottom: 12 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                          {t("vehicleDetail.booking.passengerCount", { max: vehicle.seatingCapacity })}
                        </label>
                        <input
                          type="number"
                          min="1"
                          max={vehicle.seatingCapacity}
                          value={transportForm.passengers}
                          onChange={(e) => setTransportForm({ ...transportForm, passengers: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                      </div>

                      {/* Special notes */}
                      <div style={{ marginBottom: 16 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                          {t("vehicleDetail.booking.specialNotes")}
                        </label>
                        <textarea
                          rows={2}
                          value={transportForm.specialNotes}
                          onChange={(e) => setTransportForm({ ...transportForm, specialNotes: e.target.value })}
                          placeholder={t("vehicleDetail.booking.specialNotesPlaceholder")}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13, resize: "none" }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Customer Contact Details */}
                  <div style={{ padding: "14px 0", borderTop: "1px solid #F3F4F6", marginBottom: 16 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#4B5563", textTransform: "uppercase", marginBottom: 10 }}>
                      {t("vehicleDetail.booking.contactDetails")}
                    </div>
                    <div style={{ display: "grid", gap: 10 }}>
                      <input
                        type="text"
                        required
                        placeholder={t("vehicleDetail.booking.fullNamePlaceholder")}
                        value={contact.name}
                        onChange={(e) => setContact({ ...contact, name: e.target.value })}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <input
                          type="tel"
                          required
                          placeholder={t("vehicleDetail.booking.phonePlaceholder")}
                          value={contact.phone}
                          onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                        <input
                          type="email"
                          required
                          placeholder={t("vehicleDetail.booking.emailPlaceholder")}
                          value={contact.email}
                          onChange={(e) => setContact({ ...contact, email: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit CTA */}
                  <button
                    type="submit"
                    disabled={bookingBusy || (activeTab === "rental" && availResult && !availResult.available)}
                    className="btn btn-primary"
                    style={{
                      width: "100%",
                      padding: "14px",
                      borderRadius: 10,
                      fontSize: 15,
                      fontWeight: 700,
                      cursor: "pointer",
                      background: "linear-gradient(135deg, #8B1E3F 0%, #A82046 100%)",
                      boxShadow: "0 4px 14px rgba(139,30,63,0.35)",
                    }}
                  >
                    {bookingBusy
                      ? t("vehicleDetail.booking.submitting")
                      : activeTab === "rental"
                      ? t("vehicleDetail.booking.submitRental")
                      : activeTab === "normal"
                      ? t("vehicleDetail.booking.submitNormal")
                      : t("vehicleDetail.booking.submitWedding")}
                  </button>

                  <p style={{ fontSize: 11, color: "#9CA3AF", textAlign: "center", margin: "12px 0 0", lineHeight: 1.4 }}>
                    🔒 {t("vehicleDetail.booking.zeroChargesNote")}
                  </p>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
