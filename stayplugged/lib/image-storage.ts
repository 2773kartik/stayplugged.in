import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { putBlob } from "./azure-blob";

const CONTAINER = "images";

const localOnly = () => process.env.IMAGE_STORAGE === "local";

export function imagesConfigured() {
  return localOnly() || Boolean(process.env.AZURE_STORAGE_CONNECTION_STRING && process.env.IMAGES_URL);
}

/**
 * Saves an image and returns its public address. The only place that stores images, so the provider can be swapped here.
 * IMAGE_STORAGE=local saves into `public/uploads` instead. It is for local development.
 */
export async function storeImage(name: string, bytes: Uint8Array<ArrayBuffer>, type: string) {
  if (localOnly()) {
    const folder = path.join(process.cwd(), "public", "uploads");
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, name), bytes);
    return `/uploads/${name}`;
  }
  const { AZURE_STORAGE_CONNECTION_STRING: connection, IMAGES_URL: site } = process.env;
  if (!connection || !site) throw new Error("No image storage is configured.");
  const file = `/${CONTAINER}/${name}`;
  await putBlob(connection, file, bytes, type);
  return new URL(file, site).href;
}
