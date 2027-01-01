"use client";

import { ImagePlus } from "lucide-react";

import { secondaryButtonClass } from "@/components/form-styles";
import { ImagePicker, ImageText, type PickedImage } from "@/components/image-picker";

export type Cover = { coverImageId: string; coverUrl: string; coverAlt: string; coverCredit: string };

export const NO_COVER: Cover = { coverImageId: "", coverUrl: "", coverAlt: "", coverCredit: "" };

/** The cover image, its description and its credit. Saved with the rest of the article. */
export function CoverField({ cover, canUpload, onChange }: { cover: Cover; canUpload: boolean; onChange: (cover: Partial<Cover>) => void }) {
  if (!cover.coverImageId && !canUpload) return null;

  const pick = ({ id, url }: PickedImage) => onChange({ ...NO_COVER, coverImageId: id, coverUrl: url });

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Cover image</legend>
      {cover.coverImageId ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized before upload */}
            <img src={cover.coverUrl} alt="Current cover" className="aspect-video w-full rounded-lg bg-foreground/5 object-cover" />
            <div className="mt-3 flex flex-wrap gap-3">
              {canUpload && <ImagePicker cover onPicked={pick} className={secondaryButtonClass}>Replace</ImagePicker>}
              <button type="button" onClick={() => onChange(NO_COVER)} className={secondaryButtonClass}>Remove</button>
            </div>
          </div>
          <div className="space-y-4">
            <ImageText label="Description" hint="For people who cannot see it." value={cover.coverAlt} onChange={(coverAlt) => onChange({ coverAlt })} maxLength={300} />
            <ImageText label="Credit (optional)" hint="Such as “Photo: NASA”." value={cover.coverCredit} onChange={(coverCredit) => onChange({ coverCredit })} maxLength={200} />
          </div>
        </div>
      ) : (
        <ImagePicker
          cover
          onPicked={pick}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-foreground/30 px-4 py-8 text-sm text-foreground/70 outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <ImagePlus aria-hidden="true" className="h-5 w-5" />
          Add a cover image
        </ImagePicker>
      )}
    </fieldset>
  );
}
