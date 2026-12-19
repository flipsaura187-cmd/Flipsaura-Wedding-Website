"use client";
import { useEffect, useState } from "react";
import Link from "@/compat/Link";
import { useTranslation } from "react-i18next";
import { Crown, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { getInvitationPackages, getInvitationTemplates } from "@/api/invitations";

export default function AdminInvitations() {
  const { t } = useTranslation("dashboard");
  const [packages, setPackages] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCatalog = async () => {
    setLoading(true);
    setError("");
    try {
      const [pkgs, tpls] = await Promise.all([
        getInvitationPackages(),
        getInvitationTemplates(),
      ]);
      setPackages(Array.isArray(pkgs) ? pkgs : []);
      setTemplates(Array.isArray(tpls) ? tpls : []);
    } catch (err) {
      setError(err?.message || "Failed to load digital invitation catalog.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const priceByCode = packages.reduce((acc, pkg) => {
    acc[pkg.code] = pkg.priceInr;
    return acc;
  }, {});

  return (
    <div className="space-y-6" data-testid="admin-invitations-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
            {t("admin.layout.nav.invitations")}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Live overview of BEPLANR Digital Wedding Invitation plans and templates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadCatalog}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-ink font-semibold text-xs sm:text-sm transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/invites"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs sm:text-sm shadow-sm transition"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Public Gallery</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Packages Summary */}
          <section className="space-y-3">
            <h2 className="font-serif text-lg font-bold text-ink">
              Packages ({packages.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {packages.map((pkg) => (
                <div
                  key={pkg.code}
                  className="bg-white rounded-2xl border border-brand-100 p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-serif text-lg font-bold text-ink">
                        {pkg.code === "luxury" && (
                          <Crown className="w-4 h-4 text-amber-600" aria-hidden="true" />
                        )}
                        {pkg.name}
                      </span>
                      <span className="text-lg font-extrabold text-brand-700">
                        &#8377;{pkg.priceInr}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted leading-relaxed">
                      {pkg.tagline}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-brand-50 flex flex-wrap gap-1.5 text-[11px] text-ink/80">
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-medium">
                      Up to {pkg.limits?.maxEvents || 0} events
                    </span>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-medium">
                      Up to {pkg.limits?.maxGalleryPhotos || 0} photos
                    </span>
                    {pkg.limits?.allowDownload && (
                      <span className="rounded-full bg-emerald-50 text-emerald-800 px-2.5 py-0.5 font-medium">
                        PNG/PDF
                      </span>
                    )}
                    {pkg.limits?.allowRsvp && (
                      <span className="rounded-full bg-amber-50 text-amber-900 px-2.5 py-0.5 font-medium">
                        RSVP &amp; Wishes
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Templates Catalog */}
          <section className="space-y-3">
            <h2 className="font-serif text-lg font-bold text-ink">
              Templates ({templates.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {templates.map((tpl) => {
                const minPrice = priceByCode[tpl.minPackageCode];
                return (
                  <div
                    key={tpl.slug}
                    className="bg-white rounded-2xl border border-brand-100 p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-base font-bold text-ink">
                            {tpl.name}
                          </h3>
                          <p className="text-[11px] text-muted font-mono mt-0.5">
                            {tpl.slug}
                          </p>
                        </div>
                        <span className="rounded-full bg-brand-50 text-brand-700 px-2.5 py-0.5 text-[11px] font-semibold">
                          {tpl.category}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted leading-relaxed">
                        {tpl.description}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-full border border-brand-200 px-2.5 py-0.5 font-semibold text-ink">
                          From {tpl.minPackageCode}
                          {minPrice ? ` • ₹${minPrice}` : ""}
                        </span>
                        <span className="rounded-full bg-gray-100 text-gray-700 px-2.5 py-0.5">
                          {tpl.animationStyle}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-brand-50">
                      <Link
                        href={`/invites/templates/${encodeURIComponent(tpl.slug)}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-brand-50 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Link>
                      <Link
                        href={`/invites/builder/${encodeURIComponent(tpl.slug)}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Open Builder</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
