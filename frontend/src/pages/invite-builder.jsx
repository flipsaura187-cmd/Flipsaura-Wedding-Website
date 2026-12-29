import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  HardDrive,
  Info,
  Monitor,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  Trash2,
} from "lucide-react";
import Link from "@/compat/Link";
import { useParams, useRouter, useSearchParams } from "@/compat/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  createInvitationDraft,
  createInvitationPaymentOrder,
  createInvitationPreviewShareLink,
  getAdminInvitationDetails,
  getInvitationPackages,
  getInvitationTemplateDetails,
  getInvitationTemplates,
  getMyInvitationDetails,
  loadRazorpayCheckoutSdk,
  publishAdminInvitationDirect,
  publishInvitationDraft,
  reportInvitationPaymentFailure,
  updateAdminInvitationRecord,
  updateMyInvitationDraft,
  verifyInvitationPayment,
} from "@/api/invitations";
import {
  OFFLINE_PREVIEW_PACKAGES,
  OFFLINE_PREVIEW_TEMPLATES,
} from "@/api/invitationFallbackCatalog";
import InvitationRenderer from "@/components/invites/InvitationRenderer";
import {
  formatCleanTimeRange,
  isTemplate7Or8,
  splitSavedTimeRange,
} from "@/components/invites/eventTimeUtils";
import { normalizePublicInvitationUrl } from "@/components/invites/invitationExporter";
import InvitationShareCard from "@/components/invites/InvitationShareCard";
import SharePreviewModal from "@/components/invites/SharePreviewModal";
import BuilderStepperNav, {
  BuilderStepFooterControls,
} from "@/components/invites/builder/BuilderStepperNav";
import StepCoupleDetails from "@/components/invites/builder/StepCoupleDetails";
import StepDesignPersonalization from "@/components/invites/builder/StepDesignPersonalization";
import StepEventsSchedule from "@/components/invites/builder/StepEventsSchedule";
import StepFamilyAndGallery from "@/components/invites/builder/StepFamilyAndGallery";
import StepPreviewAndPackage from "@/components/invites/builder/StepPreviewAndPackage";
import StepVenueDetails from "@/components/invites/builder/StepVenueDetails";
import StepWeddingDetails from "@/components/invites/builder/StepWeddingDetails";
import {
  BUILDER_GUEST_HANDOFF_KEY,
  clearLocalBuilderDraft,
  createInitialBuilderDraft,
  EDITOR_STEPS,
  isPackageAllowedForTemplate,
  loadLocalBuilderDraft,
  resolvePackageConfig,
  saveLocalBuilderDraft,
  serializeDraftForBackend,
  validateBuilderStep,
} from "@/components/invites/builder/builderSchema";

/**
 * Razorpay client key validator.
 *
 * By default ("auto" / when VITE_RAZORPAY_MODE is not locked), accepts whichever
 * valid Razorpay public key (`rzp_live_...` or `rzp_test_...`) the authoritative
 * backend returns — matching standard checkout across the entire platform so real
 * live payments work without extra frontend flags.
 *
 * If `VITE_RAZORPAY_MODE` (or `razorpayMode`) is explicitly set to `"live"` or `"test"`,
 * enforces that specific prefix. Secret keys are never accepted on the client.
 */
export function evaluateRazorpayKeyPolicy({ keyId, razorpayMode } = {}) {
  const cleanKey = String(keyId || "").trim();
  const configuredMode =
    razorpayMode !== undefined
      ? razorpayMode
      : typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env.VITE_RAZORPAY_MODE
      : "";

  const rawMode = String(configuredMode || "").trim().toLowerCase();
  const explicitMode = rawMode === "live" || rawMode === "test" ? rawMode : "auto";

  if (!cleanKey) {
    return {
      allowed: false,
      mode: explicitMode,
      error: "Payment order initialization returned incomplete details.",
    };
  }

  const isLiveKey = cleanKey.startsWith("rzp_live_");
  const isTestKey = cleanKey.startsWith("rzp_test_");

  if (!isLiveKey && !isTestKey) {
    return {
      allowed: false,
      mode: explicitMode,
      error: "Payment order initialization returned an invalid Razorpay key.",
    };
  }

  if (explicitMode === "live" && !isLiveKey) {
    return {
      allowed: false,
      mode: "live",
      error:
        "Safety guard: Live checkout mode requires a Razorpay live key (rzp_live_...).",
    };
  }

  if (explicitMode === "test" && !isTestKey) {
    return {
      allowed: false,
      mode: "test",
      error:
        "Safety guard: Checkout is locked to Razorpay Test Mode (rzp_test_... required when VITE_RAZORPAY_MODE=test).",
    };
  }

  return {
    allowed: true,
    mode: isLiveKey ? "live" : "test",
    keyId: cleanKey,
  };
}

/**
 * Admin invitation endpoints use their own strict schema (unchanged by this release),
 * so customer-only design preference fields are omitted from admin payloads.
 */
function toAdminInvitationPayload(payload) {
  if (!payload || typeof payload !== "object") return payload;
  // eslint-disable-next-line no-unused-vars
  const { designPreferences, ...adminPayload } = payload;
  return adminPayload;
}

export default function InviteBuilderPage() {
  const { t } = useTranslation("invites");
  const { templateSlug } = useParams();
  const [searchParams] = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const currentUserId = user?.id ? String(user.id) : null;
  const isAdminUser = String(user?.role || "").toLowerCase() === "admin";

  const preferredPackageParam = searchParams?.get("package") || "";
  const templateQueryParam = searchParams?.get("template") || "";
  const resumeDraftId = searchParams?.get("draftId") || "";
  const adminEditId = searchParams?.get("adminId") || "";

  const [templates, setTemplates] = useState([]);
  const [packages, setPackages] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [apiOffline, setApiOffline] = useState(false);
  const [apiNotice, setApiNotice] = useState("");

  const [draft, setDraft] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState([]);
  const [stepErrors, setStepErrors] = useState([]);

  const [mobileTab, setMobileTab] = useState("edit");
  const [previewViewport, setPreviewViewport] = useState("mobile");
  const [replayKey, setReplayKey] = useState(0);

  const [localSaveStatus, setLocalSaveStatus] = useState("idle"); // idle | saving | saved | restored | error
  const [localSavedTime, setLocalSavedTime] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [serverSaveStatus, setServerSaveStatus] = useState("idle"); // idle | saving | saved | error
  const [serverSaveError, setServerSaveError] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState("idle");
  const [checkoutError, setCheckoutError] = useState("");
  const [publishedResult, setPublishedResult] = useState(null);
  const [sharePreviewBusy, setSharePreviewBusy] = useState(false);
  const [sharePreviewData, setSharePreviewData] = useState(null);
  const [sharePreviewOpen, setSharePreviewOpen] = useState(false);
  const [fullscreenPreviewOpen, setFullscreenPreviewOpen] = useState(false);
  const isPublished = Boolean(publishedResult || draft?.status === "PUBLISHED");

  const hasMountedDraftRef = useRef(false);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setApiNotice("");
    let offline = false;
    let loadedTemplates = [];
    let loadedPackages = [];

    try {
      const [tplRes, pkgRes] = await Promise.all([
        getInvitationTemplates(),
        getInvitationPackages(),
      ]);
      loadedTemplates = tplRes;
      loadedPackages = pkgRes;
    } catch (err) {
      offline = true;
      setApiNotice(
        err?.message || t("builder.offlineModeFallback")
      );
      loadedTemplates = OFFLINE_PREVIEW_TEMPLATES;
      loadedPackages = OFFLINE_PREVIEW_PACKAGES;
    }

    setApiOffline(offline);
    setTemplates(loadedTemplates);
    setPackages(loadedPackages);

    const requestedSlug = String(
      templateSlug || templateQueryParam || loadedTemplates[0]?.slug || "ivory-blossom-classic"
    )
      .trim()
      .toLowerCase();

    let activeTpl =
      loadedTemplates.find((t) => t.slug === requestedSlug) ||
      loadedTemplates[0] ||
      OFFLINE_PREVIEW_TEMPLATES[0];

    if (!offline && activeTpl?.slug) {
      try {
        const detailed = await getInvitationTemplateDetails(activeTpl.slug);
        if (detailed) activeTpl = detailed;
      } catch {
        // Keep summary template if detailed call fails momentarily
      }
    }

    // Attempt server load via Admin ID if adminEditId is present, else owner draftId
    if ((adminEditId && isAdminUser && !offline) || (resumeDraftId && currentUserId && !offline)) {
      try {
        const serverInv =
          adminEditId && isAdminUser
            ? await getAdminInvitationDetails(adminEditId)
            : await getMyInvitationDetails(resumeDraftId);
        if (
          serverInv &&
          (isAdminUser || !serverInv.owner || String(serverInv.owner) === currentUserId)
        ) {
          const matchedTpl =
            loadedTemplates.find((t) => t.slug === serverInv.templateSlug) || activeTpl;
          const base = createInitialBuilderDraft(matchedTpl, serverInv.selectedPackageCode);
          hasMountedDraftRef.current = false;
          const restoredPrefs = serverInv.design?.customPreferences;
          const isTimeOptional = isTemplate7Or8(matchedTpl);
          const serverContent = serverInv.content || {};
          const splitTime = splitSavedTimeRange(serverContent.weddingTime || "");
          const hydratedEvents =
            isTimeOptional && Array.isArray(serverContent.events)
              ? serverContent.events.map((ev) => ({
                  ...ev,
                  time: formatCleanTimeRange(ev?.time || ""),
                }))
              : serverContent.events;
          setDraft({
            ...base,
            ownerId: currentUserId,
            adminTargetId: adminEditId && isAdminUser ? serverInv.id : "",
            draftId: serverInv.id,
            status: serverInv.status || "DRAFT",
            paidPackageCode: serverInv.paidPackageCode || null,
            templateSlug: matchedTpl.slug,
            selectedPackageCode: serverInv.paidPackageCode || serverInv.selectedPackageCode || base.selectedPackageCode,
            desiredSlug: serverInv.slug || "",
            weddingEndTime: splitTime.endTime,
            designPreferences: restoredPrefs && typeof restoredPrefs === "object"
              ? { ...base.designPreferences, ...restoredPrefs }
              : base.designPreferences,
            content: {
              ...base.content,
              ...serverContent,
              weddingTime: splitTime.startTime,
              ...(Array.isArray(hydratedEvents) ? { events: hydratedEvents } : {}),
            },
          });
          if (!adminEditId && serverInv.status === "PUBLISHED" && serverInv.watermarked === false && serverInv.slug) {
            setPublishedResult({
              slug: serverInv.slug,
              publicUrl: normalizePublicInvitationUrl(serverInv.publicUrl, serverInv.slug),
              packageCode: serverInv.paidPackageCode || serverInv.selectedPackageCode,
            });
          } else {
            setPublishedResult(null);
          }
          setServerSaveStatus("saved");
          setCatalogLoading(false);
          return;
        }
      } catch {
        // Fall back to user-scoped local draft cleanly below
      }
    }

    const restoredLocal = loadLocalBuilderDraft(activeTpl.slug, currentUserId);
    hasMountedDraftRef.current = false;
    if (restoredLocal) {
      const isTimeOptional = isTemplate7Or8(activeTpl);
      const localCombined = isTimeOptional
        ? splitSavedTimeRange(
            formatCleanTimeRange(
              restoredLocal.content?.weddingTime || "",
              restoredLocal.weddingEndTime || ""
            )
          )
        : null;
      setDraft({
        ...createInitialBuilderDraft(activeTpl, preferredPackageParam),
        ...restoredLocal,
        ...(isTimeOptional
          ? {
              weddingEndTime: localCombined.endTime,
              content: {
                ...(restoredLocal.content || {}),
                weddingTime: localCombined.startTime,
                ...(Array.isArray(restoredLocal.content?.events)
                  ? {
                      events: restoredLocal.content.events.map((ev) => ({
                        ...ev,
                        time: formatCleanTimeRange(ev?.time || ""),
                      })),
                    }
                  : {}),
              },
            }
          : {}),
        ownerId: currentUserId,
        draftId: currentUserId ? restoredLocal.draftId || null : null,
        templateSlug: activeTpl.slug,
      });
      setLocalSaveStatus("restored");
    } else if (currentUserId && typeof window !== "undefined") {
      // One-time migration only if user clicked "Sign In to Save & Publish" from a pure guest draft
      let migratedGuest = null;
      try {
        const pendingSlug = window.sessionStorage?.getItem(BUILDER_GUEST_HANDOFF_KEY);
        if (pendingSlug === activeTpl.slug) {
          const guestDraft = loadLocalBuilderDraft(activeTpl.slug, null);
          window.sessionStorage?.removeItem(BUILDER_GUEST_HANDOFF_KEY);
          if (guestDraft && !guestDraft.draftId && !guestDraft.ownerId) {
            migratedGuest = guestDraft;
            clearLocalBuilderDraft(activeTpl.slug, null);
          }
        }
      } catch {
        // Ignore storage errors
      }
      if (migratedGuest) {
        setDraft({
          ...createInitialBuilderDraft(activeTpl, preferredPackageParam),
          ...migratedGuest,
          ownerId: currentUserId,
          draftId: null,
          templateSlug: activeTpl.slug,
        });
        setLocalSaveStatus("restored");
      } else {
        setDraft({
          ...createInitialBuilderDraft(activeTpl, preferredPackageParam),
          ownerId: currentUserId,
        });
        setLocalSaveStatus("saved");
      }
    } else {
      setDraft({
        ...createInitialBuilderDraft(activeTpl, preferredPackageParam),
        ownerId: currentUserId,
      });
      setLocalSaveStatus("saved");
    }

    setCatalogLoading(false);
  }, [templateSlug, templateQueryParam, preferredPackageParam, resumeDraftId, adminEditId, isAdminUser, currentUserId, t]);

  useEffect(() => {
    if (authLoading) return;
    loadCatalog();
  }, [authLoading, loadCatalog]);

  // Debounced auto-save to user-scoped localStorage
  useEffect(() => {
    if (authLoading || !draft) return undefined;
    if (draft.ownerId !== currentUserId) return undefined;
    if (!hasMountedDraftRef.current) {
      hasMountedDraftRef.current = true;
      return undefined;
    }

    setLocalSaveStatus("saving");
    const timer = setTimeout(() => {
      const ok = saveLocalBuilderDraft(draft, currentUserId);
      if (ok) {
        setLocalSaveStatus("saved");
        setLocalSavedTime(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
      } else {
        setLocalSaveStatus("error");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [draft, authLoading, currentUserId]);

  const activeTemplate = useMemo(() => {
    if (!draft) return templates[0] || OFFLINE_PREVIEW_TEMPLATES[0];
    return (
      templates.find((t) => t.slug === draft.templateSlug) ||
      templates[0] ||
      OFFLINE_PREVIEW_TEMPLATES[0]
    );
  }, [templates, draft]);

  const activePackage = useMemo(() => {
    return resolvePackageConfig(packages, draft?.selectedPackageCode);
  }, [packages, draft?.selectedPackageCode]);

  const pkgLimits = activePackage?.limits || {};

  const updateContent = useCallback((patch) => {
    setStepErrors([]);
    setServerSaveStatus((prev) => (prev === "saved" ? "idle" : prev));
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            content: {
              ...prev.content,
              ...patch,
            },
          }
        : prev
    );
  }, []);

  const updateDraftMeta = useCallback((patch) => {
    setStepErrors([]);
    setServerSaveStatus((prev) => (prev === "saved" ? "idle" : prev));
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const updateDesignPreferences = useCallback((patch) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            designPreferences: {
              ...prev.designPreferences,
              ...patch,
            },
          }
        : prev
    );
  }, []);

  const applyTierFeatureDefaults = useCallback((content, nextPackageCode, prevPackageCode) => {
    const nextContent = { ...content };
    if (nextPackageCode === "luxury" && prevPackageCode !== "luxury") {
      nextContent.rsvpEnabled = true;
      nextContent.guestWishesEnabled = true;
    } else if (nextPackageCode !== "luxury") {
      nextContent.rsvpEnabled = false;
      nextContent.guestWishesEnabled = false;
    }
    if (nextPackageCode === "basic" && nextContent.music?.enabled) {
      nextContent.music = { ...nextContent.music, enabled: false };
    }
    return nextContent;
  }, []);

  const handleSelectPackage = useCallback(
    (packageCode) => {
      if (!isPackageAllowedForTemplate(activeTemplate, packageCode)) return;
      setStepErrors([]);
      setServerSaveStatus((prev) => (prev === "saved" ? "idle" : prev));
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              selectedPackageCode: packageCode,
              content: applyTierFeatureDefaults(
                prev.content,
                packageCode,
                prev.selectedPackageCode
              ),
            }
          : prev
      );
    },
    [activeTemplate, applyTierFeatureDefaults]
  );

  const handleSelectTemplate = useCallback(
    (nextTpl) => {
      if (!nextTpl) return;
      setDraft((prev) => {
        if (!prev) return prev;
        const supported = nextTpl.supportedPackages || ["basic", "premium", "luxury"];
        const nextPkg = supported.includes(prev.selectedPackageCode)
          ? prev.selectedPackageCode
          : nextTpl.minPackageCode || supported[0] || "basic";

        return {
          ...prev,
          templateSlug: nextTpl.slug,
          selectedPackageCode: nextPkg,
          content: applyTierFeatureDefaults(prev.content, nextPkg, prev.selectedPackageCode),
          designPreferences: {
            primaryWine:
              nextTpl.designConfig?.palette?.primaryWine ||
              prev.designPreferences?.primaryWine,
            accentGold:
              nextTpl.designConfig?.palette?.accentGold ||
              prev.designPreferences?.accentGold,
            headingFont:
              nextTpl.designConfig?.typography?.headingFont ||
              prev.designPreferences?.headingFont,
          },
        };
      });
      setReplayKey((k) => k + 1);
    },
    [applyTierFeatureDefaults]
  );

  const handleStepChange = (nextIndex) => {
    const boundedTarget = Math.max(0, Math.min(EDITOR_STEPS.length - 1, nextIndex));

    if (boundedTarget > currentStep && draft) {
      const newlyCompleted = [];
      for (let stepIdx = currentStep; stepIdx < boundedTarget; stepIdx += 1) {
        const errs = validateBuilderStep(stepIdx, draft, t);
        if (errs.length > 0) {
          setCompletedSteps((prev) => {
            const updated = new Set([...prev, ...newlyCompleted]);
            updated.delete(stepIdx);
            return Array.from(updated);
          });
          setStepErrors(errs);
          setCurrentStep(stepIdx);
          return;
        }
        newlyCompleted.push(stepIdx);
      }

      setCompletedSteps((prev) =>
        Array.from(new Set([...prev, ...newlyCompleted]))
      );
    }

    setStepErrors([]);
    setCurrentStep(boundedTarget);
  };

  const handleDiscardLocalDraft = () => {
    if (!activeTemplate) return;
    clearLocalBuilderDraft(activeTemplate.slug, currentUserId);
    hasMountedDraftRef.current = false;
    setDraft({
      ...createInitialBuilderDraft(activeTemplate, preferredPackageParam),
      ownerId: currentUserId,
    });
    setCompletedSteps([]);
    setCurrentStep(0);
    setConfirmDiscard(false);
    setLocalSaveStatus("saved");
    setServerSaveStatus("idle");
    setServerSaveError("");
  };

  const handleRequireLogin = () => {
    if (draft) {
      saveLocalBuilderDraft(
        { ...draft, ownerId: null, draftId: null },
        null
      );
      try {
        window.sessionStorage?.setItem(
          BUILDER_GUEST_HANDOFF_KEY,
          String(draft.templateSlug || activeTemplate?.slug || "")
        );
      } catch {
        // Ignore storage errors
      }
    }
    const nextPath = `/invites/builder/${encodeURIComponent(
      draft?.templateSlug || templateSlug || "ivory-blossom-classic"
    )}?package=${encodeURIComponent(draft?.selectedPackageCode || "basic")}`;
    router.push(`/login?next=${encodeURIComponent(nextPath)}`);
  };

  const handleSaveToAccount = async () => {
    if (!currentUserId) {
      handleRequireLogin();
      return;
    }
    if (!draft) return;

    setServerSaveStatus("saving");
    setServerSaveError("");
    try {
      const payload = serializeDraftForBackend(draft, pkgLimits);
      const isPublishedCustomerEdit = Boolean(
        !draft.adminTargetId &&
          draft.draftId &&
          (!draft.ownerId || String(draft.ownerId) === currentUserId) &&
          (draft.status === "PUBLISHED" || publishedResult)
      );
      const publishedUpdateBody = {
        content: payload.content,
        ...(payload.designPreferences ? { designPreferences: payload.designPreferences } : {}),
      };
      const savedInvitation = draft.adminTargetId && isAdminUser
        ? await updateAdminInvitationRecord(draft.adminTargetId, toAdminInvitationPayload(payload))
        : draft.draftId && (!draft.ownerId || String(draft.ownerId) === currentUserId)
        ? await updateMyInvitationDraft(
            draft.draftId,
            isPublishedCustomerEdit ? publishedUpdateBody : payload
          )
        : await createInvitationDraft(payload);

      if (savedInvitation?.id) {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                ownerId: currentUserId,
                draftId: savedInvitation.id,
                status: savedInvitation.status || prev.status,
                paidPackageCode: savedInvitation.paidPackageCode || prev.paidPackageCode,
                desiredSlug: savedInvitation.slug || prev.desiredSlug,
              }
            : prev
        );
      }
      setServerSaveStatus("saved");
    } catch (err) {
      setServerSaveStatus("error");
      setServerSaveError(
        err?.message || t("builder.errSyncBackend")
      );
    }
  };

  const handleAdminFreePublish = async () => {
    if (!isAdminUser || !draft || apiOffline) return;
    setCheckoutStatus("loading");
    setCheckoutError("");
    try {
      const payload = serializeDraftForBackend(draft, pkgLimits);
      let targetId = draft.adminTargetId || draft.draftId || null;

      if (draft.adminTargetId) {
        const updated = await updateAdminInvitationRecord(
          draft.adminTargetId,
          toAdminInvitationPayload(payload)
        );
        targetId = updated?.id || draft.adminTargetId;
      } else if (targetId) {
        await updateMyInvitationDraft(targetId, payload);
      } else {
        const created = await createInvitationDraft(payload);
        targetId = created?.id;
      }

      if (!targetId) {
        throw new Error("Could not save draft before publishing.");
      }

      const published = await publishAdminInvitationDirect(targetId, {
        packageCode: draft.selectedPackageCode || "luxury",
        ...(draft.desiredSlug?.trim() ? { slug: draft.desiredSlug.trim() } : {}),
      });

      clearLocalBuilderDraft(draft.templateSlug, currentUserId);
      setPublishedResult({
        slug: published?.slug,
        publicUrl: normalizePublicInvitationUrl(published?.publicUrl, published?.slug),
        packageCode: published?.paidPackageCode || draft.selectedPackageCode,
      });
      setCheckoutStatus("published");
    } catch (err) {
      setCheckoutStatus("idle");
      setCheckoutError(err?.message || "Failed to publish digital invitation via Admin.");
    }
  };

  const handleSharePreview = async () => {
    if (!currentUserId) {
      handleRequireLogin();
      return;
    }
    if (!draft || apiOffline) {
      setServerSaveError(t("previewShare.offlineError"));
      return;
    }

    setSharePreviewBusy(true);
    setServerSaveError("");
    try {
      const payload = serializeDraftForBackend(draft, pkgLimits);
      const ownedDraftId =
        draft.draftId && (!draft.ownerId || String(draft.ownerId) === currentUserId)
          ? draft.draftId
          : null;
      const savedInvitation = ownedDraftId
        ? await updateMyInvitationDraft(ownedDraftId, payload)
        : await createInvitationDraft(payload);

      const targetId = savedInvitation?.id || ownedDraftId;
      if (!targetId) {
        throw new Error(t("builder.errSyncBackend"));
      }
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              ownerId: currentUserId,
              draftId: targetId,
              desiredSlug: savedInvitation?.slug || prev.desiredSlug,
            }
          : prev
      );
      setServerSaveStatus("saved");

      const shareData = await createInvitationPreviewShareLink(targetId);
      setSharePreviewData(shareData);
      setSharePreviewOpen(true);
    } catch (err) {
      setServerSaveStatus("error");
      setServerSaveError(err?.message || t("previewShare.generateError"));
    } finally {
      setSharePreviewBusy(false);
    }
  };

  const handleAttemptCheckout = async () => {
    if (!user) {
      handleRequireLogin();
      return;
    }
    if (apiOffline || !draft?.draftId) {
      setCheckoutError(t("builder.errCheckoutPrereq"));
      return;
    }

    setCheckoutStatus("loading");
    setCheckoutError("");
    try {
      // Ensure latest edited draft fields are saved to MongoDB prior to order lock
      const syncPayload = serializeDraftForBackend(draft, pkgLimits);
      await updateMyInvitationDraft(draft.draftId, syncPayload);
      setServerSaveStatus("saved");

      const orderData = await createInvitationPaymentOrder(draft.draftId, {
        packageCode: draft.selectedPackageCode,
        ...(pkgLimits.allowCustomSlug && draft.desiredSlug?.trim()
          ? { desiredSlug: draft.desiredSlug.trim() }
          : {}),
      });

      const keyId = String(orderData?.keyId || "").trim();
      if (!keyId || !orderData?.orderId) {
        setCheckoutStatus("idle");
        setCheckoutError(t("builder.errOrderIncomplete"));
        return;
      }

      const keyPolicy = evaluateRazorpayKeyPolicy({ keyId });
      if (!keyPolicy.allowed) {
        setCheckoutStatus("idle");
        setCheckoutError(keyPolicy.error);
        return;
      }

      const sdkLoaded = await loadRazorpayCheckoutSdk();
      if (!sdkLoaded || typeof window.Razorpay !== "function") {
        setCheckoutStatus("idle");
        setCheckoutError(t("builder.errSdkLoad"));
        return;
      }

      const rzp = new window.Razorpay({
        key: keyPolicy.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        order_id: orderData.orderId,
        name: "BEPLANR Digital Atelier",
        description: `${activePackage.name} Wedding Invitation Publish`,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: user?.phone || "",
        },
        theme: { color: "#7F1734" },
        handler: async (rzpResponse) => {
          setCheckoutStatus("verifying");
          try {
            const verifyRes = await verifyInvitationPayment(draft.draftId, {
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
              razorpay_signature: rzpResponse.razorpay_signature,
            });

            let finalData = verifyRes;
            if (finalData?.status !== "PUBLISHED") {
              finalData = await publishInvitationDraft(draft.draftId, {
                desiredSlug: draft.desiredSlug || "",
              });
            }

            if (finalData?.status === "PUBLISHED" && finalData?.slug) {
              clearLocalBuilderDraft(draft.templateSlug, currentUserId);
              const resolvedPkg = finalData.paidPackageCode || draft.selectedPackageCode;
              setDraft((prev) => ({
                ...prev,
                status: "PUBLISHED",
                paidPackageCode: resolvedPkg,
                selectedPackageCode: resolvedPkg,
                desiredSlug: finalData.slug,
              }));
              setPublishedResult({
                slug: finalData.slug,
                publicUrl: normalizePublicInvitationUrl(finalData.publicUrl, finalData.slug),
                packageCode: resolvedPkg,
              });
              setCheckoutStatus("published");
            } else {
              setCheckoutStatus("idle");
              setCheckoutError(t("builder.errVerifyUnfinished"));
            }
          } catch (verifyErr) {
            setCheckoutStatus("idle");
            setCheckoutError(
              verifyErr?.message || t("builder.errVerifyFailed")
            );
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutStatus("idle");
            reportInvitationPaymentFailure(draft.draftId, {
              razorpay_order_id: orderData.orderId,
              reason: "Checkout dismissed by user",
            }).catch(() => {});
            setCheckoutError(t("builder.errPaymentCancelled"));
          },
        },
      });

      rzp.on("payment.failed", (failedEvt) => {
        const desc = failedEvt?.error?.description || t("builder.errPaymentFailed");
        setCheckoutStatus("idle");
        reportInvitationPaymentFailure(draft.draftId, {
          razorpay_order_id: orderData.orderId,
          reason: desc,
        }).catch(() => {});
        setCheckoutError(desc);
      });

      rzp.open();
    } catch (err) {
      setCheckoutStatus("idle");
      setCheckoutError(
        err?.message || t("builder.errCheckoutUnavailable")
      );
    }
  };

  if (catalogLoading || !draft) {
    return (
      <div className="min-h-[75vh] bg-ivory flex items-center justify-center px-4 py-20">
        <div className="text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full border-2 border-wine border-t-transparent animate-spin" />
          <p className="font-editorial text-2xl text-espresso">
            {t("builder.loading")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory text-espresso pb-16">
      {/* Sticky Builder Top Toolbar */}
      <header className="sticky top-20 z-30 border-b border-amber-900/15 bg-ivory/95 backdrop-blur-md shadow-sm">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/invites"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-champagne/60 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("builder.templatesBack")}</span>
            </Link>

            <div className="min-w-0">
              <h1 className="font-editorial text-lg sm:text-xl font-semibold text-espresso truncate">
                {activeTemplate.name}
              </h1>
              <p className="text-[11px] text-muted truncate">
                {t("builder.planSubheader", {
                  name: activePackage.name,
                  price: activePackage.priceInr,
                })}
              </p>
            </div>
          </div>

          {/* Save State & Discard Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Explicit Local vs Server Save Status Badge */}
            <div
              data-testid="builder-save-status"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                serverSaveStatus === "saved"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : localSaveStatus === "error"
                  ? "border-rose-300 bg-rose-50 text-rose-900"
                  : "border-amber-900/15 bg-white text-espresso"
              }`}
            >
              {serverSaveStatus === "saved" ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{t("builder.savedToAccount")}</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                  <span>
                    {localSaveStatus === "saving"
                      ? t("builder.savingLocally")
                      : localSaveStatus === "restored"
                      ? t("builder.restoredLocal")
                      : localSaveStatus === "error"
                      ? t("builder.localSaveError")
                      : localSavedTime
                      ? t("builder.savedLocallyAt", { time: localSavedTime })
                      : t("builder.localAutoSaveActive")}
                  </span>
                </>
              )}
            </div>

            {confirmDiscard ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs">
                <span className="font-medium text-rose-900">{t("builder.resetDraftPrompt")}</span>
                <button
                  type="button"
                  onClick={handleDiscardLocalDraft}
                  className="font-bold text-rose-700 hover:underline"
                >
                  {t("builder.confirm")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="text-muted hover:underline"
                >
                  {t("builder.cancel")}
                </button>
              </div>
            ) : !isPublished ? (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-900/15 bg-white px-3 py-1.5 text-xs font-medium text-muted hover:text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("builder.discardDraft")}</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 pt-6">
        {/* Offline Backend Banner (Transparent Notice) */}
        {apiOffline && (
          <div
            role="status"
            data-testid="builder-offline-notice"
            className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950"
          >
            <div className="flex items-start sm:items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-amber-700 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                <strong>{t("builder.offlineModePrefix")}</strong> {apiNotice} {t("builder.offlineModeSuffix")}
              </span>
            </div>
            <button
              type="button"
              onClick={loadCatalog}
              className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-xl border border-amber-800/25 bg-white px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-100/60"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>{t("builder.retryBackend")}</span>
            </button>
          </div>
        )}

        {/* Verified Backend Publishing Success Banner */}
        {publishedResult && (
          <div
            data-testid="published-confirmation-banner"
            className="mb-6 rounded-3xl border border-emerald-300 bg-emerald-50/90 p-5 sm:p-6 shadow-md space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("builder.publishedBadge")}</span>
                </span>
                <h2 className="mt-2 font-editorial text-2xl sm:text-3xl font-semibold text-emerald-950">
                  {t("builder.publishedHeading")}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/i/${encodeURIComponent(publishedResult.slug)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95"
                >
                  {t("builder.openLiveInvitation")}
                </Link>
                <Link
                  href={isAdminUser ? "/admin/invitations" : "/account?tab=invitations"}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/25 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100/50"
                >
                  {isAdminUser ? "Manage in Admin Panel" : t("builder.manageInAccount")}
                </Link>
              </div>
            </div>

            <InvitationShareCard
              publicUrl={publishedResult.publicUrl}
              slug={publishedResult.slug}
              coupleTitle={`${draft.content.groomName} & ${draft.content.brideName}`}
              isPublished={true}
              allowDownload={Boolean(
                pkgLimits.allowDownload ??
                  (activePackage.code === "premium" ||
                    activePackage.code === "luxury")
              )}
              allowQrExport={Boolean(pkgLimits.allowQrExport)}
              invitationContent={draft.content}
              template={activeTemplate}
              designOverrides={draft.designPreferences}
              packageTier={activePackage.code}
              compact={true}
            />
          </div>
        )}

        {/* Stepper Bar & Mobile Mode Switch */}
        <div className="mb-5">
          <BuilderStepperNav
            currentStep={currentStep}
            completedSteps={completedSteps}
            onSelectStep={handleStepChange}
            mobileTab={mobileTab}
            onMobileTabChange={setMobileTab}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT PANEL: Editor Controls */}
          <div
            className={`lg:col-span-6 rounded-3xl border border-amber-900/15 bg-alabaster p-5 sm:p-7 shadow-sm ${
              mobileTab === "edit" ? "block" : "hidden lg:block"
            }`}
          >
            {stepErrors.length > 0 && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 space-y-1"
              >
                {stepErrors.map((err, i) => (
                  <p key={i} className="font-medium">
                    &bull; {err}
                  </p>
                ))}
              </div>
            )}

            {currentStep === 0 && (
              <StepCoupleDetails
                content={draft.content}
                designPreferences={draft.designPreferences}
                layoutKey={activeTemplate?.layoutKey}
                pkgLimits={pkgLimits}
                isAuthenticated={Boolean(user)}
                apiOffline={apiOffline}
                onUpdateContent={updateContent}
                onUpdateDesign={updateDesignPreferences}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
                onRequireLogin={handleRequireLogin}
              />
            )}

            {currentStep === 1 && (
              <StepWeddingDetails
                draft={draft}
                pkgLimits={pkgLimits}
                isTimeOptionalTemplate={isTemplate7Or8(activeTemplate)}
                onUpdateContent={updateContent}
                onUpdateDraftMeta={updateDraftMeta}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
              />
            )}

            {currentStep === 2 && (
              <StepEventsSchedule
                content={draft.content}
                pkgLimits={pkgLimits}
                packageName={activePackage.name}
                isBurgundyBlossom={activeTemplate?.layoutKey === "burgundy-blossom-3d"}
                isTimeOptionalTemplate={isTemplate7Or8(activeTemplate)}
                onUpdateContent={updateContent}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
              />
            )}

            {currentStep === 3 && (
              <StepVenueDetails
                draft={draft}
                pkgLimits={pkgLimits}
                isAuthenticated={Boolean(user)}
                apiOffline={apiOffline}
                isBurgundyBlossom={
                  activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
                  draft.templateSlug === "burgundy-blossom-atelier"
                }
                onUpdateContent={updateContent}
                onUpdateDraftMeta={updateDraftMeta}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
                onRequireLogin={handleRequireLogin}
              />
            )}

            {currentStep === 4 && (
              <StepDesignPersonalization
                draft={draft}
                templates={templates}
                pkgLimits={pkgLimits}
                isPublished={isPublished}
                isAuthenticated={Boolean(user)}
                apiOffline={apiOffline}
                isBurgundyBlossom={
                  activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
                  draft.templateSlug === "burgundy-blossom-atelier"
                }
                isPlumVelvet={
                  activeTemplate?.layoutKey === "plum-velvet-envelope" ||
                  draft.templateSlug === "royal-plum-velvet-envelope" ||
                  activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
                  draft.templateSlug === "burgundy-blossom-atelier"
                }
                onSelectTemplate={handleSelectTemplate}
                onUpdateDesign={updateDesignPreferences}
                onUpdateContent={updateContent}
                onReplayPreview={() => {
                  setReplayKey((k) => k + 1);
                  setMobileTab("preview");
                }}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
                onRequireLogin={handleRequireLogin}
              />
            )}

            {currentStep === 5 && (
              <StepFamilyAndGallery
                content={draft.content}
                pkgLimits={pkgLimits}
                packageName={activePackage.name}
                isAuthenticated={Boolean(user)}
                apiOffline={apiOffline}
                isBurgundyBlossom={
                  activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
                  draft.templateSlug === "burgundy-blossom-atelier"
                }
                isPlumVelvet={
                  activeTemplate?.layoutKey === "plum-velvet-envelope" ||
                  draft.templateSlug === "royal-plum-velvet-envelope" ||
                  activeTemplate?.layoutKey === "burgundy-blossom-3d" ||
                  draft.templateSlug === "burgundy-blossom-atelier"
                }
                designPreferences={draft.designPreferences}
                onUpdateDesign={updateDesignPreferences}
                onUpdateContent={updateContent}
                onRequestUpgrade={(targetCode) => {
                  handleSelectPackage(targetCode);
                }}
                onRequireLogin={handleRequireLogin}
              />
            )}

            {currentStep === 6 && (
              <StepPreviewAndPackage
                draft={draft}
                template={activeTemplate}
                packages={packages}
                activePackage={activePackage}
                isAuthenticated={Boolean(user)}
                isPublished={draft.status === "PUBLISHED" || Boolean(publishedResult)}
                isAdmin={isAdminUser}
                apiOffline={apiOffline}
                serverSaveStatus={serverSaveStatus}
                serverSaveError={serverSaveError}
                onSelectPackage={handleSelectPackage}
                onUpdateDraftMeta={updateDraftMeta}
                onUpdateContent={updateContent}
                onSaveToAccount={handleSaveToAccount}
                onSharePreview={!draft.adminTargetId && !publishedResult ? handleSharePreview : undefined}
                sharePreviewBusy={sharePreviewBusy}
                onAttemptCheckout={handleAttemptCheckout}
                onAdminFreePublish={handleAdminFreePublish}
                checkoutStatus={checkoutStatus}
                checkoutError={checkoutError}
                onRequireLogin={handleRequireLogin}
              />
            )}

            <div className="mt-7">
              <BuilderStepFooterControls
                currentStep={currentStep}
                onPrev={() => handleStepChange(currentStep - 1)}
                onNext={() => handleStepChange(currentStep + 1)}
              />
            </div>
          </div>

          {/* RIGHT PANEL: Sticky Live Invitation Preview */}
          <aside
            className={`lg:col-span-6 lg:sticky lg:top-40 space-y-3 ${
              mobileTab === "preview" ? "block" : "hidden lg:block"
            }`}
            aria-label={t("builder.livePreviewAria")}
          >
            <div className="relative isolate z-0 overflow-hidden rounded-3xl border border-amber-900/15 bg-white p-3.5 sm:p-5 shadow-md">
              {/* Preview Toolbar */}
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso">
                  <CheckCircle2 className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
                  <span>{t("builder.liveSyncedPreview")}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-amber-900/15 bg-champagne/60 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("mobile")}
                      aria-pressed={previewViewport === "mobile"}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        previewViewport === "mobile"
                          ? "bg-white text-wine shadow-sm"
                          : "text-espresso/75"
                      }`}
                    >
                      <Smartphone className="w-3 h-3" aria-hidden="true" />
                      <span>{t("builder.viewport390")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport("desktop")}
                      aria-pressed={previewViewport === "desktop"}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        previewViewport === "desktop"
                          ? "bg-white text-wine shadow-sm"
                          : "text-espresso/75"
                      }`}
                    >
                      <Monitor className="w-3 h-3" aria-hidden="true" />
                      <span>{t("builder.viewportDesktop")}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setReplayKey((k) => k + 1)}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-900/15 bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-champagne/70"
                  >
                    <RotateCcw className="w-3 h-3 text-wine" aria-hidden="true" />
                    <span>{t("builder.replayIntro")}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="builder-fullscreen-preview-btn"
                    onClick={() => setFullscreenPreviewOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-900/15 bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-champagne/70"
                  >
                    <span>⛶</span>
                    <span>{t("builder.fullScreen", { defaultValue: "Full Screen" })}</span>
                  </button>

                  {!publishedResult && !draft.adminTargetId && (
                    <button
                      type="button"
                      disabled={sharePreviewBusy}
                      onClick={handleSharePreview}
                      data-testid="builder-toolbar-share-preview-btn"
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Share2 className="w-3 h-3 text-wine" aria-hidden="true" />
                      <span>
                        {sharePreviewBusy
                          ? t("previewShare.preparing")
                          : t("previewShare.sharePreviewBtn")}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Single Scroll Preview Canvas */}
              <div className="max-h-[72vh] overflow-y-auto rounded-2xl bg-[#EFE7DB] p-2.5 sm:p-4">
                <div
                  className={`mx-auto w-full transition-all duration-300 ${
                    previewViewport === "mobile"
                      ? "max-w-[390px] rounded-[26px] border-[5px] border-espresso/90 p-1 bg-espresso shadow-xl"
                      : "max-w-[540px]"
                  }`}
                >
                  <InvitationRenderer
                    template={activeTemplate}
                    packageTier={activePackage.code}
                    content={draft.content}
                    watermark={!publishedResult}
                    watermarkLabel={!publishedResult ? "UNPAID PREVIEW" : undefined}
                    interactiveOpening={Boolean(draft.content.openingAnimationEnabled ?? true)}
                    replayKey={replayKey}
                    allowMusic={Boolean(pkgLimits.allowMusic && draft.content.music?.enabled)}
                    demoShowcase={false}
                    compact={previewViewport === "mobile"}
                    designOverrides={draft.designPreferences}
                    weddingEndTime={draft.weddingEndTime}
                    timeZone={draft.timeZone}
                    venueInstructions={draft.venueInstructions}
                    showCountdown={Boolean(pkgLimits.allowCountdown)}
                    showLoveStory={Boolean(pkgLimits.allowLoveStory)}
                    allowRsvp={Boolean(pkgLimits.allowRsvp)}
                    allowGuestWishes={Boolean(pkgLimits.allowGuestWishes)}
                  />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {fullscreenPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="builder-fullscreen-preview-modal"
          className="fixed inset-0 z-50 flex flex-col bg-espresso/95 backdrop-blur-sm"
        >
          <div className="flex items-center justify-between border-b border-white/15 px-4 py-3 text-ivory">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {activeTemplate?.name || "Invitation Preview"}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenPreviewOpen(false)}
              className="rounded-xl border border-white/25 px-3 py-1 text-xs font-semibold text-ivory hover:bg-white/10"
            >
              ✕ {t("builder.close", { defaultValue: "Close" })}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 sm:p-6">
            <div className="mx-auto w-full max-w-[680px]">
              <InvitationRenderer
                template={activeTemplate}
                packageTier={activePackage.code}
                content={draft.content}
                watermark={!publishedResult}
                watermarkLabel={!publishedResult ? "UNPAID PREVIEW" : undefined}
                interactiveOpening={Boolean(draft.content.openingAnimationEnabled ?? true)}
                replayKey={replayKey}
                allowMusic={Boolean(pkgLimits.allowMusic && draft.content.music?.enabled)}
                demoShowcase={false}
                compact={false}
                designOverrides={draft.designPreferences}
                weddingEndTime={draft.weddingEndTime}
                timeZone={draft.timeZone}
                venueInstructions={draft.venueInstructions}
                showCountdown={Boolean(pkgLimits.allowCountdown)}
                showLoveStory={Boolean(pkgLimits.allowLoveStory)}
                allowRsvp={Boolean(pkgLimits.allowRsvp)}
                allowGuestWishes={Boolean(pkgLimits.allowGuestWishes)}
              />
            </div>
          </div>
        </div>
      )}

      <SharePreviewModal
        isOpen={sharePreviewOpen}
        previewUrl={sharePreviewData?.previewUrl || ""}
        shareText={sharePreviewData?.shareText || ""}
        whatsappShareUrl={sharePreviewData?.whatsappShareUrl || ""}
        coupleTitle={`${draft?.content?.groomName || ""} & ${draft?.content?.brideName || ""}`.trim() || "Wedding Invitation"}
        content={draft?.content || null}
        template={activeTemplate}
        designOverrides={draft?.designPreferences || null}
        packageTier={activePackage?.code || "basic"}
        onClose={() => setSharePreviewOpen(false)}
      />
    </div>
  );
}
