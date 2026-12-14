"use client";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { cldUrl } from "@/lib/cloudinary";

export default function PhotographyOverviewSection({
  item,
  selectedPkgKey,
  onSelectPackage,
}) {
  const { t } = useTranslation("listings");
  const [internalSelectedPkg, setInternalSelectedPkg] = useState("standard");
  if (!item) return null;

  const pkg = item.photographyPackages || {};
  const activePkgKey = selectedPkgKey !== undefined ? selectedPkgKey : internalSelectedPkg;
  const phone = item.contactPhone || item.vendor?.phone || "";
  const catSlug = (item.category?.slug || "").toLowerCase();
  const isMakeup = catSlug.includes("makeup") || catSlug.includes("grooming");
  const isPandit = catSlug.includes("pandit") || catSlug.includes("priest");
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

  return (
    <div className="space-y-10 pt-4">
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
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-bold text-brand-700">
                          {data.price > 0 ? `₹${Number(data.price).toLocaleString("en-IN")}` : t("common.priceOnRequest")}
                        </span>
                        {data.price > 0 && (
                          <span className="text-xs text-muted font-normal">{t("common.allInclusive")}</span>
                        )}
                      </div>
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
            {item.albums.map((alb, aIdx) => (
              <div
                key={aIdx}
                className="p-4 rounded-2xl border border-brand-100 bg-white shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {alb.coverImage ? (
                    <div className="aspect-[16/10] rounded-xl overflow-hidden bg-brand-50 border border-brand-100">
                      <img
                        src={cldUrl(alb.coverImage, "f_auto,q_auto,w_600")}
                        alt={alb.title}
                        width={600}
                        height={375}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    </div>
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
                        <img
                          key={i}
                          src={cldUrl(img, "f_auto,q_auto,w_160")}
                          alt=""
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="w-14 h-14 rounded-lg object-cover border border-brand-100 shrink-0"
                        />
                      ))}
                      {alb.images.length > 4 && (
                        <div className="w-14 h-14 rounded-lg bg-brand-50 border border-brand-100 text-[10px] font-bold text-brand-700 flex items-center justify-center shrink-0">
                          +{alb.images.length - 4}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {alb.link && (
                  <div className="pt-3 mt-3 border-t border-brand-50">
                    <a
                      href={alb.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      <span>🔗 {t("photographyOverview.openAlbumPortfolio")}</span>
                      <span>↗</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. SHOWCASE VIDEOS */}
      {Array.isArray(item.videos) && item.videos.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-brand-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 block">
              {t("photographyOverview.cinematography")}
            </span>
            <h3 className="font-serif text-2xl font-bold text-ink">
              {t("photographyOverview.featuredVideosTitle", { count: item.videos.length })}
            </h3>
            <p className="text-xs text-muted mt-0.5">
              {t("photographyOverview.featuredVideosDesc")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {item.videos.map((vid, vIdx) => {
              // Convert YouTube watch URL to embed if applicable
              const getEmbedUrl = (url) => {
                if (!url) return null;
                if (url.includes("youtube.com/watch?v=")) {
                  const id = url.split("watch?v=")[1]?.split("&")[0];
                  return `https://www.youtube.com/embed/${id}`;
                }
                if (url.includes("youtu.be/")) {
                  const id = url.split("youtu.be/")[1]?.split("?")[0];
                  return `https://www.youtube.com/embed/${id}`;
                }
                return null;
              };

              const embedUrl = getEmbedUrl(vid.url);

              return (
                <div
                  key={vIdx}
                  className="rounded-2xl border border-brand-100 bg-white overflow-hidden shadow-xs space-y-2.5 p-3"
                >
                  {embedUrl ? (
                    <div className="aspect-video rounded-xl overflow-hidden bg-black">
                      <iframe
                        src={embedUrl}
                        title={vid.title}
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <div className="aspect-video rounded-xl bg-ink/90 flex flex-col items-center justify-center text-white p-4 text-center">
                      <span className="text-3xl mb-2 text-rose-500">▶</span>
                      <span className="font-bold text-xs">{vid.title}</span>
                    </div>
                  )}

                  <div className="px-1 flex items-center justify-between gap-2">
                    <h5 className="font-bold text-xs text-ink truncate">{vid.title}</h5>
                    <a
                      href={vid.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-brand-600 hover:underline shrink-0"
                    >
                      {t("common.watch")} ↗
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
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
    </div>
  );
}

