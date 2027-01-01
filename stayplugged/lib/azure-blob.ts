import { createHmac } from "node:crypto";

/** Splits the connection string shown under Access keys on an Azure storage account. */
export function parseStorageConnection(value: string) {
  const part = (name: string) => value.match(new RegExp(`(?:^|;)\\s*${name}=([^;]+)`, "i"))?.[1].trim();
  const account = part("AccountName");
  const key = part("AccountKey");
  if (!account || !key) throw new Error("AZURE_STORAGE_CONNECTION_STRING is not a valid connection string.");
  const endpoint = part("BlobEndpoint") ?? `https://${account}.blob.${part("EndpointSuffix") ?? "core.windows.net"}`;
  return { account, key, endpoint };
}

/**
 * Saves one file to Azure Blob Storage. A single signed request, so the Azure SDK is not needed:
 * https://learn.microsoft.com/rest/api/storageservices/authorize-with-shared-key
 */
export async function putBlob(connectionString: string, path: string, body: Uint8Array<ArrayBuffer>, type: string) {
  const { account, key, endpoint } = parseStorageConnection(connectionString);
  const url = new URL(path, endpoint);
  // Azure signs these in alphabetical order.
  const azureHeaders = {
    "x-ms-blob-cache-control": "public, max-age=31536000, immutable", // Names are never reused.
    "x-ms-blob-type": "BlockBlob",
    "x-ms-date": new Date().toUTCString(),
    "x-ms-version": "2023-11-03",
  };
  const toSign = [
    "PUT", "", "", String(body.byteLength), "", type, "", "", "", "", "", "",
    ...Object.entries(azureHeaders).map(([name, value]) => `${name}:${value}`),
    `/${account}${url.pathname}`,
  ].join("\n");
  const signature = createHmac("sha256", Buffer.from(key, "base64")).update(toSign).digest("base64");

  const response = await fetch(url, {
    method: "PUT",
    headers: { ...azureHeaders, "Content-Type": type, Authorization: `SharedKey ${account}:${signature}` },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 201) return;
  // The full answer can repeat the signed text, so only the error code is kept.
  throw new Error(`Azure refused the image (${response.status} ${response.headers.get("x-ms-error-code") ?? "no code"})`);
}
