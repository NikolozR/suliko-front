/**
 * The page arithmetic of photos made into one PDF: A4, turned to match each photo, the photo
 * as large as the page allows. Kept apart from the drawing so it can be tested without a browser.
 */

/** A4 in PDF points. */
export const A4 = { width: 595.28, height: 841.89 } as const;

/** The longest side a photo keeps: about 270 dpi across an A4 page, plenty to read and to OCR. */
export const MAX_PHOTO_EDGE = 2200;

/** More photos than this are not one document anyone brings to a translator. */
export const MAX_PHOTOS = 50;

export const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png"] as const;

export const isPhotoName = (name: string): boolean =>
  (PHOTO_EXTENSIONS as readonly string[]).includes(name.split(".").pop()?.toLowerCase() ?? "");

export const isPhoto = (file: File): boolean =>
  file.type === "image/jpeg" || file.type === "image/png" || isPhotoName(file.name);

/** The page for a photo of this size: portrait for tall photos, landscape for wide ones. */
export function pageFor(width: number, height: number): { width: number; height: number } {
  return width > height ? { width: A4.height, height: A4.width } : { width: A4.width, height: A4.height };
}

/** Where the photo goes on its page: as large as fits, centred. */
export function placeOnPage(
  photo: { width: number; height: number },
  page: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const scale = Math.min(page.width / photo.width, page.height / photo.height);
  const width = photo.width * scale;
  const height = photo.height * scale;
  return { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height };
}

/** The size a photo is drawn at: its longest side at most MAX_PHOTO_EDGE, never enlarged. */
export function drawnSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Width and height after turning by a quarter turn or three. */
export function turned(width: number, height: number, rotation: number): { width: number; height: number } {
  return rotation % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** "passport.jpg" and 3 more photos make "passport (4 photos).pdf". */
export function bundleName(firstName: string, count: number): string {
  const base = firstName.replace(/\.[^.]+$/, "").trim() || "photos";
  return `${base} (${count} photos).pdf`;
}

/** An item moved from one place in the list to another; the rest keep their order. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
