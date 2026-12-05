"use client";
import React, { useState, useEffect } from "react";
import Link from "@/compat/Link";
import { useSearchParams } from "@/compat/navigation";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";

export default function VehiclesPage() {
  const sp = useSearchParams();
  const initialService = sp.get("service") || "";
  const initialType = sp.get("type") || "";

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  // Filters
  const [serviceType, setServiceType] = useState(initialService);
  const [vehicleType, setVehicleType] = useState(initialType);
  const [city, setCity] = useState(sp.get("city") || "");
  const [seating, setSeating] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("featured");

  const loadVehicles = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (serviceType) params.append("serviceType", serviceType);
      if (vehicleType) params.append("vehicleType", vehicleType);
      if (city) params.append("city", city);
      if (seating) params.append("seating", seating);
      if (q) params.append("q", q);
      if (sort) params.append("sort", sort);

      const res = await api.get(`/api/vehicles?${params.toString()}`);
      if (res.data?.ok) {
        setVehicles(res.data.data.vehicles || []);
        setTotal(res.data.data.total || 0);
      }
    } catch (err) {
      console.error("Failed to load vehicles:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, [serviceType, vehicleType, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadVehicles();
  };

  const getVehicleBadge = (v) => {
    if (v.vehicleType === "bus") return "🚌 Luxury Bus / Coach";
    if (v.vehicleType === "auto") return "🛺 Wedding Auto";
    if (v.vehicleType === "four_wheeler") return "🚙 4x4 / SUV";
    if (v.vehicleType === "car") return "🚗 Luxury Sedan / Car";
    return `🚗 ${v.vehicleType || "Wedding Vehicle"}`;
  };

  return (
    <div style={{ background: "#FAFAF9", minHeight: "100vh", paddingBottom: 80 }}>
      {/* Hero Banner */}
      <section
        style={{
          background: "linear-gradient(135deg, #4A0E17 0%, #8B1E3F 50%, #2B0810 100%)",
          color: "#fff",
          padding: "60px 20px 48px",
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ maxWidth: 900, margin: "0 auto", position: "relative", zIndex: 2 }}>
          <span
            style={{
              display: "inline-block",
              background: "rgba(255, 255, 255, 0.15)",
              backdropFilter: "blur(8px)",
              padding: "6px 16px",
              borderRadius: 30,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: 16,
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            FlipsAura Fleet & Mobility
          </span>
          <h1 style={{ fontSize: "2.6rem", fontWeight: 800, margin: "0 0 16px", letterSpacing: "-0.02em" }}>
            Vehicle Rentals & Wedding Transport
          </h1>
          <p style={{ fontSize: "1.1rem", color: "rgba(255,255,255,0.85)", maxWidth: 700, margin: "0 auto 28px", lineHeight: 1.6 }}>
            Reserve self-drive luxury cars, four-wheelers, and decorative autos, or book chauffeur-driven Barat transport, VIP family transit, and luxury Volvo buses.
          </p>

          {/* Service Switcher Buttons */}
          <div
            style={{
              display: "inline-flex",
              background: "rgba(255, 255, 255, 0.12)",
              backdropFilter: "blur(12px)",
              padding: 6,
              borderRadius: 40,
              border: "1px solid rgba(255, 255, 255, 0.2)",
              gap: 6,
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => setServiceType("")}
              style={{
                padding: "10px 22px",
                borderRadius: 30,
                border: "none",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s ease",
                background: serviceType === "" ? "#fff" : "transparent",
                color: serviceType === "" ? "#8B1E3F" : "#fff",
              }}
            >
              🌟 All Services
            </button>
            <button
              type="button"
              onClick={() => setServiceType("rental")}
              style={{
                padding: "10px 22px",
                borderRadius: 30,
                border: "none",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s ease",
                background: serviceType === "rental" ? "#fff" : "transparent",
                color: serviceType === "rental" ? "#8B1E3F" : "#fff",
              }}
            >
              ⏱️ Rent for a Period (Self-Drive)
            </button>
            <button
              type="button"
              onClick={() => setServiceType("transport")}
              style={{
                padding: "10px 22px",
                borderRadius: 30,
                border: "none",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s ease",
                background: serviceType === "transport" ? "#fff" : "transparent",
                color: serviceType === "transport" ? "#8B1E3F" : "#fff",
              }}
            >
              🚌 Book Transport (Chauffeur Trip)
            </button>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="container" style={{ maxWidth: 1240, margin: "-20px auto 0", padding: "0 16px" }}>
        {/* Search & Filter Bar */}
        <div
          style={{
            background: "#fff",
            borderRadius: 16,
            padding: "20px 24px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
            border: "1px solid rgba(0,0,0,0.05)",
            marginBottom: 32,
          }}
        >
          <form onSubmit={handleSearchSubmit}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, alignItems: "center" }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#666", textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                  Search Vehicle
                </label>
                <input
                  type="text"
                  placeholder="e.g. Thar, Innova, Volvo, Auto..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #ddd",
                    fontSize: 14,
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#666", textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                  City / Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. Patna, Danapur..."
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #ddd",
                    fontSize: 14,
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#666", textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                  Min Passengers / Seats
                </label>
                <select
                  value={seating}
                  onChange={(e) => setSeating(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #ddd",
                    fontSize: 14,
                    background: "#fff",
                  }}
                >
                  <option value="">Any Capacity</option>
                  <option value="3">3+ Seats (Auto / Compact)</option>
                  <option value="4">4+ Seats (Sedan / SUV)</option>
                  <option value="7">7+ Seats (MUV / Family)</option>
                  <option value="20">20+ Seats (Mini Bus)</option>
                  <option value="40">40+ Seats (Large Coach)</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: "#666", textTransform: "uppercase", marginBottom: 6, display: "block" }}>
                  Sort Order
                </label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "1px solid #ddd",
                    fontSize: 14,
                    background: "#fff",
                  }}
                >
                  <option value="featured">Featured First</option>
                  <option value="priceAsc">Price: Low to High</option>
                  <option value="priceDesc">Price: High to Low</option>
                  <option value="seating">Seating Capacity</option>
                  <option value="newest">Recently Added</option>
                </select>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    flex: 1,
                    padding: "11px 18px",
                    borderRadius: 8,
                    fontWeight: 600,
                    fontSize: 14,
                  }}
                >
                  🔍 Find Vehicles
                </button>
              </div>
            </div>
          </form>

          {/* Quick Vehicle Type Pill Filters */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18, paddingTop: 16, borderTop: "1px solid #f0f0f0", alignItems: "center" }}>
            <span style={{ fontSize: 13, color: "#777", fontWeight: 600, marginRight: 6 }}>Vehicle Category:</span>
            {[
              { id: "", label: "All Vehicles" },
              { id: "car", label: "🚗 Cars & Sedans" },
              { id: "four_wheeler", label: "🚙 4-Wheelers & SUVs" },
              { id: "auto", label: "🛺 Auto Rickshaws" },
              { id: "bus", label: "🚌 Buses & Coaches" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setVehicleType(btn.id)}
                style={{
                  padding: "6px 14px",
                  borderRadius: 20,
                  fontSize: 13,
                  fontWeight: 500,
                  border: vehicleType === btn.id ? "1px solid var(--pink-700, #8B1E3F)" : "1px solid #e2e8f0",
                  background: vehicleType === btn.id ? "var(--pink-50, #FDF2F4)" : "#fff",
                  color: vehicleType === btn.id ? "var(--pink-700, #8B1E3F)" : "#4b5563",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: "#1f2937" }}>
            Available Fleet ({total})
          </h2>
          <div style={{ fontSize: 13, color: "#6b7280" }}>
            Showing verified vehicle listings with direct booking & quotes
          </div>
        </div>

        {/* Vehicle Cards Grid */}
        {loading ? (
          <div style={{ padding: "80px 20px", textAlign: "center", color: "#888" }}>
            <div style={{ fontSize: 28, marginBottom: 12 }}>🚗</div>
            Loading available vehicles...
          </div>
        ) : vehicles.length === 0 ? (
          <div
            style={{
              padding: "60px 20px",
              textAlign: "center",
              background: "#fff",
              borderRadius: 16,
              border: "1px dashed #cbd5e1",
            }}
          >
            <div style={{ fontSize: 44, marginBottom: 12 }}>🚘</div>
            <h3 style={{ margin: "0 0 8px", color: "#374151" }}>No vehicles match your criteria</h3>
            <p style={{ color: "#6b7280", margin: "0 0 20px" }}>
              Try adjusting your filters, location, or selecting another vehicle type.
            </p>
            <button
              type="button"
              onClick={() => {
                setServiceType("");
                setVehicleType("");
                setCity("");
                setSeating("");
                setQ("");
                loadVehicles();
              }}
              className="btn btn-primary"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-6 sm:[grid-template-columns:repeat(auto-fill,minmax(340px,1fr))]">
            {vehicles.map((v) => {
              const mainImg =
                v.images && v.images.length > 0
                  ? v.images[0]
                  : "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?q=80&w=1200&auto=format&fit=crop";

              return (
                <div
                  key={v._id}
                  className="bg-white rounded-xl sm:rounded-2xl overflow-hidden shadow-sm border border-[#f0f0f0] flex flex-col transition-all"
                >
                  {/* Vehicle Image Container */}
                  <div className="relative h-28 sm:h-[210px] w-full bg-[#eee] overflow-hidden">
                    <img
                      src={cldUrl(mainImg, "f_auto,q_auto,w_600")}
                      alt={v.name}
                      width={600}
                      height={360}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      loading="lazy"
                      decoding="async"
                    />

                    {/* Badge */}
                    <div className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 bg-black/70 backdrop-blur-xs text-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold truncate max-w-[75%]">
                      {getVehicleBadge(v)}
                    </div>

                    {/* City Tag */}
                    <div className="absolute bottom-1.5 left-1.5 sm:bottom-3 sm:left-3 bg-white/92 text-gray-800 px-2 py-0.5 sm:px-2.5 sm:py-[3px] rounded-xl text-[10px] sm:text-xs font-semibold shadow-xs">
                      📍 {v.city}
                    </div>

                    {v.featured && (
                      <div className="hidden sm:block absolute top-3 right-3 bg-[#EAB308] text-[#713F12] px-2 py-[3px] rounded-xl text-[11px] font-bold">
                        ⭐ Featured
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-2.5 sm:p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-1 sm:mb-1.5 gap-1">
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-xs font-bold uppercase text-brand-700 block truncate">
                          {v.brand}
                        </span>
                        <h3 className="text-[13px] sm:text-lg font-bold m-0 sm:mt-0.5 text-gray-900 truncate sm:whitespace-normal">
                          {v.name}
                        </h3>
                      </div>
                      <div className="text-[11px] sm:text-[13px] font-bold text-[#D97706] flex items-center gap-0.5 shrink-0">
                        ★ {v.rating || "5.0"}
                      </div>
                    </div>

                    <p className="hidden sm:block text-[13px] text-[#6b7280] m-0 mb-4 leading-relaxed">
                      <span className="line-clamp-2">
                        {v.description || "Well-maintained vehicle for weddings, parties, and personal rentals."}
                      </span>
                    </p>

                    {/* Compact mobile spec line */}
                    <div className="sm:hidden text-[10px] text-gray-500 mb-2 truncate">
                      👥 {v.seatingCapacity} Seats · {v.fuelType}
                    </div>

                    {/* Quick Specs Chips (Tablet/Desktop) */}
                    <div className="hidden sm:flex gap-2 flex-wrap mb-[18px]">
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563" }}>
                        👥 {v.seatingCapacity} Seats
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563", textTransform: "capitalize" }}>
                        ⛽ {v.fuelType}
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563", textTransform: "capitalize" }}>
                        ⚙️ {v.transmission}
                      </span>
                      <span style={{ fontSize: 12, background: "#f3f4f6", padding: "4px 8px", borderRadius: 6, color: "#4b5563" }}>
                        🔒 {v.registrationNumber}
                      </span>
                    </div>

                    {/* Pricing Block */}
                    <div className="mt-auto pt-2 sm:pt-3.5 border-t border-gray-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5 sm:gap-2">
                      <div>
                        {v.supportedServices.includes("rental") && v.rentalPricing?.pricePerDay > 0 ? (
                          <div>
                            <span className="hidden sm:block text-[11px] text-gray-400">Rental from</span>
                            <span className="text-sm sm:text-lg font-extrabold text-brand-700">
                              ₹{v.rentalPricing.pricePerDay.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[10px] sm:text-[11px] text-gray-500"> / day</span>
                          </div>
                        ) : v.supportedServices.includes("transport") && v.transportPricing?.baseTripPrice > 0 ? (
                          <div>
                            <span className="hidden sm:block text-[11px] text-gray-400">Trip from</span>
                            <span className="text-sm sm:text-lg font-extrabold text-brand-700">
                              ₹{v.transportPricing.baseTripPrice.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[10px] sm:text-[11px] text-gray-500"> / trip</span>
                          </div>
                        ) : (
                          <div>
                            <span className="hidden sm:block text-[11px] text-gray-400">Custom Service</span>
                            <span className="text-xs sm:text-base font-bold text-brand-700">
                              Quote on Request
                            </span>
                          </div>
                        )}
                      </div>

                      <Link
                        href={`/vehicles/${v._id}`}
                        to={`/vehicles/${v._id}`}
                        className="btn btn-primary w-full sm:w-auto text-center py-1.5 sm:py-2 px-2.5 sm:px-[18px] rounded-lg text-[11px] sm:text-[13px] font-semibold no-underline"
                      >
                        <span className="sm:hidden">Book →</span>
                        <span className="hidden sm:inline">View & Book →</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Explainer Section */}
        <section
          style={{
            marginTop: 60,
            background: "#fff",
            borderRadius: 20,
            padding: "40px 32px",
            border: "1px solid #f0f0f0",
            boxShadow: "0 6px 24px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ textAlign: "center", maxWidth: 700, margin: "0 auto 36px" }}>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "#111827", margin: "0 0 10px" }}>
              Two Transparent Vehicle Services
            </h2>
            <p style={{ color: "#6b7280", margin: 0, fontSize: 15 }}>
              Choose whether you want self-drive flexibility or seamless chauffeur-driven wedding event transport.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 24 }}>
            <div style={{ background: "var(--pink-50, #FDF2F4)", padding: 24, borderRadius: 14, border: "1px solid rgba(139,30,63,0.1)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>⏱️</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--pink-700, #8B1E3F)", margin: "0 0 8px" }}>
                Service A: Rent a Vehicle for a Period
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: 0 }}>
                Rent cars, four-wheelers, or autos for hours or days. Backend checks strictly prevent double bookings. Complete price breakdown with included KMs and security deposit is visible upfront.
              </p>
            </div>

            <div style={{ background: "#F0FDF4", padding: 24, borderRadius: 14, border: "1px solid rgba(22,101,52,0.1)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🚌</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#166534", margin: "0 0 8px" }}>
                Service B: Book a Vehicle for Transport
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: 0 }}>
                Hassle-free wedding transport, guest airport pickup/drop, and grand Barat procession. Supports luxury sedans, autos, and large Volvo buses with verified chauffeurs.
              </p>
            </div>

            <div style={{ background: "#EFF6FF", padding: 24, borderRadius: 14, border: "1px solid rgba(30,64,175,0.1)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🤝</div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#1E40AF", margin: "0 0 8px" }}>
                Own Vehicles? List & Earn With FlipsAura
              </h3>
              <p style={{ fontSize: 14, color: "#4b5563", lineHeight: 1.6, margin: "0 0 12px" }}>
                Register as a Vehicle Owner/Provider. Add your cars, autos, or buses, set custom hourly/daily rates, and manage incoming wedding requests with ease.
              </p>
              <Link href="/register" to="/register" style={{ fontWeight: 700, color: "#1E40AF", fontSize: 13 }}>
                Register as Vehicle Owner →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
