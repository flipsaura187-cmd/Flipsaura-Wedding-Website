import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Lock,
  Monitor,
  RotateCcw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { getInvitationTemplateDetails } from "@/api/invitations";
import InvitationRenderer from "./InvitationRenderer";

const ANIMATION_LABELS = {
  classic: "Classic Silk Reveal",
  envelope: "Wax-Seal Envelope",
  gates: "3D Royal Arch Gates",
};

const PACKAGE_DISPLAY = {
  basic: "Basic • ₹299",
  premium: "Premium • ₹599",
  luxury: "Luxury • ₹599",
};

/**
 * Interactive fullscreen-style preview modal for testing any template's
 * desktop/mobile responsiveness, opening animation replay, and non-bypassable watermark.
 */
export default function TemplatePreviewModal({
  isOpen,
  template,
  onClose,
  onCustomize,
}) {
  const [viewportMode, setViewportMode] = useState("mobile");
  const [replayKey, setReplayKey] = useState(0);
  const [detailedTemplate, setDetailedTemplate] = useState(template || null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [fetchNotice, setFetchNotice] = useState("");

  useEffect(() => {
    if (!isOpen || !template?.slug) return undefined;

    let cancelled = false;
    setDetailedTemplate(template);
    setFetchNotice("");
    setReplayKey((k) => k + 1);
    setLoadingDetails(true);

    getInvitationTemplateDetails(template.slug)
      .then((fullTemplate) => {
        if (!cancelled && fullTemplate) {
          setDetailedTemplate(fullTemplate);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFetchNotice(
            err?.message || "Showing summary preview (live template API unavailable)."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, template?.slug]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !template) return null;

  const activeTemplate = detailedTemplate || template;
  const supportedPackages = Array.isArray(activeTemplate.supportedPackages)
    ? activeTemplate.supportedPackages
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-espresso/80 backdrop-blur-md p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Live template preview: ${activeTemplate.name}`}
      data-testid="template-preview-modal"
    >
      {/* Top Toolbar */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-t-2xl border border-amber-200/20 bg-ivory px-4 py-3 sm:px-6 shadow-md">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-espresso truncate">
              {activeTemplate.name}
            </h2>
            <span className="rounded-full bg-champagne px-2.5 py-0.5 text-[11px] font-semibold text-wine border border-amber-700/15">
              {activeTemplate.category}
            </span>
            <span className="rounded-full bg-espresso/10 px-2.5 py-0.5 text-[11px] font-medium text-espresso">
              {ANIMATION_LABELS[activeTemplate.animationStyle] || "Classic Reveal"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-wine" aria-hidden="true" />
            <span>Unpaid Preview Watermarked • Copy &amp; interactive intro active</span>
          </p>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop vs Mobile 390px Viewport Toggle */}
          <div
            className="inline-flex rounded-xl border border-amber-900/15 bg-champagne/60 p-0.5"
            role="group"
            aria-label="Preview viewport size"
          >
            <button
              type="button"
              onClick={() => setViewportMode("mobile")}
              aria-pressed={viewportMode === "mobile"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewportMode === "mobile"
                  ? "bg-white text-wine shadow-sm"
                  : "text-espresso/75 hover:text-espresso"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mobile 390px</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode("desktop")}
              aria-pressed={viewportMode === "desktop"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                viewportMode === "desktop"
                  ? "bg-white text-wine shadow-sm"
                  : "text-espresso/75 hover:text-espresso"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desktop</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-champagne/60 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>Replay Intro</span>
          </button>

          <button
            type="button"
            onClick={() => onCustomize?.(activeTemplate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wine px-4 py-1.5 text-xs font-semibold text-ivory shadow-sm hover:opacity-95 transition-opacity"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            <span>Customize Template</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close template preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-amber-900/15 bg-white text-espresso hover:bg-champagne/70 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Preview Stage */}
      <div className="mx-auto flex-1 w-full max-w-6xl overflow-y-auto bg-alabaster/95 px-3 py-5 sm:px-6 border-x border-amber-200/20">
        {fetchNotice && (
          <div className="mx-auto mb-4 flex max-w-2xl items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{fetchNotice}</span>
          </div>
        )}

        {loadingDetails && (
          <div className="mb-3 text-center text-xs text-muted">
            Loading live template details...
          </div>
        )}

        <div
          className={`mx-auto w-full transition-all duration-300 ${
            viewportMode === "mobile"
              ? "max-w-[390px] rounded-[28px] border-[6px] border-espresso/90 p-1.5 bg-espresso shadow-2xl"
              : "max-w-3xl"
          }`}
          data-viewport-mode={viewportMode}
        >
          <InvitationRenderer
            template={activeTemplate}
            watermark={true}
            interactiveOpening={true}
            replayKey={replayKey}
            allowMusic={false}
            demoShowcase={true}
            compact={viewportMode === "mobile"}
          />
        </div>
      </div>

      {/* Bottom Package Entitlement Strip */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-b-2xl border border-amber-200/20 bg-ivory px-4 py-2.5 sm:px-6 text-xs text-espresso">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-muted">Available in plans:</span>
          {supportedPackages.map((code) => (
            <span
              key={code}
              className="rounded-full border border-amber-800/20 bg-champagne/70 px-2.5 py-0.5 text-[11px] font-semibold text-espresso"
            >
              {PACKAGE_DISPLAY[code] || code}
            </span>
          ))}
        </div>
        <span className="text-[11px] text-muted">
          Pay only when ready to unlock custom publishing &amp; remove watermark.
        </span>
      </div>
    </div>
  );
}
