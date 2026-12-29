"use client";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { cldUrl } from "@/lib/cloudinary";
import { getDiscountSummary } from "@/lib/pricingUtils";
import { DEFAULT_PHOTOGRAPHY_CATALOGUE } from "@/components/admin/AdminPhotographyFormModal";
import VideoShowcaseSection from "@/components/VideoShowcaseSection";

export default function PhotographyOverviewSection({
  item,
  selectedPkgKey,
  onSelectPackage,
}) {
  const { t } = useTranslation("listings");
  const [internalSelectedPkg, setInternalSelectedPkg] = useState("standard");
  const [activeAlbumModal, setActiveAlbumModal] = useState(null); // { album, index }
  if (!item) return null;

  const pkg = item.photographyPackages || {};
  const activePkgKey = selectedPkgKey !== undefined ? selectedPkgKey : internalSelectedPkg;
  const phone = item.contactPhone || item.vendor?.phone || "";
  const catSlug = (item.category?.slug || "").toLowerCase();
  const isMakeup = catSlug.includes("makeup") || catSlug.includes("grooming");
  const isPandit = catSlug.includes("pandit") || catSlug.includes("priest");
  const isPhotography = !isMakeup && !isPandit;
  const sectionMeta = isMakeup
    ? {
        eyebrow: `💄 ${t("photographyOverview.makeup.eyebrow")}`,
        title: t("photographyOverview.makeup.title"),
        badge: `✓ ${t("photographyOverview.makeup.badge")}`,
        locationTitle: t("photographyOverview.makeup.locationTitle"),
        locationContactLabel: t("photographyOverview.makeup.contactLabel"),
      }
    : isPandit
      ? {
          eyebrow: `🪔 ${t("photographyOverview.pandit.eyebrow")}`,
          title: t("photographyOverview.pandit.title"),
          badge: `✓ ${t("photographyOverview.pandit.badge")}`,
          locationTitle: t("photographyOverview.pandit.locationTitle"),
          locationContactLabel: t("photographyOverview.pandit.contactLabel"),
        }
      : {
          eyebrow: t("photographyOverview.photo.eyebrow"),
          title: t("photographyOverview.photo.title"),
          badge: `✓ ${t("photographyOverview.photo.badge")}`,
          locationTitle: t("photographyOverview.photo.locationTitle"),
          locationContactLabel: t("photographyOverview.photo.contactLabel"),
        };

  const handleSelectPackage = (p) => {
    setInternalSelectedPkg(p.key);
    if (onSelectPackage) {
      onSelectPackage({
        key: p.key,
        label: p.label,
        title: p.data?.title || t("common.packageSuffix", { label: p.label }),
        price: Number(p.data?.price) || 0,
        description: p.data?.description || "",
        deliverables: p.data?.deliverables || [],
      });
    }
  };

  const packagesList = [
    {
      key: "basic",
      label: t("common.tier.basic"),
      badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
      activeRing: "ring-2 ring-blue-500",
      data: pkg.basic,
    },
    {
      key: "standard",
      label: t("common.tier.standard"),
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      activeRing: "ring-2 ring-emerald-500",
      data: pkg.standard,
    },
    {
      key: "premium",
      label: t("common.tier.premium"),
      badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
      activeRing: "ring-2 ring-purple-500",
      data: pkg.premium,
    },
    {
      key: "luxury",
      label: t("common.tier.luxury"),
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      activeRing: "ring-2 ring-amber-500",
      data: pkg.luxury,
    },
  ].filter((p) => p.data && (p.data.price > 0 || p.data.deliverables?.length > 0));

  const WHATSAPP_ADMIN_PHONE =
    import.meta.env.VITE_WHATSAPP_ADMIN_PHONE || "916202442499";

  // Build grouped Photography Services, Equipment, Albums & Crew sections from vendor selection
  const selectedSubs = useMemo(
    () => (Array.isArray(item.subcategories) ? item.subcategories.map((s) => String(s || "").trim()).filter(Boolean) : []),
    [item.subcategories]
  );
  const mainCats = useMemo(
    () => (Array.isArray(item.mainCategories) ? item.mainCategories.map((c) => String(c || "").trim()).filter(Boolean) : []),
    [item.mainCategories]
  );
  const customMap = useMemo(
    () =>
      item.customSubcategoriesMap && typeof item.customSubcategoriesMap === "object"
        ? item.customSubcategoriesMap
        : {},
    [item.customSubcategoriesMap]
  );

  const groupedCatalogueSections = useMemo(() => {
    if (!isPhotography) return [];
    const sections = [];
    const assignedSubs = new Set();

    for (const grp of DEFAULT_PHOTOGRAPHY_CATALOGUE) {
      const customInGroup = Array.isArray(customMap[grp.name]) ? customMap[grp.name] : [];
      const knownInGroup = Array.from(new Set([...grp.subcategories, ...customInGroup]));
      const matchingSubs = selectedSubs.filter((s) => knownInGroup.includes(s));
      const itemsToShow = matchingSubs.length > 0 ? matchingSubs : customInGroup;

      if (itemsToShow.length > 0 || mainCats.includes(grp.name)) {
        itemsToShow.forEach((s) => assignedSubs.add(s));
        sections.push({
          key: grp.id || grp.name,
          name: grp.name,
          icon: grp.icon || "📷",
          description: grp.description || "",
          items: itemsToShow,
        });
      }
    }

    for (const catName of [...mainCats, ...Object.keys(customMap)]) {
      if (sections.some((g) => g.name === catName)) continue;
      const customItems = Array.isArray(customMap[catName]) ? customMap[catName] : [];
      const matchingSubs = selectedSubs.filter((s) => customItems.includes(s));
      const itemsToShow = Array.from(new Set([...matchingSubs, ...customItems]));
      if (itemsToShow.length > 0 || mainCats.includes(catName)) {
        itemsToShow.forEach((s) => assignedSubs.add(s));
        sections.push({
          key: catName,
          name: catName,
          icon: "✨",
          description: "",
          items: itemsToShow,
        });
      }
    }

    const remainingSubs = selectedSubs.filter((s) => !assignedSubs.has(s));
    if (remainingSubs.length > 0) {
      sections.push({
        key: "additional-photography-services",
        name: t("photographyOverview.additionalSpecializations"),
        icon: "✨",
        description: "",
        items: remainingSubs,
      });
    }

    return sections;
  }, [isPhotography, customMap, mainCats, selectedSubs, t]);

  const albumsList = Array.isArray(item.albums) ? item.albums : [];
  const videosList = Array.isArray(item.videos) ? item.videos : [];
  const positivePkgPrices = packagesList.map((p) => Number(p.data?.price) || 0).filter((p) => p > 0);
  const startingRate =
    positivePkgPrices.length > 0
      ? Math.min(...positivePkgPrices)
      : Number(item.startingPrice) || Number(item.price) || 0;

  const openAlbumGallery = (album, index = 0) => {
    const galleryImages = Array.from(
      new Set([
        ...(Array.isArray(album?.images) ? album.images : []),
        ...(album?.coverImage ? [album.coverImage] : []),
      ].filter(Boolean))
    );
    if (galleryImages.length === 0) return;
    setActiveAlbumModal({
      album: { ...album, galleryImages },
      index: Math.min(Math.max(0, index), galleryImages.length - 1),
    });
  };

  return (
    <div className="space-y-8 pt-2">
      {/* 0. STUDIO HIGHLIGHTS SUMMARY BAR (Photography) */}
      {isPhotography && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-brand-50/60 p-3 sm:p-3.5 rounded-2xl border border-brand-100">
            <span className="text-lg sm:text-xl mb-0.5 block">💰</span>
            <span className="text-[11px] text-muted font-medium block">
              {t("photographyOverview.statsStartingAt")}
            </span>
            <span className="text-sm sm:text-base font-bold text-ink">
              {startingRate > 0 ? `₹${startingRate.toLocaleString("en-IN")}` : t("common.priceOnRequest")}
            </span>
          </div>
          <div className="bg-purple-50/50 p-3 sm:p-3.5 rounded-2xl border border-purple-100">
            <span className="text-lg sm:text-xl mb-0.5 block">📷</span>
            <span className="text-[11px] text-muted font-medium block">
              {t("photographyOverview.statsPackages")}
            </span>
            <span className="text-sm sm:text-base font-bold text-ink">
              {packagesList.length > 0
                ? t("photographyOverview.tiersCount", { count: packagesList.length })
                : t("photographyOverview.customQuote")}
            </span>
          </div>
          <div className="bg-emerald-50/50 p-3 sm:p-3.5 rounded-2xl border border-emerald-100">
            <span className="text-lg sm:text-xl mb-0.5 block">🎥</span>
            <span className="text-[11px] text-muted font-medium block">
              {t("photographyOverview.statsServicesGear")}
            </span>
            <span className="text-sm sm:text-base font-bold text-ink">
              {selectedSubs.length > 0
                ? t("photographyOverview.optionsCount", { count: selectedSubs.length })
                : t("photographyOverview.fullCoverage")}
            </span>
          </div>
          <div className="bg-amber-50/50 p-3 sm:p-3.5 rounded-2xl border border-amber-100">
            <span className="text-lg sm:text-xl mb-0.5 block">📖</span>
            <span className="text-[11px] text-muted font-medium block">
              {t("photographyOverview.statsPortfolio")}
            </span>
            <span className="text-sm sm:text-base font-bold text-ink">
              {t("photographyOverview.albumsVideosSummary", {
                albums: albumsList.length,
                videos: videosList.length,
              })}
            </span>
          </div>
        </div>
      )}

      {/* 0.5. CATEGORIZED STYLES, EQUIPMENT, ALBUMS & CREW */}
      {isPhotography && groupedCatalogueSections.length > 0 && (
        <section className="bg-white p-5 sm:p-6 rounded-3xl border border-brand-100 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-100 pb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
                {t("photographyOverview.catalogueEyebrow")}
              </span>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-ink flex items-center gap-2">
                <span>🎬</span> {t("photographyOverview.catalogueTitle")}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t("photographyOverview.catalogueSubtitle")}
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
              ✓ {t("photographyOverview.optionsCount", { count: selectedSubs.length || groupedCatalogueSections.length })}
            </span>
          </div>

          <div className="space-y-3.5">
            {groupedCatalogueSections.map((group) => (
              <div
                key={group.key}
                className="p-4 rounded-2xl border border-brand-100 bg-brand-50/20 space-y-2.5"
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
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700 shrink-0">
                      {group.items.length}
                    </span>
                  )}
                </div>

                {group.items.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {group.items.map((sub) => (
                      <div
                        key={sub}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-brand-100 text-xs font-semibold text-ink shadow-2xs"
                      >
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          ✓
                        </span>
                        <span className="leading-snug">{sub}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {/* 1. TIERED PACKAGES PRICING SECTION */}
      {packagesList.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
                {sectionMeta.eyebrow}
              </span>
              <h3 className="font-serif text-2xl font-bold text-ink">
                {sectionMeta.title}
              </h3>
            </div>
            <span className="text-xs text-muted font-medium bg-brand-50 px-3 py-1 rounded-full border border-brand-100 self-start sm:self-auto">
              {sectionMeta.badge}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {packagesList.map(({ key, label, badgeClass, activeRing, data }) => {
              const isSelected = activePkgKey === key;

              return (
                <div
                  key={key}
                  onClick={() => handleSelectPackage({ key, label, data })}
                  className={`p-5 rounded-2xl border bg-white shadow-xs transition-all cursor-pointer relative flex flex-col justify-between ${
                    isSelected
                      ? `border-brand-500 ring-2 ring-brand-500 shadow-md bg-brand-50/10`
                      : "border-brand-100 hover:border-brand-300 hover:shadow"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${badgeClass}`}>
                        {t("common.packageSuffix", { label })}
                      </span>
                      {isSelected && (
                        <span className="text-[11px] font-bold text-brand-700 bg-brand-100/80 border border-brand-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                          <span>✓</span> {t("common.selected")}
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="font-serif font-bold text-lg text-ink">
                        {data.title || t("photographyOverview.weddingPackageFallback", { label })}
                      </h4>
                      {data.description && (
                        <p className="text-xs text-muted mt-1 leading-relaxed">
                          {data.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-brand-50">
                      {(() => {
                        const tierPrice = Number(data.price) || 0;
                        const discount = getDiscountSummary(item, tierPrice);
                        return (
                          <div className="space-y-1">
                            <div className="flex items-baseline flex-wrap gap-1.5">
                              <span className="text-2xl font-bold text-brand-700">
                                {tierPrice > 0 ? `₹${tierPrice.toLocaleString("en-IN")}` : t("common.priceOnRequest")}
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
                              {tierPrice > 0 && (
                                <span className="text-xs text-muted font-normal">{t("common.allInclusive")}</span>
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

                    {/* Deliverables Checklist */}
                    {Array.isArray(data.deliverables) && data.deliverables.length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                          {t("photographyOverview.includedDeliverables")}
                        </span>
                        {data.deliverables.map((item, dIdx) => (
                          <div key={dIdx} className="text-xs text-ink/80 flex items-start gap-2">
                            <span className="text-emerald-600 font-bold mt-0.5">✓</span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-brand-50 flex flex-col sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectPackage({ key, label, data });
                      }}
                      className={`w-full py-2.5 px-3 rounded-xl text-center text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? "bg-brand-600 text-white shadow-sm ring-2 ring-brand-600"
                          : "bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100"
                      }`}
                    >
                      {isSelected ? `✓ ${t("common.selectedPlan")}` : t("common.selectPlan", { label })}
                    </button>

                    <a
                      href={`https://wa.me/${WHATSAPP_ADMIN_PHONE.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                        `Hello Beplanr! I would like to book or inquire about the ${label} Package (₹${data.price ? Number(data.price).toLocaleString("en-IN") : "On Request"}) of ${item.title}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="w-full sm:w-auto py-2.5 px-3 rounded-xl text-center text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 whitespace-nowrap transition-all cursor-pointer"
                    >
                      💬 {t("common.whatsapp")}
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. SAMPLE ALBUMS SHOWCASE */}
      {Array.isArray(item.albums) && item.albums.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-brand-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
              {t("photographyOverview.portfolio")}
            </span>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t("photographyOverview.sampleAlbumsTitle", { count: item.albums.length })}
            </h3>
            <p className="text-xs text-muted mt-0.5">
              {t("photographyOverview.sampleAlbumsDesc")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {item.albums.map((alb, aIdx) => {
              const allAlbumImgs = Array.from(
                new Set([
                  ...(Array.isArray(alb.images) ? alb.images : []),
                  ...(alb.coverImage ? [alb.coverImage] : []),
                ].filter(Boolean))
              );
              const coverSrc = alb.coverImage || allAlbumImgs[0] || "";
              const canOpenGallery = allAlbumImgs.length > 0;

              return (
              <div
                key={aIdx}
                className="p-4 rounded-2xl border border-brand-100 bg-white shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {coverSrc ? (
                    <button
                      type="button"
                      onClick={() => openAlbumGallery(alb, 0)}
                      className="block w-full aspect-[16/10] rounded-xl overflow-hidden bg-brand-50 border border-brand-100 relative group cursor-pointer"
                    >
                      <img
                        src={cldUrl(coverSrc, "f_auto,q_auto,w_600")}
                        alt={alb.title}
                        width={600}
                        height={375}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {allAlbumImgs.length > 0 && (
                        <span className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                          📸 {t("photographyOverview.albumPhotosCount", { count: allAlbumImgs.length })}
                        </span>
                      )}
                    </button>
                  ) : (
                    <div className="aspect-[16/10] rounded-xl bg-brand-50 flex items-center justify-center text-3xl border border-brand-100">
                      📖
                    </div>
                  )}

                  <div>
                    <h4 className="font-serif font-bold text-base text-ink">
                      {alb.title}
                    </h4>
                    {alb.description && (
                      <p className="text-xs text-muted mt-1 line-clamp-2">
                        {alb.description}
                      </p>
                    )}
                  </div>

                  {Array.isArray(alb.images) && alb.images.length > 0 && (
                    <div className="flex gap-1.5 overflow-x-auto py-1">
                      {alb.images.slice(0, 4).map((img, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => openAlbumGallery(alb, i)}
                          className="w-14 h-14 rounded-lg overflow-hidden border border-brand-100 hover:border-brand-400 shrink-0 cursor-pointer"
                        >
                          <img
                            src={cldUrl(img, "f_auto,q_auto,w_160")}
                            alt={`${alb.title} ${i + 1}`}
                            width={56}
                            height={56}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                      {alb.images.length > 4 && (
                        <button
                          type="button"
                          onClick={() => openAlbumGallery(alb, 4)}
                          className="w-14 h-14 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-100 text-[10px] font-bold text-brand-700 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          +{alb.images.length - 4}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {(alb.link || canOpenGallery) && (
                  <div className="pt-3 mt-3 border-t border-brand-50 flex items-center justify-between gap-2 flex-wrap">
                    {canOpenGallery && (
                      <button
                        type="button"
                        onClick={() => openAlbumGallery(alb, 0)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-900 cursor-pointer"
                      >
                        <span>🖼️ {t("photographyOverview.viewAlbumPhotos")}</span>
                      </button>
                    )}
                    {alb.link && (
                      <a
                        href={alb.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        <span>🔗 {t("photographyOverview.openAlbumPortfolio")}</span>
                        <span>↗</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. SHOWCASE VIDEOS (YouTube Watch/Shorts, Vimeo, MP4 & Reels) */}
      {videosList.length > 0 && (
        <VideoShowcaseSection
          videos={videosList}
          title={t("photographyOverview.featuredVideosTitle", { count: videosList.length })}
          subtitle={t("photographyOverview.featuredVideosDesc")}
        />
      )}

      {/* 4. ADDRESS & LOCATION CARD */}
      <section className="p-5 rounded-2xl border border-brand-100 bg-brand-50/40 space-y-2">
        <h4 className="font-serif font-bold text-sm uppercase tracking-wider text-ink flex items-center gap-2">
          <span>📍</span> {sectionMeta.locationTitle}
        </h4>
        <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
          {item.address || `${item.locality ? `${item.locality}, ` : ""}${item.city}, ${item.state || "Bihar"}`}
          {item.pincode && ` — ${t("photographyOverview.pinLabel", { pincode: item.pincode })}`}
        </p>
        {phone && (
          <p className="text-xs text-muted pt-1">
            {sectionMeta.locationContactLabel} <b className="text-ink font-semibold">{phone}</b>
          </p>
        )}
      </section>

      {/* Album Photo Lightbox Modal */}
      {activeAlbumModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveAlbumModal(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl border border-brand-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-brand-50/70 border-b border-brand-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="font-serif font-bold text-base sm:text-lg text-ink truncate">
                  {activeAlbumModal.album.title || t("photographyOverview.portfolio")}
                </h4>
                <p className="text-xs text-muted">
                  {activeAlbumModal.index + 1} / {activeAlbumModal.album.galleryImages.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAlbumModal(null)}
                aria-label="Close album viewer"
                className="w-8 h-8 rounded-full bg-white border border-brand-200 text-ink font-bold flex items-center justify-center hover:bg-brand-50 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="relative bg-black flex items-center justify-center aspect-[16/10] max-h-[65vh]">
              <img
                src={cldUrl(activeAlbumModal.album.galleryImages[activeAlbumModal.index], "f_auto,q_auto,w_1200")}
                alt={`${activeAlbumModal.album.title || "Album"} ${activeAlbumModal.index + 1}`}
                className="w-full h-full object-contain"
              />
              {activeAlbumModal.album.galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveAlbumModal((prev) => ({
                        ...prev,
                        index:
                          (prev.index - 1 + prev.album.galleryImages.length) %
                          prev.album.galleryImages.length,
                      }))
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-ink font-bold shadow-md flex items-center justify-center cursor-pointer"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveAlbumModal((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.album.galleryImages.length,
                      }))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-ink font-bold shadow-md flex items-center justify-center cursor-pointer"
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            {activeAlbumModal.album.description && (
              <p className="px-5 pt-3 text-xs text-muted">{activeAlbumModal.album.description}</p>
            )}

            <div className="p-4 flex items-center gap-2 overflow-x-auto">
              {activeAlbumModal.album.galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveAlbumModal((prev) => ({ ...prev, index: idx }))}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    idx === activeAlbumModal.index ? "border-brand-600" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <img
                    src={cldUrl(img, "f_auto,q_auto,w_160")}
                    alt={activeAlbumModal.album?.title ? `${activeAlbumModal.album.title} thumbnail ${idx + 1}` : `Photography gallery thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

