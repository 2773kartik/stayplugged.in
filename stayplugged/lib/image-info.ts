export type ImageInfo = { type: "image/jpeg" | "image/png"; width: number; height: number };

/** Reads the real type and size from a file's own bytes, or null if it is not a JPEG or PNG. Names and headers can lie. */
export function readImageInfo(bytes: Uint8Array): ImageInfo | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452) {
      return sized("image/png", view.getUint32(16), view.getUint32(20));
    }
    if (view.getUint16(0) !== 0xffd8) return null;
    for (let at = 2; ; ) {
      if (view.getUint8(at) !== 0xff) return null;
      const marker = view.getUint8(at + 1);
      // The frame header holds the size. C4, C8 and CC are in the same range but are not frames.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return sized("image/jpeg", view.getUint16(at + 7), view.getUint16(at + 5));
      }
      if (marker === 0xda) return null;
      at += marker === 0xff ? 1 : 2 + view.getUint16(at + 2);
    }
  } catch {
    return null; // Ran past the end of the file.
  }
}

function sized(type: ImageInfo["type"], width: number, height: number) {
  return width > 0 && height > 0 ? { type, width, height } : null;
}
