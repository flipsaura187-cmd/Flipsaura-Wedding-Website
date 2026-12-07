"use client";
import { useCallback, useEffect, useState } from "react";
import { Lock, ShieldAlert, RefreshCw, ArrowLeft } from "lucide-react";
import { useParams } from "@/compat/navigation";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import api from "@/api/axios";
import BookingReceiptView from "@/components/photography/BookingReceiptView";

export default function BookingConfirmationPage() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState({ status: 0, message: "" });

  const fetchBooking = useCallback(async () => {
    if (!id || !user) return;
    setLoading(true);
    setErrorState({ status: 0, message: "" });
    try {
      const { data: res } = await api.get(`/api/bookings/${id}`);
      if (!res?.ok || !res?.data?.booking) {
        throw new Error(res?.error || "Could not load booking details.");
      }
      setBooking(res.data.booking);
    } catch (err) {
      const status = err?.response?.status || 500;
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Failed to fetch booking confirmation.";
      setErrorState({ status, message: msg });
      setBooking(null);
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    fetchBooking();
  }, [authLoading, user, fetchBooking]);

  if (authLoading || (user && loading)) {
    return (
      <section className="min-h-[80vh] bg-ivory py-16">
        <div className="max-w-container mx-auto px-4 text-center">
          <div className="inline-block rounded-2xl border border-gold/40 bg-alabaster px-8 py-6 text-wine font-serif text-lg font-semibold animate-pulse shadow-sm">
            Verifying booking &amp; receipt details…
          </div>
        </div>
      </section>
    );
  }

  if (!user) {
    const nextUrl = `/bookings/${id}/confirmation`;
    return (
      <section className="min-h-[80vh] bg-ivory py-16 px-4">
        <div className="max-w-md mx-auto rounded-3xl border border-gold/50 bg-alabaster p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-champagne mx-auto flex items-center justify-center text-wine">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-ink">Sign In Required</h1>
          <p className="text-sm text-muted">
            Booking confirmations and downloadable receipts are private to the booking owner. Please sign in to verify access.
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(nextUrl)}`}
            className="inline-block w-full py-3 px-4 rounded-xl bg-wine hover:bg-[#731833] text-white font-bold text-sm transition"
          >
            Sign In to View Confirmation
          </Link>
        </div>
      </section>
    );
  }

  if (errorState.status) {
    const isForbidden = errorState.status === 403;
    const isNotFound = errorState.status === 404 || errorState.status === 400;
    return (
      <section className="min-h-[80vh] bg-ivory py-16 px-4">
        <div className="max-w-lg mx-auto rounded-3xl border border-rose-200 bg-alabaster p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 mx-auto flex items-center justify-center text-rose-700">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-ink">
            {isForbidden
              ? "Access Restricted"
              : isNotFound
                ? "Booking Not Found"
                : "Unable to Load Booking"}
          </h1>
          <p className="text-sm text-muted">
            {isForbidden
              ? "You do not have permission to view this booking confirmation. Please verify you are signed in with the account used during checkout."
              : errorState.message}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 rounded-xl bg-wine hover:bg-[#731833] px-4 py-2.5 text-xs font-bold text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to My Bookings</span>
            </Link>
            {!isForbidden && !isNotFound && (
              <button
                type="button"
                onClick={fetchBooking}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold/50 bg-white hover:bg-champagne/40 px-4 py-2.5 text-xs font-bold text-ink transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[85vh] bg-ivory py-8 md:py-12">
      <div className="max-w-container mx-auto px-4 sm:px-6 space-y-5">
        <div>
          <Link
            href="/account"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-wine transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Bookings</span>
          </Link>
        </div>

        <BookingReceiptView
          booking={booking}
          onBookingUpdated={async (updated) => {
            if (updated?.item?.title) {
              setBooking(updated);
            } else {
              await fetchBooking();
            }
          }}
        />
      </div>
    </section>
  );
}
