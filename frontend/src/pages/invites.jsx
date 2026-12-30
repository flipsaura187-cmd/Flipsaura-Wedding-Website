import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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
  getPublicShowcaseInvitations,
} from "@/api/invitations";
import {
  OFFLINE_PREVIEW_PACKAGES,
  OFFLINE_PREVIEW_TEMPLATES,
} from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "@/components/invites/InvitationRenderer";
import PackageComparisonSection from "@/components/invites/PackageComparisonSection";
import TemplateGallerySection from "@/components/invites/TemplateGallerySection";
import TemplatePreviewModal from "@/components/invites/TemplatePreviewModal";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    titleKey: "landing.steps.selectTitle",
    descriptionKey: "landing.steps.selectDesc",
    icon: Palette,
  },
  {
    step: "02",
    titleKey: "landing.steps.personalizeTitle",
    descriptionKey: "landing.steps.personalizeDesc",
    icon: Sparkles,
  },
  {
    step: "03",
    titleKey: "landing.steps.previewTitle",
    descriptionKey: "landing.steps.previewDesc",
    icon: Share2,
  },
  {
    step: "04",
    titleKey: "landing.steps.publishTitle",
    descriptionKey: "landing.steps.publishDesc",
    icon: ShieldCheck,
  },
];

export default function InvitesPage() {
  const { t } = useTranslation("invites");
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

  const [showcaseCards, setShowcaseCards] = useState([]);

  const [selectedPackageFilter, setSelectedPackageFilter] = useState("all");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [heroReplayKey, setHeroReplayKey] = useState(0);

  const [previewTemplate, setPreviewTemplate] = useState(null);

  const invitesSeoMeta = useMemo(() => {
    const matchedTemplate = routeSlug
      ? templates.find((tpl) => tpl.slug === routeSlug) ||
        OFFLINE_PREVIEW_TEMPLATES.find((tpl) => tpl.slug === routeSlug)
      : null;
    if (matchedTemplate) {
      const canonical = `${CANONICAL_ORIGIN}/invites/templates/${encodeURIComponent(matchedTemplate.slug)}`;
      return {
        title: `${matchedTemplate.name} — Digital Wedding Invitation Template | Beplanr`,
        description: `Customize the ${matchedTemplate.name} animated Indian digital wedding invitation template with WhatsApp sharing, RSVP tracking, and bilingual Hindi/English support on Beplanr.`,
        canonical,
        jsonLdId: "invites-schema",
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
                { "@type": "ListItem", position: 2, name: "Digital Invitations", item: `${CANONICAL_ORIGIN}/invites` },
                { "@type": "ListItem", position: 3, name: matchedTemplate.name, item: canonical },
              ],
            },
            {
              "@type": "CreativeWork",
              name: matchedTemplate.name,
              url: canonical,
              provider: { "@type": "Organization", name: "Beplanr", url: `${CANONICAL_ORIGIN}/` },
            },
          ],
        },
      };
    }
    return {
      title: "Digital Wedding Invitations & E-Invites Builder | Beplanr",
      description:
        "Create luxury animated Indian digital wedding invitations with 3D royal gates, waxed-seal envelopes, WhatsApp sharing, and printable keepsakes on Beplanr.",
      canonical: `${CANONICAL_ORIGIN}/invites`,
      jsonLdId: "invites-schema",
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "Digital Invitations", item: `${CANONICAL_ORIGIN}/invites` },
            ],
          },
          {
            "@type": "CollectionPage",
            name: "Digital Wedding Invitations & E-Invites Builder",
            url: `${CANONICAL_ORIGIN}/invites`,
          },
        ],
      },
    };
  }, [routeSlug, templates]);

  usePageMeta(invitesSeoMeta);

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
        err?.message || t("landing.errLoadTemplates")
      );
      setTemplatesOfflineMode(true);
      setTemplates(OFFLINE_PREVIEW_TEMPLATES);
    } finally {
      setTemplatesLoading(false);
    }
  }, [t]);

  const loadPackages = useCallback(async () => {
    setPackagesLoading(true);
    setPackagesError("");
    setPackagesOfflineMode(false);
    try {
      const list = await getInvitationPackages();
      setPackages(list);
    } catch (err) {
      setPackagesError(
        err?.message || t("landing.errLoadPackages")
      );
      setPackagesOfflineMode(true);
      setPackages(OFFLINE_PREVIEW_PACKAGES);
    } finally {
      setPackagesLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadTemplates();
    loadPackages();
    getPublicShowcaseInvitations()
      .then((list) => setShowcaseCards(Array.isArray(list) ? list : []))
      .catch(() => setShowcaseCards([]));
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
                <span>{t("landing.badge")}</span>
              </div>

              <h1 className="mt-5 font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-espresso">
                {t("landing.heroTitle")}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-muted leading-relaxed max-w-xl">
                {t("landing.heroSubtitle")}
              </p>

              {/* Hero CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => scrollToSection("template-gallery")}
                  className="inline-flex items-center gap-2 rounded-xl bg-wine px-6 py-3.5 text-sm font-semibold text-ivory shadow-md hover:opacity-95 transition-opacity"
                >
                  <span>{t("landing.exploreCta")}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("invitation-packages")}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-900/20 bg-white px-5 py-3.5 text-sm font-semibold text-espresso hover:bg-champagne/60 transition-colors"
                >
                  <span>{t("landing.viewPlansCta")}</span>
                </button>
              </div>

              {/* Trust Badges + Physical Cards Bridge */}
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-wine" aria-hidden="true" />
                  {t("landing.trustFreePreview")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-wine" aria-hidden="true" />
                  {t("landing.trustManualVenue")}
                </span>
                <Link
                  href="/categories/invites-gifts"
                  className="inline-flex items-center gap-1.5 font-semibold text-wine hover:underline"
                >
                  <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("landing.trustPhysicalCards")}</span>
                </Link>
              </div>
            </div>

            {/* Right Interactive Live Showcase Bezel (Zero Nested Scrollbars) */}
            <div className="lg:col-span-6">
              <div className="mx-auto max-w-md rounded-3xl border border-amber-900/15 bg-white/90 p-3.5 sm:p-4 shadow-xl backdrop-blur-sm">
                {/* Interactive Opening Style Switcher Header */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("landing.switchOpeningAria")}>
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
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${active
                            ? "bg-wine text-ivory"
                            : "bg-champagne/80 text-espresso hover:bg-champagne"
                            }`}
                        >
                          {tpl.animationStyle === "gates"
                            ? t("landing.styleGates")
                            : tpl.animationStyle === "envelope"
                              ? t("landing.styleEnvelope")
                              : t("landing.styleClassic")}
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
                    <span>{t("landing.replay")}</span>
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
                    {t("landing.expandFullscreen")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. FEATURED LIVE DIGITAL INVITATION CARDS */}
      {showcaseCards.length > 0 && (
        <section className="py-10 sm:py-12 bg-white border-t border-amber-900/10">
          <div className="mx-auto max-w-container px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-wine">
                  {t("landing.showcaseEyebrow")}
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-espresso">
                  {t("landing.showcaseTitle")}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-muted max-w-md">
                {t("landing.showcaseSubtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {showcaseCards.map((card) => {
                const groom = card.content?.groomName || "Groom";
                const bride = card.content?.brideName || "Bride";
                const couple = `${groom} & ${bride}`;
                const cardImage = card.content?.coverImageUrl || card.previewImage;
                return (
                  <div
                    key={card.id}
                    className="rounded-2xl border border-amber-900/15 bg-ivory/60 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-champagne/40 relative overflow-hidden">
                        {cardImage ? (
                          <img
                            src={cardImage}
                            alt={couple}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-3xl bg-gradient-to-br from-rose-900 to-wine text-amber-100 font-editorial">
                            {couple}
                          </div>
                        )}
                        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-wine shadow-xs">
                          {card.templateName || card.templateCategory}
                        </span>
                        <span className="absolute top-3 right-3 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white shadow-xs">
                          {card.packageTier || "basic"}
                        </span>
                      </div>
                      <div className="p-4 space-y-1">
                        <h3 className="font-editorial text-xl font-semibold text-espresso truncate">
                          {couple}
                        </h3>
                        <p className="text-xs text-muted truncate">
                          {card.content?.weddingDate || t("landing.showcaseLiveCard")}
                          {card.content?.primaryVenue?.venueName
                            ? ` • ${card.content.primaryVenue.venueName}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 flex flex-wrap items-center gap-2">
                      <Link
                        href={`/i/${encodeURIComponent(card.slug)}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-ivory hover:opacity-95 transition"
                      >
                        <span>{t("landing.showcaseOpenCard")}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/invites/builder/${encodeURIComponent(card.templateSlug)}?package=${encodeURIComponent(card.packageTier || "basic")}`}
                        className="inline-flex items-center justify-center rounded-xl border border-amber-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60 transition"
                      >
                        {t("landing.showcaseCustomize")}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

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
              {t("landing.howItWorksEyebrow")}
            </p>
            <h2 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-espresso">
              {t("landing.howItWorksTitle")}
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
                    {t(item.titleKey)}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-muted leading-relaxed">
                    {t(item.descriptionKey)}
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
                {t("landing.bridgeEyebrow")}
              </span>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-espresso">
                {t("landing.bridgeTitle")}
              </h2>
              <p className="mt-1.5 text-sm text-muted max-w-2xl">
                {t("landing.bridgeSubtitle")}
              </p>
            </div>
            <Link
              href="/categories/invites-gifts"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-wine/30 bg-ivory px-5 py-3 text-xs font-semibold uppercase tracking-wider text-wine hover:bg-champagne/60 transition-colors"
            >
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>{t("landing.bridgeCta")}</span>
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
