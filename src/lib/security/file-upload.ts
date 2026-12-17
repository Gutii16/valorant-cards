import crypto from "node:crypto";
import { ValidationError } from "@/lib/http/errors";

export const MAX_UPLOAD_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export const ALLOWED_IMAGE_MIMES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

const MIME_TO_EXT: Record<AllowedImageMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Inspects leading binary magic bytes to detect true image format regardless of
 * client-supplied file extension or Content-Type header (blocks SVG/HTML polyglots).
 */
export function detectImageMimeFromMagicBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateImageUploadBuffer(params: {
  bytes: Uint8Array;
  declaredMime?: string | null;
  folder: "cards" | "packs" | "events";
}): {
  detectedMime: AllowedImageMime;
  extension: string;
  storagePath: string;
  sizeBytes: number;
} {
  if (params.bytes.byteLength === 0) {
    throw new ValidationError("El archivo de imagen está vacío.");
  }

  if (params.bytes.byteLength > MAX_UPLOAD_IMAGE_BYTES) {
    throw new ValidationError("La imagen supera el tamaño máximo permitido de 4 MB.");
  }

  const detectedMime = detectImageMimeFromMagicBytes(params.bytes);
  if (!detectedMime) {
    throw new ValidationError(
      "Formato de archivo no permitido. Solo se aceptan imágenes reales PNG, JPEG o WebP.",
    );
  }

  if (
    params.declaredMime &&
    !ALLOWED_IMAGE_MIMES.includes(params.declaredMime as AllowedImageMime)
  ) {
    throw new ValidationError("Tipo MIME no permitido. Usa PNG, JPEG o WebP.");
  }

  const ext = MIME_TO_EXT[detectedMime];
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const storagePath = `${params.folder}/${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;

  return {
    detectedMime,
    extension: ext,
    storagePath,
    sizeBytes: params.bytes.byteLength,
  };
}
