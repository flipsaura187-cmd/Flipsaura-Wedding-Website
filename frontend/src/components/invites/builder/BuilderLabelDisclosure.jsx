import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, RotateCcw, Type } from "lucide-react";

/**
 * Reusable collapsible field group for customizing template section headings,
 * eyebrows, and CTA labels without cluttering primary form steps.
 */
export default function BuilderLabelDisclosure({
  title,
  hint = "",
  fields = [],
  customLabels = {},
  onUpdateLabel,
  defaultOpen = false,
  resetLabel = "Reset",
}) {
  const { t } = useTranslation("invites");
  const [open, setOpen] = useState(defaultOpen);
  const labels = customLabels && typeof customLabels === "object" ? customLabels : {};
  const hasAnyCustom = fields.some((f) => Boolean(String(labels[f.key] || "").trim()));

  const handleResetGroup = () => {
    const patch = {};
    fields.forEach((f) => {
      patch[f.key] = "";
    });
    onUpdateLabel?.(patch);
  };

  return (
    <div className="rounded-2xl border border-amber-900/15 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-champagne/30 transition-colors"
      >
        <div className="min-w-0 flex items-center gap-2">
          <Type className="w-3.5 h-3.5 shrink-0 text-wine" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso">
              {title}
            </p>
            {hint && (
              <p className="mt-0.5 text-[11px] text-muted truncate">{hint}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasAnyCustom && (
            <span className="rounded-full bg-rose-50 border border-wine/20 px-2 py-0.5 text-[10px] font-semibold text-wine">
              {t("builderSteps.family.customizedBadge")}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-espresso transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </button>

      {open && (
        <div className="border-t border-amber-900/10 p-4 space-y-3 bg-ivory/35">
          {hasAnyCustom && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetGroup}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine hover:underline"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>{resetLabel}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`label-override-${field.key}`}
                  className="block text-[11px] font-semibold uppercase tracking-wider text-espresso mb-1"
                >
                  {field.label}
                </label>
                <input
                  id={`label-override-${field.key}`}
                  type="text"
                  maxLength={field.maxLength || 100}
                  value={labels[field.key] || ""}
                  onChange={(e) => onUpdateLabel?.({ [field.key]: e.target.value })}
                  placeholder={field.placeholder || ""}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs text-espresso focus:outline-none focus:ring-2 focus:ring-wine/30"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
