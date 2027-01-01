import assert from "node:assert/strict";
import { test } from "node:test";

import { format, insertImage } from "./markdown-edit.ts";

/** `⟦` and `⟧` mark the selection, `|` the cursor. Returns the result marked the same way. */
function press(kind, marked) {
  const cursor = marked.indexOf("|");
  const start = cursor >= 0 ? cursor : marked.indexOf("⟦");
  const end = cursor >= 0 ? cursor : marked.indexOf("⟧") - 1;
  const text = marked.replace(/[|⟦⟧]/g, "");
  const edit = format(text, start, end, kind);
  if (!edit) return null;
  const out = text.slice(0, edit.from) + edit.text + text.slice(edit.to);
  return edit.start === edit.end
    ? out.slice(0, edit.start) + "|" + out.slice(edit.start)
    : out.slice(0, edit.start) + "⟦" + out.slice(edit.start, edit.end) + "⟧" + out.slice(edit.end);
}
const cases = (kind, list) => { for (const [from, to] of list) assert.equal(press(kind, from), to, `${kind}: ${from}`); };

test("bold and italic switch on and off", () => {
  cases("bold", [
    ["a ⟦word⟧ here", "a **⟦word⟧** here"],
    ["a **⟦word⟧** here", "a ⟦word⟧ here"],
    ["a ⟦**word**⟧ here", "a ⟦word⟧ here"],
    ["a *⟦word⟧* here", "a ***⟦word⟧*** here"],
    ["a ***⟦word⟧*** here", "a *⟦word⟧* here"],
  ]);
  cases("italic", [
    ["a ⟦word⟧ here", "a *⟦word⟧* here"],
    ["a **⟦word⟧** here", "a ***⟦word⟧*** here"],
    ["a *⟦word⟧* here", "a ⟦word⟧ here"],
  ]);
});

test("spaces at the edge of a selection stay outside the markers", () => {
  assert.equal(press("bold", "a ⟦word ⟧here"), "a **⟦word⟧** here".replace("⟧** ", "** ⟧"));
  assert.equal(press("bold", "a⟦  ⟧b"), null);
});

test("overlapping selections never leave stray markers", () => {
  cases("bold", [
    ["⟦**one** and **two**⟧", "**⟦one and two⟧**"],
    ["**⟦one⟧ two**", "⟦one⟧ **two**"],
    ["**one** ⟦two⟧", "**one** **⟦two⟧**"],
    ["⟦one *two* three⟧", "**⟦one *two* three⟧**"],
    ["*⟦one⟧ two*", "***⟦one⟧** two*"],
    ["*one ⟦two* three⟧", "*one **⟦two*** **three⟧**"],
  ]);
});

test("each line is marked separately and list markers are left alone", () => {
  assert.equal(press("bold", "⟦- one\n- two\n\n## three⟧"), "- **⟦one**\n- **two**\n\n## **three⟧**");
  assert.equal(press("bold", "⟦* one⟧"), "* **⟦one⟧**");
});

test("asterisks that are not markers are kept", () => {
  cases("bold", [
    ["5 * 3 is ⟦fifteen⟧", "5 * 3 is **⟦fifteen⟧**"],
    ["a *stray and ⟦word⟧", "a *stray and **⟦word⟧**"],
    ["`a*b*c` ⟦word⟧", "`a*b*c` **⟦word⟧**"],
    ["\\*not\\* ⟦word⟧", "\\*not\\* **⟦word⟧**"],
  ]);
});

test("with no selection, bold and italic start, end and cancel", () => {
  cases("bold", [["a |", "a **|**"], ["a **|**", "a |"], ["a **word|**", "a **word**|"], ["a |**word**", "a **|****word**"]]);
  cases("italic", [["|", "*|*"], ["*|*", "|"], ["*word|*", "*word*|"]]);
});

test("headings, lists and quotes switch on, off and between each other", () => {
  cases("heading", [["Ti|tle", "## Ti|tle"], ["## Ti|tle", "Ti|tle"], ["### Ti|tle", "## Ti|tle"], ["|", "## |"]]);
  cases("subheading", [["## Ti|tle", "### Ti|tle"]]);
  cases("list", [["⟦one\ntwo⟧", "⟦- one\n- two⟧"], ["⟦- one\n- two⟧", "⟦one\ntwo⟧"], ["⟦1. one\n2. two⟧", "⟦- one\n- two⟧"]]);
  cases("numbered", [["⟦one\n\ntwo\n⟧end", "⟦1. one\n\n2. two⟧\n\nend"], ["1. one\ntw|o", "1. one\n2. tw|o"]]);
  cases("quote", [["sa|id", "> sa|id"], ["> sa|id", "sa|id"]]);
});

test("a blank line is added where Markdown would otherwise join lines", () => {
  cases("list", [
    ["before\non|e\nafter", "before\n\n- on|e\n\nafter"],
    ["- one\ntw|o\n- three", "- one\n- tw|o\n- three"],
    ["- one\n- tw|o\n- three", "- one\n\ntw|o\n\n- three"],
  ]);
});

test("links select the part still to fill in", () => {
  cases("link", [
    ["see ⟦this ⟧now", "see [this](⟦https://⟧) now"],
    ["see ⟦https://example.com⟧", "see [⟦link text⟧](https://example.com)"],
    ["see |", "see [⟦link text⟧](https://)"],
  ]);
});

test("images go on their own line, and their text cannot break the Markdown", () => {
  const image = { url: "https://x.test/a.jpg", alt: "A [red] kite", credit: 'Photo: "Asha"' };
  const insert = (text, at, extra) => { const edit = insertImage(text, at, { ...image, ...extra }); return text.slice(0, edit.from) + edit.text + text.slice(edit.to); };
  const full = '![A \\[red\\] kite](https://x.test/a.jpg "Photo: \\"Asha\\"")';
  assert.equal(insert("", 0), full + "\n\n");
  assert.equal(insert("one two", 3), `one\n\n${full}\n\n two`);
  assert.equal(insert("one\n\ntwo", 3), `one\n\n${full}\n\ntwo`);
  assert.equal(insert("", 0, { alt: "a\n\nb", credit: "" }), "![a b](https://x.test/a.jpg)\n\n");
});
