import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, ArrowLeft, RotateCcw, Sparkles } from "lucide-react";
import Link from "@/compat/Link";
import { useParams } from "@/compat/navigation";
import {
  getInvitationPackages,
  getPublicInvitationBySlug,
  getPublicInvitationWishes,
  submitPublicInvitationRsvp,
  submitPublicInvitationWish,
} from "@/api/invitations";
import { OFFLINE_PREVIEW_PACKAGES } from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "@/components/invites/InvitationRenderer";
import InvitationShareCard from "@/components/invites/InvitationShareCard";
import { normalizePublicInvitationUrl } from "@/components/invites/invitationExporter";
import LanguageSelector from "@/components/LanguageSelector";
import { resolvePackageConfig } from "@/components/invites/builder/builderSchema";

function setDocumentMetaTag(property, contentValue) {
  if (typeof document === "undefined" || !contentValue) return;
  let el = document.querySelector(`meta[property="${property}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("property", property);
    document.head.appendChild(el);
  }
  el.setAttribute("content", contentValue);
}

/**
 * Standalone public wedding invitation page rendered at /i/:slug.
 * Marketplace navbar and footer are suppressed by AppShell; watermark is omitted strictly
 * when backend confirms status === "PUBLISHED".
 */
export default function PublicInvitationPage() {
  const { t } = useTranslation("invites");
  const { slug } = useParams();

  const [invitation, setInvitation] = useState(null);
  const [packages, setPackages] = useState(OFFLINE_PREVIEW_PACKAGES);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [replayKey, setReplayKey] = useState(0);
  const [wishes, setWishes] = useState([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");
    setInvitation(null);

    Promise.all([
      getPublicInvitationBySlug(slug),
      getInvitationPackages().catch(() => OFFLINE_PREVIEW_PACKAGES),
    ])
      .then(([inv, pkgs]) => {
        if (cancelled) return;
        setInvitation(inv);
        if (Array.isArray(pkgs) && pkgs.length > 0) {
          setPackages(pkgs);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err?.message || t("publicPage.notFoundFallback")
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, t]);

  useEffect(() => {
    if (!invitation || typeof document === "undefined") return undefined;

    const prevTitle = document.title;
    const bride = invitation.content?.brideName || "Bride";
    const groom = invitation.content?.groomName || "Groom";
    const title = `${bride} & ${groom} Wedding Invitation | Beplanr`;
    const datePart = invitation.content?.weddingDate
      ? ` on ${invitation.content.weddingDate}`
      : "";
    const venuePart = invitation.content?.primaryVenue?.venueName
      ? ` at ${invitation.content.primaryVenue.venueName}`
      : "";
    const description = `Join us to celebrate the wedding of ${bride} and ${groom}${datePart}${venuePart}.`;

    const resolvedCanonicalUrl = normalizePublicInvitationUrl(
      invitation.publicUrl,
      invitation.slug
    );
    document.title = title;
    setDocumentMetaTag("og:title", title);
    setDocumentMetaTag("og:description", description);
    if (resolvedCanonicalUrl) setDocumentMetaTag("og:url", resolvedCanonicalUrl);
    if (invitation.content?.coverImageUrl) {
      setDocumentMetaTag("og:image", invitation.content.coverImageUrl);
    }

    return () => {
      document.title = prevTitle;
    };
  }, [invitation]);

  const templateAdapter = useMemo(() => {
    if (!invitation) return null;
    const design = invitation.design || {};
    return {
      slug: invitation.templateSlug,
      layoutKey: invitation.layoutKey || "floral-ivory-classic",
      animationStyle: design.animationStyle || "classic",
      designConfig: design,
    };
  }, [invitation]);

  const designOverrides = useMemo(() => {
    const custom = invitation?.design?.customPreferences;
    return custom && typeof custom === "object" ? custom : null;
  }, [invitation]);

  const activePackage = useMemo(() => {
    return resolvePackageConfig(packages, invitation?.packageTier || "basic");
  }, [packages, invitation?.packageTier]);

  const pkgLimits = activePackage?.limits || {};
  const isPublishedLuxury =
    invitation?.status === "PUBLISHED" && invitation?.packageTier === "luxury";

  useEffect(() => {
    if (
      !isPublishedLuxury ||
      !pkgLimits.allowGuestWishes ||
      !invitation?.content?.guestWishesEnabled
    ) {
      setWishes([]);
      return undefined;
    }
    let cancelled = false;
    getPublicInvitationWishes(invitation.slug)
      .then((list) => {
        if (!cancelled) setWishes(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    isPublishedLuxury,
    pkgLimits.allowGuestWishes,
    invitation?.slug,
    invitation?.content?.guestWishesEnabled,
  ]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex flex-col items-center justify-center px-4 text-center">
        <div className="h-12 w-12 rounded-full border-2 border-wine border-t-transparent animate-spin" />
        <p className="mt-4 font-editorial text-2xl text-espresso">
          {t("publicPage.loading")}
        </p>
      </div>
    );
  }

  if (errorMsg || !invitation) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-3xl border border-amber-900/15 bg-white p-8 text-center shadow-lg space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-wine">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-espresso">
            {t("publicPage.unavailableTitle")}
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            {errorMsg || t("publicPage.unavailableFallback")}
          </p>
          <div className="pt-2">
            <Link
              href="/invites"
              className="inline-flex items-center gap-2 rounded-xl bg-wine px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ivory hover:opacity-95"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t("publicPage.exploreCta")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const coupleTitle = `${invitation.content?.groomName || t("publicPage.fallbackGroom")} & ${
    invitation.content?.brideName || t("publicPage.fallbackBride")
  }`;

  return (
    <div className="min-h-screen bg-[#EFE7DB] py-4 sm:py-8 px-3 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <LanguageSelector variant="navbar" />
          {Boolean(invitation.content?.openingAnimationEnabled ?? true) && (
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/15 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-espresso shadow-sm backdrop-blur-sm hover:bg-champagne/70 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              <span>{t("publicPage.replayOpening")}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Centered Invitation Folio (preserves crisp invitation proportions on desktop without distortion) */}
          <div className="lg:col-span-7 flex justify-center">
            <div className="w-full max-w-[560px]">
              {/* Watermark strictly disabled only on backend-verified PUBLISHED invitations */}
              <InvitationRenderer
                template={templateAdapter}
                packageTier={invitation.packageTier || "basic"}
                content={invitation.content}
                designOverrides={designOverrides}
                watermark={false}
                interactiveOpening={Boolean(invitation.content?.openingAnimationEnabled ?? true)}
                replayKey={replayKey}
                allowMusic={Boolean(pkgLimits.allowMusic && invitation.content?.music?.enabled)}
                demoShowcase={false}
                showCountdown={Boolean(pkgLimits.allowCountdown)}
                showLoveStory={Boolean(pkgLimits.allowLoveStory)}
                allowRsvp={Boolean(pkgLimits.allowRsvp)}
                allowGuestWishes={Boolean(pkgLimits.allowGuestWishes)}
                interactiveGuestActions={isPublishedLuxury}
                wishes={wishes}
                onSubmitRsvp={(payload) =>
                  submitPublicInvitationRsvp(invitation.slug, payload)
                }
                onSubmitWish={async (payload) => {
                  const res = await submitPublicInvitationWish(invitation.slug, payload);
                  if (res?.wish) {
                    setWishes((prev) => [res.wish, ...prev]);
                  }
                  return res;
                }}
              />
            </div>
          </div>

          {/* Balanced Desktop Keepsake & Sharing Column */}
          <aside className="lg:col-span-5 lg:sticky lg:top-8 space-y-4">
            <InvitationShareCard
              publicUrl={invitation.publicUrl}
              slug={invitation.slug}
              coupleTitle={coupleTitle}
              isPublished={invitation.status === "PUBLISHED"}
              allowDownload={Boolean(
                pkgLimits.allowDownload ??
                  (invitation.packageTier === "premium" ||
                    invitation.packageTier === "luxury")
              )}
              allowQrExport={Boolean(pkgLimits.allowQrExport)}
              invitationContent={invitation.content}
              template={templateAdapter}
              designOverrides={designOverrides}
              packageTier={invitation.packageTier || "basic"}
              compact={true}
            />

            <footer className="py-2 text-center lg:text-left text-xs text-muted">
              <Link
                href="/invites"
                className="inline-flex items-center gap-1.5 font-medium hover:text-wine transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                <span>{t("publicPage.craftedWith")}</span>
              </Link>
            </footer>
          </aside>
        </div>
      </div>
    </div>
  );
}
