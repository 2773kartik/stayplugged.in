// Crop maths for cover images. Pure, so `npm test` covers it without a browser.

export const COVER_RATIO = 16 / 9;
export const MAX_ZOOM = 4;

/** `x` and `y` go from 0 (left, top) to 1 (right, bottom). */
export type Crop = { zoom: number; x: number; y: number };
type Size = { width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The part of the image that is kept, in image pixels. */
export function cropArea(image: Size, crop: Crop) {
  const width = Math.min(image.width, image.height * COVER_RATIO) / crop.zoom;
  const height = width / COVER_RATIO;
  return { left: (image.width - width) * crop.x, top: (image.height - height) * crop.y, width, height };
}

/** Moves the picture by a distance given as a share of the frame's size, so dragging follows the pointer. */
export function moveCrop(image: Size, crop: Crop, byX: number, byY: number): Crop {
  const { width, height } = cropArea(image, crop);
  const spareX = image.width - width;
  const spareY = image.height - height;
  return {
    ...crop,
    x: spareX > 0.5 ? clamp(crop.x - (byX * width) / spareX, 0, 1) : crop.x,
    y: spareY > 0.5 ? clamp(crop.y - (byY * height) / spareY, 0, 1) : crop.y,
  };
}

/** Zooms around the middle of the frame. */
export function zoomCrop(image: Size, crop: Crop, zoom: number): Crop {
  const before = cropArea(image, crop);
  const next = { ...crop, zoom: clamp(zoom, 1, MAX_ZOOM) };
  const after = cropArea(image, next);
  const place = (middle: number, size: number, full: number) =>
    full - size > 0.5 ? clamp((middle - size / 2) / (full - size), 0, 1) : 0.5;
  return {
    ...next,
    x: place(before.left + before.width / 2, after.width, image.width),
    y: place(before.top + before.height / 2, after.height, image.height),
  };
}
