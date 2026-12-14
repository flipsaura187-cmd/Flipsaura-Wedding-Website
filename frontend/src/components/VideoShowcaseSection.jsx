import { useTranslation } from "react-i18next";
import { PlayCircle, ExternalLink } from "lucide-react";

function getVideoEmbedInfo(rawUrl = "") {
  const url = String(rawUrl || "").trim();
  if (!url) return { type: "none", url: "" };

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) {
    return {
      type: "iframe",
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`,
      url,
      provider: "YouTube",
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      type: "iframe",
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      url,
      provider: "Vimeo",
    };
  }

  // Direct HTML5 playable videos (MP4, WebM, MOV, or Cloudinary video assets)
  if (
    /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url) ||
    url.includes("/video/upload/") ||
    url.startsWith("data:video/")
  ) {
    return {
      type: "video",
      url,
      provider: "Video",
    };
  }

  return { type: "link", url, provider: "External Video" };
}

/**
 * Customer-facing Video Showcase section.
 * Embeds YouTube/Vimeo/MP4 videos inline and falls back to clean link cards for Reels/Drive URLs.
 */
export default function VideoShowcaseSection({
  videos = [],
  title,
  subtitle,
}) {
  const { t } = useTranslation("listings");
  const validVideos = (Array.isArray(videos) ? videos : []).filter((v) => v && v.url);
  if (validVideos.length === 0) return null;

  const resolvedTitle = title === undefined ? t("videoShowcase.defaultTitle") : title;
  const resolvedSubtitle =
    subtitle === undefined ? t("videoShowcase.defaultSubtitle") : subtitle;

  return (
    <section className="bg-white p-5 sm:p-7 rounded-3xl border border-brand-100 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-brand-600 shrink-0" />
            <span>{resolvedTitle}</span>
          </h3>
          {resolvedSubtitle && <p className="text-xs text-muted mt-0.5">{resolvedSubtitle}</p>}
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100">
          {validVideos.length === 1
            ? t("videoShowcase.videoSingle", { count: validVideos.length })
            : t("videoShowcase.videoPlural", { count: validVideos.length })}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {validVideos.map((vid, idx) => {
          const info = getVideoEmbedInfo(vid.url);
          const videoLabel = vid.title || t("videoShowcase.fallbackTitle", { number: idx + 1 });

          if (info.type === "iframe") {
            return (
              <div
                key={`${vid.url}-${idx}`}
                className="rounded-2xl overflow-hidden border border-brand-100 bg-brand-50/20 flex flex-col"
              >
                <div className="relative aspect-video bg-black">
                  <iframe
                    src={info.embedUrl}
                    title={videoLabel}
                    className="w-full h-full border-0"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="p-3 flex items-center justify-between gap-2 bg-white">
                  <p className="font-semibold text-xs sm:text-sm text-ink truncate">{videoLabel}</p>
                  <a
                    href={info.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 shrink-0"
                  >
                    {t("videoShowcase.open")} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          }

          if (info.type === "video") {
            return (
              <div
                key={`${vid.url}-${idx}`}
                className="rounded-2xl overflow-hidden border border-brand-100 bg-brand-50/20 flex flex-col"
              >
                <div className="relative aspect-video bg-black">
                  <video
                    src={info.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-3 flex items-center justify-between gap-2 bg-white">
                  <p className="font-semibold text-xs sm:text-sm text-ink truncate">{videoLabel}</p>
                  <a
                    href={info.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1 shrink-0"
                  >
                    {t("videoShowcase.watch")} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          }

          return (
            <a
              key={`${vid.url}-${idx}`}
              href={info.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-brand-100 bg-brand-50/30 hover:bg-brand-50/70 hover:border-brand-300 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                  <PlayCircle className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-xs sm:text-sm text-ink truncate">{videoLabel}</p>
                  <p className="text-[11px] text-muted truncate mt-0.5">{info.url}</p>
                </div>
              </div>
              <span className="text-xs font-bold text-brand-700 shrink-0 inline-flex items-center gap-1">
                {t("videoShowcase.watch")} <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
