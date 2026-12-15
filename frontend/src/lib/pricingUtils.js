/**
 * Resolve the primary effective tariff / selling price of an Item across all categories.
 */
export function getEffectiveItemTariff(item) {
  if (!item) return 0;

  const pkgBags = [item.photographyPackages, item.mehandiPackages].filter(Boolean);
  const pkgPrices = [];
  for (const bag of pkgBags) {
    for (const k of ["basic", "standard", "premium", "luxury"]) {
      const p = Number(bag?.[k]?.price) || 0;
      if (p > 0) pkgPrices.push(p);
    }
  }
  const minPkg = pkgPrices.length > 0 ? Math.min(...pkgPrices) : 0;

  return (
    Number(item.rentalPrice) ||
    Number(item.price) ||
    minPkg ||
    Number(item.startingPrice) ||
    Number(item.pricePerPlateVeg) ||
    Number(item.pricePerPlateNonVeg) ||
    Number(item.thaliConfig?.fullPlatePrice) ||
    Number(item.startersConfig?.price) ||
    0
  );
}

/**
 * Compute consistent MRP, Discount %, and Savings (₹) summary for customer & vendor views.
 */
export function getDiscountSummary(item, activeSellingPrice = null) {
  const baseTariff = getEffectiveItemTariff(item);
  const sellingPrice =
    activeSellingPrice !== null && activeSellingPrice !== undefined && Number(activeSellingPrice) > 0
      ? Number(activeSellingPrice)
      : baseTariff;

  if (!item || sellingPrice <= 0) {
    return {
      hasDiscount: false,
      mrp: 0,
      sellingPrice: Math.max(0, Math.round(sellingPrice || 0)),
      savings: 0,
      percent: 0,
    };
  }

  const storedMrp = Number(item.mrp) || 0;
  const storedPct = Math.min(95, Math.max(0, Number(item.discountPercent) || 0));

  // If displaying the base item price and explicit MRP > sellingPrice, trust stored MRP directly
  if (storedMrp > sellingPrice && (baseTariff <= 0 || Math.abs(sellingPrice - baseTariff) < 2 || storedPct <= 0)) {
    const savings = Math.round(storedMrp - sellingPrice);
    const percent = storedPct > 0 ? Math.round(storedPct) : Math.max(1, Math.round((savings / storedMrp) * 100));
    return {
      hasDiscount: savings > 0 && percent > 0,
      mrp: Math.round(storedMrp),
      sellingPrice: Math.round(sellingPrice),
      savings,
      percent,
    };
  }

  // For multi-tier selections where percentage discount applies cleanly across tiers
  if (storedPct > 0 && storedPct < 95) {
    const derivedMrp = Math.round(sellingPrice / (1 - storedPct / 100));
    const savings = Math.max(0, derivedMrp - Math.round(sellingPrice));
    if (savings > 0) {
      return {
        hasDiscount: true,
        mrp: derivedMrp,
        sellingPrice: Math.round(sellingPrice),
        savings,
        percent: Math.round(storedPct),
      };
    }
  }

  return {
    hasDiscount: false,
    mrp: 0,
    sellingPrice: Math.round(sellingPrice),
    savings: 0,
    percent: 0,
  };
}
