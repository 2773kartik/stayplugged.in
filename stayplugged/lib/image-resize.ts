// Runs in the browser. Redrawing an image also drops hidden details, such as where a photo was taken.
import { cropArea, type Crop } from "./crop";

const MAX_WIDTH = 1600;
const SMALL_WIDTH = 800;
const MAX_HEIGHT = 2400;
const BIG_PNG = 1_000_000;

type Area = { left: number; top: number; width: number; height: number };

function draw(image: HTMLImageElement, area: Area, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize images.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, area.left, area.top, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

function encode(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png") {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not prepare the image."))), type, 0.82);
  });
}

/** JPEG has no transparency, so see-through parts become white rather than black. */
function onWhite({ canvas, context }: ReturnType<typeof draw>) {
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The cropped cover, and a smaller copy for story cards. Never enlarged. */
export async function prepareCover(image: HTMLImageElement, crop: Crop) {
  const area = cropArea({ width: image.naturalWidth, height: image.naturalHeight }, crop);
  const at = (width: number) => encode(onWhite(draw(image, area, Math.min(1, width / area.width))), "image/jpeg");
  return { file: await at(MAX_WIDTH), small: await at(SMALL_WIDTH) };
}

/** An image for the article text. PNG is kept for screenshots and anything see-through, when it is worth its size. */
export async function prepareInline(image: HTMLImageElement, type: string) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const drawn = draw(image, { left: 0, top: 0, width, height }, Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height));
  if (type !== "image/jpeg") {
    const { data } = drawn.context.getImageData(0, 0, drawn.canvas.width, drawn.canvas.height);
    const seeThrough = data.some((value, index) => index % 4 === 3 && value < 255);
    if (seeThrough || type === "image/png") {
      const png = await encode(drawn.canvas, "image/png");
      if (seeThrough || png.size <= BIG_PNG) return { file: png };
    }
  }
  return { file: await encode(onWhite(drawn), "image/jpeg") };
}
