// Progress-photo rules, shared by the website and the mobile app.

export const PHOTO_BUCKET = "progress-photos";
/** Matches the bucket's file_size_limit. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** What both apps know about a picked file before uploading it. */
export type PickedFile = {
  name: string;
  /** MIME type, e.g. "image/jpeg". Empty when unknown. */
  type: string;
  /** Size in bytes, if known. */
  size?: number;
};

/**
 * Checks a picked file before uploading. Returns a polite message when it
 * can't be used, or null when it's fine. The bucket enforces the same rules.
 */
export function photoProblem(file: PickedFile): string | null {
  if (file.type && !file.type.startsWith("image/")) {
    return `Sorry, “${file.name}” isn't a photo. Please pick an image (JPG, PNG, WebP or HEIC).`;
  }
  if (file.size !== undefined && file.size > MAX_PHOTO_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Sorry, that photo is ${mb} MB. Please pick one under 5 MB.`;
  }
  return null;
}

/** A safe file extension for a picked file ("jpg" if it has none). */
export function photoExtension(file: PickedFile): string {
  const fromName = file.name.includes(".")
    ? file.name.split(".").pop()!
    : file.type.split("/")[1] ?? "";
  const ext = fromName.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext === "jpeg" ? "jpg" : ext || "jpg";
}

/** The storage path of a progress photo, from its public link. */
export function photoPathFromUrl(url: string): string | null {
  const marker = `/object/public/${PHOTO_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}
