import "server-only";
import sharp from "sharp";
import { MAX_IMAGE_BYTES } from "./options";
import { validateImageFile } from "./validation";

export async function normalizeWardrobeImage(file: File): Promise<Buffer> {
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const image = sharp(bytes, { limitInputPixels: 25_000_000, failOn: "error" });
    const metadata = await image.metadata();
    const expected = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (metadata.format !== expected || (metadata.pages ?? 1) > 1) throw new Error("invalid-image");
    // Re-encoding validates pixels and strips EXIF (including GPS) and other metadata.
    const output = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
    if (output.length > MAX_IMAGE_BYTES) throw new Error("image-too-large");
    return output;
  } catch {
    throw new Error("사진을 읽지 못했어요. 손상되지 않은 JPG, PNG, WebP 사진을 다시 선택해 주세요. 움직이는 사진과 2,500만 화소를 넘는 사진은 지원하지 않아요.");
  }
}
