"use client";

/**
 * Reusable vendor/admin payment policy configuration section for
 * Full Payment (100% upfront) vs Advance + Remaining Balance.
 */
export default function BookingPaymentConfigSection({
  value,
  onChange,
  sampleAmount = 15000,
  title = "Booking Payment Configuration",
  subtitle = "Choose whether customers pay 100% upfront or pay an advance online to confirm and the balance later.",
  accent = "brand",
}) {
  const config = {
    mode: value?.mode === "advance" ? "advance" : "full",
    advanceType: value?.advanceType === "fixed" ? "fixed" : "percentage",
    advanceValue:
      value?.advanceValue !== undefined
        ? value.advanceValue
        : value?.advanceType === "fixed"
        ? 3000
        : 30,
  };

  const refTotal = Number(sampleAmount) > 0 ? Number(sampleAmount) : 15000;
  const advVal = Number(config.advanceValue || 0);
  const advPreview =
    config.advanceType === "fixed"
      ? Math.min(refTotal, Math.max(0, Math.round(advVal)))
      : Math.min(refTotal, Math.max(0, Math.round((refTotal * advVal) / 100)));
  const remPreview = Math.max(0, refTotal - advPreview);

  const ringClass =
    accent === "emerald"
      ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500"
      : accent === "purple"
      ? "border-purple-600 bg-purple-50/70 ring-1 ring-purple-500"
      : "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500";

  const dotClass =
    accent === "emerald"
      ? "border-emerald-600 bg-emerald-600"
      : accent === "purple"
      ? "border-purple-600 bg-purple-600"
      : "border-brand-600 bg-brand-600";

  return (
    <div className="space-y-3 pt-3 border-t border-line">
      <div>
        <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-brand-100 text-brand-700 text-xs flex items-center justify-center">
            ₹
          </span>
          {title}
        </h3>
        <p className="text-xs text-muted mt-0.5">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onChange({ ...config, mode: "full" })}
          className={`p-3 rounded-xl border text-left transition cursor-pointer ${
            config.mode !== "advance" ? ringClass : "border-line bg-white hover:border-brand-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink">Full Payment (100% Upfront)</span>
            <span
              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                config.mode !== "advance" ? dotClass : "border-gray-300"
              }`}
            >
              {config.mode !== "advance" && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
            </span>
          </div>
          <p className="text-[11px] text-muted mt-1">
            Customer pays 100% of the booking amount online upfront.
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onChange({
              mode: "advance",
              advanceType: config.advanceType || "percentage",
              advanceValue: Number(config.advanceValue || 0) > 0 ? config.advanceValue : 30,
            })
          }
          className={`p-3 rounded-xl border text-left transition cursor-pointer ${
            config.mode === "advance" ? ringClass : "border-line bg-white hover:border-brand-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink">Advance + Remaining Payment</span>
            <span
              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                config.mode === "advance" ? dotClass : "border-gray-300"
              }`}
            >
              {config.mode === "advance" && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
            </span>
          </div>
          <p className="text-[11px] text-muted mt-1">
            Customer pays advance online to confirm; remaining is collected via Online, Cash, or UPI.
          </p>
        </button>
      </div>

      {config.mode === "advance" && (
        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Advance Type</label>
              <select
                value={config.advanceType}
                onChange={(e) => {
                  const nextType = e.target.value === "fixed" ? "fixed" : "percentage";
                  onChange({
                    ...config,
                    advanceType: nextType,
                    advanceValue: nextType === "fixed" ? 3000 : 30,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              >
                <option value="percentage">Percentage of Total (%)</option>
                <option value="fixed">Fixed Booking Amount (₹)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {config.advanceType === "fixed"
                  ? "Fixed Advance Amount (₹)"
                  : "Advance Percentage (%)"}
              </label>
              <input
                type="number"
                min={1}
                max={config.advanceType === "fixed" ? undefined : 99}
                value={config.advanceValue}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChange({
                    ...config,
                    advanceValue: Number.isFinite(val) ? val : 0,
                  });
                }}
                placeholder={config.advanceType === "fixed" ? "e.g. 3000" : "e.g. 30"}
                className="w-full px-3 py-2 rounded-xl border border-line bg-white text-ink text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="text-[11px] bg-white border border-amber-200/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-ink">
            <span className="font-medium text-muted">
              Example on ₹{refTotal.toLocaleString("en-IN")} booking:
            </span>
            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <span className="text-emerald-700">
                Advance Online: ₹{advPreview.toLocaleString("en-IN")}
              </span>
              <span className="text-amber-700">
                Remaining Balance: ₹{remPreview.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
