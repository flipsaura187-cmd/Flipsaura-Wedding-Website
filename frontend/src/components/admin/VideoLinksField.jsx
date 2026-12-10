import { useState } from "react";
import { uploadFile } from "@/lib/uploadHelper";

const ACCENT_THEMES = {
  brand: {
    box: "bg-brand-50/40 border-brand-200",
    banner: "bg-brand-50 border-brand-100 text-brand-900",
    input: "border-brand-200 focus:ring-brand-500",
    btn: "bg-brand-600 hover:bg-brand-700 text-white",
    uploadBtn: "file:bg-brand-600 hover:file:bg-brand-700",
    badge: "bg-rose-50 text-rose-600",
    card: "border-brand-100 bg-white",
    linkHover: "hover:text-brand-600",
  },
  emerald: {
    box: "bg-emerald-50/40 border-emerald-200",
    banner: "bg-emerald-50/70 border-emerald-200 text-emerald-950",
    input: "border-line focus:ring-emerald-500",
    btn: "bg-emerald-600 hover:bg-emerald-700 text-white",
    uploadBtn: "file:bg-emerald-600 hover:file:bg-emerald-700",
    badge: "bg-emerald-50 text-emerald-700",
    card: "border-emerald-100 bg-white",
    linkHover: "hover:text-emerald-600",
  },
  rose: {
    box: "bg-rose-50/30 border-rose-200",
    banner: "bg-rose-50 border-rose-200 text-rose-950",
    input: "border-line focus:ring-rose-500",
    btn: "bg-rose-600 hover:bg-rose-700 text-white",
    uploadBtn: "file:bg-rose-600 hover:file:bg-rose-700",
    badge: "bg-rose-50 text-rose-600",
    card: "border-rose-100 bg-white",
    linkHover: "hover:text-rose-600",
  },
  orange: {
    box: "bg-orange-50/40 border-orange-200",
    banner: "bg-orange-50 border-orange-200 text-orange-950",
    input: "border-line focus:ring-orange-500",
    btn: "bg-orange-600 hover:bg-orange-700 text-white",
    uploadBtn: "file:bg-orange-600 hover:file:bg-orange-700",
    badge: "bg-orange-50 text-orange-600",
    card: "border-orange-100 bg-white",
    linkHover: "hover:text-orange-600",
  },
};

/**
 * Reusable vendor/admin video section supporting both video file uploads
 * and pasted YouTube / Instagram Reel / Vimeo / MP4 URLs.
 */
export default function VideoLinksField({
  videos = [],
  onChange,
  uploadFolder = "flipsaura/videos",
  accent = "brand",
  heading = "Showcase Videos & Reels",
  subtitle = "Upload a video clip or paste a YouTube, Instagram Reel, Vimeo, Drive, or MP4 link.",
  titlePlaceholder = "e.g. Event Highlight Video",
  defaultVideoTitle = "Showcase Video",
  emptyText = "No videos added yet. Upload a clip or paste a video link above.",
}) {
  const theme = ACCENT_THEMES[accent] || ACCENT_THEMES.brand;
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [localError, setLocalError] = useState("");

  const safeVideos = Array.isArray(videos) ? videos : [];

  const handleAddUrl = () => {
    const trimmedUrl = videoUrl.trim();
    if (!trimmedUrl) {
      setLocalError("Please paste a valid video URL or upload a video file.");
      return;
    }
    setLocalError("");
    const next = [
      ...safeVideos,
      {
        title: videoTitle.trim() || `${defaultVideoTitle} ${safeVideos.length + 1}`,
        url: trimmedUrl,
      },
    ];
    onChange(next);
    setVideoTitle("");
    setVideoUrl("");
  };

  const handleVideoFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setLocalError("");
    setUploading(true);
    try {
      const added = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus(`Uploading video ${i + 1} of ${files.length}...`);
        const uploadedUrl = await uploadFile(file, uploadFolder);
        if (uploadedUrl) {
          const cleanName = file.name ? file.name.replace(/\.[^/.]+$/, "") : "";
          added.push({
            title: videoTitle.trim() || cleanName || `${defaultVideoTitle} ${safeVideos.length + added.length + 1}`,
            url: uploadedUrl,
          });
        }
      }
      if (added.length > 0) {
        onChange([...safeVideos, ...added]);
        setVideoTitle("");
      }
    } catch (err) {
      console.error("Video upload failed:", err);
      setLocalError("Video upload failed. You can paste a YouTube, Drive, or MP4 URL instead.");
    } finally {
      setUploading(false);
      setUploadStatus("");
      e.target.value = "";
    }
  };

  const handleRemove = (idx) => {
    onChange(safeVideos.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <div className={`p-3 rounded-xl border text-xs ${theme.banner}`}>
        <span className="font-bold">🎥 {heading}:</span> {subtitle}
      </div>

      <div className={`p-4 rounded-2xl border space-y-3 ${theme.box}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="font-bold text-xs uppercase tracking-wider text-ink">
            + Add Video ({safeVideos.length})
          </h4>
          {uploading && (
            <span className="text-xs font-semibold text-ink animate-pulse">{uploadStatus}</span>
          )}
        </div>

        {localError && (
          <p className="text-xs text-rose-600 font-semibold">{localError}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-ink mb-1">Video Title</label>
            <input
              type="text"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder={titlePlaceholder}
              className={`w-full px-3 py-1.5 rounded-lg border text-xs bg-white focus:outline-none focus:ring-2 ${theme.input}`}
            />
          </div>
          <div className="sm:col-span-8">
            <label className="block text-xs font-semibold text-ink mb-1">
              Paste Video URL (YouTube, Reel, Vimeo, MP4)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddUrl();
                  }
                }}
                placeholder="https://youtube.com/watch?v=... or MP4 link"
                className={`flex-1 px-3 py-1.5 rounded-lg border text-xs bg-white focus:outline-none focus:ring-2 ${theme.input}`}
              />
              <button
                type="button"
                onClick={handleAddUrl}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 shadow-2xs ${theme.btn}`}
              >
                + Add Video
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-black/5 flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs font-semibold text-ink shrink-0">Or Upload Video Clip:</label>
          <input
            type="file"
            multiple
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={handleVideoFileUpload}
            disabled={uploading}
            className={`block w-full text-xs text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:text-white cursor-pointer ${theme.uploadBtn}`}
          />
        </div>
      </div>

      {safeVideos.length === 0 ? (
        <div className="py-6 border border-dashed border-line rounded-xl text-center text-muted text-xs bg-white/50">
          {emptyText}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {safeVideos.map((vid, idx) => (
            <div
              key={`${vid?.url || "vid"}-${idx}`}
              className={`p-3 rounded-xl border shadow-2xs flex items-center justify-between gap-2.5 ${theme.card}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs ${theme.badge}`}
                >
                  ▶
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-xs text-ink truncate">
                    {vid?.title || `${defaultVideoTitle} ${idx + 1}`}
                  </p>
                  <a
                    href={vid?.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`text-[10px] text-muted truncate block ${theme.linkHover}`}
                  >
                    {vid?.url}
                  </a>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                title="Remove video"
                className="text-muted hover:text-rose-600 font-bold text-xs p-1.5 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
