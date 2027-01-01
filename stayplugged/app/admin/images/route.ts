import { randomUUID } from "node:crypto";

import { prisma } from "@stayplugged/database";
import { readImageInfo } from "@/lib/image-info";
import { imagesConfigured, storeImage } from "@/lib/image-storage";
import { takeAttempt } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";

const MAX_BYTES = 5_000_000;
const MAX_SIDE = 4000;
const UPLOADS_PER_HOUR = 100;

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function readUpload(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size > MAX_BYTES) return null;
  const bytes = new Uint8Array(await value.arrayBuffer());
  const info = readImageInfo(bytes);
  return info && Math.max(info.width, info.height) <= MAX_SIDE ? { ...info, bytes } : null;
}

/** Stores one image. A route rather than a server action, because actions only accept 1 MB. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "You are signed out. Sign in from another tab, then try again.");
  if (!imagesConfigured()) return fail(503, "Image uploads are not set up yet.");
  if (Number(request.headers.get("content-length") ?? Infinity) > 2 * MAX_BYTES) return fail(413, "This image is too large.");

  const form = await request.formData().catch(() => null);
  const image = await readUpload(form?.get("file") ?? null);
  const hasSmall = form?.has("small") ?? false;
  const small = hasSmall ? await readUpload(form!.get("small")) : null;
  if (!image || (hasSmall && !small)) return fail(400, "Use a JPEG or PNG image up to 5 MB.");

  const allowed = await takeAttempt([{ key: `image:${user.id}`, max: UPLOADS_PER_HOUR, windowMs: 60 * 60 * 1000 }]);
  if (!allowed) return fail(429, "You have uploaded a lot of images. Try again in an hour.");

  // The size is in the name so pages can leave the right space before the image loads.
  const extension = image.type === "image/png" ? "png" : "jpg";
  const name = `${randomUUID()}-${image.width}x${image.height}`;
  const storageKey = `${name}.${extension}`;
  try {
    const [url, smallUrl] = await Promise.all([
      storeImage(storageKey, image.bytes, image.type),
      small && storeImage(`${name}-small.${small.type === "image/png" ? "png" : "jpg"}`, small.bytes, small.type),
    ]);
    const { id } = await prisma.image.create({
      data: {
        storageKey, url, smallUrl,
        width: image.width, height: image.height, size: image.bytes.byteLength,
        uploadedById: user.id,
      },
      select: { id: true },
    });
    return Response.json({ id, url });
  } catch (error) {
    console.error("Could not store an image", error);
    return fail(502, "The image could not be saved. Please try again.");
  }
}
