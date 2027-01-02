// What each formatting button does to the article text. Pure, so `npm test` covers it without a browser.

export type Format = "bold" | "italic" | "heading" | "subheading" | "list" | "numbered" | "quote" | "link";

/** Replace `from`..`to` with `text`, then select `start`..`end`. */
export type Edit = { from: number; to: number; text: string; start: number; end: number };

/** The change for a button press, or null when there is nothing to format. */
export function format(text: string, start: number, end: number, kind: Format): Edit | null {
  if (kind === "link") return link(text, start, end);
  if (kind !== "bold" && kind !== "italic") return block(text, start, end, kind);
  return start === end ? emphasisAtCursor(text, start, kind) : emphasis(text, start, end, kind);
}

/** Adds an image on its own line after the selection. The credit is stored as the Markdown title. */
export function insertImage(text: string, at: number, image: { url: string; alt: string; credit: string }): Edit {
  const plain = (value: string) => value.replace(/\s+/g, " ").trim();
  const alt = plain(image.alt).replace(/[\\[\]]/g, "\\$&");
  const credit = plain(image.credit).replace(/[\\"]/g, "\\$&");
  const markdown = `![${alt}](${image.url}${credit && ` "${credit}"`})`;

  const before = text.slice(0, at);
  const after = text.slice(at);
  const above = !before.trim() || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const below = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const added = above + markdown + below;
  return { from: at, to: at, text: added, start: at + added.length, end: at + added.length };
}

const PREFIX = /^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s?)*/;

/** Start of the first line touched and end of the last. A selection ending just after a line break stops before it. */
function lineRange(text: string, start: number, end: number) {
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const to = text.indexOf("\n", last);
  return { from: text.lastIndexOf("\n", start - 1) + 1, to: to === -1 ? text.length : to };
}

////////////////////////////////////////////////////////////
// Bold and italic
////////////////////////////////////////////////////////////

type Mark = "bold" | "italic";
type Char = { value: string; at: number; bold: boolean; italic: boolean; fixed: boolean };

/** Reads a line into characters that each know whether they are bold or italic. Stray asterisks stay as text. */
function readLine(line: string, offset: number): Char[] {
  const prefix = line.match(PREFIX)![0].length;
  const literal = new Set<number>();

  for (;;) {
    const chars: Char[] = [];
    const open: Record<Mark, number | null> = { bold: null, italic: null };
    const push = (from: number, to: number, fixed = false) => {
      for (let i = from; i < to; i++) {
        chars.push({ value: line[i], at: offset + i, bold: open.bold !== null, italic: open.italic !== null, fixed });
      }
    };
    push(0, prefix, true);

    // Escaped characters and `code` are kept whole, so asterisks inside them are not markers.
    for (const token of line.slice(prefix).matchAll(/\\.|`[^`]*`|\*+|[^\\`*]+|[\\`]/g)) {
      const at = prefix + token.index;
      const after = at + token[0].length;
      const size = token[0].length;
      const marks: Mark[] = size === 1 ? ["italic"] : size === 2 ? ["bold"] : ["bold", "italic"];
      const closes = marks.every((mark) => open[mark] !== null);
      const fits = closes ? /\S/.test(line[at - 1] ?? "") : /\S/.test(line[after] ?? "");
      if (token[0][0] !== "*" || size > 3 || literal.has(at) || !fits) {
        push(at, after);
        continue;
      }
      for (const mark of marks) open[mark] = open[mark] === null ? at : null;
    }

    const unclosed = open.bold ?? open.italic;
    if (unclosed === null) return chars;
    literal.add(unclosed);
  }
}

/** Writes characters back as Markdown, and says where the selected ones ended up. */
function writeLine(chars: Char[], isSelected: (char: Char) => boolean) {
  // Markdown ignores markers next to a space, so spaces at either end of a marked run are left out of it.
  for (const mark of ["bold", "italic"] as const) {
    for (const order of [chars, chars.toReversed()]) {
      let inside = false;
      for (const char of order) {
        if (!char[mark]) inside = false;
        else if (inside || /\S/.test(char.value)) inside = true;
        else char[mark] = false;
      }
    }
  }

  const sign = { bold: "**", italic: "*" };
  const stack: Mark[] = [];
  let out = "";
  let first: number | null = null;
  let last = 0;
  const lasts = (mark: Mark, from: number) => {
    const length = chars.slice(from).findIndex((char) => !char[mark]);
    return length === -1 ? chars.length : length;
  };
  for (const [index, char] of chars.entries()) {
    while (stack.some((mark) => !char[mark])) out += sign[stack.pop()!];
    if (/\S/.test(char.value)) {
      // Markers have to nest, so when both start here the one that goes on longer is opened first.
      const opening = (["bold", "italic"] as const).filter((mark) => char[mark] && !stack.includes(mark));
      opening.sort((a, b) => lasts(b, index) - lasts(a, index));
      for (const mark of opening) {
        stack.push(mark);
        out += sign[mark];
      }
    }
    if (isSelected(char)) first ??= out.length;
    out += char.value;
    if (isSelected(char)) last = out.length;
  }
  while (stack.length > 0) out += sign[stack.pop()!];
  return { out, first, last };
}

function emphasis(text: string, start: number, end: number, mark: Mark): Edit | null {
  const { from, to } = lineRange(text, start, end);
  let offset = from;
  const lines = text.slice(from, to).split("\n").map((line) => {
    const chars = readLine(line, offset);
    offset += line.length + 1;
    return chars;
  });

  const isSelected = (char: Char) => char.at >= start && char.at < end && !char.fixed;
  const chosen = lines.flat().filter((char) => isSelected(char) && /\S/.test(char.value));
  if (chosen.length === 0) return null;

  const on = !chosen.every((char) => char[mark]);
  for (const char of lines.flat()) if (isSelected(char)) char[mark] = on;

  let out = "";
  let newStart: number | null = null;
  let newEnd = 0;
  for (const [index, chars] of lines.entries()) {
    if (index > 0) out += "\n";
    const line = writeLine(chars, isSelected);
    if (line.first !== null) {
      newStart ??= from + out.length + line.first;
      newEnd = from + out.length + line.last;
    }
    out += line.out;
  }
  return { from, to, text: out, start: newStart!, end: newEnd };
}

/** With nothing selected: start bold or italic, step out of it, or undo an empty pair. */
function emphasisAtCursor(text: string, at: number, mark: Mark): Edit {
  const size = mark === "bold" ? 2 : 1;
  const before = text.slice(0, at).match(/\**$/)![0].length;
  const after = text.slice(at).match(/^\**/)![0].length;
  const has = (count: number) => (mark === "bold" ? count === 2 || count === 3 : count === 1 || count === 3);

  if (has(before) && before === after) {
    return { from: at - size, to: at + size, text: "", start: at - size, end: at - size };
  }
  const endsHere = has(after) && /[^\s*]/.test(text[at - 1] ?? "") && !/\w/.test(text[at + after] ?? "");
  if (endsHere) return { from: at, to: at, text: "", start: at + size, end: at + size };
  return { from: at, to: at, text: "*".repeat(size * 2), start: at + size, end: at + size };
}

////////////////////////////////////////////////////////////
// Headings, lists and quotes
////////////////////////////////////////////////////////////

type Block = "heading" | "subheading" | "list" | "numbered" | "quote";

const BLOCKS: Record<Block, { test: RegExp; prefix: (n: number) => string }> = {
  heading: { test: /^\s*##\s/, prefix: () => "## " },
  subheading: { test: /^\s*###\s/, prefix: () => "### " },
  list: { test: /^\s*[-*+]\s/, prefix: () => "- " },
  numbered: { test: /^\s*\d+[.)]\s/, prefix: (n) => `${n}. ` },
  quote: { test: /^\s*>/, prefix: () => "> " },
};
const BLOCK_PREFIX = /^(\s*)(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/;

function block(text: string, start: number, end: number, kind: Block): Edit {
  const { from, to } = lineRange(text, start, end);
  const { test, prefix } = BLOCKS[kind];
  const lines = text.slice(from, to).split("\n");
  const filled = lines.filter((line) => line.trim());
  const remove = filled.length > 0 && filled.every((line) => test.test(line));

  const previous = from > 0 ? text.slice(text.lastIndexOf("\n", from - 2) + 1, from - 1) : "";
  const nextEnd = text.indexOf("\n", to + 1);
  const next = to < text.length ? text.slice(to + 1, nextEnd === -1 ? undefined : nextEnd) : "";
  // Without a blank line between them, Markdown would join this to the text above or below.
  const apart = (line: string) => line.trim() !== "" && (remove || !test.test(line));
  const above = apart(previous) ? "\n" : "";
  const below = apart(next) ? "\n" : "";

  let number = kind === "numbered" && !above ? Number.parseInt(previous, 10) || 0 : 0;
  const changed = lines.map((line) => {
    if (!line.trim() && filled.length > 0) return line;
    const plain = line.replace(BLOCK_PREFIX, "$1");
    if (remove) return plain;
    const indent = plain.match(/^\s*/)![0];
    return indent + prefix(++number) + plain.slice(indent.length);
  });

  const out = changed.join("\n");
  const first = from + above.length;
  if (start !== end) return { from, to, text: above + out + below, start: first, end: first + out.length };
  const cursor = Math.max(first, first + out.length - (to - start));
  return { from, to, text: above + out + below, start: cursor, end: cursor };
}

////////////////////////////////////////////////////////////
// Links
////////////////////////////////////////////////////////////

function link(text: string, start: number, end: number): Edit {
  const raw = text.slice(start, end);
  const chosen = raw.trim();
  const from = start + (chosen ? raw.indexOf(chosen) : 0);
  const to = chosen ? from + chosen.length : end;
  const isAddress = /^https?:\/\/\S+$/.test(chosen);
  const label = isAddress || !chosen ? "link text" : chosen;
  const address = isAddress ? chosen : "https://";

  // Select whichever half still has to be filled in.
  const labelAt = from + 1;
  const addressAt = labelAt + label.length + 2;
  const [selectAt, length] = label === "link text" ? [labelAt, label.length] : [addressAt, address.length];
  return { from, to, text: `[${label}](${address})`, start: selectAt, end: selectAt + length };
}
