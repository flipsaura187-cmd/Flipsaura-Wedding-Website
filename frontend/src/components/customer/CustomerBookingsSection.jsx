import React, { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import Link from "@/compat/Link";
import {
  Calendar,
  Store,
  Eye,
  Phone,
  XCircle,
  MessageCircle,
  Mail,
  MapPin,
  X,
  Search,
} from "lucide-react";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchCustomerDashboard } from "@/store/customerSlice";
import ServiceTrackingTimeline from "@/components/customer/ServiceTrackingTimeline";

const STATUS_FILTERS = [
  { id: "all", label: "All Bookings" },
  { id: "active", label: "Upcoming / Active" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export default function CustomerBookingsSection({ bookings = [], loading = false, onRefresh }) {
  const dispatch = useDispatch();
  const { showToast, confirm } = useToast();

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [contactVendorBooking, setContactVendorBooking] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const st = String(b.status || "pending").toLowerCase();
      if (filter === "active" && !["pending", "paid", "confirmed", "scheduled", "in_progress"].includes(st)) {
        return false;
      }
      if (filter === "pending" && st !== "pending") return false;
      if (filter === "completed" && st !== "completed") return false;
      if (filter === "cancelled" && !["cancelled", "rejected", "failed"].includes(st)) return false;

      if (q) {
        const title = (b.item?.title || "").toLowerCase();
        const vendor = (b.vendor?.vendorProfile?.businessName || b.vendor?.name || "").toLowerCase();
        const bid = String(b._id || "").toLowerCase();
        if (!title.includes(q) && !vendor.includes(q) && !bid.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, filter, search]);

  const handleCancel = async (b) => {
    const result = await confirm({
      title: "Cancel This Booking?",
      message: `Are you sure you want to cancel your booking for "${b.item?.title || "Service"}"?`,
      confirmLabel: "Confirm Cancellation",
      danger: true,
      showReasonInput: true,
      reasonPlaceholder: "Reason for cancellation (e.g. date changed, plans updated)...",
    });

    if (!result?.confirmed) return;

    setCancellingId(b._id);
    try {
      const { data } = await api.post(`/api/bookings/${b._id}/cancel`, {
        reason: result.reason || "Cancelled by customer",
      });
      if (data?.ok) {
        showToast("Booking cancelled successfully.", "info");
        await dispatch(fetchCustomerDashboard());
        if (onRefresh) await onRefresh();
      } else {
        showToast(data?.error || "Could not cancel booking.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.error || "Cancellation failed.", "error");
    } finally {
      setCancellingId(null);
    }
  };

  const openDetails = async (b) => {
    setSelectedBooking(b);
    try {
      const { data } = await api.get(`/api/bookings/${b._id}`);
      if (data?.ok && data.data?.booking) {
        setSelectedBooking(data.data.booking);
      }
    } catch {
      // keep existing populated object
    }
  };

  if (loading && bookings.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2].map((n) => (
          <div key={n} className="h-44 rounded-3xl bg-white border border-brand-100 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-brand-100 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filter === f.id
                  ? "bg-brand-600 text-white shadow-xs"
                  : "bg-brand-50/50 text-ink/80 hover:bg-brand-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service, vendor, ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-brand-100 p-10 text-center space-y-3">
          <h3 className="font-serif text-xl font-bold text-ink">No Bookings Match This Filter</h3>
          <p className="text-sm text-muted">
            {bookings.length === 0
              ? "You haven't booked any wedding services yet. Start exploring vendors!"
              : "Try clearing the filter or search text."}
          </p>
          <Link
            href="/listings"
            className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white text-xs sm:text-sm font-bold"
          >
            Explore Services →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const vendorObj = b.vendor || b.item?.vendor;
            const vendorName =
              vendorObj?.vendorProfile?.businessName ||
              vendorObj?.name ||
              "Verified Vendor";
            const isPaid =
              b.paymentStatus === "paid" ||
              Boolean(b.payment?.paidAt) ||
              ["paid", "confirmed", "scheduled", "in_progress", "completed"].includes(b.status);
            const canCancel = !["completed", "cancelled", "rejected", "in_progress"].includes(
              String(b.status || "").toLowerCase()
            );
            const statusColor =
              b.status === "completed"
                ? "bg-sky-50 text-sky-700 border-sky-200"
                : ["confirmed", "paid", "scheduled", "in_progress"].includes(b.status)
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : ["cancelled", "rejected", "failed"].includes(b.status)
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-amber-50 text-amber-700 border-amber-200";

            return (
              <div
                key={b._id}
                className="bg-white rounded-3xl border border-brand-100 shadow-xs p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  {/* Left: Photo + Meta */}
                  <div className="flex gap-4 min-w-0">
                    <img
                      src={
                        b.item?.images?.[0]
                          ? cldUrl(b.item.images[0], "f_auto,q_auto,w_320")
                          : "/images/categories/venues.webp"
                      }
                      alt={b.item?.title || "Service"}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border border-brand-100 shrink-0"
                    />

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-muted bg-slate-100 px-2 py-0.5 rounded-md">
                          #{String(b._id).slice(-8).toUpperCase()}
                        </span>
                        {b.item?.category?.name && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                            {b.item.category.name}
                          </span>
                        )}
                      </div>

                      <h3 className="font-serif text-lg font-bold text-ink truncate">
                        {b.item?.title || "Wedding Service"}
                      </h3>

                      <div className="text-xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink/80">
                          <Store className="w-3.5 h-3.5 text-brand-600" /> {vendorName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-brand-600" /> {b.eventDate || "Date TBD"}
                        </span>
                        {(b.packageName || b.room?.name) && (
                          <span className="text-brand-700 font-semibold">
                            Package: {b.packageName || b.room?.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Price + Badges */}
                  <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                    <div className="text-xl font-extrabold text-brand-700">
                      ₹{Number(b.amount || 0).toLocaleString("en-IN")}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : b.status === "failed"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {isPaid ? "Payment Paid" : b.status === "failed" ? "Payment Failed" : "Payment Pending"}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${statusColor}`}
                      >
                        {String(b.status || "pending").replace("_", " ")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Compact Service Tracking Timeline */}
                <div className="pt-3 border-t border-brand-50">
                  <ServiceTrackingTimeline booking={b} compact />
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-brand-50">
                  <button
                    type="button"
                    onClick={() => openDetails(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 text-ink text-xs font-bold hover:bg-brand-50 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-brand-600" /> View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactVendorBooking(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" /> Contact Vendor
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === b._id}
                      onClick={() => handleCancel(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/60 text-rose-700 text-xs font-bold hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancellingId === b._id ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Details + Full Tracking Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl border border-brand-100 shadow-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-brand-100 pb-4">
              <div>
                <span className="font-mono text-xs text-muted">
                  Booking #{String(selectedBooking._id).toUpperCase()}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink">
                  {selectedBooking.item?.title || "Service Booking"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ServiceTrackingTimeline booking={selectedBooking} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-surface p-4 rounded-2xl border border-brand-100">
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">Event Date</span>
                <span className="font-semibold text-ink">{selectedBooking.eventDate || "—"}</span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">Total Paid</span>
                <span className="font-extrabold text-brand-700">
                  ₹{Number(selectedBooking.amount || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">Package</span>
                <span className="font-semibold text-ink">
                  {selectedBooking.packageName || selectedBooking.room?.name || "Standard Service"}
                </span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">Transaction Ref</span>
                <span className="font-mono text-xs text-ink">
                  {selectedBooking.payment?.paymentId || selectedBooking.payment?.orderId || "—"}
                </span>
              </div>
              {selectedBooking.address && (
                <div className="sm:col-span-2">
                  <span className="text-muted block text-[11px] font-bold uppercase">Event Address</span>
                  <span className="font-medium text-ink">{selectedBooking.address}</span>
                </div>
              )}
              {selectedBooking.notes && (
                <div className="sm:col-span-2">
                  <span className="text-muted block text-[11px] font-bold uppercase">Notes</span>
                  <span className="text-ink/80">{selectedBooking.notes}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Approved Vendor Contact Modal */}
      {contactVendorBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setContactVendorBooking(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-brand-100 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const vendorObj = contactVendorBooking.vendor || contactVendorBooking.item?.vendor || {};
              const businessName =
                vendorObj?.vendorProfile?.businessName ||
                vendorObj?.name ||
                contactVendorBooking.item?.title ||
                "Verified Partner";
              const approvedPhone =
                vendorObj?.vendorProfile?.whatsapp ||
                vendorObj?.vendorProfile?.ownerPhone ||
                contactVendorBooking.item?.contactPhone ||
                vendorObj?.phone ||
                "";
              const approvedEmail =
                contactVendorBooking.item?.contactEmail ||
                (vendorObj?.email && !vendorObj.email.endsWith(".local") ? vendorObj.email : "");
              const city =
                vendorObj?.vendorProfile?.city || contactVendorBooking.item?.city || "";

              return (
                <>
                  <div className="flex items-start justify-between gap-2 border-b border-brand-100 pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Approved Vendor Contact
                      </span>
                      <h3 className="font-serif text-xl font-bold text-ink">{businessName}</h3>
                      {city && (
                        <p className="text-xs text-muted flex items-center gap-1 mt-0.5 m-0">
                          <MapPin className="w-3.5 h-3.5 text-brand-500" /> {city}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setContactVendorBooking(null)}
                      className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    {approvedPhone ? (
                      <div className="flex items-center justify-between p-3 rounded-2xl bg-surface border border-brand-100">
                        <span className="font-semibold text-ink">{approvedPhone}</span>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${approvedPhone}`}
                            className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                          >
                            Call
                          </a>
                          <a
                            href={`https://wa.me/${approvedPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                              `Hello ${businessName}, regarding my Beplanr booking #${String(contactVendorBooking._id).slice(-8).toUpperCase()} for ${contactVendorBooking.item?.title || "service"}.`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        Direct vendor phone unavailable. Contact Beplanr Concierge for assistance.
                      </p>
                    )}

                    {approvedEmail && (
                      <a
                        href={`mailto:${approvedEmail}`}
                        className="flex items-center gap-2 p-3 rounded-2xl bg-surface border border-brand-100 text-xs font-semibold text-ink hover:border-brand-300"
                      >
                        <Mail className="w-4 h-4 text-brand-600" />
                        <span>{approvedEmail}</span>
                      </a>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
