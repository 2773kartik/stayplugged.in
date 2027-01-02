// Turns an issue into an email. Pure, so `npm test` covers it without a database.
// Mail apps ignore stylesheets and modern layout, so every style is inline and the frame is a table.
// Its layout is fixed, because an image that is blocked would otherwise push a phone's screen wider.
import { Fragment, isValidElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";

export type IssueStory = {
  title: string;
  slug: string;
  summary: string;
  contentMd: string;
  format: "SUMMARY" | "FULL";
  section: string;
  cover: { url: string; alt: string; credit: string | null } | null;
};

export type Issue = { subject: string; previewText: string | null; introMd: string; stories: IssueStory[] };

type Options = { siteUrl: string; unsubscribeUrl: string; /** Shown at the top of a test email. */ notice?: string };

const WIDTH = 552; // 600 wide, less the padding.
const LINK = "color:#c2410c;text-decoration:underline";
const SMALL = "margin:0;font-size:13px;line-height:20px;color:#6b6b6b";

const STYLES: Record<string, string> = {
  p: "margin:0 0 16px",
  h1: "margin:24px 0 8px;font-size:20px;line-height:28px",
  h2: "margin:24px 0 8px;font-size:20px;line-height:28px",
  h3: "margin:20px 0 8px;font-size:17px;line-height:26px",
  ul: "margin:0 0 16px;padding-left:24px",
  ol: "margin:0 0 16px;padding-left:24px",
  li: "margin:0 0 6px",
  blockquote: "margin:0 0 16px;padding-left:16px;border-left:3px solid #e5e5e5;color:#555555",
  a: LINK,
  pre: "margin:0 0 16px;padding:12px;background:#f5f5f5;white-space:pre-wrap;font-size:14px",
  hr: "margin:24px 0;border:0;border-top:1px solid #e5e5e5",
  img: "display:block;max-width:100%;height:auto;border:0",
};

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ESCAPES[char]);

type Props = { children?: ReactNode; href?: string; src?: string; alt?: string; title?: string; start?: number };

/** Links in an email have no page to be relative to. Returns "" for anything but web and mail links. */
function absolute(url: string | undefined, base: string) {
  if (!url) return "";
  try {
    const { href, protocol } = new URL(url, base);
    return ["http:", "https:", "mailto:"].includes(protocol) ? href : "";
  } catch {
    return "";
  }
}

const tag = (name: string, attributes: string, children: string) =>
  `<${name}${attributes}${STYLES[name] ? ` style="${STYLES[name]}"` : ""}>${children}</${name}>`;

function image(src: string, alt: string, width: number, caption?: string | null) {
  const picture = `<img src="${escape(src)}" alt="${escape(alt)}" width="${width}" style="${STYLES.img}">`;
  return caption ? `${picture}<span style="display:block;padding-top:6px;${SMALL}">${escape(caption)}</span>` : picture;
}

function toHtml(node: ReactNode, base: string): string {
  if (Array.isArray(node)) return node.map((child) => toHtml(child, base)).join("");
  if (typeof node === "string" || typeof node === "number") return escape(String(node));
  if (!isValidElement<Props>(node)) return "";

  const { type, props } = node;
  const children = toHtml(props.children, base);
  if (type === Fragment) return children;
  if (type === "img") {
    const src = absolute(props.src, base);
    // Uploaded images carry their size in their name. Small ones should not be stretched.
    const width = Number(src.match(/-(\d+)x\d+\.(?:jpg|png)$/)?.[1] ?? WIDTH);
    return src ? image(src, props.alt ?? "", Math.min(width, WIDTH), props.title) : escape(props.alt ?? "");
  }
  if (type === "a") {
    const href = absolute(props.href, base);
    return href ? tag("a", ` href="${escape(href)}"`, children) : children;
  }
  if (type === "br" || type === "hr") return `<${type}${type === "hr" ? ` style="${STYLES.hr}"` : ""}>`;
  if (type === "ol" && props.start) return tag("ol", ` start="${Number(props.start)}"`, children);
  return typeof type === "string" ? tag(type, "", children) : children;
}

const indent = (text: string, first: string, rest: string) => first + text.trim().replace(/\n(?=.)/g, `\n${rest}`);

/** The same content for mail apps that show plain text. */
function toText(node: ReactNode, base: string): string {
  if (Array.isArray(node)) return node.map((child) => toText(child, base)).join("");
  // A line break inside a paragraph is only a space.
  if (typeof node === "string" || typeof node === "number") return String(node).replace(/\n/g, " ");
  if (!isValidElement<Props>(node)) return "";

  const { type, props } = node;
  // The line breaks Markdown leaves between blocks.
  const blocks = () => [props.children].flat().filter((child) => child !== "\n");
  const inner = () => toText(blocks(), base);
  switch (type) {
    case "br":
      return "\n";
    case "hr":
      return "* * *\n\n";
    case "img":
      return [`[Image: ${props.alt || "no description"}]`, props.title].filter(Boolean).join(" ");
    case "a": {
      const href = absolute(props.href, base);
      const label = inner();
      return !href || href === label || href === `mailto:${label}` ? label : `${label} (${href})`;
    }
    case "pre": {
      const code = [props.children].flat().find((child) => isValidElement<Props>(child));
      return `${isValidElement<Props>(code) ? String(code.props.children).trimEnd() : inner()}\n\n`;
    }
    case "blockquote":
      return `${indent(inner(), "> ", "> ")}\n\n`;
    case "ul":
    case "ol": {
      const items = blocks().map((item, index) => {
        const marker = type === "ol" ? `${(props.start ?? 1) + index}. ` : "- ";
        return indent(toText(item, base), marker, " ".repeat(marker.length));
      });
      // The leading line break separates a nested list from its parent's text.
      return `\n${items.join("\n")}\n\n`;
    }
    case "p":
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return `${inner()}\n\n`;
    default:
      return inner();
  }
}

function markdown(source: string, base: string) {
  const tree = ReactMarkdown({ children: source });
  return { html: toHtml(tree, base), text: toText(tree, base).replace(/\n{3,}/g, "\n\n").trim() };
}

function renderStory(story: IssueStory, siteUrl: string) {
  const url = `${siteUrl}/articles/${story.slug}`;
  const full = story.format === "FULL";
  const body = full
    ? markdown(story.contentMd, url)
    : { html: `<p style="${STYLES.p}">${escape(story.summary)}</p>`, text: story.summary };
  const more = full ? "Read on the website" : "Read more";
  const cover = story.cover && {
    src: absolute(story.cover.url, siteUrl),
    alt: story.cover.alt,
    credit: story.cover.credit,
  };

  return {
    html: [
      `<p style="margin:0 0 8px;font-size:12px;line-height:18px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#c2410c">${escape(story.section)}</p>`,
      `<h2 style="margin:0 0 12px;font-size:24px;line-height:31px"><a href="${escape(url)}" style="color:#171717;text-decoration:none">${escape(story.title)}</a></h2>`,
      cover?.src ? `<div style="margin:0 0 16px">${image(cover.src, cover.alt, WIDTH, cover.credit)}</div>` : "",
      body.html,
      `<p style="margin:0"><a href="${escape(url)}" style="${LINK}">${more}</a></p>`,
    ].join(""),
    text: [story.section.toUpperCase(), story.title, "", body.text, "", `${more}: ${url}`].join("\n"),
  };
}

/** The complete email. `size` is the HTML in bytes, which is what Gmail limits. */
export function renderIssue(issue: Issue, { siteUrl, unsubscribeUrl, notice }: Options) {
  const intro = markdown(issue.introMd, siteUrl);
  const stories = issue.stories.map((story) => renderStory(story, siteUrl));
  const unsubscribe = `<a href="${escape(unsubscribeUrl)}" style="color:#6b6b6b;text-decoration:underline">Unsubscribe</a>`;
  const row = (content: string, border = true) =>
    `<tr><td colspan="2" style="padding:24px;${border ? "border-top:1px solid #e5e5e5;" : ""}font-size:16px;line-height:26px">${content}</td></tr>`;
  // The blank characters keep the inbox from showing the start of the email after a short preview line.
  const preview = issue.previewText
    ? `<div style="display:none;max-height:0;overflow:hidden">${escape(issue.previewText)}${"&#8199;&#847; ".repeat(80)}</div>`
    : "";
  const reason = "You get this because you signed up for the StayPlugged newsletter.";

  const html = [
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(issue.subject)}</title></head>`,
    `<body style="margin:0;padding:0;background:#f5f5f5">${preview}`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f5f5f5"><tr><td align="center">`,
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;table-layout:fixed;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#171717;text-align:left;word-break:break-word">`,
    notice ? `<tr><td colspan="2" style="padding:12px 24px;background:#fff7ed;font-size:14px;line-height:20px">${escape(notice)}</td></tr>` : "",
    // Also at the top, where it stays visible if Gmail cuts a long email.
    `<tr><td style="padding:20px 24px;font-size:20px;font-weight:bold"><a href="${escape(siteUrl)}" style="color:#171717;text-decoration:none">StayPlugged</a></td>`,
    `<td align="right" style="padding:20px 24px;font-size:13px">${unsubscribe}</td></tr>`,
    intro.html ? row(intro.html, false) : "",
    ...stories.map(({ html: story }) => row(story)),
    row(`<p style="${SMALL}">${reason} ${unsubscribe}</p>`),
    "</table></td></tr></table></body></html>",
  ].join("");

  const text = [
    notice,
    `StayPlugged\nUnsubscribe: ${unsubscribeUrl}`,
    intro.text,
    ...stories.map((story) => story.text),
    `${reason}\nUnsubscribe: ${unsubscribeUrl}`,
  ].filter(Boolean).join("\n\n----------\n\n");

  return { html, text, size: new TextEncoder().encode(html).length };
}
