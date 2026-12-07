"use client";
import { useEffect, useState } from "react";
import { Download, ExternalLink, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, useSearchParams } from "@/compat/navigation";
import Link from "@/compat/Link";
import api from "@/api/axios";
import MyInvitationsSection from "@/components/invites/MyInvitationsSection";
import { downloadBookingReceiptPdf } from "@/utils/bookingReceiptPdf";
import { executeRazorpayBookingPayment, isPhotographyBooking } from "@/utils/razorpayBooking";

export default function AccountPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [sp] = useSearchParams();
  const isVerifiedBanner = sp?.get("verified") === "true";
  const newBookingId = sp?.get("booking");
  const initialTab = sp?.get("tab") === "invitations" ? "invitations" : "services";
  const [bookings, setBookings] = useState([]);
  const [vehicleBookings, setVehicleBookings] = useState([]);
  const [invitationsCount, setInvitationsCount] = useState(0);
  const [activeBookingTab, setActiveBookingTab] = useState(initialTab); // "services" | "vehicles" | "invitations"
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState("");
  const [actionFeedback, setActionFeedback] = useState({ type: "", message: "" });

  const confirmedBooking = bookings.find((b) => b._id === newBookingId);

  const loadData = async () => {
    try {
      const [bRes, vRes] = await Promise.allSettled([
        api.get("/api/bookings"),
        api.get("/api/vehicles/customer/bookings"),
      ]);
      if (bRes.status === "fulfilled" && bRes.value?.data?.ok) {
        setBookings(bRes.value.data.data?.bookings || bRes.value.data.bookings || []);
      }
      if (vRes.status === "fulfilled" && vRes.value?.data?.ok) {
        setVehicleBookings(vRes.value.data.data?.bookings || []);
      }
    } catch (err) {
      console.warn("Failed to load bookings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDownloadBookingPdf = async (bookingRow) => {
    if (!bookingRow?._id) return;
    setActionBusyId(`pdf:${bookingRow._id}`);
    setActionFeedback({ type: "", message: "" });
    try {
      const { data: res } = await api.get(`/api/bookings/${bookingRow._id}`);
      const fullBooking = res?.data?.booking || bookingRow;
      const filename = downloadBookingReceiptPdf(fullBooking);
      setActionFeedback({ type: "success", message: `Downloaded receipt ${filename}` });
    } catch (err) {
      setActionFeedback({
        type: "error",
        message: err?.response?.data?.error || err.message || "Could not download PDF receipt.",
      });
    } finally {
      setActionBusyId("");
    }
  };

  const handleRetryBookingPayment = async (bookingRow) => {
    if (!bookingRow?._id) return;
    setActionBusyId(`retry:${bookingRow._id}`);
    setActionFeedback({ type: "", message: "" });
    try {
      await executeRazorpayBookingPayment({
        booking: bookingRow,
        description: `${bookingRow.packageDetails?.title || bookingRow.item?.title || "Photography Booking"}`,
        onSuccess: async (verifiedBooking) => {
          setActionBusyId("");
          await loadData();
          router.push(`/bookings/${verifiedBooking._id}/confirmation`);
        },
        onFailure: async (msg) => {
          setActionBusyId("");
          setActionFeedback({ type: "error", message: msg });
          await loadData();
        },
        onCancel: async (msg) => {
          setActionBusyId("");
          setActionFeedback({ type: "warning", message: msg });
          await loadData();
        },
      });
    } catch (err) {
      setActionBusyId("");
      setActionFeedback({
        type: "error",
        message: err?.response?.data?.error || err.message || "Unable to retry payment.",
      });
    }
  };

  if (authLoading) {
    return (
      <div className="w-full px-4 sm:px-6 lg:px-10 py-20 text-center text-brand-600 font-semibold animate-pulse">
        Loading account details…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-2xl border border-line p-8 shadow-sm">
          <div className="text-4xl mb-3">🔒</div>
          <h2 className="font-serif text-2xl font-bold text-ink mb-2">Sign in required</h2>
          <p className="text-muted text-sm mb-6">
            Please sign in to view your bookings and account profile.
          </p>
          <Link
            href="/login?next=/account"
            className="inline-block w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition"
          >
            Sign In →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="py-10 md:py-14 bg-white min-h-[75vh] w-full">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        {/* Booking Confirmed Banner upon successful checkout */}
        {newBookingId && (
          <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200 text-emerald-950 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="text-3xl shrink-0">🎉</span>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-wider">
                    Payment Successful
                  </span>
                  <span className="text-xs font-semibold text-emerald-800">
                    Booking ID: #{newBookingId}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-emerald-950 text-lg md:text-xl">
                  Booking Confirmed!
                </h3>
                <p className="text-xs sm:text-sm text-emerald-900/90 mt-1 leading-relaxed">
                  {confirmedBooking?.item?.title ? (
                    <>
                      Your reservation for <strong>{confirmedBooking.item.title}</strong> scheduled for{" "}
                      <strong className="underline decoration-emerald-500 underline-offset-2">
                        📅 {confirmedBooking.eventDate || "your requested date"}
                      </strong>{" "}
                      has been received and confirmed.
                    </>
                  ) : (
                    <>
                      Your payment was received and your booking is confirmed! Details have been sent to your email.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {(() => {
                const vendorPhone =
                  confirmedBooking?.item?.contactPhone ||
                  confirmedBooking?.vendor?.phone ||
                  confirmedBooking?.item?.vendor?.phone ||
                  "";
                const cleanVendorPhone = String(vendorPhone).replace(/\D/g, "").slice(-10);
                if (!cleanVendorPhone) return null;
                return (
                  <a
                    href={`https://wa.me/91${cleanVendorPhone}?text=${encodeURIComponent(
                      `Hi ${confirmedBooking?.item?.title || "Hotel/Vendor"}! I just paid and confirmed booking #${newBookingId} on Beplanr for date ${
                        confirmedBooking?.eventDate || "my event date"
                      }.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-700/20 transition inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <span>🏨</span>
                    <span>WhatsApp Vendor ({cleanVendorPhone})</span>
                  </a>
                );
              })()}

              <a
                href={`https://wa.me/916202442499?text=${encodeURIComponent(
                  `Hi Beplanr! I just paid and confirmed booking #${newBookingId} for ${
                    confirmedBooking?.item?.title || "service"
                  } on date ${confirmedBooking?.eventDate || "my event date"}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <span>💬</span>
                <span>Connect with Admin</span>
              </a>
            </div>
          </div>
        )}
        {isVerifiedBanner && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-sm flex items-start gap-3">
            <span className="text-2xl">🎉</span>
            <div>
              <h3 className="font-bold text-emerald-950 text-base">
                WhatsApp Number Verified Successfully!
              </h3>
              <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                Welcome to Beplanr, <strong>{user.name}</strong>! Your account is active and you are signed in.
              </p>
            </div>
          </div>
        )}

        <div className="bg-brand-50/70 p-6 sm:p-8 rounded-2xl border border-brand-100 mb-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-3xl font-bold text-ink">Hi, {user.name}</h1>
              <span className="capitalize font-semibold text-xs px-2.5 py-0.5 rounded-full bg-brand-100 text-brand-800 border border-brand-200">
                {user.role}
              </span>
            </div>
            <div className="text-muted text-sm mt-2 flex flex-wrap items-center gap-y-1 gap-x-3">
              <span>📧 {user.email}</span>
              {user.phone && (
                <span className="inline-flex items-center gap-1.5 font-mono text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 text-xs">
                  <span>💬 +91 {user.phone}</span>
                  <span className="text-[10px] bg-emerald-600 text-white font-bold px-1.5 py-0.2 rounded-full uppercase">Verified ✓</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
          <h2 className="font-serif text-2xl font-bold text-ink">Your Bookings</h2>
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-gray-100 border border-gray-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveBookingTab("services")}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeBookingTab === "services"
                  ? "bg-white text-ink shadow-xs"
                  : "text-gray-600 hover:text-ink"
              }`}
            >
              Services & Venues ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveBookingTab("vehicles")}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeBookingTab === "vehicles"
                  ? "bg-white text-ink shadow-xs"
                  : "text-gray-600 hover:text-ink"
              }`}
            >
              🚗 Vehicles & Fleet ({vehicleBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveBookingTab("invitations")}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeBookingTab === "invitations"
                  ? "bg-white text-ink shadow-xs"
                  : "text-gray-600 hover:text-ink"
              }`}
            >
              💌 My Invitations{invitationsCount > 0 ? ` (${invitationsCount})` : ""}
            </button>
          </div>
        </div>

        {activeBookingTab === "invitations" ? (
          <MyInvitationsSection onCountChange={setInvitationsCount} />
        ) : loading ? (
          <div className="py-12 text-center text-brand-600 font-semibold animate-pulse">
            Loading bookings…
          </div>
        ) : activeBookingTab === "vehicles" ? (
          vehicleBookings.length === 0 ? (
            <div className="p-12 text-center bg-brand-50/50 rounded-2xl border border-brand-100 text-muted">
              <p className="mb-3">You haven't booked any rental cars or transport yet.</p>
              <Link
                href="/vehicles"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-xs"
              >
                <span>🚗 Explore Vehicles Fleet →</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {vehicleBookings.map((vb) => {
                const v = vb.vehicle;
                return (
                  <div
                    key={vb._id}
                    className="p-5 rounded-2xl border border-brand-100 bg-white shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      {v?.images?.[0] ? (
                        <img
                          src={v.images[0]}
                          alt={v.name}
                          className="w-20 h-16 rounded-xl object-cover border border-line shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-16 rounded-xl bg-gray-100 flex items-center justify-center text-2xl shrink-0">
                          🚗
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-ink text-sm sm:text-base">
                            {v ? `${v.brand} ${v.model}` : "Vehicle Booking"}
                          </h4>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-brand-50 text-brand-700 border border-brand-200">
                            {vb.serviceType === "rental" ? "Self-Drive Rental" : "Chauffeur Transport"}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              vb.status === "CONFIRMED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : vb.status === "CANCELLED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {vb.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-1">
                          Booking ID: <span className="font-mono">{vb._id}</span> • City: {vb.city || v?.city || "—"}
                        </p>
                        <p className="text-xs text-ink font-medium mt-0.5">
                          {vb.serviceType === "rental"
                            ? `Dates: ${vb.rentalDetails?.startDate || "—"} to ${vb.rentalDetails?.endDate || "—"}`
                            : `Travel Date: ${vb.transportDetails?.travelDate || "—"} (${vb.transportDetails?.tripType || "trip"})`}
                        </p>
                      </div>
                    </div>

                    <div className="flex md:flex-col items-center md:items-end justify-between gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
                      <div className="text-right">
                        <span className="text-[11px] text-muted block">Estimated Total</span>
                        <span className="text-base font-bold text-brand-700">
                          ₹{Number(vb.priceBreakdown?.totalAmount || vb.priceBreakdown?.quotedAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      {v?._id && (
                        <Link
                          href={`/vehicles/${v._id}`}
                          className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 transition"
                        >
                          View Vehicle →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center bg-brand-50/50 rounded-2xl border border-brand-100 text-muted">
            You haven't booked anything yet.
          </div>
        ) : (
          <div className="space-y-4">
            {actionFeedback.message && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
                  actionFeedback.type === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : actionFeedback.type === "warning"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                {actionFeedback.message}
              </div>
            )}

            {/* Mobile Responsive Cards (< md) */}
            <div className="md:hidden space-y-3">
              {bookings.map((b) => {
                const statusLower = String(b.status || "").toLowerCase();
                const isPaid = statusLower === "paid" || statusLower === "confirmed";
                const isPending = statusLower === "pending";
                const isPhoto = isPhotographyBooking(b);
                const itemPhone =
                  b.item?.contactPhone ||
                  b.vendor?.phone ||
                  b.item?.vendor?.phone ||
                  b.vendor?.vendorProfile?.ownerPhone ||
                  "";
                const cleanItemPhone = String(itemPhone).replace(/\D/g, "").slice(-10);

                return (
                  <div
                    key={b._id}
                    className={`rounded-2xl border p-4 bg-white shadow-xs space-y-3 ${
                      isPhoto ? "border-gold/50 bg-ivory/60" : "border-brand-100"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-serif font-bold text-ink text-base leading-snug">
                          {b.item?.title || "—"}
                        </h4>
                        {b.packageDetails?.title && (
                          <p className="text-xs font-medium text-wine mt-0.5">
                            {b.packageDetails.title}
                          </p>
                        )}
                        {b.bookingReference && (
                          <p className="font-mono text-[11px] text-muted mt-0.5">
                            Ref: {b.bookingReference}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : isPending
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {isPhoto
                          ? isPaid
                            ? "Confirmed & Paid"
                            : isPending
                              ? "Pending Payment"
                              : b.status
                          : b.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs border-t border-brand-50 pt-2.5">
                      <span className="text-muted">Event: <strong className="text-ink">{b.eventDate || "—"}</strong></span>
                      <span className="font-bold text-base text-brand-700">
                        ₹{Number(b.amount || 0).toLocaleString("en-IN")}
                      </span>
                    </div>

                    {isPhoto && isPending && b.payment?.failureReason && (
                      <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-2.5 py-1.5">
                        {b.payment.failureReason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {isPhoto && (
                        <>
                          <Link
                            href={`/bookings/${b._id}/confirmation`}
                            className="inline-flex items-center gap-1 rounded-lg border border-gold/60 bg-white hover:bg-champagne/40 px-3 py-1.5 text-xs font-semibold text-ink transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-wine" />
                            <span>{isPaid ? "View Confirmation" : "Payment Status"}</span>
                          </Link>
                          {isPaid && (
                            <button
                              type="button"
                              disabled={actionBusyId === `pdf:${b._id}`}
                              onClick={() => handleDownloadBookingPdf(b)}
                              className="inline-flex items-center gap-1 rounded-lg bg-wine hover:bg-[#731833] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{actionBusyId === `pdf:${b._id}` ? "Preparing…" : "PDF Receipt"}</span>
                            </button>
                          )}
                          {isPending && (
                            <button
                              type="button"
                              disabled={actionBusyId === `retry:${b._id}`}
                              onClick={() => handleRetryBookingPayment(b)}
                              className="inline-flex items-center gap-1 rounded-lg bg-wine hover:bg-[#731833] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{actionBusyId === `retry:${b._id}` ? "Opening…" : "Retry Payment"}</span>
                            </button>
                          )}
                        </>
                      )}

                      {cleanItemPhone && (
                        <>
                          <a
                            href={`https://wa.me/91${cleanItemPhone}?text=${encodeURIComponent(
                              `Hi ${b.item?.title || "Team"}! Regarding my Beplanr booking ${b.bookingReference || `#${b._id}`} on date ${b.eventDate || "my event"}:`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition"
                          >
                            <span>💬</span>
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={`tel:${cleanItemPhone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-semibold border border-brand-200 transition"
                          >
                            <span>📞</span>
                            <span>Call</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-brand-100 shadow-sm">
              <table className="w-full text-left border-collapse bg-white">
                <thead>
                  <tr className="bg-brand-50/80 border-b border-brand-100 text-xs font-bold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-5">Item &amp; Reference</th>
                    <th className="py-3.5 px-5">Event Date</th>
                    <th className="py-3.5 px-5">Amount</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions &amp; Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-50 text-sm">
                  {bookings.map((b) => {
                    const statusLower = String(b.status || "").toLowerCase();
                    const isPaid = statusLower === "paid" || statusLower === "confirmed";
                    const isPending = statusLower === "pending";
                    const isPhoto = isPhotographyBooking(b);
                    const itemPhone =
                      b.item?.contactPhone ||
                      b.vendor?.phone ||
                      b.item?.vendor?.phone ||
                      b.vendor?.vendorProfile?.ownerPhone ||
                      "";
                    const cleanItemPhone = String(itemPhone).replace(/\D/g, "").slice(-10);

                    return (
                      <tr key={b._id} className="hover:bg-brand-50/30 transition-colors">
                        <td className="py-4 px-5">
                          <div className="font-semibold text-ink">{b.item?.title || "—"}</div>
                          {b.packageDetails?.title && (
                            <div className="text-xs font-medium text-wine mt-0.5">
                              {b.packageDetails.title}
                            </div>
                          )}
                          {b.bookingReference && (
                            <div className="font-mono text-[11px] text-muted mt-0.5">
                              {b.bookingReference}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-5 text-muted">
                          <div>{b.eventDate || "—"}</div>
                          {b.eventTime && (
                            <div className="text-[11px] text-muted/80">{b.eventTime}</div>
                          )}
                        </td>
                        <td className="py-4 px-5 font-bold text-brand-700">
                          ₹{b.amount?.toLocaleString("en-IN")}
                        </td>
                        <td className="py-4 px-5">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                              statusLower === "confirmed" || statusLower === "paid"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : statusLower === "pending"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isPhoto
                              ? isPaid
                                ? "Confirmed & Paid"
                                : isPending
                                  ? "Pending Payment"
                                  : b.status
                              : b.status}
                          </span>
                          {isPhoto && isPending && b.payment?.failureReason && (
                            <div className="text-[11px] text-rose-700 mt-1 max-w-[190px] truncate" title={b.payment.failureReason}>
                              {b.payment.failureReason}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex flex-wrap items-center gap-1.5 justify-end">
                            {isPhoto && (
                              <>
                                <Link
                                  href={`/bookings/${b._id}/confirmation`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ivory hover:bg-champagne/50 text-ink text-xs font-semibold border border-gold/50 transition"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-wine" />
                                  <span>{isPaid ? "View Confirmation" : "View Booking"}</span>
                                </Link>
                                {isPaid && (
                                  <button
                                    type="button"
                                    disabled={actionBusyId === `pdf:${b._id}`}
                                    onClick={() => handleDownloadBookingPdf(b)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wine hover:bg-[#731833] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{actionBusyId === `pdf:${b._id}` ? "PDF…" : "PDF Receipt"}</span>
                                  </button>
                                )}
                                {isPending && (
                                  <button
                                    type="button"
                                    disabled={actionBusyId === `retry:${b._id}`}
                                    onClick={() => handleRetryBookingPayment(b)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wine hover:bg-[#731833] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>{actionBusyId === `retry:${b._id}` ? "Retrying…" : "Retry Payment"}</span>
                                  </button>
                                )}
                              </>
                            )}
                            {cleanItemPhone ? (
                              <>
                                <a
                                  href={`https://wa.me/91${cleanItemPhone}?text=${encodeURIComponent(
                                    `Hi ${b.item?.title || "Team"}! Regarding my Beplanr booking ${b.bookingReference || `#${b._id}`} on date ${b.eventDate || "my event"}:`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition"
                                  title={`WhatsApp ${cleanItemPhone}`}
                                >
                                  <span>💬</span>
                                  <span>WhatsApp</span>
                                </a>
                                <a
                                  href={`tel:${cleanItemPhone}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs font-semibold border border-brand-200 transition"
                                  title={`Call ${cleanItemPhone}`}
                                >
                                  <span>📞</span>
                                  <span>Call</span>
                                </a>
                              </>
                            ) : !isPhoto ? (
                              <span className="text-muted text-xs">—</span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

