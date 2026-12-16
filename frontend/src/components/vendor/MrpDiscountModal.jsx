"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Tag, Percent, X, Sparkles } from "lucide-react";
import api from "@/api/axios";
import { getEffectiveItemTariff } from "@/lib/pricingUtils";

const QUICK_DISCOUNT_CHIPS = [0, 5, 10, 15, 20, 25, 30, 40, 50];

export default function MrpDiscountModal({ isOpen, item, onClose, onSaved }) {
  const [mode, setMode] = useState("from_discount_update_mrp"); // "from_discount_update_mrp" | "from_mrp_update_selling"
  const [sellingPrice, setSellingPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !item) return;
    setError("");
    const currentSelling = getEffectiveItemTariff(item);
    const currentMrp = Number(item.mrp) || 0;
    const currentPct =
      Number(item.discountPercent) ||
      (currentMrp > currentSelling && currentMrp > 0
        ? Math.round(((currentMrp - currentSelling) / currentMrp) * 100)
        : 0);

    setSellingPrice(currentSelling > 0 ? String(Math.round(currentSelling)) : "");
    setMrp(currentMrp > currentSelling ? String(Math.round(currentMrp)) : currentSelling > 0 ? String(Math.round(currentSelling)) : "");
    setDiscountPercent(currentPct > 0 ? String(currentPct) : "0");
    setMode("from_discount_update_mrp");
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
    const pct = Math.min(95, Math.max(0, Number(rawPct) || 0));
    setDiscountPercent(String(pct));

    if (mode === "from_discount_update_mrp") {
      const s = Math.max(0, Number(sellingPrice) || 0);
      if (pct <= 0) {
        setMrp(s > 0 ? String(Math.round(s)) : "");
      } else if (s > 0) {
        const nextMrp = Math.round(s / (1 - pct / 100));
        setMrp(String(nextMrp));
      }
    } else {
      const m = Math.max(0, Number(mrp) || Number(sellingPrice) || 0);
      if (m > 0) {
        setMrp(String(Math.round(m)));
        const nextSelling = pct <= 0 ? Math.round(m) : Math.max(0, Math.round(m * (1 - pct / 100)));
        setSellingPrice(String(nextSelling));
      }
    }
  };

  const handleSellingChange = (val) => {
    setSellingPrice(val);
    const s = Math.max(0, Number(val) || 0);
    const pct = Math.min(95, Math.max(0, Number(discountPercent) || 0));
    const m = Math.max(0, Number(mrp) || 0);

    if (mode === "from_discount_update_mrp") {
      if (pct > 0 && s > 0) {
        setMrp(String(Math.round(s / (1 - pct / 100))));
      } else {
        setMrp(s > 0 ? String(Math.round(s)) : "");
      }
    } else if (m > 0 && m >= s) {
      setDiscountPercent(String(Math.round(((m - s) / m) * 100)));
    } else {
      setMrp(s > 0 ? String(Math.round(s)) : "");
      setDiscountPercent("0");
    }
  };

  const handleMrpChange = (val) => {
    setMrp(val);
    const m = Math.max(0, Number(val) || 0);
    const pct = Math.min(95, Math.max(0, Number(discountPercent) || 0));
    const s = Math.max(0, Number(sellingPrice) || 0);

    if (mode === "from_mrp_update_selling") {
      if (m > 0) {
        setSellingPrice(String(pct > 0 ? Math.round(m * (1 - pct / 100)) : Math.round(m)));
      }
    } else if (m > 0 && m >= s && s > 0) {
      setDiscountPercent(String(Math.round(((m - s) / m) * 100)));
    } else {
      setDiscountPercent("0");
    }
  };

  const handleSavingsAmountChange = (val) => {
    const amt = Math.max(0, Number(val) || 0);
    if (mode === "from_discount_update_mrp") {
      const s = Math.max(0, Number(sellingPrice) || 0);
      const nextMrp = Math.round(s + amt);
      setMrp(String(nextMrp));
      setDiscountPercent(nextMrp > 0 ? String(Math.min(95, Math.round((amt / nextMrp) * 100))) : "0");
    } else {
      const m = Math.max(0, Number(mrp) || 0);
      if (m > 0) {
        const nextSelling = Math.max(0, Math.round(m - amt));
        setSellingPrice(String(nextSelling));
        setDiscountPercent(String(Math.min(95, Math.round(((m - nextSelling) / m) * 100))));
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    const s = Math.max(0, Math.round(Number(sellingPrice) || 0));
    const m = Math.max(0, Math.round(Number(mrp) || 0));
    const pct = Math.min(95, Math.max(0, Math.round(Number(discountPercent) || 0)));

    if (s <= 0 && m <= 0) {
      setError("Please enter a valid price or MRP greater than 0.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.patch(`/api/items/${item._id}/pricing`, {
        mrp: pct === 0 && m <= s ? 0 : Math.max(s, m),
        sellingPrice: s,
        discountPercent: pct,
        discountAmount: Math.max(0, m - s),
        mode,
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
      const s = Math.max(0, Math.round(Number(sellingPrice) || getEffectiveItemTariff(item)));
      const { data } = await api.patch(`/api/items/${item._id}/pricing`, {
        mrp: 0,
        sellingPrice: s,
        discountPercent: 0,
        discountAmount: 0,
        mode: "from_discount_update_mrp",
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

          {/* Mode Toggle */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
              Calculation Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("from_discount_update_mrp")}
                className={`p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                  mode === "from_discount_update_mrp"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-bold shadow-2xs"
                    : "bg-surface border-line text-muted hover:text-ink"
                }`}
              >
                <div>Discount → Update MRP</div>
                <div className="text-[10px] font-normal opacity-80">
                  Keep selling price, auto-update MRP from discount %
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode("from_mrp_update_selling")}
                className={`p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                  mode === "from_mrp_update_selling"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-bold shadow-2xs"
                    : "bg-surface border-line text-muted hover:text-ink"
                }`}
              >
                <div>MRP → Reduce Offer Price</div>
                <div className="text-[10px] font-normal opacity-80">
                  Keep MRP fixed, discount reduces customer price
                </div>
              </button>
            </div>
          </div>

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
                value={preview.savings}
                onChange={(e) => handleSavingsAmountChange(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3 py-2 rounded-xl border border-line text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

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
                Selling / Offer Price (₹)
              </label>
              <input
                type="number"
                min={0}
                value={sellingPrice}
                onChange={(e) => handleSellingChange(e.target.value)}
                placeholder="e.g. 45000"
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
