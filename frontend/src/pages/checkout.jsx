"use client";
import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useRouter, useSearchParams } from "@/compat/navigation";
import Script from "@/compat/Script";
import { useAuth } from "@/context/AuthContext";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import CartCheckoutView from "@/components/checkout/CartCheckoutView";
import { addDaysIso, computeStayNights, getLocalTodayIso } from "@/lib/hotelDateUtils";
import { computeHotelPaymentBreakdown, isAdvancePaymentCategory } from "@/lib/hotelPaymentUtils";

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const CATEGORY_CONFIGS = {
  mehndi: {
    title: "Mehndi Services",
    badge: "🌿 Mehndi Artist Booking",
    dateLabel: "Mehndi / Function Date *",
    dateHelp: "Select the date when mehndi will be applied",
    optionLabel: "Service For",
    options: ["Bridal Mehndi", "Bride + Family (2-5)", "Guest Group (5+)", "Engagement / Roka"],
    defaultOption: "Bridal Mehndi",
    addressLabel: "Artist Visit Address (Home / Hotel Room) *",
    addressPlaceholder: "e.g. Home address, Colony, Flat/House No., Landmark, or Hotel room where artist will visit",
    addressRequired: true,
    notesLabel: "Special Requests (Optional)",
    notesPlaceholder: "e.g. Prefer organic henna, full hands & feet bridal design, specific timings...",
  },
  hotel: {
    title: "Hotel Stay",
    badge: "🏨 Hotel Room Reservation",
    dateLabel: "Check-in Date *",
    dateHelp: "Night of your arrival",
    showCheckOut: true,
    checkOutLabel: "Check-out Date (Optional)",
    optionLabel: "Total Guests",
    options: ["1 Guest", "2 Guests", "3 - 4 Guests", "Group / Family"],
    defaultOption: "2 Guests",
    isHotelProperty: true, // No user venue address needed — stay is at the hotel itself
    addressRequired: false,
    notesLabel: "Stay Preferences (Optional)",
    notesPlaceholder: "e.g. Early check-in requested, ground floor preference, extra mattress...",
  },
  photography: {
    title: "Photography & Videography",
    badge: "📸 Shoot & Coverage Booking",
    dateLabel: "Shoot / Event Date *",
    dateHelp: "Date of the ceremony or shoot",
    optionLabel: "Occasion Type",
    options: ["Full Wedding & Reception", "Pre-Wedding Shoot", "Engagement / Roka", "Haldi & Sangeet"],
    defaultOption: "Full Wedding & Reception",
    addressLabel: "Shoot Venue / Location *",
    addressPlaceholder: "e.g. Wedding venue name, outdoor location, or city",
    addressRequired: true,
    notesLabel: "Coverage Preferences (Optional)",
    notesPlaceholder: "e.g. Traditional & candid coverage, cinematic drone video, event timings...",
  },
  makeup: {
    title: "Bridal Makeup & Grooming",
    badge: "💄 Makeover & Styling Booking",
    dateLabel: "Function / Event Date *",
    dateHelp: "Date when makeup artist is required",
    showTime: true,
    timeLabel: "Ready-by Time (Optional)",
    timePlaceholder: "e.g. Ready by 5:00 PM",
    optionLabel: "Service For",
    options: ["Bridal Makeup", "Engagement / Reception", "Party Makeup (Family)", "Groom Styling"],
    defaultOption: "Bridal Makeup",
    addressLabel: "Service Location (Home / Bridal Room) *",
    addressPlaceholder: "e.g. Home address or venue bridal changing room",
    addressRequired: true,
    notesLabel: "Styling Preferences (Optional)",
    notesPlaceholder: "e.g. HD / Airbrush makeup preference, saree draping, hair accessories...",
  },
  catering: {
    title: "Food & Catering",
    badge: "🍽️ Catering & Food Service",
    dateLabel: "Event / Serving Date *",
    dateHelp: "Date of dining / feast",
    optionLabel: "Expected Gathering",
    options: ["50 - 100 Guests", "100 - 250 Guests", "250 - 500 Guests", "500+ Guests"],
    defaultOption: "100 - 250 Guests",
    secondaryOptionLabel: "Meal Preference",
    secondaryOptions: ["Pure Vegetarian", "Veg & Non-Veg"],
    defaultSecondaryOption: "Pure Vegetarian",
    addressLabel: "Serving Venue / Event Location *",
    addressPlaceholder: "e.g. Banquet hall, lawn, farmhouse, or community center address",
    addressRequired: true,
    notesLabel: "Menu & Setup Notes (Optional)",
    notesPlaceholder: "e.g. Buffet setup, specific sweet dishes, live counter requirements...",
  },
  venue: {
    title: "Venue & Resort",
    badge: "🏛️ Venue & Hall Booking",
    dateLabel: "Wedding / Event Date *",
    dateHelp: "Date of your main function",
    optionLabel: "Event Slot",
    options: ["Evening / Night", "Day Function", "Full Day (24 Hrs)"],
    defaultOption: "Evening / Night",
    secondaryOptionLabel: "Approx Gathering",
    secondaryOptions: ["100 - 250", "250 - 500", "500 - 1000", "1000+"],
    defaultSecondaryOption: "250 - 500",
    addressLabel: "Your Current City / Base Location *",
    addressPlaceholder: "e.g. Aurangabad, Bihar (for booking paperwork & contact)",
    addressRequired: true,
    notesLabel: "Venue Requirements (Optional)",
    notesPlaceholder: "e.g. Guest rooms needed, lawn + hall combination, decorator setup timing...",
  },
  transport: {
    title: "Wedding Transport",
    badge: "🚗 Vehicle & Travel Booking",
    dateLabel: "Booking / Journey Date *",
    dateHelp: "Date vehicles are required",
    showTime: true,
    timeLabel: "Pickup Time (Optional)",
    timePlaceholder: "e.g. 5:30 PM (Baraat time)",
    optionLabel: "Vehicle Purpose",
    options: ["Baraat Luxury Car", "Guest Pickup & Drop", "Full Day Wedding Hire", "Doli / Bridal Car"],
    defaultOption: "Baraat Luxury Car",
    addressLabel: "Pickup Location / Address *",
    addressPlaceholder: "e.g. Hotel, home, or starting location",
    addressRequired: true,
    showSecondaryAddress: true,
    secondaryAddressLabel: "Drop / Destination Location *",
    secondaryAddressPlaceholder: "e.g. Wedding venue or arrival city",
    notesLabel: "Special Instructions (Optional)",
    notesPlaceholder: "e.g. Flower car decoration requested, route preferences...",
  },
  pandit: {
    title: "Pandit & Priest",
    badge: "🪔 Vedic Priest / Puja Booking",
    dateLabel: "Puja / Wedding Date *",
    dateHelp: "Date of rituals and ceremonies",
    optionLabel: "Ritual Ceremony",
    options: ["Wedding Vivah Sanskar", "Engagement / Tilak", "Satyanarayan Katha", "Griha Pravesh", "Havan / Puja"],
    defaultOption: "Wedding Vivah Sanskar",
    addressLabel: "Puja Location (Home / Mandap Address) *",
    addressPlaceholder: "e.g. Complete home address or wedding mandap venue",
    addressRequired: true,
    notesLabel: "Tradition & Muhurat (Optional)",
    notesPlaceholder: "e.g. Maithil, Bhojpuri, Marwari, South Indian tradition, preferred muhurat...",
  },
  invites: {
    title: "Invites & Gifts",
    badge: "💌 Wedding Cards & Gifts",
    dateLabel: "Required Delivery Date *",
    dateHelp: "Date by which cards/gifts must arrive",
    optionLabel: "Order Type",
    options: ["Printed Wedding Cards", "Digital E-Invite / Video", "Return Gifts & Favours", "Sweets / Hamper Boxes"],
    defaultOption: "Printed Wedding Cards",
    addressLabel: "Complete Shipping / Delivery Address *",
    addressPlaceholder: "e.g. Full delivery address with PIN code & Landmark",
    addressRequired: true,
    notesLabel: "Quantity & Printing Details (Optional)",
    notesPlaceholder: "e.g. Approx 200 cards, Hindi/English wording preference...",
  },
  homesetup: {
    title: "Home Setup (Pandal / DJ / Lights)",
    badge: "🎪 Ghar Setup & Pandal Booking",
    dateLabel: "Setup Required Date *",
    dateHelp: "Date when setup needs to be ready",
    optionLabel: "Required Services",
    options: ["Full Ghar Setup", "Pandal & Tents Only", "DJ & Sound System", "Lighting & Gate Entry"],
    defaultOption: "Full Ghar Setup",
    addressLabel: "House / Setup Location Address *",
    addressPlaceholder: "e.g. House No., Lane / Mohalla, Landmark, City",
    addressRequired: true,
    notesLabel: "Space & Setup Details (Optional)",
    notesPlaceholder: "e.g. Lawn/roof area available, power supply details, color theme...",
  },
  music: {
    title: "Music & Band",
    badge: "🎵 Live Music & Orchestra",
    dateLabel: "Performance Date *",
    dateHelp: "Date of musical program",
    optionLabel: "Event Occasion",
    options: ["Baraat Band & Dhol", "Sangeet / DJ Night", "Live Orchestra & Stage", "Shehnai Welcome"],
    defaultOption: "Baraat Band & Dhol",
    addressLabel: "Performance Venue / Route *",
    addressPlaceholder: "e.g. Baraat starting location, hall or stage venue",
    addressRequired: true,
    notesLabel: "Musical Preferences (Optional)",
    notesPlaceholder: "e.g. Song choices, team size preference, stage timing...",
  },
  planning: {
    title: "Planning & Decor",
    badge: "🎨 Event Planning & Decor Booking",
    dateLabel: "Event / Function Date *",
    dateHelp: "Date when planning & decor setup is required",
    optionLabel: "Decor Theme / Service",
    options: ["Complete Wedding Planning", "Royal Mandap & Stage", "Haldi & Mehndi Floral Decor", "Reception Styling"],
    defaultOption: "Complete Wedding Planning",
    addressLabel: "Event Venue / City Location *",
    addressPlaceholder: "e.g. Banquet hall, marriage garden, or home location",
    addressRequired: true,
    notesLabel: "Theme & Color Palette Notes (Optional)",
    notesPlaceholder: "e.g. Floral theme preference, floral colors, lighting requests...",
  },
  virtual: {
    title: "Virtual Wedding Planning",
    badge: "💻 Online Wedding Concierge",
    dateLabel: "Preferred Wedding / Target Date *",
    dateHelp: "Target wedding or first consultation date",
    optionLabel: "Consultation Package",
    options: ["Full Digital Wedding Planning", "Vendor Shortlisting & Budget", "Design & Timeline Advisory"],
    defaultOption: "Full Digital Wedding Planning",
    addressLabel: "Wedding City / Region *",
    addressPlaceholder: "e.g. Patna, Aurangabad, or destination city",
    addressRequired: true,
    notesLabel: "Session & Planning Notes (Optional)",
    notesPlaceholder: "e.g. Preferred video call slots, guest count estimate...",
  },
  general: {
    title: "Wedding Service",
    badge: "✨ Wedding Service Booking",
    dateLabel: "Event / Service Date *",
    dateHelp: "Date when service is needed",
    optionLabel: "Service Package",
    options: ["Standard Package", "Custom Requirement", "Consultation"],
    defaultOption: "Standard Package",
    addressLabel: "Event / Service Address *",
    addressPlaceholder: "e.g. Venue name or service address in city",
    addressRequired: true,
    notesLabel: "Special Notes (Optional)",
    notesPlaceholder: "e.g. Any special instructions or requests for the vendor...",
  },
};

export default function CheckoutPageCom() {
  const { t } = useTranslation("marketplace");
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const mode = sp.get("mode") || "";
  const itemId = sp.get("itemId");
  const roomId = sp.get("roomId");
  const roomName = sp.get("roomName");
  const packageKey = sp.get("package") || "";
  const packageName = sp.get("packageName") || "";
  const queryDate = sp.get("date") || "";
  const queryEndDate = sp.get("endDate") || "";
  const queryName = sp.get("name") || "";
  const queryPhone = sp.get("phone") || "";
  const queryGuests = sp.get("guests") || "";
  const queryPrice = sp.get("price") ? Number(sp.get("price")) : null;
  const queryPaymentOption = sp.get("paymentOption") || "advance";

  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [hotelPaymentOption, setHotelPaymentOption] = useState(
    queryPaymentOption === "full" ? "full" : "advance"
  );

  // Unified, category-aware checkout form state
  const [form, setForm] = useState({
    name: queryName,
    email: "",
    phone: queryPhone,
    date: queryDate,
    secondaryDate: queryEndDate || (roomId && queryDate ? addDaysIso(queryDate, 1) : ""),
    time: "",
    address: "",
    secondaryAddress: "",
    categoryOption: "",
    secondaryOption: "",
    notes: queryGuests ? `Expected Guests: ${queryGuests}` : "",
  });
  const [roomAvail, setRoomAvail] = useState({
    loading: false,
    available: true,
    remainingRooms: 0,
    nights: 0,
    perNightPrice: queryPrice || 0,
    totalPrice: queryPrice || 0,
    error: "",
  });

  const todayStr = useMemo(() => getLocalTodayIso(), []);

  // Fetch item details
  useEffect(() => {
    if (!itemId) return;
    (async () => {
      try {
        const { data: j } = await api.get(`/api/items/${itemId}`);
        if (j.ok) setItem(j.data.item);
      } catch (err) {
        console.error("Failed to load item:", err);
      }
    })();
  }, [itemId]);

  // Pre-fill user contact info
  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
      }));
    }
  }, [user]);

  // Determine category archetype
  const categoryType = useMemo(() => {
    if (!item) return "general";
    const slug = (item.category?.slug || "").toLowerCase().trim();
    const name = (item.category?.name || "").toLowerCase().trim();
    const title = (item.title || "").toLowerCase();

    if (roomId || roomName) {
      return "hotel";
    }
    if (slug.includes("mehndi") || name.includes("mehndi") || title.includes("mehndi")) {
      return "mehndi";
    }
    if (
      slug === "venues" ||
      slug.includes("venue") ||
      name.includes("venue") ||
      Boolean(item.venueType) ||
      packageKey === "rental" ||
      packageKey === "veg_plate"
    ) {
      return "venue";
    }
    if (
      slug === "hotels" ||
      slug.includes("hotel") ||
      name.includes("hotel") ||
      (Array.isArray(item.rooms) && item.rooms.length > 0)
    ) {
      return "hotel";
    }
    if (slug.includes("photograph") || slug.includes("video") || name.includes("photograph")) {
      return "photography";
    }
    if (slug.includes("makeup") || slug.includes("grooming") || name.includes("makeup")) {
      return "makeup";
    }
    if (slug.includes("catering") || slug.includes("food") || name.includes("catering")) {
      return "catering";
    }
    if (slug.includes("transport") || slug.includes("car") || name.includes("transport")) {
      return "transport";
    }
    if (slug.includes("pandit") || slug.includes("priest") || name.includes("pandit")) {
      return "pandit";
    }
    if (slug.includes("invite") || slug.includes("gift") || name.includes("invite")) {
      return "invites";
    }
    if (slug.includes("home-setup") || slug.includes("tent") || slug.includes("pandal") || name.includes("pandal")) {
      return "homesetup";
    }
    if (slug.includes("music") || slug.includes("orchestra") || slug.includes("band") || name.includes("music") || name.includes("orchestra")) {
      return "music";
    }
    if (slug.includes("virtual") || name.includes("virtual")) {
      return "virtual";
    }
    if (slug.includes("planning") || slug.includes("decor") || name.includes("planning") || name.includes("decor")) {
      return "planning";
    }
    if (title.includes("hotel") || title.includes("resort") || title.includes("inn")) {
      return "hotel";
    }
    return "general";
  }, [item, roomId, roomName, packageKey]);

  const catKey = CATEGORY_CONFIGS[categoryType] ? categoryType : "general";
  const isHotelRoomCheckout = Boolean(catKey === "hotel" && roomId);
  const config = CATEGORY_CONFIGS[catKey];
  const catT = (field, fallback = "") => t(`checkout.categories.${catKey}.${field}`, { defaultValue: fallback });
  const optT = (opt) => t(`checkout.categories.${catKey}.options.${opt}`, { defaultValue: opt });
  const secOptT = (opt) => t(`checkout.categories.${catKey}.secondaryOptions.${opt}`, { defaultValue: opt });

  // Dynamic room availability & night-based pricing check (Hotels with roomId only)
  useEffect(() => {
    if (!isHotelRoomCheckout || !roomId) return;
    if (!form.date || !form.secondaryDate) {
      setRoomAvail({
        loading: false,
        available: false,
        remainingRooms: 0,
        nights: 0,
        perNightPrice: queryPrice || 0,
        totalPrice: 0,
        error: form.date ? t("checkout.hotelSelectCheckOutError") : "",
      });
      return;
    }

    const nights = computeStayNights(form.date, form.secondaryDate);
    if (nights <= 0) {
      setRoomAvail({
        loading: false,
        available: false,
        remainingRooms: 0,
        nights: 0,
        perNightPrice: queryPrice || 0,
        totalPrice: 0,
        error: t("checkout.hotelCheckOutAfterCheckInError"),
      });
      return;
    }

    let active = true;
    setRoomAvail((prev) => ({ ...prev, loading: true, error: "" }));
    api
      .get(`/api/rooms/${roomId}/availability`, {
        params: { checkIn: form.date, checkOut: form.secondaryDate },
      })
      .then((res) => {
        if (!active) return;
        const d = res.data?.data;
        if (d) {
          setRoomAvail({
            loading: false,
            available: Boolean(d.available),
            remainingRooms: Number(d.remainingRooms ?? 0),
            nights: Number(d.nights ?? nights),
            perNightPrice: Number(d.perNightPrice ?? queryPrice ?? 0),
            totalPrice: Number(d.totalPrice ?? 0),
            error: d.available ? "" : d.error || t("checkout.hotelRoomUnavailableError"),
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setRoomAvail((prev) => ({
          ...prev,
          loading: false,
          available: false,
          error: err?.response?.data?.error || t("checkout.hotelRoomUnavailableError"),
        }));
      });

    return () => {
      active = false;
    };
  }, [isHotelRoomCheckout, roomId, form.date, form.secondaryDate, queryPrice, t]);

  // Initialize category option defaults when categoryType resolves
  useEffect(() => {
    if (packageName && catKey !== "venue") {
      setForm((prev) => ({
        ...prev,
        categoryOption: prev.categoryOption || packageName,
        secondaryOption: prev.secondaryOption || config.defaultSecondaryOption || "",
      }));
    } else if (config.defaultOption) {
      setForm((prev) => ({
        ...prev,
        categoryOption: prev.categoryOption || config.defaultOption,
        secondaryOption: prev.secondaryOption || config.defaultSecondaryOption || "",
      }));
    }
  }, [config, packageName, catKey]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!user) {
      setError(t("checkout.errors.signInToConfirm"));
      const currentPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";
      router.push(`/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (!form.date) {
      setError(t("checkout.errors.selectValidDate", { label: catT("dateLabel", config.dateLabel).replace(" *", "") }));
      return;
    }

    if (isHotelRoomCheckout) {
      const stayNights = computeStayNights(form.date, form.secondaryDate);
      if (!form.secondaryDate || stayNights <= 0) {
        setError(t("checkout.hotelCheckOutAfterCheckInError"));
        return;
      }
      if (!roomAvail.available) {
        setError(roomAvail.error || t("checkout.hotelRoomUnavailableError"));
        return;
      }
    }

    if (config.addressRequired && !form.address.trim()) {
      setError(t("checkout.errors.enterField", { label: catT("addressLabel", config.addressLabel).replace(" *", "") }));
      return;
    }

    if (config.showSecondaryAddress && !form.secondaryAddress.trim()) {
      setError(t("checkout.errors.enterField", { label: catT("secondaryAddressLabel", config.secondaryAddressLabel).replace(" *", "") }));
      return;
    }

    setBusy(true);
    try {
      const bookingPayloadPrice =
        queryPrice !== null && !Number.isNaN(queryPrice) && queryPrice >= 0
          ? queryPrice
          : Number(item?.price) > 0
            ? Number(item.price)
            : Number(item?.rentalPrice) > 0
              ? Number(item.rentalPrice)
              : Number(item?.pricePerPlateVeg) > 0
                ? Number(item.pricePerPlateVeg)
                : Number(item?.pricePerPlateNonVeg) > 0
                  ? Number(item.pricePerPlateNonVeg)
                  : 0;

      // Resolve address appropriately for the category
      let resolvedAddress = form.address.trim();
      if (config.isHotelProperty) {
        resolvedAddress = `Hotel Stay at: ${item.title}${item.city ? `, ${item.city}` : ""}`;
      } else if (config.showSecondaryAddress) {
        resolvedAddress = `Pickup: ${form.address.trim()} | Drop: ${form.secondaryAddress.trim()}`;
      }

      // Build readable, highly-structured notes for WhatsApp, Admin & Vendor dashboards
      const notesParts = [];
      if (packageName) notesParts.push(`Selected Plan: ${packageName}`);
      if (roomName) notesParts.push(`Room: ${roomName}`);
      if (form.categoryOption && form.categoryOption !== packageName) notesParts.push(`${config.optionLabel || "Type"}: ${form.categoryOption}`);
      if (form.secondaryOption) notesParts.push(`${config.secondaryOptionLabel || "Preference"}: ${form.secondaryOption}`);
      if (form.time?.trim()) notesParts.push(`Time: ${form.time.trim()}`);
      if (config.showCheckOut && form.secondaryDate) notesParts.push(`Check-out: ${form.secondaryDate}`);
      if (resolvedAddress) notesParts.push(`Address: ${resolvedAddress}`);
      if (form.notes?.trim()) notesParts.push(`Note: ${form.notes.trim()}`);

      const bookingNotes = notesParts.join(" • ");

      // Price on Request (₹0): submit quote enquiry instead of initiating a ₹0 Razorpay order
      if (bookingPayloadPrice <= 0) {
        const { data: eqRes } = await api.post("/api/enquiries", {
          item: itemId,
          customerName: form.name.trim(),
          customerPhone: form.phone.trim(),
          customerEmail: form.email.trim(),
          eventDate: form.date,
          selectedPackage: packageName || form.categoryOption || "",
          notes: bookingNotes,
        });
        if (!eqRes.ok) throw new Error(eqRes.error || t("checkout.errors.quoteFailed"));
        setQuoteSubmitted(true);
        setBusy(false);
        return;
      }

      // 1. Ensure Razorpay SDK is loaded
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !window.Razorpay) {
        throw new Error(t("checkout.errors.razorpayLoadFailed"));
      }

      const stayNights = isHotelRoomCheckout ? computeStayNights(form.date, form.secondaryDate) : 1;
      const resolvedPerNight =
        roomAvail.perNightPrice > 0 ? roomAvail.perNightPrice : bookingPayloadPrice;
      const totalBookingAmount = isHotelRoomCheckout
        ? Math.round(resolvedPerNight * Math.max(1, stayNights))
        : bookingPayloadPrice;
      const isAdvCat = ["hotel", "venue", "music", "photography", "mehndi"].includes(catKey) || isAdvancePaymentCategory(item);
      const activePaymentOption = isAdvCat ? hotelPaymentOption : "full";

      // 2. Create booking
      const { data: j1 } = await api.post("/api/bookings", {
        itemId,
        ...(isHotelRoomCheckout ? { roomId, endDate: form.secondaryDate, quantity: stayNights } : {}),
        ...(isAdvCat ? { paymentOption: activePaymentOption } : {}),
        amount: totalBookingAmount,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        eventDate: form.date,
        address: resolvedAddress,
        notes: bookingNotes,
      });

      if (!j1.ok) throw new Error(j1.error || t("checkout.errors.createBookingFailed"));
      const booking = j1.data.booking;

      // 3. Create Razorpay order
      const { data: j2 } = await api.post("/api/payment/create-order", { bookingId: booking._id });
      if (!j2.ok) throw new Error(j2.error || t("checkout.errors.paymentInitFailed"));

      // 4. Open Razorpay checkout
      let paymentCompleted = false;
      const options = {
        key: j2.data.keyId,
        amount: j2.data.amount,
        currency: j2.data.currency,
        order_id: j2.data.orderId,
        name: "FlipsAura",
        description: `${item?.title || "Wedding Service"} Booking`,
        prefill: { name: form.name, email: form.email, contact: form.phone },
        theme: { color: "#e63f87" },
        handler: async (resp) => {
          paymentCompleted = true;
          try {
            const { data: j3 } = await api.post("/api/payment/verify", {
              bookingId: booking._id,
              ...resp,
            });
            if (j3.ok) router.push(`/account?booking=${booking._id}`);
            else setError(j3.error || t("checkout.errors.verificationFailed"));
          } catch (err) {
            setError(err?.response?.data?.error || err.message || t("checkout.errors.paymentVerificationFailed"));
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            if (!paymentCompleted) {
              api.post("/api/payment/fail", {
                bookingId: booking._id,
                razorpay_order_id: j2.data.orderId,
                reason: "Checkout closed before payment completion",
              }).catch(() => {});
            }
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", function (response) {
        setBusy(false);
        const failReason = response?.error?.description || t("checkout.errors.paymentFailed");
        setError(failReason);
        if (!paymentCompleted) {
          api.post("/api/payment/fail", {
            bookingId: booking._id,
            razorpay_order_id: j2.data.orderId,
            reason: failReason,
          }).catch(() => {});
        }
      });
      rzp.open();
    } catch (e) {
      setError(e?.response?.data?.error || e.message);
      setBusy(false);
    }
  };

  if (mode === "cart" || !itemId) {
    return <CartCheckoutView />;
  }

  if (!item) {
    return (
      <div className="max-w-container mx-auto px-4 py-20 text-center text-brand-600 font-semibold animate-pulse">
        {t("checkout.loadingCheckout")}
      </div>
    );
  }

  const baseUnitTariff =
    queryPrice !== null && !Number.isNaN(queryPrice) && queryPrice >= 0
      ? queryPrice
      : Number(item?.price) > 0
        ? Number(item.price)
        : Number(item?.rentalPrice) > 0
          ? Number(item.rentalPrice)
          : Number(item?.pricePerPlateVeg) > 0
            ? Number(item.pricePerPlateVeg)
            : Number(item?.pricePerPlateNonVeg) > 0
              ? Number(item.pricePerPlateNonVeg)
              : 0;

  const stayNights = isHotelRoomCheckout ? computeStayNights(form.date, form.secondaryDate) : 1;
  const effectivePerNightPrice =
    isHotelRoomCheckout && roomAvail.perNightPrice > 0
      ? roomAvail.perNightPrice
      : baseUnitTariff;
  const totalBookingValue = isHotelRoomCheckout
    ? stayNights > 0
      ? Math.round(effectivePerNightPrice * stayNights)
      : 0
    : baseUnitTariff;

  const isHotelAdvanceConfigured = Boolean(
    (["hotel", "venue", "music", "photography", "mehndi"].includes(catKey) || isAdvancePaymentCategory(item)) &&
      item?.hotelPaymentConfig?.mode === "advance"
  );
  const hotelPaymentBreakdown = isHotelAdvanceConfigured
    ? computeHotelPaymentBreakdown({
        hotelPaymentConfig: item?.hotelPaymentConfig,
        totalAmount: totalBookingValue,
        paymentOption: hotelPaymentOption,
      })
    : {
        paymentModeApplied: "full",
        totalAmount: totalBookingValue,
        advanceAmount: totalBookingValue,
        remainingAmount: 0,
        payableNow: totalBookingValue,
      };
  const payableAmount = hotelPaymentBreakdown.payableNow;

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <section className="py-8 md:py-14 bg-white min-h-[85vh] w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Form Column */}
            <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-brand-100 shadow-xl shadow-brand-500/5 space-y-6">
              {/* Header with Category Badge */}
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-100 mb-2">
                  <span>{catT("badge", config.badge)}</span>
                </div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                  {t("checkout.checkoutHeading", { title: catT("title", config.title) })}
                </h1>
                <p className="text-muted text-xs sm:text-sm mt-1">
                  {t("checkout.checkoutSubheading")}
                </p>
              </div>

              {!user && (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="text-xs sm:text-sm">
                    <span className="font-bold">{t("checkout.loginRequiredLabel")}</span> {t("checkout.loginRequiredDesc")}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const currentPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";
                      router.push(`/login?next=${encodeURIComponent(currentPath)}`);
                    }}
                    className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-xl shadow-xs shrink-0 cursor-pointer transition text-center"
                  >
                    {t("checkout.loginSignInButton")}
                  </button>
                </div>
              )}

              {quoteSubmitted && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl font-medium">
                  {t("checkout.quoteSubmittedMessage")}
                </div>
              )}

              {error && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    {error === "Unauthorized" || String(error).toLowerCase().includes("unauthorized")
                      ? t("checkout.unauthorizedError")
                      : error}
                  </span>
                  {(!user || error === "Unauthorized" || String(error).toLowerCase().includes("unauthorized")) && (
                    <button
                      type="button"
                      onClick={() => {
                        const currentPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";
                        router.push(`/login?next=${encodeURIComponent(currentPath)}`);
                      }}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shrink-0 cursor-pointer transition text-center"
                    >
                      {t("checkout.loginNowButton")}
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={submit} className="space-y-5">
                {/* 1. Contact Info (Compact 2-column) */}
                <div className="p-4 rounded-xl bg-brand-50/40 border border-brand-100 space-y-3">
                  <div className="text-xs font-bold text-ink uppercase tracking-wider flex items-center justify-between">
                    <span>{t("checkout.sectionContact")}</span>
                    {user && <span className="text-[11px] text-emerald-600 font-semibold">{t("checkout.signedInBadge")}</span>}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">{t("checkout.fullNameLabel")}</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={t("checkout.fullNamePlaceholder")}
                      className="w-full px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">{t("checkout.phoneLabel")}</label>
                      <input
                        required
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder={t("checkout.phonePlaceholder")}
                        className="w-full px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">{t("checkout.emailLabel")}</label>
                      <input
                        required
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder={t("checkout.emailPlaceholder")}
                        className="w-full px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Category-Specific Booking Details */}
                <div className="space-y-4 pt-1">
                  <div className="text-xs font-bold text-ink uppercase tracking-wider">
                    {t("checkout.sectionDetails", { title: catT("title", config.title) })}
                  </div>

                  {/* Primary Date (& optional Secondary Date / Time) */}
                  {isHotelRoomCheckout ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-ink mb-1">
                            {catT("dateLabel", config.dateLabel)}
                          </label>
                          <input
                            type="date"
                            required
                            min={todayStr}
                            value={form.date}
                            onChange={(e) => {
                              const nextIn = e.target.value;
                              setForm((prev) => ({
                                ...prev,
                                date: nextIn,
                                secondaryDate:
                                  nextIn && (!prev.secondaryDate || prev.secondaryDate <= nextIn)
                                    ? addDaysIso(nextIn, 1)
                                    : prev.secondaryDate,
                              }));
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                          />
                          {config.dateHelp && (
                            <p className="text-[11px] text-muted mt-1">{catT("dateHelp", config.dateHelp)}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-ink mb-1">
                            {t("checkout.hotelCheckOutRequiredLabel")}
                          </label>
                          <input
                            type="date"
                            required
                            min={addDaysIso(form.date || todayStr, 1)}
                            value={form.secondaryDate}
                            onChange={(e) => setForm({ ...form, secondaryDate: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                          />
                          <p className="text-[11px] text-muted mt-1">
                            {t("checkout.hotelCheckOutHelper")}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                          roomAvail.loading
                            ? "bg-slate-50 border-slate-200 text-slate-600"
                            : roomAvail.available && stayNights > 0
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : "bg-rose-50 border-rose-200 text-rose-700"
                        }`}
                      >
                        {roomAvail.loading ? (
                          <span>{t("checkout.checkingHotelRoomAvail")}</span>
                        ) : roomAvail.available && stayNights > 0 ? (
                          <span>
                            ✓ {t("checkout.hotelRoomAvailableBanner", {
                              nights: stayNights,
                              remaining: roomAvail.remainingRooms,
                            })}
                          </span>
                        ) : (
                          <span>
                            ⚠️ {roomAvail.error || t("checkout.hotelSelectCheckOutError")}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        {catT("dateLabel", config.dateLabel)}
                      </label>
                      <input
                        type="date"
                        required
                        min={todayStr}
                        value={form.date}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                      />
                      {config.dateHelp && (
                        <p className="text-[11px] text-muted mt-1">{catT("dateHelp", config.dateHelp)}</p>
                      )}
                    </div>

                    {config.showCheckOut && (
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">
                          {catT("checkOutLabel", config.checkOutLabel)}
                        </label>
                        <input
                          type="date"
                          min={form.date || todayStr}
                          value={form.secondaryDate}
                          onChange={(e) => setForm({ ...form, secondaryDate: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                        />
                        <p className="text-[11px] text-muted mt-1">{t("checkout.optionalDepartureDate")}</p>
                      </div>
                    )}

                    {config.showTime && (
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">
                          {catT("timeLabel", config.timeLabel)}
                        </label>
                        <input
                          type="text"
                          value={form.time}
                          onChange={(e) => setForm({ ...form, time: e.target.value })}
                          placeholder={catT("timePlaceholder", config.timePlaceholder)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                        />
                      </div>
                    )}
                  </div>
                  )}

                  {/* Primary Category Pill Selector */}
                  {config.options?.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-2">
                        {catT("optionLabel", config.optionLabel)}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {config.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setForm({ ...form, categoryOption: opt })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                              form.categoryOption === opt
                                ? "bg-brand-600 text-white border-brand-600 shadow-xs font-semibold"
                                : "bg-white text-ink border-brand-200 hover:border-brand-300 hover:bg-brand-50/50"
                            }`}
                          >
                            {optT(opt)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Secondary Category Pill Selector (if any, e.g. Veg/Non-Veg) */}
                  {config.secondaryOptions?.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-2">
                        {catT("secondaryOptionLabel", config.secondaryOptionLabel)}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {config.secondaryOptions.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setForm({ ...form, secondaryOption: opt })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                              form.secondaryOption === opt
                                ? "bg-brand-600 text-white border-brand-600 shadow-xs font-semibold"
                                : "bg-white text-ink border-brand-200 hover:border-brand-300 hover:bg-brand-50/50"
                            }`}
                          >
                            {secOptT(opt)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Category-Specific Address / Location */}
                  {config.isHotelProperty ? (
                    /* Hotel Stay: No redundant address requested! Show confirmed property banner */
                    <div className="p-4 bg-brand-50/60 rounded-xl border border-brand-200 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-brand-200 flex items-center justify-center text-lg shrink-0">
                        🏨
                      </div>
                      <div className="text-xs">
                        <div className="font-bold text-ink text-sm">
                          {t("checkout.stayLocation", { title: item.title })}
                        </div>
                        <div className="text-muted mt-0.5">
                          📍 {item.city || t("checkout.panIndia")} • {t("checkout.directRoomReservation")}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        {catT("addressLabel", config.addressLabel)}
                      </label>
                      <textarea
                        rows={2}
                        required={config.addressRequired}
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder={catT("addressPlaceholder", config.addressPlaceholder)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all placeholder:text-muted/60"
                      />
                    </div>
                  )}

                  {/* Secondary Address for Transport (Drop location) */}
                  {config.showSecondaryAddress && (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        {catT("secondaryAddressLabel", config.secondaryAddressLabel)}
                      </label>
                      <input
                        required
                        value={form.secondaryAddress}
                        onChange={(e) => setForm({ ...form, secondaryAddress: e.target.value })}
                        placeholder={catT("secondaryAddressPlaceholder", config.secondaryAddressPlaceholder)}
                        className="w-full px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all placeholder:text-muted/60"
                      />
                    </div>
                  )}

                  {/* Hotel Payment Option Selector (Exclusively for Hotel listings with Advance Payment enabled) */}
                  {isHotelAdvanceConfigured && totalBookingValue > 0 && (
                    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
                          {catKey === "venue"
                            ? "Venue Payment Options"
                            : catKey === "hotel"
                            ? "Hotel Payment Options"
                            : catKey === "music"
                            ? "Music & Singers Payment Options"
                            : catKey === "photography"
                            ? "Photography Payment Options"
                            : catKey === "mehndi"
                            ? "Mehandi Payment Options"
                            : "Service Payment Options"}
                        </div>
                        <p className="text-[11px] text-amber-900/80 mt-0.5">
                          Choose whether to pay the vendor-configured advance now or pay the entire booking amount upfront.
                        </p>
                      </div>

                      {(() => {
                        const advPreview = computeHotelPaymentBreakdown({
                          hotelPaymentConfig: item?.hotelPaymentConfig,
                          totalAmount: totalBookingValue,
                          paymentOption: "advance",
                        });
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setHotelPaymentOption("advance")}
                              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                                hotelPaymentOption !== "full"
                                  ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                                  : "border-amber-200 bg-white/70 hover:bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-ink">
                                <span>Pay Advance Now</span>
                                <span className="text-brand-700">
                                  ₹{advPreview.advanceAmount.toLocaleString("en-IN")}
                                </span>
                              </div>
                              <div className="text-[11px] text-muted mt-1">
                                Remaining ₹{advPreview.remainingAmount.toLocaleString("en-IN")}{" "}
                                {catKey === "hotel"
                                  ? "due before hotel checkout (Online / Cash / UPI)"
                                  : "payable before event / completion (Online / Cash / UPI)"}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setHotelPaymentOption("full")}
                              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                                hotelPaymentOption === "full"
                                  ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                                  : "border-amber-200 bg-white/70 hover:bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-ink">
                                <span>Pay Full 100%</span>
                                <span className="text-emerald-700">
                                  ₹{totalBookingValue.toLocaleString("en-IN")}
                                </span>
                              </div>
                              <div className="text-[11px] text-muted mt-1">
                                {catKey === "hotel"
                                  ? "Nothing due before hotel checkout"
                                  : "Nothing due later"}
                              </div>
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Category Notes */}
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      {catT("notesLabel", config.notesLabel)}
                    </label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder={catT("notesPlaceholder", config.notesPlaceholder)}
                      className="w-full px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all placeholder:text-muted/60"
                    />
                  </div>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={busy || (isHotelRoomCheckout && (roomAvail.loading || !roomAvail.available || stayNights <= 0))}
                  className="w-full py-3.5 px-4 rounded-xl text-white font-bold text-sm sm:text-base bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-lg shadow-brand-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer mt-4"
                >
                  {busy
                    ? t("checkout.submittingRequest")
                    : payableAmount <= 0
                      ? t("checkout.submitFreeQuote")
                    : !user
                        ? t("checkout.signInToPay")
                        : hotelPaymentBreakdown.remainingAmount > 0
                        ? `Pay Advance ₹${payableAmount.toLocaleString("en-IN")} with Razorpay`
                        : t("checkout.payWithRazorpay", { amount: payableAmount.toLocaleString("en-IN") })}
                </button>
              </form>
            </div>

            {/* Order summary Column */}
            <aside className="lg:col-span-5 bg-brand-50/70 p-6 sm:p-8 rounded-2xl border border-brand-100 space-y-6 lg:sticky lg:top-24 shadow-xs">
              <div className="flex items-center justify-between pb-3.5 border-b border-brand-100">
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ink">{t("checkout.bookingSummary")}</h3>
                <span className="text-xs sm:text-sm font-semibold text-brand-700 bg-brand-100/60 px-2.5 py-1 rounded-lg">
                  {catT("title", config.title)}
                </span>
              </div>

              {/* Item card */}
              <div className="flex gap-4 items-center pb-5 border-b border-brand-100">
                {item.images?.[0] ? (
                  <img
                    src={cldUrl(item.images[0], "f_auto,q_auto,w_200")}
                    alt={item.title || "Wedding service"}
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    className="w-24 h-24 rounded-xl object-cover border border-brand-200 shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-brand-100/50 flex items-center justify-center text-3xl border border-brand-200 shrink-0">
                    ✨
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="font-bold text-ink text-base sm:text-lg line-clamp-2 leading-snug">{item.title}</h4>
                  <div className="text-sm text-muted mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>📍 {item.city || t("checkout.panIndia")}</span>
                    <span>•</span>
                    <span className="text-brand-700 font-medium">{item.category?.name || catT("title", config.title)}</span>
                  </div>
                  {roomName && (
                    <div className="inline-flex items-center gap-1.5 text-sm text-brand-700 font-bold bg-white px-2.5 py-1 rounded-lg border border-brand-200 mt-2">
                      <span>🛏️</span> {roomName}
                    </div>
                  )}
                  {packageName && (
                    <div className="inline-flex items-center gap-1.5 text-sm text-brand-700 font-bold bg-white px-2.5 py-1 rounded-lg border border-brand-200 mt-2">
                      <span>{t("checkout.planBadge")}</span> {packageName}
                    </div>
                  )}
                </div>
              </div>

              {/* Dynamic Category summary pills */}
              <div className="space-y-2.5 text-sm sm:text-base text-muted bg-white/80 p-4 sm:p-5 rounded-xl border border-brand-100">
                {packageName && (
                  <div className="flex justify-between items-center pb-2 mb-1 border-b border-brand-100/70">
                    <span className="font-medium text-ink">{t("checkout.selectedPackage")}</span>
                    <span className="font-bold text-brand-700">{packageName}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="font-medium text-ink">
                    {isHotelRoomCheckout ? t("checkout.checkInSummaryLabel") : t("checkout.requestedDate")}
                  </span>
                  <span className="font-semibold text-brand-700">
                    {form.date ? form.date : t("checkout.notSelectedYet")}
                  </span>
                </div>
                {isHotelRoomCheckout && (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-ink">{t("checkout.checkOutSummaryLabel")}</span>
                      <span className="font-semibold text-brand-700">
                        {form.secondaryDate ? form.secondaryDate : t("checkout.notSelectedYet")}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-ink">{t("checkout.numberOfNightsLabel")}</span>
                      <span className="font-bold text-ink">
                        {stayNights > 0 ? t("checkout.nightsValue", { count: stayNights }) : "—"}
                      </span>
                    </div>
                  </>
                )}
                {form.categoryOption && form.categoryOption !== packageName && (
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-ink">{catT("optionLabel", config.optionLabel)}:</span>
                    <span className="font-semibold text-ink">{optT(form.categoryOption)}</span>
                  </div>
                )}
                {form.secondaryOption && (
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-ink">{catT("secondaryOptionLabel", config.secondaryOptionLabel)}:</span>
                    <span className="font-semibold text-ink">{secOptT(form.secondaryOption)}</span>
                  </div>
                )}
                {form.time && (
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-ink">{t("checkout.timeLabel")}</span>
                    <span className="font-semibold text-ink">{form.time}</span>
                  </div>
                )}
              </div>

              {/* Price details */}
              <div className="space-y-2.5 text-base pt-1">
                {isHotelRoomCheckout ? (
                  <>
                    <div className="flex justify-between text-muted">
                      <span>{t("checkout.perNightPriceLabel")}</span>
                      <span className="font-semibold text-ink">
                        ₹{effectivePerNightPrice.toLocaleString("en-IN")} / {t("checkout.nightUnit")}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted">
                      <span>{t("checkout.nightsMultiplierLabel")}</span>
                      <span className="font-semibold text-ink">
                        {stayNights > 0
                          ? `₹${effectivePerNightPrice.toLocaleString("en-IN")} × ${stayNights} ${stayNights === 1 ? t("checkout.nightUnit") : t("checkout.nightsUnit")}`
                          : "—"}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-muted">
                    <span>
                      {packageName
                        ? t("checkout.packageTariff", { name: packageName })
                        : roomName
                          ? t("checkout.roomTariff", { name: roomName })
                          : t("checkout.servicePrice")}
                    </span>
                    <span className="font-semibold text-ink">
                      {payableAmount > 0 ? `₹${payableAmount.toLocaleString("en-IN")}` : t("checkout.priceOnRequest")}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-muted text-sm">
                  <span>{t("checkout.gstCharges")}</span>
                  <span className="font-semibold text-emerald-600">{t("checkout.included")}</span>
                </div>
                {hotelPaymentBreakdown.remainingAmount > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1.5 text-sm">
                    <div className="flex justify-between text-ink">
                      <span className="font-medium">Total Booking Amount</span>
                      <span className="font-bold">
                        ₹{hotelPaymentBreakdown.totalAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span className="font-medium">Advance Payable Now</span>
                      <span className="font-bold">
                        ₹{hotelPaymentBreakdown.advanceAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between text-amber-800 border-t border-amber-200/70 pt-1.5">
                      <span className="font-medium">
                        {catKey === "hotel" ? "Remaining Payable Before Checkout" : "Remaining Balance Payable Later"}
                      </span>
                      <span className="font-bold">
                        ₹{hotelPaymentBreakdown.remainingAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-baseline text-lg sm:text-xl font-bold text-ink pt-3.5 border-t border-brand-200">
                  <span>
                    {hotelPaymentBreakdown.remainingAmount > 0
                      ? "Advance Payable Now"
                      : t("checkout.totalPayable")}
                  </span>
                  <span className="text-brand-700 text-2xl sm:text-3xl font-extrabold">
                    {payableAmount > 0 ? `₹${payableAmount.toLocaleString("en-IN")}` : t("checkout.customQuote")}
                  </span>
                </div>
              </div>

              <div className="text-sm text-muted pt-2.5 border-t border-brand-100 text-center flex items-center justify-center gap-1.5">
                <span>🔒</span>
                <span>{t("checkout.sslSecurity")}</span>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
