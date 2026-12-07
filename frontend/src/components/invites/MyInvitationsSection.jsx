import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  HeartHandshake,
  MessageCircle,
  QrCode,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "@/compat/Link";
import {
  createInvitationUpgradeOrder,
  deleteDraftInvitation,
  getInvitationPackages,
  getInvitationShareInfo,
  getInvitationTemplates,
  listMyInvitations,
  loadRazorpayCheckoutSdk,
  reportInvitationPaymentFailure,
  switchPublishedTemplateSameTier,
  updateMyInvitationDraft,
  verifyInvitationPayment,
} from "@/api/invitations";
import { evaluateRazorpayKeyPolicy } from "@/pages/invite-builder";
import InvitationShareCard from "./InvitationShareCard";
import OwnerResponsesModal from "./OwnerResponsesModal";

function normalizeBaseUrl(slug) {
  if (!slug || typeof window === "undefined") return "";
  return `${window.location.origin}/i/${encodeURIComponent(slug)}`;
}

/**
 * Customer Account Dashboard tab ("My Invitations") wired to live Phase 3 endpoints.
 */
export default function MyInvitationsSection({ onCountChange }) {
  const [invitations, setInvitations] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionBanner, setActionBanner] = useState({ type: "", text: "" });

  const [copiedId, setCopiedId] = useState("");
  const [shareModalInvite, setShareModalInvite] = useState(null);
  const [shareMeta, setShareMeta] = useState(null);
  const [editingInvite, setEditingInvite] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [responsesInvite, setResponsesInvite] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [invs, tpls, pkgs] = await Promise.all([
        listMyInvitations(),
        getInvitationTemplates().catch(() => []),
        getInvitationPackages().catch(() => []),
      ]);
      setInvitations(invs);
      setTemplates(tpls);
      setPackages(pkgs);
      onCountChange?.(invs.length);
    } catch (err) {
      setErrorMsg(
        err?.message || "Could not load your invitations from the server."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCopyLink = async (inv) => {
    const url = normalizeBaseUrl(inv.slug);
    if (!url) return;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(""), 2200);
    } catch {
      setCopiedId("");
    }
  };

  const handleOpenShareModal = async (inv) => {
    setShareModalInvite(inv);
    setShareMeta(null);
    try {
      const info = await getInvitationShareInfo(inv.id);
      setShareMeta(info);
    } catch {
      setShareMeta({
        publicUrl: normalizeBaseUrl(inv.slug),
        slug: inv.slug,
      });
    }
  };

  const handleDeleteDraft = async (inv) => {
    setActionBanner({ type: "", text: "" });
    try {
      await deleteDraftInvitation(inv.id);
      const next = invitations.filter((item) => item.id !== inv.id);
      setInvitations(next);
      onCountChange?.(next.length);
      setActionBanner({ type: "success", text: "Draft deleted." });
    } catch (err) {
      setActionBanner({
        type: "error",
        text: err?.message || "Failed to delete draft.",
      });
    }
  };

  const openPostPublishEdit = (inv) => {
    setEditingInvite(inv);
    setEditForm({
      brideName: inv.content?.brideName || "",
      groomName: inv.content?.groomName || "",
      headerBlessing: inv.content?.headerBlessing || "",
      coverHeadline: inv.content?.coverHeadline || "",
      weddingDate: inv.content?.weddingDate || "",
      weddingTime: inv.content?.weddingTime || "",
      venueName: inv.content?.primaryVenue?.venueName || "",
      manualAddress: inv.content?.primaryVenue?.manualAddress || "",
      landmark: inv.content?.primaryVenue?.landmark || "",
      personalMessage: inv.content?.personalMessage || "",
    });
  };

  const handleSaveMinorEdit = async (e) => {
    e.preventDefault();
    if (!editingInvite) return;
    setSavingEdit(true);
    setActionBanner({ type: "", text: "" });
    try {
      // Strictly send minor permitted content keys only (Phase 3 post-publish guard)
      const updated = await updateMyInvitationDraft(editingInvite.id, {
        content: {
          brideName: editForm.brideName,
          groomName: editForm.groomName,
          headerBlessing: editForm.headerBlessing,
          coverHeadline: editForm.coverHeadline,
          weddingDate: editForm.weddingDate,
          weddingTime: editForm.weddingTime,
          primaryVenue: {
            venueName: editForm.venueName,
            manualAddress: editForm.manualAddress,
            landmark: editForm.landmark,
          },
          personalMessage: editForm.personalMessage,
        },
      });
      setInvitations((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingInvite(null);
      setActionBanner({
        type: "success",
        text: "Published invitation updated successfully.",
      });
    } catch (err) {
      setActionBanner({
        type: "error",
        text: err?.message || "Failed to save minor post-publish edit.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSameTierSwitch = async (inv, targetTemplateSlug) => {
    if (!targetTemplateSlug || targetTemplateSlug === inv.templateSlug) return;
    setActionBanner({ type: "", text: "" });
    try {
      const updated = await switchPublishedTemplateSameTier(
        inv.id,
        targetTemplateSlug
      );
      setInvitations((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setActionBanner({
        type: "success",
        text: "Template switched within your current package tier.",
      });
    } catch (err) {
      setActionBanner({
        type: "error",
        text: err?.message || "Could not switch template.",
      });
    }
  };

  const handleUpgradePackage = async (inv, targetPackageCode) => {
    setActionBanner({ type: "", text: "" });
    try {
      const orderData = await createInvitationUpgradeOrder(inv.id, {
        targetPackageCode,
      });

      const keyId = String(orderData?.keyId || "").trim();
      if (!keyId || !orderData?.orderId) {
        setActionBanner({
          type: "error",
          text: "Upgrade payment order initialization returned incomplete details.",
        });
        return;
      }

      const keyPolicy = evaluateRazorpayKeyPolicy({ keyId });
      if (!keyPolicy.allowed) {
        setActionBanner({
          type: "error",
          text: keyPolicy.error,
        });
        return;
      }

      const sdkReady = await loadRazorpayCheckoutSdk();
      if (!sdkReady || typeof window.Razorpay !== "function") {
        setActionBanner({
          type: "error",
          text: "Could not load Razorpay Checkout SDK.",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: keyPolicy.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.orderId,
        name: "BEPLANR Digital Atelier",
        description: `Upgrade invitation to ${targetPackageCode.toUpperCase()}`,
        handler: async (rzpResponse) => {
          try {
            await verifyInvitationPayment(inv.id, {
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
              razorpay_signature: rzpResponse.razorpay_signature,
            });
            await loadAll();
            setActionBanner({
              type: "success",
              text: `Invitation upgraded cleanly to ${targetPackageCode.toUpperCase()}.`,
            });
          } catch (verifyErr) {
            setActionBanner({
              type: "error",
              text: verifyErr?.message || "Upgrade payment verification failed.",
            });
          }
        },
        modal: {
          ondismiss: () => {
            reportInvitationPaymentFailure(inv.id, {
              razorpay_order_id: orderData.orderId,
              reason: "User closed upgrade checkout",
            }).catch(() => {});
          },
        },
      });
      rzp.open();
    } catch (err) {
      setActionBanner({
        type: "error",
        text:
          err?.message ||
          "Upgrade unavailable until Razorpay checkout is configured.",
      });
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-brand-600 font-semibold animate-pulse">
        Loading your digital invitations...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-wine shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-ivory"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="my-invitations-panel">
      {actionBanner.text && (
        <div
          role={actionBanner.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-2 ${
            actionBanner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner({ type: "", text: "" })}
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {invitations.length === 0 ? (
        <div className="p-10 text-center bg-brand-50/50 rounded-2xl border border-brand-100 text-muted">
          <Sparkles className="mx-auto w-7 h-7 text-wine mb-2" aria-hidden="true" />
          <p className="font-serif text-lg font-semibold text-ink">
            No digital wedding invitations yet
          </p>
          <p className="mt-1 text-xs sm:text-sm">
            Create and customize an animated wedding invitation card in minutes.
          </p>
          <Link
            href="/invites"
            className="mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-wine hover:opacity-95 text-ivory text-xs font-bold transition shadow-sm"
          >
            <span>Explore Digital Invitations &rarr;</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {invitations.map((inv) => {
            const isPublished = inv.status === "PUBLISHED";
            const paidTier = inv.paidPackageCode || inv.selectedPackageCode || "basic";
            const pkgObj = packages.find((p) => p.code === paidTier);
            const allowQr = Boolean(pkgObj?.limits?.allowQrExport);
            const coupleTitle = `${inv.content?.groomName || "Groom"} & ${
              inv.content?.brideName || "Bride"
            }`;
            const publicUrl = normalizeBaseUrl(inv.slug);
            const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
              `Join us to celebrate ${coupleTitle}! Open our wedding invitation: ${publicUrl}`
            )}`;

            const sameTierTemplates = templates.filter((t) =>
              t.supportedPackages?.includes(paidTier)
            );

            return (
              <div
                key={inv.id}
                data-testid="my-invitation-card"
                className="rounded-2xl border border-brand-100 bg-white p-5 shadow-sm flex flex-col gap-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-lg font-bold text-ink">
                        {coupleTitle}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider border ${
                          isPublished
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {inv.status}
                      </span>
                      <span className="rounded-full bg-champagne px-2.5 py-0.5 text-[11px] font-semibold uppercase text-espresso">
                        {paidTier}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      Template: <strong className="text-ink">{inv.templateSlug}</strong>
                      {inv.content?.weddingDate && (
                        <> &bull; Date: {inv.content.weddingDate}</>
                      )}
                      {isPublished && <> &bull; Views: {inv.viewCount || 0}</>}
                    </p>
                    {isPublished && inv.slug && (
                      <p className="text-xs text-wine font-medium break-all">
                        /i/{inv.slug}
                      </p>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {!isPublished ? (
                      <>
                        <Link
                          href={`/invites/builder/${encodeURIComponent(
                            inv.templateSlug
                          )}?draftId=${encodeURIComponent(inv.id)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2 text-xs font-semibold text-ivory hover:opacity-95"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Resume Editing</span>
                        </Link>
                        {paidTier === "luxury" && (
                          <button
                            type="button"
                            onClick={() => setResponsesInvite(inv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
                          >
                            <HeartHandshake className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                            <span>RSVPs &amp; Wishes</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(inv)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href={`/i/${encodeURIComponent(inv.slug)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-3.5 py-2 text-xs font-semibold text-ivory hover:opacity-95"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Open Live Invite</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleCopyLink(inv)}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-900/20 bg-ivory px-3 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
                        >
                          {copiedId === inv.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>

                        {allowQr && (
                          <button
                            type="button"
                            onClick={() => handleOpenShareModal(inv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
                          >
                            <QrCode className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                            <span>QR</span>
                          </button>
                        )}

                        {paidTier === "luxury" && (
                          <button
                            type="button"
                            onClick={() => setResponsesInvite(inv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
                          >
                            <HeartHandshake className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                            <span>RSVPs &amp; Wishes</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openPostPublishEdit(inv)}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-xs font-semibold text-espresso hover:bg-champagne/60"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                          <span>Edit Text</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Published Controls Strip: Same-tier switch + Basic Upgrade */}
                {isPublished && (
                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    {sameTierTemplates.length > 1 && (
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`switch-${inv.id}`}
                          className="text-muted font-medium"
                        >
                          Free Same-Tier Template Switch:
                        </label>
                        <select
                          id={`switch-${inv.id}`}
                          value={inv.templateSlug}
                          onChange={(e) =>
                            handleSameTierSwitch(inv, e.target.value)
                          }
                          className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-ink"
                        >
                          {sameTierTemplates.map((t) => (
                            <option key={t.slug} value={t.slug}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {paidTier === "basic" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleUpgradePackage(inv, "premium")}
                          className="inline-flex items-center gap-1 rounded-lg bg-ivory border border-amber-300 px-3 py-1 text-xs font-semibold text-espresso hover:bg-champagne/70"
                        >
                          <Sparkles className="w-3 h-3 text-wine" aria-hidden="true" />
                          <span>Upgrade to Premium (+&#8377;300)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpgradePackage(inv, "luxury")}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-200/80"
                        >
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Upgrade to Luxury (+&#8377;300)</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted">
                        URL <span className="font-mono">/i/{inv.slug}</span> is permanently locked on your{" "}
                        <strong className="uppercase">{paidTier}</strong> plan.
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Share / QR Modal */}
      {shareModalInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-ivory p-5 shadow-2xl border border-amber-900/20">
            <button
              type="button"
              onClick={() => setShareModalInvite(null)}
              aria-label="Close share dialog"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-muted hover:bg-champagne"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <h3 className="font-editorial text-2xl font-semibold text-espresso mb-3">
              Share &amp; QR Export
            </h3>
            <InvitationShareCard
              publicUrl={shareMeta?.publicUrl}
              slug={shareModalInvite.slug}
              coupleTitle={`${shareModalInvite.content?.groomName || ""} & ${
                shareModalInvite.content?.brideName || ""
              }`}
              shareText={shareMeta?.shareText}
              allowQrExport={true}
            />
          </div>
        </div>
      )}

      {/* Post-Publish Minor Edit Modal */}
      {editingInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveMinorEdit}
            className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-ivory p-6 shadow-2xl border border-amber-900/20 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-semibold text-espresso">
                Edit Published Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingInvite(null)}
                aria-label="Close edit modal"
                className="p-1 rounded-lg text-muted hover:bg-champagne"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Update couple names, dates, manual venue address, and message freely. Published URL slugs and paid tier remain locked.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Groom Name</label>
                <input
                  type="text"
                  value={editForm.groomName}
                  onChange={(e) => setEditForm({ ...editForm, groomName: e.target.value })}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Bride Name</label>
                <input
                  type="text"
                  value={editForm.brideName}
                  onChange={(e) => setEditForm({ ...editForm, brideName: e.target.value })}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Wedding Date</label>
                <input
                  type="date"
                  value={editForm.weddingDate}
                  onChange={(e) => setEditForm({ ...editForm, weddingDate: e.target.value })}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Start Time</label>
                <input
                  type="text"
                  value={editForm.weddingTime}
                  onChange={(e) => setEditForm({ ...editForm, weddingTime: e.target.value })}
                  className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Venue Name</label>
              <input
                type="text"
                value={editForm.venueName}
                onChange={(e) => setEditForm({ ...editForm, venueName: e.target.value })}
                className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Manual Venue Address</label>
              <textarea
                rows={2}
                value={editForm.manualAddress}
                onChange={(e) => setEditForm({ ...editForm, manualAddress: e.target.value })}
                className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Personal Message</label>
              <textarea
                rows={2}
                value={editForm.personalMessage}
                onChange={(e) => setEditForm({ ...editForm, personalMessage: e.target.value })}
                className="w-full rounded-xl border border-amber-900/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingInvite(null)}
                className="rounded-xl border border-amber-900/20 bg-white px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-wine px-5 py-2 text-xs font-semibold text-ivory disabled:opacity-60"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
      {responsesInvite && (
        <OwnerResponsesModal
          invitation={responsesInvite}
          onClose={() => setResponsesInvite(null)}
        />
      )}
    </div>
  );
}
