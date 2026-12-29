import assert from "node:assert/strict";
import {
  isHotelItem,
  isVenueItem,
  normalizeHotelPaymentConfig,
  calculateHotelPaymentBreakdown,
} from "../../Backend/lib/hotelPaymentPolicy.js";
import { computeCartTotals } from "../../Backend/lib/servicePricing.js";

console.log("Running Hotel & Venue Advance Payment Policy unit tests...");

// 1. Category isolation: ONLY Hotel & Venue categories apply advance policy
assert.equal(isHotelItem({ categorySlug: "hotels" }), true);
assert.equal(isHotelItem({ categorySlug: "hotel" }), true);
assert.equal(isHotelItem({ itemType: "room" }), true);
assert.equal(isHotelItem({ category: { name: "Hotels & Stays", slug: "hotels" } }), true);

assert.equal(isVenueItem({ categorySlug: "venues", category: { name: "Banquet Halls" } }), true);
assert.equal(isVenueItem({ item: { venueType: "Marriage Garden / Lawns" } }), true);

assert.equal(isHotelItem({ categorySlug: "venues", category: { name: "Banquet Halls" } }), false);
assert.equal(isHotelItem({ categorySlug: "photographer-videographer" }), false);
assert.equal(isVenueItem({ categorySlug: "photographer-videographer" }), false);
assert.equal(isHotelItem({ categorySlug: "makeup-grooming" }), false);
assert.equal(isHotelItem({ categorySlug: "music-singers" }), false);

// Venue listing with vendor-configured advance (e.g. 25% advance on ₹40,000 venue booking)
const venueAdv = calculateHotelPaymentBreakdown({
  item: {
    venueType: "Banquet Halls",
    hotelPaymentConfig: { mode: "advance", advanceType: "percentage", advanceValue: 25 },
  },
  categorySlug: "venues",
  itemType: "item",
  totalAmount: 40000,
  paymentOption: "advance",
});
assert.equal(venueAdv.isVenue, true);
assert.equal(venueAdv.paymentModeApplied, "advance");
assert.equal(venueAdv.advanceAmount, 10000);
assert.equal(venueAdv.remainingAmount, 30000);

// Non-hotel/venue/music/photography/mehandi listing must ALWAYS return 100% full payment
const nonHotelBreakdown = calculateHotelPaymentBreakdown({
  item: {
    hotelPaymentConfig: { mode: "advance", advanceType: "percentage", advanceValue: 30 },
  },
  categorySlug: "makeup-grooming",
  itemType: "item",
  totalAmount: 25000,
  paymentOption: "advance",
});
assert.equal(nonHotelBreakdown.isHotel, false);
assert.equal(nonHotelBreakdown.isAdvanceEligible, false);
assert.equal(nonHotelBreakdown.paymentModeApplied, "full");
assert.equal(nonHotelBreakdown.advanceAmount, 25000);
assert.equal(nonHotelBreakdown.remainingAmount, 0);

// Singers, Photography, and Mehandi with vendor-configured advance MUST support advance & remaining split
for (const catSlug of ["music-dance", "photographer-videographer", "mehndi-services"]) {
  const bd = calculateHotelPaymentBreakdown({
    item: {
      hotelPaymentConfig: { mode: "advance", advanceType: "percentage", advanceValue: 20 },
    },
    categorySlug: catSlug,
    itemType: "item",
    totalAmount: 15000,
    paymentOption: "advance",
  });
  assert.equal(bd.isAdvanceEligible, true);
  assert.equal(bd.paymentModeApplied, "advance");
  assert.equal(bd.advanceAmount, 3000);
  assert.equal(bd.remainingAmount, 12000);
}

// 2. Normalization checks
assert.deepEqual(normalizeHotelPaymentConfig({}), {
  mode: "full",
  advanceType: "percentage",
  advanceValue: 30,
});
assert.deepEqual(
  normalizeHotelPaymentConfig({ mode: "advance", advanceType: "percentage", advanceValue: 30 }),
  { mode: "advance", advanceType: "percentage", advanceValue: 30 }
);
assert.deepEqual(
  normalizeHotelPaymentConfig({ mode: "advance", advanceType: "fixed", advanceValue: 2000 }),
  { mode: "advance", advanceType: "fixed", advanceValue: 2000 }
);
// Clamp invalid values
assert.equal(
  normalizeHotelPaymentConfig({ mode: "advance", advanceType: "percentage", advanceValue: 150 }).advanceValue,
  100
);
assert.equal(
  normalizeHotelPaymentConfig({ mode: "advance", advanceType: "fixed", advanceValue: -500 }).advanceValue,
  0
);

// 3. Percentage Advance breakdown (e.g. 30% on ₹10,000 hotel stay)
const hotelPct = {
  hotelPaymentConfig: { mode: "advance", advanceType: "percentage", advanceValue: 30 },
};
const pctBreakdown = calculateHotelPaymentBreakdown({
  item: hotelPct,
  categorySlug: "hotels",
  itemType: "room",
  totalAmount: 10000,
  paymentOption: "default",
});
assert.equal(pctBreakdown.paymentModeApplied, "advance");
assert.equal(pctBreakdown.totalAmount, 10000);
assert.equal(pctBreakdown.advanceAmount, 3000);
assert.equal(pctBreakdown.remainingAmount, 7000);
assert.equal(pctBreakdown.payableNow, 3000);

// Customer opts to pay 100% full on an advance-enabled hotel
const fullOverride = calculateHotelPaymentBreakdown({
  item: hotelPct,
  categorySlug: "hotels",
  itemType: "room",
  totalAmount: 10000,
  paymentOption: "full",
});
assert.equal(fullOverride.paymentModeApplied, "full");
assert.equal(fullOverride.advanceAmount, 10000);
assert.equal(fullOverride.remainingAmount, 0);

// 4. Fixed Advance breakdown (e.g. ₹2,000 on ₹7,500 hotel stay)
const hotelFixed = {
  hotelPaymentConfig: { mode: "advance", advanceType: "fixed", advanceValue: 2000 },
};
const fixedBreakdown = calculateHotelPaymentBreakdown({
  item: hotelFixed,
  categorySlug: "hotels",
  itemType: "room",
  totalAmount: 7500,
  paymentOption: "advance",
});
assert.equal(fixedBreakdown.paymentModeApplied, "advance");
assert.equal(fixedBreakdown.advanceAmount, 2000);
assert.equal(fixedBreakdown.remainingAmount, 5500);

// Fixed Advance exceeding stay total must cap safely at 100% full
const fixedCapped = calculateHotelPaymentBreakdown({
  item: hotelFixed,
  categorySlug: "hotels",
  itemType: "room",
  totalAmount: 1500,
  paymentOption: "advance",
});
assert.equal(fixedCapped.paymentModeApplied, "full");
assert.equal(fixedCapped.advanceAmount, 1500);
assert.equal(fixedCapped.remainingAmount, 0);

// 5. Vendor Full Payment policy cannot be downgraded by customer requesting "advance"
const vendorFullOnly = {
  hotelPaymentConfig: { mode: "full", advanceType: "percentage", advanceValue: 30 },
};
const enforcedFull = calculateHotelPaymentBreakdown({
  item: vendorFullOnly,
  categorySlug: "hotels",
  itemType: "room",
  totalAmount: 12000,
  paymentOption: "advance",
});
assert.equal(enforcedFull.paymentModeApplied, "full");
assert.equal(enforcedFull.advanceAmount, 12000);
assert.equal(enforcedFull.remainingAmount, 0);

// 6. Cart Totals with mixed Hotel (30% advance) + Photography (100% full) + BEPLANR500 coupon
const mixedCart = computeCartTotals(
  [
    {
      item: {
        category: { slug: "hotels", name: "Hotels" },
        hotelPaymentConfig: { mode: "advance", advanceType: "percentage", advanceValue: 30 },
      },
      categorySlug: "hotels",
      itemType: "room",
      unitPrice: 5000,
      quantity: 2, // ₹10,000 hotel
      paymentOption: "advance",
    },
    {
      item: {
        category: { slug: "photographer-videographer", name: "Photography" },
      },
      categorySlug: "photographer-videographer",
      itemType: "item",
      unitPrice: 10000,
      quantity: 1, // ₹10,000 photography
      paymentOption: "default",
    },
  ],
  "BEPLANR500"
);

// Gross subtotal = 20,000; Coupon discount = 500 (₹250 hotel, ₹250 photo)
assert.equal(mixedCart.fullSubtotal, 20000);
assert.equal(mixedCart.discountAmount, 500);
// Net hotel = 9,750 -> 30% advance = 2,925, remaining = 6,825
// Net photo = 9,750 -> 100% = 9,750, remaining = 0
// Payable now = 2,925 + 9,750 = 12,675; Remaining after checkout = 6,825
// Check invariant: totalAmount + discountAmount + remainingTotalAmount === fullSubtotal
assert.equal(
  mixedCart.totalAmount + mixedCart.discountAmount + mixedCart.remainingTotalAmount,
  mixedCart.fullSubtotal
);
assert.equal(mixedCart.remainingTotalAmount, 6825);
assert.equal(mixedCart.totalAmount, 12675);

console.log("All Hotel Advance & Remaining Payment Policy tests PASSED.");
