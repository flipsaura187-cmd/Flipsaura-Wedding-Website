import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Lock,
  MessageCircle,
  QrCode,
} from "lucide-react";
import Link from "@/compat/Link";
import { buildQrMatrix } from "./qrSvgGenerator";

/**
 * WhatsApp, Copy-Link & Package-Entitled Printable QR Sharing Panel for published invitations.
 */
export default function InvitationShareCard({
  publicUrl,
  slug,
  coupleTitle = "Wedding Invitation",
  shareText = "",
  allowQrExport = false,
  compact = false,
}) {
  const [copied, setCopied] = useState(false);
  const svgRef = useRef(null);

  const resolvedRelativePath = slug ? `/i/${encodeURIComponent(slug)}` : "/";
  const resolvedAbsoluteUrl = useMemo(() => {
    if (publicUrl && typeof publicUrl === "string") return publicUrl;
    if (typeof window !== "undefined" && slug) {
      return `${window.location.origin}/i/${encodeURIComponent(slug)}`;
    }
    return resolvedRelativePath;
  }, [publicUrl, slug, resolvedRelativePath]);

  const resolvedShareText =
    shareText ||
    `You are cordially invited to celebrate ${coupleTitle}! View our digital wedding invitation: ${resolvedAbsoluteUrl}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(resolvedShareText)}`;

  const qr = useMemo(() => {
    if (!allowQrExport || !resolvedAbsoluteUrl) return null;
    return buildQrMatrix(resolvedAbsoluteUrl);
  }, [allowQrExport, resolvedAbsoluteUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(resolvedAbsoluteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSvgQr = () => {
    if (!svgRef.current) return;
    const serialized = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "wedding-invite"}-qr.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`rounded-2xl border border-amber-900/15 bg-white ${
        compact ? "p-4" : "p-5 sm:p-6"
      } shadow-sm space-y-4`}
      data-testid="invitation-share-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-wine">
            Share Published Invitation
          </p>
          <p className="mt-0.5 text-xs text-muted break-all">{resolvedAbsoluteUrl}</p>
        </div>

        {slug && (
          <Link
            href={resolvedRelativePath}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-ivory px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-champagne/60"
          >
            <ExternalLink className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>Open Live Link</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-900/20 bg-ivory px-4 py-2 text-xs font-semibold text-espresso hover:bg-champagne/70 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              <span>Copy Invitation URL</span>
            </>
          )}
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </a>
      </div>

      {/* Printable QR Export (Luxury Entitlement) */}
      <div className="pt-3 border-t border-amber-900/10">
        {allowQrExport && qr ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="inline-block rounded-xl border border-amber-900/15 bg-white p-2.5 shadow-sm self-start">
              <svg
                ref={svgRef}
                xmlns="http://www.w3.org/2000/svg"
                viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
                className="h-28 w-28"
                role="img"
                aria-label={`QR code for ${resolvedAbsoluteUrl}`}
              >
                <rect
                  x="-2"
                  y="-2"
                  width={qr.size + 4}
                  height={qr.size + 4}
                  fill="#FFFFFF"
                />
                {qr.matrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c}
                        y={r}
                        width={1}
                        height={1}
                        fill="#2A1726"
                      />
                    ) : null
                  )
                )}
              </svg>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-espresso flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-wine" aria-hidden="true" />
                <span>Printable QR Invitation Code</span>
              </p>
              <p className="text-[11px] text-muted leading-relaxed">
                Download crisp vector SVG artwork to print on welcome boards, table cards, or physical gift boxes.
              </p>
              <button
                type="button"
                onClick={handleDownloadSvgQr}
                className="inline-flex items-center gap-1.5 rounded-xl border border-wine/30 bg-ivory px-3.5 py-1.5 text-xs font-semibold text-wine hover:bg-champagne/60"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download QR SVG</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Printable QR code export is exclusive to the <strong>Luxury (₹599)</strong> package.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
