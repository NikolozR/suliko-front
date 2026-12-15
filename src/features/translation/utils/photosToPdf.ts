import { drawnSize, pageFor, placeOnPage, turned } from "./photoPages";

export interface PhotoPage {
  file: File;
  /** A quarter turn clockwise for each 90. */
  rotation: 0 | 90 | 180 | 270;
}

/** The photo upright as its camera meant it (EXIF), so a phone photo is not on its side. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Some browsers refuse the option: an <img> applies EXIF on its own.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** One photo as a JPEG at most MAX_PHOTO_EDGE long, turned as asked, on white (a PNG may be see-through). */
async function toJpeg(page: PhotoPage): Promise<{ bytes: ArrayBuffer; width: number; height: number }> {
  const picture = await decode(page.file);
  const natural = { width: picture.width, height: picture.height };
  const size = drawnSize(natural.width, natural.height);
  const out = turned(size.width, size.height, page.rotation);

  const canvas = document.createElement("canvas");
  canvas.width = out.width;
  canvas.height = out.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, out.width, out.height);
  context.translate(out.width / 2, out.height / 2);
  context.rotate((page.rotation * Math.PI) / 180);
  context.drawImage(picture, -size.width / 2, -size.height / 2, size.width, size.height);
  if ("close" in picture) picture.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("encode");
  return { bytes: await blob.arrayBuffer(), width: out.width, height: out.height };
}

/**
 * Photos made into one PDF, a page each, in the order given. Done in the browser: the rest of the
 * way (page count, translation, Same design) sees one ordinary PDF, so nothing else changes.
 */
export async function photosToPdf(pages: PhotoPage[], name: string): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  // One at a time: twenty 12-megapixel photos decoded at once would not fit in a phone's memory.
  for (const page of pages) {
    const jpeg = await toJpeg(page);
    const image = await pdf.embedJpg(jpeg.bytes);
    const size = pageFor(jpeg.width, jpeg.height);
    const sheet = pdf.addPage([size.width, size.height]);
    sheet.drawImage(image, placeOnPage(jpeg, size));
  }
  const bytes = await pdf.save();
  return new File([bytes as BlobPart], name, { type: "application/pdf" });
}
