import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { MapPin } from "lucide-react";
import Link from "@/compat/Link";
import { useRouter } from "@/compat/navigation";
import { useAuth } from "@/context/AuthContext";
import ItemCard from "@/components/ItemCard";
import HeroSlideshow from "@/components/Hero";
import EventNotificationBanner from "@/components/EventNotificationBanner";
import { fetchHomePage, selectHomeData } from "@/store/listingsSlice";
import { cldUrl } from "@/lib/cloudinary";
import { isCustomerOnlyApp } from "@/utils/nativeBridge";

const indianWeddingImages = [
  {
    webp: "/images/categories/venues.webp",
    url: "/images/categories/venues.jpg",
    altKey: "inspiration.alts.venue",
    width: 740,
    height: 423,
  },
  {
    webp: "/images/hero/slide-2.webp",
    url: "/images/hero/slide-2.jpg",
    altKey: "inspiration.alts.groom",
    width: 1000,
    height: 1500,
  },
  {
    webp: "/images/categories/mehndi.webp",
    url: "/images/categories/mehndi.jpg",
    altKey: "inspiration.alts.mehndi",
    width: 493,
    height: 740,
  },
  {
    webp: "/images/categories/planning-decor.webp",
    url: "/images/categories/planning-decor.jpg",
    altKey: "inspiration.alts.mandap",
    width: 800,
    height: 597,
  },
  {
    webp: "/images/categories/photography.webp",
    url: "/images/categories/photography.jpg",
    altKey: "inspiration.alts.photography",
    width: 720,
    height: 576,
  },
  {
    webp: "/images/categories/food-catering.webp",
    url: "/images/categories/food-catering.jpg",
    altKey: "inspiration.alts.catering",
    width: 678,
    height: 452,
  },
];

const reviewKeys = ["r1", "r2", "r3"];

const defaultCategories = [
  {
    name: "Hotels",
    slug: "hotels",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792372004/flipsaura/categories/category_hotels_1792372002950.jpg",
  },
  {
    name: "Venue/Resorts",
    slug: "venues",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226355/flipsaura/categories/category_venues.png",
  },
  {
    name: "Home Setup – Pandal / Tent / DJ / Full Ghar Setup",
    slug: "home-setup-pandal-tent-dj",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226356/flipsaura/categories/category_home-setup-pandal-tent-dj.png",
  },
  {
    name: "Transport – Car / Bus / Auto",
    slug: "transport-car-bus-auto",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226365/flipsaura/categories/category_transport-car-bus-auto.png",
  },
  {
    name: "Pandit / Priest",
    slug: "pandit-priest",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226362/flipsaura/categories/category_pandit-priest.png",
  },
  {
    name: "Food / Catering",
    slug: "food-catering",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226363/flipsaura/categories/category_food-catering.png",
  },
  {
    name: "Photographer & Videographer",
    slug: "photographer-videographer",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226358/flipsaura/categories/category_photographer-videographer.png",
  },
  {
    name: "Makeup & Grooming",
    slug: "makeup-grooming",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226359/flipsaura/categories/category_makeup-grooming.png",
  },
  {
    name: "Mehndi Services",
    slug: "mehndi-services",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226360/flipsaura/categories/category_mehndi-services.png",
  },
  {
    name: "Music & Dance",
    slug: "music-dance",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226361/flipsaura/categories/category_music-dance.png",
  },
  {
    name: "Orchestra & Live Band",
    slug: "orchestra-live-band",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226368/flipsaura/categories/category_orchestra-live-band.png",
  },
  {
    name: "Virtual Planning",
    slug: "virtual-planning",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226366/flipsaura/categories/category_virtual-planning.jpg",
  },
  {
    name: "Planning & Decor",
    slug: "planning-decor",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226357/flipsaura/categories/category_planning-decor.png",
  },
  {
    name: "Invites & Gifts",
    slug: "invites-gifts",
    image: "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226364/flipsaura/categories/category_invites-gifts.jpg",
  },
];

function getCategoryImageUrl(image) {
  if (!image) return "/images/categories/home-setup.webp";
  return cldUrl(image, "f_auto,q_auto,w_600");
}

export default function HomePage() {
  const { t } = useTranslation("home");
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const dispatch = useDispatch();
  const {
    categories: reduxCategories,
    featured,
    featuredLoaded,
    homeStatus,
    isLoading: homeLoading,
  } = useSelector(selectHomeData);

  const isVendor = !isCustomerOnlyApp() && !authLoading && user && String(user.role || "").toLowerCase() === "vendor";

  useEffect(() => {
    if (isVendor) {
      router.replace("/vendor/dashboard");
    }
  }, [isVendor, router]);

  useEffect(() => {
    if (isVendor) return;
    dispatch(fetchHomePage());
  }, [dispatch, isVendor]);

  const orderedSlugs = [
    "hotels",                     // 1. Hotel
    "venues",                     // 2. Venue
    "home-setup-pandal-tent-dj",  // 3. Home setup
    "transport-car-bus-auto",     // 4. Cars
    "pandit-priest",              // 5. Pandit ji ka photo
    "food-catering",              // 6. Food catering
    "photographer-videographer",  // Photography
    "makeup-grooming",            // Makeup
    "mehndi-services",            // Mehndi
    "music-dance",                // Music & Dance
    "orchestra-live-band",        // Orchestra
    "virtual-planning",           // Virtual Planning
    "planning-decor",             // Planning decor neeche
    "invites-gifts",              // Invite gift sbse neeche
  ];

  const EXCLUDED_SLUGS = [
    "tent-pandal",
    "furniture-seating",
    "stage-decoration",
    "dj-sound-system",
    "lighting-special-effects",
    "power-generator",
    "additional-facilities",
    "venues-resorts",
  ];

  const rawCategories = (
    (reduxCategories && reduxCategories.length > 0)
      ? reduxCategories
      : defaultCategories
  ).filter((c) => !EXCLUDED_SLUGS.includes(c.slug));

  const categoriesToRender = [...rawCategories].sort((a, b) => {
    const idxA = orderedSlugs.indexOf(a.slug);
    const idxB = orderedSlugs.indexOf(b.slug);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });

  if (isVendor) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-4 bg-surface">
        <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("openingVendorPortal")}</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">Beplanr — Wedding Venues, Decor &amp; Event Planning</h1>

      {/* Hero Section with Event Notification Banner */}
      <div className="relative">
        <EventNotificationBanner />
        <HeroSlideshow />
      </div>

      {/* Categories Section */}
      <section id="categories" className="py-16 md:py-20 bg-white w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1.5 block">
              {t("categories.eyebrow")}
            </span>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ink">
              {t("categories.title")}
            </h2>
          </div>

          {homeLoading && (!reduxCategories || reduxCategories.length === 0) ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-4 sm:gap-5 md:gap-6">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={`cat-skel-${idx}`}
                  className="rounded-2xl aspect-[4/5] bg-surface border border-brand-100/60 animate-pulse"
                />
              ))}
            </div>
          ) : categoriesToRender.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted">
              {t("categories.empty", { defaultValue: "No wedding categories available right now." })}
            </div>
          ) : (
            <div
              className={
                categoriesToRender.length === 1
                  ? "grid grid-cols-1 max-w-[240px] mx-auto gap-4 sm:gap-5 md:gap-6"
                  : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-4 sm:gap-5 md:gap-6"
              }
            >
              {categoriesToRender.map((category) => {
                const displayCatName = t(`categories.names.${category.slug}`, {
                  defaultValue: category.name,
                });
                return (
                <Link
                  key={category.slug}
                  href={`/categories/${category.slug}`}
                  to={`/categories/${category.slug}`}
                  className="group relative rounded-2xl overflow-hidden aspect-[4/5] shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 block border border-brand-100/60"
                >
                  <div className="w-full h-full relative">
                    <img
                      src={getCategoryImageUrl(category.image)}
                      alt={displayCatName}
                      width={600}
                      height={750}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/images/categories/home-setup.webp";
                      }}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-transparent" />
                  </div>

                  <div className="absolute bottom-0 inset-x-0 p-3.5 text-center">
                    <h3 className="text-white font-serif font-bold text-xs sm:text-sm line-clamp-2 group-hover:text-brand-200 transition-colors">
                      {displayCatName}
                    </h3>
                  </div>
                </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Self-Service Digital Wedding Invitations Spotlight */}
      <section className="py-10 bg-ivory border-y border-amber-900/10 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 rounded-2xl border border-amber-900/15 bg-gradient-to-r from-champagne/80 via-ivory to-white p-6 sm:p-8 shadow-sm">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-wine/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-wine">
                {t("digitalInvites.badge")}
              </span>
              <h2 className="mt-2.5 font-serif text-2xl sm:text-3xl font-bold text-espresso">
                {t("digitalInvites.title")}
              </h2>
              <p className="mt-2 text-sm text-muted">
                {t("digitalInvites.description")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/invites"
                className="inline-flex items-center gap-2 rounded-xl bg-wine px-5 py-3 text-sm font-semibold text-ivory shadow-sm hover:opacity-95 transition-opacity"
              >
                <span>{t("digitalInvites.exploreCta")}</span>
              </Link>
              <Link
                href="/categories/invites-gifts"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-900/20 bg-white px-4 py-3 text-xs font-semibold text-espresso hover:bg-champagne/60 transition-colors"
              >
                <span>{t("digitalInvites.printedCta")}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Wedding Inspiration Section */}
      <section className="py-16 bg-brand-50 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="mb-10 text-center sm:text-left">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1.5 block">
              {t("inspiration.eyebrow")}
            </span>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ink">
              {t("inspiration.title")}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4 md:gap-5">
            {indianWeddingImages.map((image, index) => (
              <div
                key={index}
                className="aspect-[3/4] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group"
              >
                <picture className="block w-full h-full">
                  <source srcSet={image.webp} type="image/webp" />
                  <img
                    src={image.url}
                    alt={t(image.altKey)}
                    width={image.width}
                    height={image.height}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Listings Section */}
      <section className="py-16 bg-white w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-center sm:text-left">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1.5 block">
                {t("featured.eyebrow")}
              </span>
              <h2 className="font-serif text-3xl md:text-4xl font-bold text-ink">
                {t("featured.title")}
              </h2>
            </div>

            <Link
              href="/categories/hotels?nearMe=1"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-800 text-xs sm:text-sm font-bold shadow-xs transition self-center sm:self-auto"
            >
              <MapPin className="w-4 h-4 text-brand-600" />
              <span>{t("featured.hotelsNearMeCta")}</span>
            </Link>
          </div>

          {(homeLoading || homeStatus === "idle") && !featuredLoaded && featured.length === 0 ? (
            <div
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
              aria-busy="true"
              aria-label="Loading featured listings"
            >
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={`feat-skel-${idx}`}
                  className="rounded-2xl aspect-[4/5] bg-surface border border-brand-100/60 animate-pulse"
                />
              ))}
            </div>
          ) : featured.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {featured.map((item) => (
                <ItemCard key={item._id} item={item} />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-brand-50/50 rounded-2xl border border-brand-100 text-muted space-y-3">
              <p className="text-sm sm:text-base">
                {featuredLoaded
                  ? "Featured listings are being updated. Explore our categories above to discover trusted wedding vendors."
                  : "Featured listings are temporarily unavailable. Please try again in a moment."}
              </p>
              {!featuredLoaded && (
                <button
                  type="button"
                  onClick={() => dispatch(fetchHomePage())}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-brand-700 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
                >
                  Try Again
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Reviews Section */}
      <section className="py-16 bg-brand-50 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="mb-10 text-center sm:text-left">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1.5 block">
              {t("reviews.eyebrow")}
            </span>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ink">
              {t("reviews.title")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviewKeys.map((key) => (
              <div
                key={key}
                className="bg-white p-6 md:p-8 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="text-amber-400 text-base tracking-widest mb-3">
                    ★★★★★
                  </div>
                  <p className="text-muted italic text-sm md:text-base leading-relaxed">
                    "{t(`reviews.items.${key}.text`)}"
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-brand-50 font-serif font-bold text-ink text-sm">
                  — {t(`reviews.items.${key}.name`)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Beplanr Section */}
      <section id="about" className="scroll-mt-24 py-16 bg-white border-t border-brand-100">
        <div className="max-w-[860px] mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1.5 block">
              {t("about.eyebrow")}
            </span>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-ink">
              {t("about.title")}
            </h2>
          </div>

          <div className="text-muted text-base leading-relaxed space-y-4">
            <p>{t("about.p1")}</p>
            <p>{t("about.p2")}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6">
              <div className="p-6 bg-brand-50 rounded-2xl border border-brand-100">
                <h4 className="text-wine font-bold text-base mb-2 flex items-center gap-2">
                  <span>🎯</span> {t("about.missionTitle")}
                </h4>
                <p className="text-sm text-muted m-0">
                  {t("about.missionBody")}
                </p>
              </div>

              <div className="p-6 bg-brand-50 rounded-2xl border border-brand-100">
                <h4 className="text-wine font-bold text-base mb-2 flex items-center gap-2">
                  <span>🌟</span> {t("about.whyTitle")}
                </h4>
                <p className="text-sm text-muted m-0">
                  {t("about.whyBody")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
