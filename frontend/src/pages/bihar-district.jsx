import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Clapperboard } from "lucide-react";
import { useParams } from "@/compat/navigation";
import Link from "@/compat/Link";
import api from "@/api/axios";
import ItemCard from "@/components/ItemCard";
import {
  BIHAR_SEO_SERVICES,
  DISTRICT_BY_SLUG,
  SERVICE_BY_SLUG,
  formatDistrictWithHq,
  getDistrictFaqs,
  getDistrictSeoMeta,
  getDistrictServiceFaqs,
  getDistrictServiceSeoMeta,
  isItemLocalToDistrict,
  isVerifiedBiharSeoItem,
  resolveBiharServiceSlug,
} from "@/lib/biharSeoData";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

export default function BiharDistrictLandingPage() {
  const { districtSlug = "", serviceSlug = "" } = useParams();
  const normalizedDistrictSlug = String(districtSlug).trim().toLowerCase();
  const normalizedServiceSlug = String(serviceSlug).trim().toLowerCase();
  const district = DISTRICT_BY_SLUG[normalizedDistrictSlug];
  const resolvedServiceSlug = normalizedServiceSlug
    ? resolveBiharServiceSlug(normalizedServiceSlug)
    : null;
  const canonicalRedirectTo =
    district && resolvedServiceSlug && resolvedServiceSlug !== normalizedServiceSlug
      ? `/bihar/${district.slug}/${resolvedServiceSlug}`
      : null;
  const service = resolvedServiceSlug ? SERVICE_BY_SLUG[resolvedServiceSlug] : null;

  const isInvalid = !district || (Boolean(normalizedServiceSlug) && !service);

  const [listings, setListings] = useState([]);
  const [isRegionalFallback, setIsRegionalFallback] = useState(false);
  const [loading, setLoading] = useState(true);

  const seoMeta = useMemo(() => {
    if (isInvalid) return null;
    return service ? getDistrictServiceSeoMeta(district, service) : getDistrictSeoMeta(district);
  }, [isInvalid, district, service]);

  const faqs = useMemo(() => {
    if (isInvalid) return [];
    return service ? getDistrictServiceFaqs(district, service) : getDistrictFaqs(district);
  }, [isInvalid, district, service]);

  const nearbyDistricts = useMemo(() => {
    if (!district) return [];
    return district.nearby.map((slug) => DISTRICT_BY_SLUG[slug]).filter(Boolean);
  }, [district]);

  const jsonLd = useMemo(() => {
    if (isInvalid || !seoMeta) return null;
    const breadcrumbs = [
      { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Bihar Wedding Services",
        item: `${CANONICAL_ORIGIN}/bihar-wedding-services`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: district.name,
        item: `${CANONICAL_ORIGIN}/bihar/${district.slug}`,
      },
    ];
    if (service) {
      breadcrumbs.push({
        "@type": "ListItem",
        position: 4,
        name: service.name,
        item: seoMeta.canonical,
      });
    }

    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs,
        },
        {
          "@type": "Service",
          name: service ? `${service.name} in ${district.name}, Bihar` : `Wedding Services in ${district.name}, Bihar`,
          description: seoMeta.description,
          url: seoMeta.canonical,
          provider: {
            "@type": "Organization",
            name: "Beplanr",
            url: `${CANONICAL_ORIGIN}/`,
          },
          areaServed: {
            "@type": "AdministrativeArea",
            name: `${district.name}, Bihar, India`,
          },
        },
        {
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: f.a,
            },
          })),
        },
      ],
    };
  }, [isInvalid, seoMeta, district, service, faqs]);

  usePageMeta(
    canonicalRedirectTo
      ? null
      : seoMeta
      ? {
          title: seoMeta.title,
          description: seoMeta.description,
          canonical: seoMeta.canonical,
          ogImage: service ? `${CANONICAL_ORIGIN}${service.image}` : undefined,
          jsonLdId: "bihar-district-schema",
          jsonLd,
        }
      : {
          title: "Page Not Found | Beplanr",
          description: "The requested Beplanr Bihar wedding service page could not be found.",
          noindex: true,
        }
  );

  useEffect(() => {
    if (isInvalid || canonicalRedirectTo) return;
    let cancelled = false;

    async function loadListings() {
      setLoading(true);
      setIsRegionalFallback(false);
      try {
        const baseParams = { limit: 24, page: 1 };
        if (service?.apiCategory) baseParams.category = service.apiCategory;

        // 1. Try exact district listings first (strictly verified Bihar & genuinely local)
        const localRes = await api.get("/api/items", {
          params: { ...baseParams, city: district.name },
        });
        let rawLocal = localRes.data?.data?.items || [];

        // 2. If district HQ name differs (e.g. Nalanda -> Bihar Sharif, Saran -> Chhapra), try HQ
        if (rawLocal.length === 0 && district.hq && district.hq.toLowerCase() !== district.name.toLowerCase()) {
          const hqRes = await api.get("/api/items", {
            params: { ...baseParams, city: district.hq },
          });
          rawLocal = hqRes.data?.data?.items || [];
        }

        let items = rawLocal
          .filter((it) => isVerifiedBiharSeoItem(it, service) && isItemLocalToDistrict(it, district))
          .slice(0, 12);

        // 3. If no genuine local Bihar records exist yet, show verified Bihar-wide vendors honestly
        if (items.length === 0) {
          const regionalRes = await api.get("/api/items", { params: baseParams });
          const rawRegional = regionalRes.data?.data?.items || [];
          items = rawRegional
            .filter((it) => isVerifiedBiharSeoItem(it, service))
            .slice(0, 12);
          if (!cancelled && items.length > 0) {
            setIsRegionalFallback(true);
          }
        }

        if (!cancelled) setListings(items);
      } catch {
        if (!cancelled) setListings([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadListings();
    return () => {
      cancelled = true;
    };
  }, [isInvalid, canonicalRedirectTo, district, service]);

  if (canonicalRedirectTo) {
    return <Navigate to={canonicalRedirectTo} replace />;
  }

  if (isInvalid) {
    return (
      <section className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-16 text-center bg-white">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-2">404</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-3">Page Not Found</h1>
        <p className="text-sm text-muted max-w-md mb-6">
          The requested Bihar district or service page could not be found. Browse all 38 Bihar districts on Beplanr.
        </p>
        <Link
          href="/bihar-wedding-services"
          className="inline-flex items-center rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 transition-colors"
        >
          Browse All 38 Bihar Districts
        </Link>
      </section>
    );
  }

  const otherServices = service
    ? BIHAR_SEO_SERVICES.filter((s) => s.slug !== service.slug)
    : BIHAR_SEO_SERVICES;
  const districtLabel = formatDistrictWithHq(district);
  const showRegionalHeading =
    isRegionalFallback ||
    (listings.length > 0 && !listings.some((it) => isItemLocalToDistrict(it, district)));
  const directoryHref =
    service?.slug === "wedding-content-creator"
      ? "/contact"
      : service
      ? `/categories/${service.apiCategory}`
      : "/categories/venues";
  const directoryCtaLabel =
    service?.slug === "wedding-content-creator"
      ? "Request a Wedding Content Creator"
      : service
      ? `Browse Full ${service.shortName} Directory`
      : "Explore All Verified Venues";

  return (
    <div className="min-h-screen bg-[#FCF8F3]/60 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-muted mb-5">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-brand-600 transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/bihar-wedding-services" className="hover:text-brand-600 transition-colors">
                Bihar Wedding Services
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            {service ? (
              <>
                <li>
                  <Link href={`/bihar/${district.slug}`} className="hover:text-brand-600 transition-colors">
                    {district.name}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="text-ink font-medium" aria-current="page">
                  {service.shortName}
                </li>
              </>
            ) : (
              <li className="text-ink font-medium" aria-current="page">
                {district.name}
              </li>
            )}
          </ol>
        </nav>

        {/* Hero Section */}
        <section className="bg-white rounded-3xl border border-brand-100 p-6 sm:p-10 shadow-sm mb-8">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
              {district.division} Division · {district.region}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-stone-100 text-ink">
              District HQ: {district.hq}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold text-ink leading-tight">
            {seoMeta.h1}
          </h1>

          <p className="text-sm sm:text-base text-muted mt-3 max-w-3xl leading-relaxed">
            {service
              ? `Find verified ${service.shortName.toLowerCase()} in ${districtLabel}, Bihar across ${district.hubs.join(", ")}. ${district.highlight}`
              : `Discover verified wedding venues, photographers, mehndi artists, bridal makeup studios, planners, caterers, and event specialists across ${districtLabel}. ${district.highlight}`}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={directoryHref}
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors"
            >
              {directoryCtaLabel}
            </Link>
            <Link
              href="/invites"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-white border border-brand-200 text-brand-700 text-sm font-semibold hover:bg-brand-50 transition-colors"
            >
              Create Digital Wedding Invite
            </Link>
            {service?.slug === "transport-car-bus-auto" && (
              <Link
                href="/vehicles"
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-white border border-brand-200 text-brand-700 text-sm font-semibold hover:bg-brand-50 transition-colors"
              >
                Browse Wedding Cars &amp; Buses
              </Link>
            )}
          </div>
        </section>

        {/* Live Verified Listings */}
        <section className="mb-10" aria-labelledby="live-listings-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
            <div>
              <h2 id="live-listings-heading" className="text-xl sm:text-2xl font-serif font-bold text-ink">
                {showRegionalHeading
                  ? `Verified Bihar ${service ? service.shortName : "Wedding Vendors"} Serving ${district.name}`
                  : `Verified ${service ? service.shortName : "Wedding Vendors"} in ${district.name}`}
              </h2>
              {showRegionalHeading && (
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Showing verified Bihar-wide Beplanr vendors who cover {district.name} ({district.division} Division) and nearby towns.
                </p>
              )}
            </div>
            {service && service.slug !== "wedding-content-creator" && (
              <Link
                href={`/categories/${service.apiCategory}`}
                className="text-sm font-semibold text-brand-600 hover:text-brand-700 shrink-0"
              >
                View all in Bihar →
              </Link>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="bg-white rounded-2xl border border-brand-100 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-stone-200" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 bg-stone-200 rounded w-3/4" />
                    <div className="h-3 bg-stone-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : listings.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {listings.map((item, idx) => (
                <ItemCard key={item._id} item={item} priority={idx < 4} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-brand-100 p-6 text-sm text-muted">
              Verified {service ? service.shortName.toLowerCase() : "wedding vendors"} for {district.name} are
              updated regularly. Contact our planning desk at{" "}
              <a href="mailto:contact@beplanr.com" className="text-brand-600 underline">
                contact@beplanr.com
              </a>{" "}
              for direct vendor matching in {district.hq}.
            </div>
          )}
        </section>

        {/* Service Deliverables & Local Planning Guide */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          <div className="bg-white rounded-2xl border border-brand-100 p-6 shadow-xs">
            <h2 className="text-lg sm:text-xl font-serif font-bold text-ink mb-3">
              {service
                ? `What to Expect from ${service.shortName} in ${district.name}`
                : `Wedding Planning Guide for ${district.name}, Bihar`}
            </h2>
            {service ? (
              <ul className="space-y-2.5 text-sm text-ink/85">
                {service.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2">
                    <span className="text-brand-600 font-bold mt-0.5">✓</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-3 text-sm text-ink/85 leading-relaxed">
                <p>
                  {district.hq.toLowerCase() !== district.name.toLowerCase()
                    ? `${district.name} (headquartered at ${district.hq})`
                    : district.name}{" "}
                  is a key part of Bihar&apos;s {district.division} Division. Popular local celebration hubs include{" "}
                  <strong>{district.hubs.join(", ")}</strong>.
                </p>
                <p>
                  Families planning weddings in {district.name} can compare transparent packages across
                  all 15 Beplanr categories, lock in peak lagan dates early, and coordinate venue,
                  catering, photography, mehndi, makeup, music, and transport from one platform.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-brand-100 p-6 shadow-xs">
            <h2 className="text-lg sm:text-xl font-serif font-bold text-ink mb-3">
              Frequently Asked Questions — {district.name}
            </h2>
            <div className="space-y-4">
              {faqs.map((f) => (
                <div key={f.q}>
                  <h3 className="text-sm font-semibold text-ink">{f.q}</h3>
                  <p className="text-xs sm:text-sm text-muted mt-1 leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Internal Linking: All / Other Wedding Services in this District */}
        <section className="mb-10" aria-labelledby="district-services-heading">
          <h2 id="district-services-heading" className="text-xl font-serif font-bold text-ink mb-4">
            {service
              ? `More Wedding Services in ${district.name}, Bihar`
              : `All 15 Wedding Services in ${district.name}, Bihar`}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {otherServices.map((s) => (
              <Link
                key={s.slug}
                href={`/bihar/${district.slug}/${s.slug}`}
                className="group bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-300 transition-all"
              >
                <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                  {s.useBrandedCard ? (
                    <div className="w-full h-full flex flex-col items-center justify-center px-3 text-center bg-gradient-to-br from-[#270545] via-[#6B1237] to-[#9B1D47] text-white">
                      <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center mb-1.5">
                        <Clapperboard className="w-5 h-5 text-amber-200" aria-hidden="true" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                        Reels &amp; BTS
                      </span>
                    </div>
                  ) : (
                    <img
                      src={s.image}
                      alt={`${s.name} in ${district.name}, Bihar — Beplanr`}
                      width={400}
                      height={300}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="p-3">
                  <h3 className="text-xs sm:text-sm font-semibold text-ink group-hover:text-brand-700 leading-snug">
                    {s.shortName} in {district.name}
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5 capitalize">{s.pricingUnit}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Internal Linking: Nearby Bihar Districts */}
        {nearbyDistricts.length > 0 && (
          <section className="bg-white rounded-2xl border border-brand-100 p-6 shadow-xs">
            <h2 className="text-lg font-serif font-bold text-ink mb-3">
              {service
                ? `${service.shortName} in Nearby Bihar Districts`
                : `Wedding Services in Nearby Bihar Districts`}
            </h2>
            <div className="flex flex-wrap gap-2">
              {nearbyDistricts.map((nd) => (
                <Link
                  key={nd.slug}
                  href={service ? `/bihar/${nd.slug}/${service.slug}` : `/bihar/${nd.slug}`}
                  className="px-3.5 py-1.5 rounded-full text-xs sm:text-sm bg-[#FCF8F3] border border-brand-200 text-brand-700 hover:bg-brand-50 transition-colors"
                >
                  {service ? `${service.shortName} in ${nd.name}` : `${nd.name} (${nd.hq})`}
                </Link>
              ))}
              <Link
                href="/bihar-wedding-services"
                className="px-3.5 py-1.5 rounded-full text-xs sm:text-sm bg-brand-600 text-white hover:bg-brand-700 transition-colors"
              >
                View All 38 Bihar Districts →
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
