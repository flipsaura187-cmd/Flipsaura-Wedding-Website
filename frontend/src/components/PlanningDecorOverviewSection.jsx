"use client";
import React from "react";
import { useTranslation } from "react-i18next";
import { PLANNING_DECOR_GROUPS } from "@/components/admin/AdminPlanningDecorFormModal";

/**
 * Customer-facing overview for Planning & Decor listings.
 * Displays starting decor tariff, lead planner, base location/address,
 * categorized decor themes & services catalogue, and agency policies.
 */
export default function PlanningDecorOverviewSection({ item }) {
  const { t } = useTranslation("listings");
  if (!item) return null;

  const startingRate = Number(item.price) || Number(item.rentalPrice) || 0;
  const leadPlanner =
    item.contactPerson?.trim() ||
    item.ownerName?.trim() ||
    item.vendor?.vendorProfile?.ownerName?.trim() ||
    item.vendor?.name?.trim() ||
    "";
  const locationParts = [item.locality, item.city, item.state].filter(Boolean);
  const fullLocation = locationParts.join(", ") || t("decorSection.panIndia");

  const selectedSubs = Array.isArray(item.subcategories) ? item.subcategories : [];
  const mainCats = Array.isArray(item.mainCategories) ? item.mainCategories : [];
  const customMap =
    item.customSubcategoriesMap && typeof item.customSubcategoriesMap === "object"
      ? item.customSubcategoriesMap
      : {};

  // Build grouped catalogue sections matching vendor selection order
  const groupedSections = [];
  const assignedSubs = new Set();

  for (const grp of PLANNING_DECOR_GROUPS) {
    const customInGroup = Array.isArray(customMap[grp.name]) ? customMap[grp.name] : [];
    const knownInGroup = Array.from(new Set([...grp.subcategories, ...customInGroup]));
    const matchingSubs = selectedSubs.filter((s) => knownInGroup.includes(s));

    if (matchingSubs.length > 0 || mainCats.includes(grp.name)) {
      matchingSubs.forEach((s) => assignedSubs.add(s));
      groupedSections.push({
        key: grp.key || grp.name,
        name: grp.name,
        icon: grp.icon || "🎨",
        description: grp.description || "",
        items: matchingSubs,
      });
    }
  }

  // Include any custom main category groups not in default PLANNING_DECOR_GROUPS
  for (const catName of mainCats) {
    const alreadyExists = groupedSections.some((g) => g.name === catName);
    if (alreadyExists) continue;
    const customItems = Array.isArray(customMap[catName]) ? customMap[catName] : [];
    const matchingSubs = selectedSubs.filter((s) => customItems.includes(s));
    matchingSubs.forEach((s) => assignedSubs.add(s));
    groupedSections.push({
      key: catName,
      name: catName,
      icon: "✨",
      description: "",
      items: matchingSubs,
    });
  }

  const remainingSubs = selectedSubs.filter((s) => !assignedSubs.has(s));
  if (remainingSubs.length > 0) {
    groupedSections.push({
      key: "additional-decor-services",
      name: t("decorSection.additionalCustomDecor"),
      icon: "✨",
      description: "",
      items: remainingSubs,
    });
  }

  const aboutText = (item.about || "").trim();
  const descriptionText = (item.description || "").trim();
  const hasDistinctDescription = Boolean(descriptionText && descriptionText !== aboutText);

  return (
    <div className="space-y-6 pt-2">
      {/* Header Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold uppercase tracking-wider">
          <span>🎨</span> {t("decorSection.weddingPlanningDecor")}
        </span>
        {selectedSubs.length > 0 && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
            ✓ {t("decorSection.decorServicesCount", { count: selectedSubs.length })}
          </span>
        )}
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-rose-50/50 p-3.5 rounded-2xl border border-rose-100">
          <span className="text-xl mb-1 block">💰</span>
          <span className="text-[11px] text-muted font-medium block">{t("decorSection.startingDecorPackage")}</span>
          <span className="text-base sm:text-lg font-bold text-ink">
            {startingRate > 0 ? `₹${startingRate.toLocaleString("en-IN")}` : t("decorSection.priceOnRequest")}
          </span>
          <span className="text-[10px] text-rose-800 block mt-0.5">{t("decorSection.customizablePerEvent")}</span>
        </div>

        <div className="bg-brand-50/50 p-3.5 rounded-2xl border border-brand-100">
          <span className="text-xl mb-1 block">👤</span>
          <span className="text-[11px] text-muted font-medium block">{t("decorSection.leadPlannerOwner")}</span>
          <span className="text-sm sm:text-base font-bold text-ink truncate block">
            {leadPlanner || item.title}
          </span>
          <span className="text-[10px] text-brand-700 block mt-0.5">{t("decorSection.verifiedEventCoordinator")}</span>
        </div>

        <div className="bg-amber-50/50 p-3.5 rounded-2xl border border-amber-100">
          <span className="text-xl mb-1 block">📍</span>
          <span className="text-[11px] text-muted font-medium block">{t("decorSection.studioBaseLocation")}</span>
          <span className="text-xs sm:text-sm font-bold text-ink block leading-snug">
            {fullLocation}
            {item.pincode ? ` - ${item.pincode}` : ""}
          </span>
          {item.address && (
            <span className="text-[10px] text-muted block mt-0.5 truncate" title={item.address}>
              {item.address}
            </span>
          )}
        </div>
      </div>

      {/* Categorized Decor Themes & Planning Catalogue */}
      {groupedSections.length > 0 && (
        <section className="bg-white p-5 sm:p-6 rounded-3xl border border-brand-100 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-100 pb-3">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-ink flex items-center gap-2">
                <span>🌸</span> {t("decorSection.catalogueTitle")}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t("decorSection.catalogueSubtitle")}
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
              ✓ {t("decorSection.categoriesCount", { count: groupedSections.length })}
            </span>
          </div>

          <div className="space-y-3.5">
            {groupedSections.map((group) => (
              <div
                key={group.key}
                className="p-4 rounded-2xl border border-brand-100 bg-rose-50/20 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg shrink-0">{group.icon}</span>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-ink truncate">{group.name}</h4>
                      {group.description && (
                        <p className="text-[11px] text-muted truncate">{group.description}</p>
                      )}
                    </div>
                  </div>
                  {group.items.length > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-rose-200 text-rose-800 shrink-0">
                      {t("decorSection.includedCount", { count: group.items.length })}
                    </span>
                  )}
                </div>

                {group.items.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {group.items.map((sub) => (
                      <div
                        key={sub}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-rose-100 text-xs font-semibold text-ink shadow-2xs"
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          ✓
                        </span>
                        <span className="truncate">{sub}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Agency Overview & Detailed Policies */}
      {(aboutText || hasDistinctDescription || item.address) && (
        <section className="bg-white p-5 sm:p-6 rounded-3xl border border-brand-100 shadow-xs space-y-4">
          {aboutText && (
            <div>
              <h3 className="font-serif text-lg font-bold text-ink mb-1.5 flex items-center gap-2">
                <span>✨</span> {t("decorSection.aboutTitle", { title: item.title })}
              </h3>
              <p className="text-muted text-sm leading-relaxed whitespace-pre-line">{aboutText}</p>
            </div>
          )}

          {hasDistinctDescription && (
            <div className={aboutText ? "pt-3 border-t border-brand-50" : ""}>
              <h4 className="font-serif text-base font-bold text-ink mb-1.5">
                {t("decorSection.serviceDetailsPolicies")}
              </h4>
              <p className="text-muted text-sm leading-relaxed whitespace-pre-line">
                {descriptionText}
              </p>
            </div>
          )}

          {item.address && (
            <div className="pt-3 border-t border-brand-50 text-xs text-ink/85 flex items-start gap-2">
              <span className="shrink-0">🏢</span>
              <div>
                <span className="font-bold block text-ink">{t("decorSection.officeStudioAddress")}</span>
                <span>
                  {item.address}
                  {item.locality ? `, ${item.locality}` : ""}, {item.city}
                  {item.state ? `, ${item.state}` : ""}
                  {item.pincode ? ` - ${item.pincode}` : ""}
                </span>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
