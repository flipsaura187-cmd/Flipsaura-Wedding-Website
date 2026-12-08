import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Lock,
  MessageCircle,
} from "lucide-react";
import Link from "@/compat/Link";
import { buildQrMatrix } from "./qrSvgGenerator";

/**
 * Atelier-engraved Digital Keepsake Share Card & Printable Reception QR Pass.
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
      className={`border border-[#C89D54]/50 bg-[#FBF7F0] ${
        compact ? "p-5" : "p-6 sm:p-8"
      } shadow-md space-y-5`}
      data-testid="invitation-share-card"
    >
      <div className="border-b border-[#C89D54]/30 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-royal text-[10px] font-semibold uppercase tracking-[0.28em] text-wine">
            Digital Invitation Keepsake
          </p>
          <p className="mt-1 font-editorial text-lg font-semibold text-espresso">
            {coupleTitle}
          </p>
          <p className="mt-0.5 text-xs text-muted break-all">{resolvedAbsoluteUrl}</p>
        </div>

        {slug && (
          <Link
            href={resolvedRelativePath}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C89D54]/55 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/60"
          >
            <ExternalLink className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
            <span>Open Live Invite</span>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1726]/20 bg-white px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-espresso hover:bg-champagne/50 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-wine" aria-hidden="true" />
              <span>Copy Link</span>
            </>
          )}
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white shadow-sm hover:bg-emerald-800 transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </a>
      </div>

      {/* Printable Reception QR Pass */}
      <div className="pt-4 border-t border-[#C89D54]/30">
        {allowQrExport && qr ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 bg-white border border-[#C89D54]/40 p-4 sm:p-5">
            <div className="inline-flex flex-col items-center border border-[#C89D54]/50 bg-[#FBF8F2] p-3 self-start">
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
              <span className="mt-1.5 font-royal text-[8px] font-semibold uppercase tracking-[0.26em] text-wine">
                Scan For Suite
              </span>
            </div>

            <div className="space-y-2">
              <p className="font-royal text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso">
                Printable Reception QR Pass
              </p>
              <p className="text-xs text-muted leading-relaxed">
                Vector SVG artwork sized for welcome easels, physical mithai hampers, and table tent cards.
              </p>
              <button
                type="button"
                onClick={handleDownloadSvgQr}
                className="inline-flex items-center gap-1.5 rounded-full bg-wine px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory hover:opacity-95"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download QR Artwork</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Printable keepsake QR artwork unlocks with the <strong>Luxury (₹699)</strong> edition.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
