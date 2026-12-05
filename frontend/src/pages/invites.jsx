import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "@/compat/Link";
import { useParams, useRouter } from "@/compat/navigation";
import {
  getInvitationPackages,
  getInvitationTemplateDetails,
  getInvitationTemplates,
} from "@/api/invitations";
import {
  OFFLINE_PREVIEW_PACKAGES,
  OFFLINE_PREVIEW_TEMPLATES,
} from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "@/components/invites/InvitationRenderer";
import PackageComparisonSection from "@/components/invites/PackageComparisonSection";
import TemplateGallerySection from "@/components/invites/TemplateGallerySection";
import TemplatePreviewModal from "@/components/invites/TemplatePreviewModal";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Select Your Template",
    description:
      "Browse classic silk cards, waxed-seal envelopes, and 3D royal arch gates crafted for Indian weddings.",
    icon: Palette,
  },
  {
    step: "02",
    title: "Personalize Every Detail",
    description:
      "Add couple names, monograms, family blessings, multi-day ceremonies, and clear manual venue instructions.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Preview Freely",
    description:
      "Test desktop and 390px mobile views and replay the opening reveal with your watermarked preview.",
    icon: Share2,
  },
  {
    step: "04",
    title: "Pay Only To Publish",
    description:
      "Upgrade seamlessly from ₹299 to remove the watermark and publish your wedding invitation link.",
    icon: ShieldCheck,
  },
];

export default function InvitesPage() {
  const { slug: routeSlug } = useParams();
  const router = useRouter();

  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState("");
  const [templatesOfflineMode, setTemplatesOfflineMode] = useState(false);

  const [packages, setPackages] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState("");
  const [packagesOfflineMode, setPackagesOfflineMode] = useState(false);

  const [selectedPackageFilter, setSelectedPackageFilter] = useState("all");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [heroReplayKey, setHeroReplayKey] = useState(0);

  const [previewTemplate, setPreviewTemplate] = useState(null);

  const handleCustomizeTemplate = (tpl) => {
    if (!tpl?.slug) return;
    const targetPkg = tpl.minPackageCode || "basic";
    router.push(
      `/invites/builder/${encodeURIComponent(tpl.slug)}?package=${encodeURIComponent(
        targetPkg
      )}`
    );
  };

  const loadTemplates = useCallback(async () => {
    setTemplatesLoading(true);
    setTemplatesError("");
    setTemplatesOfflineMode(false);
    try {
      const list = await getInvitationTemplates();
      setTemplates(list);
    } catch (err) {
      setTemplatesError(
        err?.message || "Could not fetch invitation templates from server."
      );
      setTemplatesOfflineMode(true);
      setTemplates(OFFLINE_PREVIEW_TEMPLATES);
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  const loadPackages = useCallback(async () => {
    setPackagesLoading(true);
    setPackagesError("");
    setPackagesOfflineMode(false);
    try {
      const list = await getInvitationPackages();
      setPackages(list);
    } catch (err) {
      setPackagesError(
        err?.message || "Could not load digital invitation packages."
      );
      setPackagesOfflineMode(true);
      setPackages(OFFLINE_PREVIEW_PACKAGES);
    } finally {
      setPackagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
    loadPackages();
  }, [loadTemplates, loadPackages]);

  // Support deep linking via /invites/templates/:slug
  useEffect(() => {
    if (!routeSlug) return undefined;

    let cancelled = false;
    const matched = templates.find((tpl) => tpl.slug === routeSlug);
    if (matched) {
      setPreviewTemplate(matched);
      return undefined;
    }

    getInvitationTemplateDetails(routeSlug)
      .then((tpl) => {
        if (!cancelled && tpl) setPreviewTemplate(tpl);
      })
      .catch(() => {
        const offlineMatch = OFFLINE_PREVIEW_TEMPLATES.find(
          (tpl) => tpl.slug === routeSlug
        );
        if (!cancelled && offlineMatch) setPreviewTemplate(offlineMatch);
      });

    return () => {
      cancelled = true;
    };
  }, [routeSlug, templates]);

  const heroShowcases = useMemo(() => {
    const sourceList = templates.length > 0 ? templates : OFFLINE_PREVIEW_TEMPLATES;
    const picks = [];
    ["gates", "envelope", "classic"].forEach((tier) => {
      const match = sourceList.find((tpl) => tpl.animationStyle === tier);
      if (match) picks.push(match);
    });
    return picks.length > 0 ? picks : sourceList.slice(0, 3);
  }, [templates]);

  const activeHeroTemplate =
    heroShowcases[featuredIndex % heroShowcases.length] || OFFLINE_PREVIEW_TEMPLATES[4];

  const scrollToSection = (sectionId) => {
    if (typeof document === "undefined") return;
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSelectPackageFilter = (packageCode) => {
    setSelectedPackageFilter(packageCode);
    scrollToSection("template-gallery");
  };

  const handleOpenPreview = (template) => {
    setPreviewTemplate(template);
  };

  const handleClosePreview = () => {
    setPreviewTemplate(null);
    if (routeSlug) {
      router.push("/invites");
    }
  };

  return (
    <div className="min-h-screen bg-ivory text-espresso">
      {/* 1. LUXURY HERO SECTION */}
      <section className="relative overflow-hidden border-b border-amber-900/10 bg-gradient-to-br from-ivory via-champagne/70 to-alabaster py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-container px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-800/20 bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-wine shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                <span>BEPLANR Digital Atelier</span>
              </div>

              <h1 className="mt-5 font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-espresso">
                Digital Wedding Invitations, Unveiled With Grace.
              </h1>

              <p className="mt-4 text-base sm:text-lg text-muted leading-relaxed max-w-xl">
                Choose an heirloom-inspired invitation template, preview waxed-seal
                envelope or 3D royal gate openings, and customize every ceremony
                detail before you publish.
              </p>

              {/* Hero CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => scrollToSection("template-gallery")}
                  className="inline-flex items-center gap-2 rounded-xl bg-wine px-6 py-3.5 text-sm font-semibold text-ivory shadow-md hover:opacity-95 transition-opacity"
                >
                  <span>Explore Invitations</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("invitation-packages")}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-900/20 bg-white px-5 py-3.5 text-sm font-semibold text-espresso hover:bg-champagne/60 transition-colors"
                >
                  <span>View Plans (From &#8377;299)</span>
                </button>
              </div>

              {/* Trust Badges + Physical Cards Bridge */}
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-wine" aria-hidden="true" />
                  Free live customization preview
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-wine" aria-hidden="true" />
                  Clear manual ceremony &amp; venue cards
                </span>
                <Link
                  href="/categories/invites-gifts"
                  className="inline-flex items-center gap-1.5 font-semibold text-wine hover:underline"
                >
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Shop physical cards &amp; gifts</span>
                </Link>
              </div>
            </div>

            {/* Right Interactive Live Showcase Bezel (Zero Nested Scrollbars) */}
            <div className="lg:col-span-6">
              <div className="mx-auto max-w-md rounded-3xl border border-amber-900/15 bg-white/90 p-3.5 sm:p-4 shadow-xl backdrop-blur-sm">
                {/* Interactive Opening Style Switcher Header */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Switch opening style">
                    {heroShowcases.map((tpl, idx) => {
                      const active = idx === featuredIndex % heroShowcases.length;
                      return (
                        <button
                          key={tpl.slug || idx}
                          type="button"
                          onClick={() => {
                            setFeaturedIndex(idx);
                            setHeroReplayKey((k) => k + 1);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? "bg-wine text-ivory"
                              : "bg-champagne/80 text-espresso hover:bg-champagne"
                          }`}
                        >
                          {tpl.animationStyle === "gates"
                            ? "3D Gates"
                            : tpl.animationStyle === "envelope"
                            ? "Envelope"
                            : "Classic"}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setHeroReplayKey((k) => k + 1)}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-900/15 bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-champagne/70"
                  >
                    <RotateCcw className="w-3 h-3 text-wine" aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                </div>

                {/* Unclipped Hero Stage using heroSummaryMode (no nested scrollbar) */}
                <InvitationRenderer
                  template={activeHeroTemplate}
                  packageTier={activeHeroTemplate.minPackageCode || "basic"}
                  watermark={true}
                  interactiveOpening={true}
                  replayKey={heroReplayKey}
                  allowMusic={false}
                  demoShowcase={true}
                  heroSummaryMode={true}
                  compact={true}
                  onExpandFullPreview={() => handleOpenPreview(activeHeroTemplate)}
                />

                <div className="mt-3 flex items-center justify-between px-1 text-xs">
                  <span className="font-semibold text-espresso truncate">
                    {activeHeroTemplate.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(activeHeroTemplate)}
                    className="font-semibold text-wine hover:underline shrink-0"
                  >
                    Expand Fullscreen Preview &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SIGNATURE TEMPLATE GALLERY */}
      <TemplateGallerySection
        templates={templates}
        loading={templatesLoading}
        error={templatesError}
        isOfflinePreview={templatesOfflineMode}
        selectedPackageFilter={selectedPackageFilter}
        onPackageFilterChange={setSelectedPackageFilter}
        onRetry={loadTemplates}
        onPreviewTemplate={handleOpenPreview}
        onCustomizeTemplate={handleCustomizeTemplate}
      />

      {/* 3. HOW IT WORKS */}
      <section className="py-14 sm:py-16 bg-champagne/40 border-b border-amber-900/10">
        <div className="mx-auto max-w-container px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-wine">
              Effortless Self-Service Flow
            </p>
            <h2 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-espresso">
              How BEPLANR Invitations Work
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-amber-900/10 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-2xl font-bold text-gold">
                      {item.step}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-champagne text-wine">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-espresso">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-muted leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. PACKAGE PRICING OVERVIEW */}
      <PackageComparisonSection
        packages={packages}
        loading={packagesLoading}
        error={packagesError}
        isOfflinePreview={packagesOfflineMode}
        onRetry={loadPackages}
        onSelectPackage={handleSelectPackageFilter}
      />

      {/* 5. PHYSICAL INVITES & GIFTS BRIDGE BANNER */}
      <section className="py-10 bg-alabaster border-t border-amber-900/10">
        <div className="mx-auto max-w-container px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 rounded-2xl border border-amber-900/15 bg-white p-6 sm:p-8 shadow-sm">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-wine">
                Printed Cards &amp; Mithai Hampers
              </span>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-espresso">
                Need Physical Invitations or Return Gifts Too?
              </h2>
              <p className="mt-1.5 text-sm text-muted max-w-2xl">
                Our curated vendor marketplace for boxed invitations, calligraphy stationery,
                and wedding return hampers remains ready for traditional gifting.
              </p>
            </div>
            <Link
              href="/categories/invites-gifts"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-wine/30 bg-ivory px-5 py-3 text-xs font-semibold uppercase tracking-wider text-wine hover:bg-champagne/60 transition-colors"
            >
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>Browse Invites &amp; Gifts</span>
            </Link>
          </div>
        </div>
      </section>

      {/* INTERACTIVE FULLSCREEN TEMPLATE PREVIEW MODAL */}
      <TemplatePreviewModal
        isOpen={Boolean(previewTemplate)}
        template={previewTemplate}
        onClose={handleClosePreview}
        onCustomize={(tpl) => {
          handleClosePreview();
          handleCustomizeTemplate(tpl);
        }}
      />
    </div>
  );
}
