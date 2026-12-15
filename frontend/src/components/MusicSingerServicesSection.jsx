"use client";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Clock, CalendarCheck, Music2, Sparkles, CreditCard, Users, Languages } from "lucide-react";
import { MUSIC_SINGER_GROUPS } from "@/components/admin/AdminMusicSingerFormModal";
import { getDiscountSummary } from "@/lib/pricingUtils";
import VideoShowcaseSection from "@/components/VideoShowcaseSection";

export default function MusicSingerServicesSection({
  item,
  selectedPkgKey,
  onSelectPackage,
}) {
  const { t } = useTranslation("listings");
  const [internalSelectedPkg, setInternalSelectedPkg] = useState("standard");
  if (!item) return null;

  const activePkgKey = selectedPkgKey !== undefined ? selectedPkgKey : internalSelectedPkg;
  const pkg = item.photographyPackages || {};

  const specs = Array.isArray(item.specifications) ? item.specifications : [];
  const getSpec = (key) => {
    const hit = specs.find((s) => String(s?.key || "").toLowerCase() === key.toLowerCase());
    return hit?.value || "";
  };

  const established = getSpec("Established");
  const experience = getSpec("Experience");
  const teamSize = getSpec("Team Size");
  const languages = getSpec("Languages");
  const timings = getSpec("Timings");
  const paymentModes = getSpec("Payment Modes");

  const mainCats = Array.isArray(item.mainCategories) ? item.mainCategories : [];
  const subcats = Array.isArray(item.subcategories) ? item.subcategories : [];
  const customMap = item.customSubcategoriesMap || {};

  const groupedServices = useMemo(() => {
    const groups = [];
    const assigned = new Set();

    for (const group of MUSIC_SINGER_GROUPS) {
      const matched = group.subcategories.filter((s) => subcats.includes(s));
      const customSubs = Array.isArray(customMap[group.name]) ? customMap[group.name] : [];
      const itemsList = Array.from(new Set([...matched, ...customSubs]));
      if (itemsList.length === 0 && !mainCats.includes(group.name)) continue;
      itemsList.forEach((s) => assigned.add(s));
      groups.push({
        key: group.key,
        name: group.name,
        icon: group.icon,
        description: group.description,
        items: itemsList,
      });
    }

    // Preserve any custom category groups added by the vendor
    for (const catName of [...mainCats, ...Object.keys(customMap)]) {
      if (groups.some((g) => g.name === catName)) continue;
      const customSubs = Array.isArray(customMap[catName]) ? customMap[catName] : [];
      const matched = subcats.filter((s) => customSubs.includes(s));
      const itemsList = Array.from(new Set([...matched, ...customSubs]));
      if (itemsList.length === 0 && !mainCats.includes(catName)) continue;
      itemsList.forEach((s) => assigned.add(s));
      groups.push({
        key: catName,
        name: catName,
        icon: "🎶",
        description: "",
        items: itemsList,
      });
    }

    // Any extra custom tags not mapped to a group
    const leftover = subcats.filter((s) => !assigned.has(s));
    if (leftover.length > 0) {
      groups.push({
        key: "additional",
        name: t("musicServices.additionalGroupName"),
        icon: "✨",
        description: t("musicServices.additionalGroupDesc"),
        items: leftover,
      });
    }

    return groups;
  }, [mainCats, subcats, customMap, t]);

  const packagesList = [
    { key: "basic", label: t("musicServices.packages.basic"), badge: "bg-sky-50 text-sky-700 border-sky-200", ring: "ring-2 ring-sky-500", data: pkg.basic },
    { key: "standard", label: t("musicServices.packages.standard"), badge: "bg-emerald-50 text-emerald-700 border-emerald-200", ring: "ring-2 ring-emerald-500", data: pkg.standard },
    { key: "premium", label: t("musicServices.packages.premium"), badge: "bg-purple-50 text-purple-700 border-purple-200", ring: "ring-2 ring-purple-500", data: pkg.premium },
    { key: "luxury", label: t("musicServices.packages.luxury"), badge: "bg-amber-50 text-amber-800 border-amber-200", ring: "ring-2 ring-amber-500", data: pkg.luxury },
  ].filter((p) => p.data && (Number(p.data.price) > 0 || p.data.deliverables?.length > 0));

  const handleSelectPackage = (p) => {
    setInternalSelectedPkg(p.key);
    if (onSelectPackage) {
      onSelectPackage({
        key: p.key,
        label: p.label,
        title: p.data?.title || t("musicServices.packageTitleFallback", { label: p.label }),
        price: Number(p.data?.price) || 0,
        description: p.data?.description || "",
        deliverables: p.data?.deliverables || [],
      });
    }
  };

  const quickHighlights = [
    established && { key: "established", icon: CalendarCheck, label: t("musicServices.highlights.established"), value: established },
    experience && { key: "experience", icon: Sparkles, label: t("musicServices.highlights.experience"), value: experience },
    teamSize && { key: "teamSize", icon: Users, label: t("musicServices.highlights.teamSize"), value: teamSize },
    timings && { key: "timings", icon: Clock, label: t("musicServices.highlights.timings"), value: timings },
    languages && { key: "languages", icon: Languages, label: t("musicServices.highlights.languages"), value: languages },
    paymentModes && { key: "paymentModes", icon: CreditCard, label: t("musicServices.highlights.paymentModes"), value: paymentModes },
  ].filter(Boolean);

  return (
    <div className="space-y-7 pt-2">
      {/* 1. Quick Key Facts Strip (No Overview text, No Phone Numbers) */}
      {quickHighlights.length > 0 && (
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {quickHighlights.map((fact) => {
            const Icon = fact.icon;
            return (
              <div
                key={fact.key}
                className="p-3.5 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-1"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{fact.label}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-ink leading-snug">
                  {fact.value}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 2. Services Provided (Justdial-style structured catalogue groups) */}
      {groupedServices.length > 0 && (
        <section className="p-5 sm:p-6 rounded-2xl border border-purple-200/80 bg-gradient-to-br from-purple-50/40 via-white to-pink-50/30 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-purple-100">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Music2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-ink">
                  {t("musicServices.servicesHeading")}
                </h3>
                <p className="text-xs text-muted">
                  {t("musicServices.servicesSubheading")}
                </p>
              </div>
            </div>
            <span className="self-start sm:self-center text-xs font-bold px-3 py-1 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
              {subcats.length === 1
                ? t("musicServices.availableSingle", { count: subcats.length })
                : t("musicServices.availablePlural", { count: subcats.length })}
            </span>
          </div>

          <div className="space-y-4">
            {groupedServices.map((group) => (
              <div
                key={group.key}
                className="p-4 sm:p-5 rounded-2xl border border-purple-100 bg-white/95 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{group.icon}</span>
                    <h4 className="font-bold text-sm sm:text-base text-ink">{group.name}</h4>
                  </div>
                  <span className="text-[11px] font-semibold text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                    {group.items.length === 1
                      ? t("musicServices.serviceSingle", { count: group.items.length })
                      : t("musicServices.servicePlural", { count: group.items.length })}
                  </span>
                </div>

                {group.items.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {group.items.map((serviceName) => (
                      <div
                        key={serviceName}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-100 text-xs font-semibold text-ink"
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                        <span>{serviceName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Show Packages (If Configured) */}
      {packagesList.length > 0 && (
        <section className="space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700 block">
              {t("musicServices.tariffsEyebrow")}
            </span>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink">
              {t("musicServices.selectPackageHeading")}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {packagesList.map((p) => {
              const isSelected = activePkgKey === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPackage(p)}
                  className={`text-left p-4 sm:p-5 rounded-2xl border bg-white transition-all cursor-pointer space-y-2.5 ${
                    isSelected ? `${p.ring} shadow-md` : "border-brand-100 hover:border-purple-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${p.badge}`}>
                      {p.label}
                    </span>
                    {isSelected && (
                      <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                        {t("musicServices.selectedBadge")}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="font-bold text-sm sm:text-base text-ink">
                      {p.data?.title || t("musicServices.showTitleFallback", { label: p.label })}
                    </div>
                    {Number(p.data?.price) > 0 && (() => {
                      const tierPrice = Number(p.data.price);
                      const discount = getDiscountSummary(item, tierPrice);
                      return (
                        <div className="mt-0.5 space-y-0.5">
                          <div className="flex items-baseline flex-wrap gap-1.5">
                            <span className="text-2xl font-extrabold text-brand-700">
                              ₹{tierPrice.toLocaleString("en-IN")}
                            </span>
                            {discount.hasDiscount && (
                              <>
                                <span className="text-xs text-muted line-through font-medium">
                                  ₹{discount.mrp.toLocaleString("en-IN")}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                                  {discount.percent}% OFF
                                </span>
                              </>
                            )}
                          </div>
                          {discount.hasDiscount && (
                            <span className="inline-block text-[11px] font-bold text-emerald-700">
                              🏷️ Save ₹{discount.savings.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {p.data?.description && (
                    <p className="text-xs text-muted m-0">{p.data.description}</p>
                  )}

                  {Array.isArray(p.data?.deliverables) && p.data.deliverables.length > 0 && (
                    <ul className="space-y-1 pt-2 border-t border-brand-50 text-xs text-ink/85">
                      {p.data.deliverables.map((d, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Performance Video Highlights (Inline YouTube/Shorts/Vimeo/MP4 Player) */}
      {Array.isArray(item.videos) && item.videos.length > 0 && (
        <VideoShowcaseSection
          videos={item.videos}
          title={t("musicServices.videosHeading")}
          subtitle={t("musicServices.videosSubtitle")}
        />
      )}
    </div>
  );
}
