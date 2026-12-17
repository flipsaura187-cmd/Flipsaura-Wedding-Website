"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Tag, Percent, X, Sparkles } from "lucide-react";
import api from "@/api/axios";
import { getEffectiveItemTariff } from "@/lib/pricingUtils";

const QUICK_DISCOUNT_CHIPS = [0, 5, 10, 15, 20, 25, 30, 40, 50];

export default function MrpDiscountModal({ isOpen, item, onClose, onSaved }) {
  const [sellingPrice, setSellingPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !item) return;
    setError("");
    const currentSelling = getEffectiveItemTariff(item);
    const currentMrp = Number(item.mrp) || 0;
    const effectiveMrp =
      currentMrp > currentSelling
        ? Math.round(currentMrp)
        : currentSelling > 0
        ? Math.round(currentSelling)
        : 0;
    const currentPct =
      Number(item.discountPercent) ||
      (effectiveMrp > currentSelling && effectiveMrp > 0
        ? Math.round(((effectiveMrp - currentSelling) / effectiveMrp) * 100)
        : 0);
    const currentAmt =
      effectiveMrp > currentSelling && currentSelling > 0
        ? Math.round(effectiveMrp - currentSelling)
        : 0;

    setSellingPrice(currentSelling > 0 ? String(Math.round(currentSelling)) : "");
    setMrp(effectiveMrp > 0 ? String(effectiveMrp) : "");
    setDiscountPercent(currentPct > 0 ? String(currentPct) : "0");
    setDiscountAmount(String(currentAmt));
  }, [isOpen, item]);

  const preview = useMemo(() => {
    const s = Math.max(0, Math.round(Number(sellingPrice) || 0));
    const m = Math.max(0, Math.round(Number(mrp) || 0));
    const pct = Math.min(95, Math.max(0, Math.round(Number(discountPercent) || 0)));
    const savings = m > s ? m - s : 0;
    const computedPct = m > s && m > 0 ? Math.round((savings / m) * 100) : pct;
    return { selling: s, mrp: m, savings, percent: computedPct };
  }, [sellingPrice, mrp, discountPercent]);

  if (!isOpen || !item) return null;

  const applyDiscountPercent = (rawPct) => {
    if (rawPct === "") {
      setDiscountPercent("");
      const m = Math.max(0, Math.round(Number(mrp) || 0));
      setDiscountAmount("0");
      if (m > 0) setSellingPrice(String(m));
      return;
    }

    const pct = Math.min(95, Math.max(0, Number(rawPct) || 0));
    setDiscountPercent(String(pct));

    const m = Math.max(0, Math.round(Number(mrp) || 0));
    const s = Math.max(0, Math.round(Number(sellingPrice) || 0));

    if (m > 0) {
      const amt = pct <= 0 ? 0 : Math.round((m * pct) / 100);
      const nextSelling = Math.max(0, m - amt);
      setDiscountAmount(String(amt));
      setSellingPrice(String(nextSelling));
    } else if (s > 0) {
      const nextMrp = pct <= 0 ? s : Math.round(s / (1 - pct / 100));
      const amt = Math.max(0, nextMrp - s);
      setMrp(String(nextMrp));
      setDiscountAmount(String(amt));
    } else {
      setDiscountAmount("0");
    }
  };

  const handleSellingChange = (val) => {
    setSellingPrice(val);
    if (val === "") {
      setDiscountAmount("0");
      return;
    }
    const s = Math.max(0, Math.round(Number(val) || 0));
    const m = Math.max(0, Math.round(Number(mrp) || 0));

    if (m > 0 && m >= s) {
      const amt = m - s;
      const nextPct = Math.min(95, Math.round((amt / m) * 100));
      setDiscountAmount(String(amt));
      setDiscountPercent(String(nextPct));
    } else if (s > 0) {
      setMrp(String(s));
      setDiscountAmount("0");
      setDiscountPercent("0");
    } else {
      setDiscountAmount("0");
      setDiscountPercent("0");
    }
  };

  const handleMrpChange = (val) => {
    setMrp(val);
    if (val === "") {
      setDiscountAmount("0");
      setSellingPrice("");
      return;
    }

    const m = Math.max(0, Math.round(Number(val) || 0));
    const pct = Math.min(95, Math.max(0, Number(discountPercent) || 0));
    const curAmt = Math.max(0, Math.round(Number(discountAmount) || 0));

    if (m <= 0) {
      setDiscountAmount("0");
      setSellingPrice("");
      return;
    }

    if (pct > 0) {
      const amt = Math.round((m * pct) / 100);
      const nextSelling = Math.max(0, m - amt);
      setDiscountAmount(String(amt));
      setSellingPrice(String(nextSelling));
    } else if (curAmt > 0 && curAmt < m) {
      const nextSelling = Math.max(0, m - curAmt);
      const nextPct = Math.min(95, Math.round((curAmt / m) * 100));
      setSellingPrice(String(nextSelling));
      setDiscountPercent(String(nextPct));
    } else {
      setDiscountAmount("0");
      setSellingPrice(String(m));
    }
  };

  const handleSavingsAmountChange = (val) => {
    setDiscountAmount(val);
    const rawAmt = Math.max(0, Math.round(Number(val) || 0));
    const m = Math.max(0, Math.round(Number(mrp) || 0));
    const s = Math.max(0, Math.round(Number(sellingPrice) || 0));

    if (m > 0) {
      const clampedAmt = Math.min(m, rawAmt);
      const nextSelling = Math.max(0, m - clampedAmt);
      const nextPct = Math.min(95, Math.round((clampedAmt / m) * 100));
      setSellingPrice(String(nextSelling));
      setDiscountPercent(String(nextPct));
    } else if (s > 0) {
      const nextMrp = Math.round(s + rawAmt);
      const nextPct = nextMrp > 0 ? Math.min(95, Math.round((rawAmt / nextMrp) * 100)) : 0;
      setMrp(String(nextMrp));
      setDiscountPercent(String(nextPct));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    const s = Math.max(0, Math.round(Number(sellingPrice) || 0));
    const m = Math.max(0, Math.round(Number(mrp) || 0));
    const pct = Math.min(95, Math.max(0, Math.round(Number(discountPercent) || 0)));

    if (s <= 0 && m <= 0) {
      setError("Please enter a valid MRP or price greater than 0.");
      return;
    }

    const finalMrp = m > 0 ? m : s;
    const finalSelling = s > 0 ? Math.min(s, finalMrp) : finalMrp;
    const finalSavings = Math.max(0, finalMrp - finalSelling);
    const finalPct =
      finalSavings > 0 && finalMrp > 0
        ? Math.min(95, Math.max(0, pct > 0 ? pct : Math.round((finalSavings / finalMrp) * 100)))
        : 0;

    setSaving(true);
    try {
      const { data } = await api.patch(`/api/items/${item._id}/pricing`, {
        mrp: finalSavings > 0 ? finalMrp : 0,
        sellingPrice: finalSelling,
        discountPercent: finalPct,
        discountAmount: finalSavings,
        mode: "from_mrp_update_selling",
      });
      if (!data?.ok) throw new Error(data?.error || "Could not update MRP & Discount.");
      onSaved?.(data.data?.item);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Failed to update pricing.");
    } finally {
      setSaving(false);
    }
  };

  const handleClearDiscount = async () => {
    setError("");
    setSaving(true);
    try {
      const basePrice = Math.max(0, Math.round(Number(mrp) || Number(sellingPrice) || getEffectiveItemTariff(item)));
      const { data } = await api.patch(`/api/items/${item._id}/pricing`, {
        mrp: 0,
        sellingPrice: basePrice,
        discountPercent: 0,
        discountAmount: 0,
        mode: "from_mrp_update_selling",
      });
      if (!data?.ok) throw new Error(data?.error || "Could not clear discount.");
      onSaved?.(data.data?.item);
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Failed to remove discount.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-emerald-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 via-teal-700 to-brand-700 text-white flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-serif text-base sm:text-lg font-bold truncate">
                Update MRP &amp; Discount
              </h3>
              <p className="text-xs text-emerald-100 truncate">{item.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Quick Discount % Chips */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
              <Percent className="w-3.5 h-3.5 text-emerald-600" /> Quick Discount Select
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DISCOUNT_CHIPS.map((pct) => {
                const active = Number(discountPercent) === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyDiscountPercent(pct)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                        : "bg-white text-ink border-line hover:border-emerald-400 hover:bg-emerald-50"
                    }`}
                  >
                    {pct === 0 ? "No Discount" : `${pct}% OFF`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Numeric Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                MRP (Original Price ₹)
              </label>
              <input
                type="number"
                min={0}
                value={mrp}
                onChange={(e) => handleMrpChange(e.target.value)}
                placeholder="e.g. 50000"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                Discount (%)
              </label>
              <input
                type="number"
                min={0}
                max={95}
                value={discountPercent}
                onChange={(e) => applyDiscountPercent(e.target.value)}
                placeholder="e.g. 15"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm font-bold text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                Discount Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => handleSavingsAmountChange(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">
                Selling / Offer Price (₹)
              </label>
              <input
                type="number"
                min={0}
                value={sellingPrice}
                onChange={(e) => handleSellingChange(e.target.value)}
                placeholder="Auto calculated"
                className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-brand-50/30 text-sm font-bold text-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Live Customer Display Preview */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50/80 via-white to-brand-50/60 border border-emerald-200 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Customer Side Price Preview
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl font-bold text-brand-700">
                ₹{preview.selling.toLocaleString("en-IN")}
              </span>
              {preview.savings > 0 && preview.mrp > preview.selling && (
                <>
                  <span className="text-sm text-muted line-through font-medium">
                    ₹{preview.mrp.toLocaleString("en-IN")}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                    {preview.percent}% OFF · Save ₹{preview.savings.toLocaleString("en-IN")}
                  </span>
                </>
              )}
              {preview.savings === 0 && (
                <span className="text-xs text-muted">No discount shown</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClearDiscount}
              disabled={saving}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer disabled:opacity-50"
            >
              Remove Discount
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? "Updating..." : "Save MRP & Discount"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
