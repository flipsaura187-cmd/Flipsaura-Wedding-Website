/**
 * Cloudinary delivery URL optimizer for the browser.
 * Injects transformation parameters (e.g. "f_auto,q_auto,w_600") only for
 * res.cloudinary.com URLs or bare Cloudinary public IDs; all other URLs are
 * returned completely unchanged.
 */
export function cldUrl(publicIdOrUrl, transformations = "f_auto,q_auto") {
  if (!publicIdOrUrl || typeof publicIdOrUrl !== "string") return "";
  const input = publicIdOrUrl.trim();
  if (!input) return "";

  if (input.startsWith("http://") || input.startsWith("https://")) {
    try {
      const parsed = new URL(input);
      if (parsed.hostname.toLowerCase() !== "res.cloudinary.com") {
        return input;
      }

      const marker = "/image/upload/";
      const idx = parsed.pathname.indexOf(marker);
      if (idx === -1) return input;

      const afterUpload = parsed.pathname.slice(idx + marker.length);
      const firstSegment = afterUpload.split("/")[0] || "";
      // Avoid double-injecting if transformations already exist
      if (/(^|,)(f_|q_|w_|h_|c_)/.test(firstSegment)) {
        return input;
      }

      const cleanTransform = String(transformations || "f_auto,q_auto").replace(/^\/+|\/+$/g, "");
      if (!cleanTransform) return input;

      parsed.pathname =
        parsed.pathname.slice(0, idx + marker.length) +
        cleanTransform +
        "/" +
        afterUpload;
      return parsed.toString();
    } catch {
      return input;
    }
  }

  // Leave local paths, data URLs, and blob URLs untouched
  if (input.startsWith("/") || input.startsWith("data:") || input.startsWith("blob:")) {
    return input;
  }

  const cloudName =
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_CLOUDINARY_CLOUD_NAME) || "";
  if (!cloudName) return input;

  const cleanTransform = String(transformations || "f_auto,q_auto").replace(/^\/+|\/+$/g, "");
  return `https://res.cloudinary.com/${cloudName}/image/upload/${cleanTransform}/${input.replace(/^\/+/, "")}`;
}
