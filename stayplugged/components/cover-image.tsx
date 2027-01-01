/** The cover at the top of an article, with its credit. */
export function CoverImage({ image }: { image: { url: string; alt: string | null; credit: string | null; width: number; height: number } }) {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized before upload */}
      <img src={image.url} alt={image.alt ?? ""} width={image.width} height={image.height} className="h-auto w-full rounded-xl" />
      {image.credit && <figcaption className="mt-2 text-sm break-words text-foreground/60">{image.credit}</figcaption>}
    </figure>
  );
}
