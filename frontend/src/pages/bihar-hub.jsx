import { useMemo, useState } from "react";
import { Clapperboard } from "lucide-react";
import Link from "@/compat/Link";
import {
  BIHAR_DISTRICTS,
  BIHAR_DIVISIONS,
  BIHAR_SEO_SERVICES,
} from "@/lib/biharSeoData";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

export default function BiharWeddingServicesHub() {
  const [query, setQuery] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("All");

  const filteredDistricts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BIHAR_DISTRICTS.filter((d) => {
      if (selectedDivision !== "All" && d.division !== selectedDivision) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.hq.toLowerCase().includes(q) ||
        d.division.toLowerCase().includes(q) ||
        d.hubs.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [query, selectedDivision]);

  const districtsByDivision = useMemo(() => {
    const groups = new Map();
    for (const div of BIHAR_DIVISIONS) {
      const list = filteredDistricts.filter((d) => d.division === div);
      if (list.length > 0) groups.set(div, list);
    }
    return groups;
  }, [filteredDistricts]);

  usePageMeta({
    title: "Wedding Services Across All 38 Districts of Bihar — Venues, Photographers & Planners | Beplanr",
    description:
      "Explore verified wedding venues, photographers, wedding content creators, mehndi, makeup, catering, pandits & decor across all 38 districts of Bihar on Beplanr.",
    canonical: `${CANONICAL_ORIGIN}/bihar-wedding-services`,
    jsonLdId: "bihar-hub-schema",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
            {
              "@type": "ListItem",
              position: 2,
              name: "Bihar Wedding Services",
              item: `${CANONICAL_ORIGIN}/bihar-wedding-services`,
            },
          ],
        },
        {
          "@type": "CollectionPage",
          name: "Wedding Services Across All 38 Districts of Bihar",
          url: `${CANONICAL_ORIGIN}/bihar-wedding-services`,
          description:
            "Directory of verified wedding and event vendors across all 38 administrative districts of Bihar on Beplanr.",
          areaServed: {
            "@type": "State",
            name: "Bihar",
            containedInPlace: { "@type": "Country", name: "India" },
          },
        },
      ],
    },
  });

  return (
    <div className="min-h-screen bg-[#FCF8F3]/60 py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-muted mb-5">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-brand-600 transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-ink font-medium" aria-current="page">
              Bihar Wedding Services (38 Districts)
            </li>
          </ol>
        </nav>

        {/* Hero Header */}
        <section className="bg-white rounded-3xl border border-brand-100 p-6 sm:p-10 shadow-sm mb-10">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200 mb-3">
            All 38 Districts of Bihar · 9 Divisions · 15 Wedding Categories
          </span>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold text-ink leading-tight">
            Wedding Services Across All 38 Districts of Bihar
          </h1>
          <p className="text-sm sm:text-base text-muted mt-3 max-w-3xl leading-relaxed">
            Plan every wedding ceremony across Bihar with verified venues, banquet halls, photographers,
            wedding content creators, mehndi and bridal makeup artists, caterers, live bands, pandits,
            transportation, and digital invitations. Select your district below to browse local vendors
            and transparent packages.
          </p>

          {/* Search & Division Filter */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Bihar district or town (e.g. Patna, Gaya, Darbhanga, Muzaffarpur)..."
              aria-label="Search Bihar district"
              className="flex-1 px-4 py-2.5 rounded-xl border border-brand-200 bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
            <select
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
              aria-label="Filter by Bihar division"
              className="px-4 py-2.5 rounded-xl border border-brand-200 bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="All">All 9 Divisions ({BIHAR_DISTRICTS.length} Districts)</option>
              {BIHAR_DIVISIONS.map((div) => (
                <option key={div} value={div}>
                  {div} Division
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Browse All 15 Service Categories */}
        <section className="mb-12" aria-labelledby="bihar-services-heading">
          <h2
            id="bihar-services-heading"
            className="text-xl sm:text-2xl font-serif font-bold text-ink mb-4"
          >
            All 15 Wedding &amp; Event Service Categories in Bihar
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {BIHAR_SEO_SERVICES.map((svc) => (
              <Link
                key={svc.slug}
                href={`/bihar/patna/${svc.slug}`}
                className="group bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-300 transition-all"
              >
                <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                  {svc.useBrandedCard ? (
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
                      src={svc.image}
                      alt={`${svc.name} across Bihar — Beplanr`}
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
                    {svc.shortName}
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5 capitalize">{svc.pricingUnit}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* All 38 Districts Grouped by 9 Administrative Divisions */}
        <section aria-labelledby="bihar-districts-heading">
          <h2
            id="bihar-districts-heading"
            className="text-xl sm:text-2xl font-serif font-bold text-ink mb-5"
          >
            Browse Verified Wedding Vendors by Bihar District ({filteredDistricts.length} of 38)
          </h2>

          {districtsByDivision.size === 0 ? (
            <div className="bg-white rounded-2xl border border-brand-100 p-8 text-center text-sm text-muted">
              No Bihar district matched &ldquo;{query}&rdquo;. Try searching by district name or division.
            </div>
          ) : (
            <div className="space-y-8">
              {[...districtsByDivision.entries()].map(([division, list]) => (
                <div key={division} className="bg-white rounded-2xl border border-brand-100 p-5 sm:p-6 shadow-xs">
                  <h3 className="text-lg font-serif font-bold text-wine mb-4">
                    {division} Division ({list.length} {list.length === 1 ? "District" : "Districts"})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {list.map((d) => (
                      <div
                        key={d.slug}
                        className="rounded-xl border border-brand-100/80 bg-[#FCF8F3]/50 p-4 flex flex-col justify-between hover:border-brand-300 transition-colors"
                      >
                        <div>
                          <Link
                            href={`/bihar/${d.slug}`}
                            className="text-base font-bold text-ink hover:text-brand-700 transition-colors"
                          >
                            {d.name} Wedding Services
                          </Link>
                          <p className="text-xs text-muted mt-1">
                            HQ: {d.hq} · Key hubs: {d.hubs.join(", ")}
                          </p>
                          <p className="text-xs text-ink/80 mt-2 leading-relaxed">{d.highlight}</p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-brand-100/70 flex flex-wrap gap-1.5 text-[11px]">
                          <Link
                            href={`/bihar/${d.slug}/photographer-videographer`}
                            className="px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700 hover:bg-brand-50"
                          >
                            Photography
                          </Link>
                          <Link
                            href={`/bihar/${d.slug}/mehndi-services`}
                            className="px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700 hover:bg-brand-50"
                          >
                            Mehndi
                          </Link>
                          <Link
                            href={`/bihar/${d.slug}/makeup-grooming`}
                            className="px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700 hover:bg-brand-50"
                          >
                            Makeup
                          </Link>
                          <Link
                            href={`/bihar/${d.slug}/venues`}
                            className="px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700 hover:bg-brand-50"
                          >
                            Venues
                          </Link>
                          <Link
                            href={`/bihar/${d.slug}`}
                            className="px-2 py-0.5 rounded-full bg-brand-600 text-white hover:bg-brand-700"
                          >
                            All 15 →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
