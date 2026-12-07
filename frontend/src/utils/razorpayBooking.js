import api from "@/api/axios";

/**
 * Dynamically loads the Razorpay Checkout SDK once in the browser.
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Determines whether a booking document belongs to Photography / Videography.
 */
export function isPhotographyBooking(booking) {
  if (!booking) return false;
  if (booking.bookingType === "photography") return true;
  if (String(booking.bookingReference || "").startsWith("BP-PHO-")) return true;
  if (booking.packageDetails?.packageKey) return true;
  const slug = String(booking.item?.category?.slug || "").toLowerCase();
  const name = String(booking.item?.category?.name || "").toLowerCase();
  return slug.includes("photograph") || slug.includes("video") || name.includes("photograph");
}

/**
 * Checks whether a vendor/studio is genuinely verified in persisted backend data.
 */
export function isStudioVerified(vendor) {
  return Boolean(
    vendor?.vendorProfile?.verificationStatus === "approved" ||
    vendor?.vendorProfile?.approved === true
  );
}

/**
 * Resolves display studio name from vendor profile or item title.
 */
export function getStudioDisplayName(item, vendor) {
  return (
    vendor?.vendorProfile?.businessName ||
    item?.vendor?.vendorProfile?.businessName ||
    item?.title ||
    vendor?.name ||
    "Photography Studio"
  );
}

/**
 * Executes Razorpay payment order creation, modal checkout, signature verification,
 * and backend failure/cancellation recording for an existing booking document.
 */
export async function executeRazorpayBookingPayment({
  booking,
  prefill = {},
  description = "",
  onOrderReady,
  onVerifying,
  onSuccess,
  onFailure,
  onCancel,
}) {
  if (!booking?._id) {
    throw new Error("Valid booking is required before starting payment.");
  }

  const sdkReady = await loadRazorpayScript();
  if (!sdkReady || !window.Razorpay) {
    throw new Error("Razorpay payment gateway failed to load. Please check your connection and try again.");
  }

  const { data: orderRes } = await api.post("/api/payment/create-order", {
    bookingId: booking._id,
  });
  if (!orderRes?.ok || !orderRes?.data?.orderId) {
    throw new Error(orderRes?.error || "Could not initialize Razorpay order.");
  }

  const orderData = orderRes.data;
  if (typeof onOrderReady === "function") {
    onOrderReady(orderData);
  }

  const recordFailure = async (reason) => {
    try {
      await api.post("/api/payment/failure", {
        bookingId: booking._id,
        orderId: orderData.orderId,
        reason,
      });
    } catch {
      // Non-fatal telemetry/retry state update; booking stays pending cleanly
    }
  };

  let terminalHandled = false;

  const rzpOptions = {
    key: orderData.keyId,
    amount: orderData.amount,
    currency: orderData.currency || "INR",
    order_id: orderData.orderId,
    name: "Beplanr by FlipsAura",
    description:
      description ||
      `${booking.packageDetails?.title || booking.item?.title || "Photography Package"}${
        orderData.bookingReference ? ` (${orderData.bookingReference})` : ""
      }`,
    prefill: {
      name: prefill.name || booking.name || "",
      email: prefill.email || booking.email || "",
      contact: prefill.phone || booking.phone || "",
    },
    notes: {
      bookingId: String(booking._id),
      bookingReference: orderData.bookingReference || booking.bookingReference || "",
    },
    theme: { color: "#8B1E3F" },
    handler: async (resp) => {
      terminalHandled = true;
      if (typeof onVerifying === "function") {
        onVerifying(true);
      }
      try {
        const { data: verifyRes } = await api.post("/api/payment/verify", {
          bookingId: booking._id,
          razorpay_order_id: resp.razorpay_order_id,
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_signature: resp.razorpay_signature,
        });
        if (!verifyRes?.ok || !verifyRes?.data?.booking) {
          throw new Error(verifyRes?.error || "Payment verification failed.");
        }
        const verifiedBooking = verifyRes.data.booking;
        if (verifiedBooking.status !== "paid" && verifiedBooking.status !== "confirmed") {
          throw new Error("Payment was not marked confirmed by the server.");
        }
        if (typeof onSuccess === "function") {
          onSuccess(verifiedBooking, verifyRes);
        }
      } catch (err) {
        const msg = err?.response?.data?.error || err.message || "Payment verification failed.";
        if (typeof onFailure === "function") {
          onFailure(msg);
        }
      } finally {
        if (typeof onVerifying === "function") {
          onVerifying(false);
        }
      }
    },
    modal: {
      ondismiss: async () => {
        if (terminalHandled) return;
        terminalHandled = true;
        const reason = "Payment window closed before completion.";
        await recordFailure(reason);
        if (typeof onCancel === "function") {
          onCancel("Payment was cancelled. Your booking draft is saved as pending so you can retry anytime.");
        } else if (typeof onFailure === "function") {
          onFailure("Payment was cancelled. You can retry anytime.");
        }
      },
    },
  };

  const rzp = new window.Razorpay(rzpOptions);
  rzp.on("payment.failed", async (response) => {
    if (terminalHandled) return;
    terminalHandled = true;
    const reason =
      response?.error?.description ||
      response?.error?.reason ||
      "Payment failed at Razorpay gateway.";
    await recordFailure(reason);
    if (typeof onFailure === "function") {
      onFailure(`${reason} Your pending booking is preserved — click Retry Payment to try again.`);
    }
  });

  rzp.open();
  return orderData;
}
