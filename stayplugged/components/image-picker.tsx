"use client";

import { useEffect, useRef, useState } from "react";

import { cropArea, MAX_ZOOM, moveCrop, zoomCrop, type Crop } from "@/lib/crop";
import { prepareCover, prepareInline } from "@/lib/image-resize";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "./form-styles";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 50_000_000;
const SHARP_WIDTH = 1000;

export type PickedImage = { id: string; url: string; alt: string; credit: string };
type Source = { image: HTMLImageElement; type: string };

async function load(file: File): Promise<Source> {
  if (!TYPES.includes(file.type)) throw new Error("Use a JPEG, PNG or WebP image.");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("This image is too large. Use one under 50 MB.");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(image.src);
    throw new Error("This image could not be opened. Try saving it as a JPEG first.");
  }
  return { image, type: file.type };
}

/**
 * Chooses, prepares and uploads one image. A cover is cropped to 16:9; an inline image keeps its shape and asks for
 * its description here. Renders the button that opens it, which takes the same props as a `button`.
 */
export function ImagePicker({
  cover = false,
  onPicked,
  ...button
}: {
  cover?: boolean;
  onPicked: (image: PickedImage) => void;
} & React.ComponentProps<"button">) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source>();
  const [error, setError] = useState<string>();

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // So the same file can be chosen again.
    if (!file) return;
    setError(undefined);
    try {
      setSource(await load(file));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  function close() {
    if (source) URL.revokeObjectURL(source.image.src);
    setSource(undefined);
  }

  return (
    <>
      <button {...button} type="button" onClick={() => input.current?.click()} />
      <input
        ref={input}
        type="file"
        accept={TYPES.join()}
        onChange={choose}
        aria-label={cover ? "Cover image file" : "Image file"}
        className="hidden"
      />
      {error && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">{error}</p>}
      {source && (
        <ImageDialog
          source={source}
          cover={cover}
          onClose={close}
          onPicked={(image) => {
            close();
            onPicked(image);
          }}
        />
      )}
    </>
  );
}

function ImageDialog({
  source,
  cover,
  onClose,
  onPicked,
}: {
  source: Source;
  cover: boolean;
  onClose: () => void;
  onPicked: (image: PickedImage) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0.5, y: 0.5 });
  const [alt, setAlt] = useState("");
  const [credit, setCredit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => dialog.current?.showModal(), []);

  const { image, type } = source;
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  const blurry = cover && cropArea(size, crop).width < SHARP_WIDTH;

  async function upload() {
    if (busy) return;
    if (!cover && !alt.trim()) {
      setError("Describe the image first.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const body = new FormData();
      const files = cover ? await prepareCover(image, crop) : await prepareInline(image, type);
      for (const [name, file] of Object.entries(files)) body.set(name, file);
      const response = await fetch("/admin/images", { method: "POST", body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.url) throw new Error(result.error);
      // While it is open, the page behind it cannot take focus, so the editor could not insert anything.
      dialog.current?.close();
      onPicked({ id: result.id, url: result.url, alt: alt.trim(), credit: credit.trim() });
    } catch (problem) {
      const message = problem instanceof TypeError ? "" : (problem as Error).message;
      setError(message || "The image could not be uploaded. Check your connection and try again.");
      setBusy(false);
    }
  }

  // This sits inside the article form, where Enter would otherwise save the article.
  const onEnter = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    upload();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={cover ? "Cover image" : "Insert image"}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-xl border border-foreground/15 bg-background p-5 text-foreground backdrop:bg-black/60"
    >
      <h2 className="text-lg font-semibold">{cover ? "Cover image" : "Insert image"}</h2>
      {cover ? (
        <Cropper image={image} crop={crop} onChange={setCrop} />
      ) : (
        <div className="mt-4 space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
          <img src={image.src} alt="" className="mx-auto max-h-72 max-w-full rounded-lg" />
          <ImageText label="Description" hint="Read out to people who cannot see the image." value={alt} onChange={setAlt} onKeyDown={onEnter} maxLength={300} />
          <ImageText label="Credit (optional)" hint="Shown under the image, such as “Photo: NASA”." value={credit} onChange={setCredit} onKeyDown={onEnter} maxLength={200} />
        </div>
      )}
      {blurry && <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">This may look blurry. Zoom out or use a larger image.</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={upload} disabled={busy} className={primaryButtonClass}>
          {busy ? "Uploading..." : cover ? "Use as cover" : "Insert"}
        </button>
        <button type="button" onClick={onClose} disabled={busy} className={secondaryButtonClass}>Cancel</button>
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>
      </div>
    </dialog>
  );
}

export function ImageText({
  label,
  hint,
  onChange,
  ...input
}: { label: string; hint: string; onChange: (value: string) => void } & Omit<React.ComponentProps<"input">, "onChange">) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <span className="ml-2 text-foreground/60">{hint}</span>
      <input {...input} onChange={(event) => onChange(event.target.value)} className={`mt-2 ${inputClass}`} />
    </label>
  );
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [0.05, 0],
  ArrowRight: [-0.05, 0],
  ArrowUp: [0, 0.05],
  ArrowDown: [0, -0.05],
};

function Cropper({ image, crop, onChange }: { image: HTMLImageElement; crop: Crop; onChange: (crop: Crop) => void }) {
  const last = useRef<{ x: number; y: number }>(null);
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  const area = cropArea(size, crop);

  return (
    <div className="mt-4">
      <div
        role="group"
        tabIndex={0}
        aria-label="Cover position. Use the arrow keys to move the picture."
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!last.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          onChange(moveCrop(size, crop, (event.clientX - last.current.x) / box.width, (event.clientY - last.current.y) / box.height));
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => { last.current = null; }}
        onPointerCancel={() => { last.current = null; }}
        onKeyDown={(event) => {
          const by = ARROWS[event.key];
          if (!by) return;
          event.preventDefault();
          onChange(moveCrop(size, crop, ...by));
        }}
        className="relative aspect-video cursor-grab touch-none overflow-hidden rounded-lg bg-foreground/5 outline-none select-none focus-visible:ring-2 focus-visible:ring-orange-500 active:cursor-grabbing"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
        <img
          src={image.src}
          alt=""
          draggable={false}
          className="absolute max-w-none"
          style={{
            width: `${(size.width / area.width) * 100}%`,
            left: `${(-area.left / area.width) * 100}%`,
            top: `${(-area.top / area.height) * 100}%`,
          }}
        />
      </div>
      <label className="mt-4 flex items-center gap-3 text-sm">
        <span className="font-medium">Zoom</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.05}
          value={crop.zoom}
          onChange={(event) => onChange(zoomCrop(size, crop, Number(event.target.value)))}
          className="flex-1 accent-orange-500"
        />
      </label>
      <p className="mt-2 text-sm text-foreground/60">Drag the picture to choose what shows.</p>
    </div>
  );
}
