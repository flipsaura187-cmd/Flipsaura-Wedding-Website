import api from "@/api/axios";
import axios from "axios";

const MAX_RASTER_DIMENSION = 1920;
const TARGET_COMPRESSED_BYTES = 1.2 * 1024 * 1024; // ~1.2 MB max after client-side optimization
const MAX_SAFE_DATA_URL_BYTES = 2 * 1024 * 1024; // Never silently embed >2MB base64 strings into form JSON

function readFileAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(blob);
  });
}

function isCompressibleRasterImage(file) {
  const type = String(file?.type || "").toLowerCase();
  if (!type.startsWith("image/")) return false;
  // Preserve animations & vector markup untouched
  return type === "image/jpeg" || type === "image/jpg" || type === "image/png" || type === "image/webp";
}

function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Automatically resizes (<=1920px) and compresses large camera/HD photos on the client
 * before upload so Cloudinary & backend endpoints never hit payload size limits.
 */
async function optimizeImageFile(file) {
  if (typeof window === "undefined" || typeof document === "undefined") return file;
  if (!isCompressibleRasterImage(file)) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const width = img.naturalWidth || img.width || 0;
    const height = img.naturalHeight || img.height || 0;
    if (!width || !height) return file;

    const needsResize = width > MAX_RASTER_DIMENSION || height > MAX_RASTER_DIMENSION;
    const needsCompress = file.size > TARGET_COMPRESSED_BYTES;
    if (!needsResize && !needsCompress) {
      return file;
    }

    const scale = needsResize
      ? Math.min(MAX_RASTER_DIMENSION / width, MAX_RASTER_DIMENSION / height)
      : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Keep alpha support for PNG/WebP via webp, otherwise use high-efficiency JPEG
    const lowerType = String(file.type || "").toLowerCase();
    const outType = lowerType === "image/png" || lowerType === "image/webp" ? "image/webp" : "image/jpeg";
    const ext = outType === "image/webp" ? "webp" : "jpg";

    let bestBlob = null;
    for (const q of [0.85, 0.72, 0.58]) {
      const candidate = await canvasToBlob(canvas, outType, q);
      if (candidate) {
        bestBlob = candidate;
        if (candidate.size <= TARGET_COMPRESSED_BYTES) break;
      }
    }

    if (!bestBlob || bestBlob.size >= file.size) {
      return file;
    }

    const baseName = String(file.name || "photo").replace(/\.[^.]+$/, "");
    return new File([bestBlob], `${baseName}.${ext}`, {
      type: outType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Uploads a file (image or PDF document) to Cloudinary via signed upload,
 * with fallback to server-side direct upload endpoint.
 */
export async function uploadFile(file, folder = "flipsaura/documents") {
  if (!file) throw new Error("No file provided");

  const preparedFile = await optimizeImageFile(file);
  const dataUrl = await readFileAsDataUrl(preparedFile);

  // Attempt 1: Signed direct-to-Cloudinary upload
  let signedError = null;
  try {
    const { data: sigData } = await api.post("/api/upload", { folder: folder || "flipsaura/items" });
    if (sigData?.ok && sigData?.data) {
      const { signature, timestamp, apiKey, cloudName } = sigData.data;
      if (signature && timestamp && apiKey && cloudName) {
        const cloudForm = new FormData();
        cloudForm.append("file", preparedFile);
        cloudForm.append("api_key", apiKey);
        cloudForm.append("timestamp", timestamp);
        cloudForm.append("signature", signature);
        cloudForm.append("folder", folder || "flipsaura/items");

        const isPdfOrVideo =
          preparedFile.type === "application/pdf" ||
          (preparedFile.type && preparedFile.type.startsWith("video/")) ||
          (preparedFile.name && /\.(pdf|mp4|mov|webm|m4v|avi)$/i.test(preparedFile.name));
        const resourceType = isPdfOrVideo ? "auto" : "image";

        const { data: uploadData } = await axios.post(
          `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
          cloudForm
        );

        if (uploadData?.secure_url || uploadData?.url) {
          return uploadData.secure_url || uploadData.url;
        }
      }
    }
  } catch (err) {
    signedError = err;
    console.warn("Signed upload failed, falling back to direct upload:", err.message);
  }

  // Attempt 2: Server-side direct upload endpoint (only if payload fits safely under Express 10MB JSON cap)
  let directError = null;
  if (dataUrl.length <= 7 * 1024 * 1024) {
    try {
      const { data: directData } = await api.post("/api/upload/direct", {
        dataUrl,
        folder: folder || "flipsaura/documents",
      });
      if (directData?.ok && directData?.data?.url) {
        const returnedUrl = directData.data.url;
        if (!returnedUrl.startsWith("data:") || returnedUrl.length <= MAX_SAFE_DATA_URL_BYTES) {
          return returnedUrl;
        }
      }
    } catch (err) {
      directError = err;
      console.warn("Direct server upload failed:", err.message);
    }
  }

  // Small local-dev fallback only when Cloudinary upload isn't active and size is small
  if (!signedError && !directError && dataUrl.length <= MAX_SAFE_DATA_URL_BYTES) {
    return dataUrl;
  }

  throw new Error(
    "Photo upload failed or file is too large. Please try a smaller photo (JPG/PNG) or check your internet connection."
  );
}
