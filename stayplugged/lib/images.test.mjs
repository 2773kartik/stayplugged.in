import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";

import { parseStorageConnection, putBlob } from "./azure-blob.ts";
import { cropArea, moveCrop, zoomCrop } from "./crop.ts";
import { readImageInfo } from "./image-info.ts";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000050000000308060000", "hex");
// APP0 segment, then a progressive frame header (C2) for 640x480.
const JPEG = Buffer.from("ffd8ffe0000400" + "00" + "ffc2001108" + "01e0" + "0280" + "03", "hex");

test("type and size come from the file itself", () => {
  assert.deepEqual(readImageInfo(PNG), { type: "image/png", width: 5, height: 3 });
  assert.deepEqual(readImageInfo(JPEG), { type: "image/jpeg", width: 640, height: 480 });
});

test("anything else is refused", () => {
  for (const bad of ["", "ffd8", "ffd8ffe0ffff", "<svg onload=alert(1)>", "GIF89a", "<html>"]) {
    assert.equal(readImageInfo(Buffer.from(bad, bad.startsWith("ffd8") ? "hex" : "utf8")), null, bad);
  }
  assert.equal(readImageInfo(PNG.subarray(0, 18)), null);
});

test("the crop is always 16:9 and inside the image", () => {
  for (const image of [{ width: 4000, height: 3000 }, { width: 900, height: 1600 }, { width: 1600, height: 900 }]) {
    for (const crop of [{ zoom: 1, x: 0.5, y: 0.5 }, { zoom: 3, x: 1, y: 1 }, { zoom: 4, x: 0, y: 0.3 }]) {
      const area = cropArea(image, crop);
      assert.ok(Math.abs(area.width / area.height - 16 / 9) < 1e-9);
      assert.ok(area.left >= 0 && area.top >= 0);
      assert.ok(area.left + area.width <= image.width + 1e-6 && area.top + area.height <= image.height + 1e-6);
    }
  }
});

test("dragging follows the pointer and stops at the edge", () => {
  const image = { width: 3200, height: 1800 };
  const start = { zoom: 2, x: 0.5, y: 0.5 };
  const moved = cropArea(image, moveCrop(image, start, 0.25, 0));
  assert.equal(cropArea(image, start).left - moved.left, 0.25 * moved.width);
  assert.equal(moveCrop(image, start, 9, -9).x, 0);
  assert.equal(moveCrop(image, start, 9, -9).y, 1);
  assert.deepEqual(moveCrop(image, { zoom: 1, x: 0.5, y: 0.5 }, 1, 1), { zoom: 1, x: 0.5, y: 0.5 });
});

test("zooming keeps the middle in place", () => {
  const image = { width: 4000, height: 3000 };
  const start = { zoom: 2, x: 0.3, y: 0.6 };
  const middle = (crop) => { const a = cropArea(image, crop); return [a.left + a.width / 2, a.top + a.height / 2].map(Math.round); };
  assert.deepEqual(middle(zoomCrop(image, start, 3)), middle(start));
});

test("storage connection strings are split, and bad ones refused without repeating them", () => {
  assert.deepEqual(parseStorageConnection("DefaultEndpointsProtocol=https;AccountName=acc;AccountKey=abc==;EndpointSuffix=core.windows.net"), {
    account: "acc", key: "abc==", endpoint: "https://acc.blob.core.windows.net",
  });
  assert.throws(() => parseStorageConnection("AccountKey=secret"), (error) => !error.message.includes("secret"));
});

test("an image is stored with a signature that covers it, and refusals are reported", async () => {
  const key = Buffer.from("test-only-key").toString("base64");
  let received, status = 201;
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received = { request, body: Buffer.concat(chunks) };
    response.writeHead(status, { "x-ms-error-code": "AuthenticationFailed" }).end("signed text");
  }).listen(0, "localhost");
  await once(server, "listening");
  const connection = `AccountName=acc;AccountKey=${key};BlobEndpoint=http://localhost:${server.address().port}`;

  await putBlob(connection, "/images/a.png", new Uint8Array(PNG), "image/png");
  const { headers, url, method } = received.request;
  const own = Object.keys(headers).filter((name) => name.startsWith("x-ms-")).sort().map((name) => `${name}:${headers[name]}\n`).join("");
  const signed = `${method}\n\n\n${headers["content-length"]}\n\n${headers["content-type"]}\n\n\n\n\n\n\n${own}/acc${url}`;
  const signature = createHmac("sha256", Buffer.from(key, "base64")).update(signed).digest("base64");
  assert.equal(headers.authorization, `SharedKey acc:${signature}`);
  assert.deepEqual(received.body, PNG);

  status = 403;
  await assert.rejects(
    putBlob(connection, "/images/a.png", new Uint8Array(PNG), "image/png"),
    (error) => /403 AuthenticationFailed/.test(error.message) && !error.message.includes("signed text"),
  );
  server.close();
});
