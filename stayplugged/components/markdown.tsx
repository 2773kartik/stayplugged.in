import ReactMarkdown, { type Components } from "react-markdown";

/** Uploaded images carry their size in their name, so the page can leave the right space before they load. */
function sizeOf(src: unknown) {
  const match = typeof src === "string" && src.match(/-(\d+)x(\d+)\.(?:jpg|png)$/);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : {};
}

const components: Components = {
  // Spans, because Markdown puts images inside paragraphs, which cannot hold a <figure>.
  img: ({ src, alt, title }) => (
    <span className="my-8 block">
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized before upload */}
      <img src={src} alt={alt ?? ""} {...sizeOf(src)} loading="lazy" />
      {title && <span className="mt-2 block text-sm leading-5 text-foreground/60">{title}</span>}
    </span>
  ),
};

/** Renders article Markdown. Raw HTML is shown as text, never rendered, so articles cannot inject scripts. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="article-body">
      <ReactMarkdown components={components}>{children}</ReactMarkdown>
    </div>
  );
}
