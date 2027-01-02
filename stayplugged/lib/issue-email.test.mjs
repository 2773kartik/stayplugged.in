import assert from "node:assert/strict";
import { test } from "node:test";

import { renderIssue } from "./issue-email.ts";

const site = "https://stayplugged.in";
const story = {
  title: "Rates & <Markets>",
  slug: "rates",
  summary: 'The "short" version',
  contentMd: "Some **bold** text.",
  format: "FULL",
  section: "Business",
  cover: null,
};
const render = (contentMd, extra = {}) =>
  renderIssue(
    { subject: "Hi", previewText: null, introMd: "", stories: [{ ...story, contentMd, ...extra }] },
    { siteUrl: site, unsubscribeUrl: `${site}/unsubscribe?token=a&b` },
  );

test("a full story has its text, a summary only its summary", () => {
  const full = render("Some **bold** text.");
  assert.match(full.html, /Some <strong>bold<\/strong> text\./);
  assert.ok(!full.html.includes("short"));
  const summary = render("Some **bold** text.", { format: "SUMMARY" });
  assert.match(summary.html, /The &quot;short&quot; version/);
  assert.match(summary.html, />Read more</);
  assert.ok(!summary.html.includes("bold</strong>") && !summary.text.includes("bold"));
});

test("nothing a writer types becomes HTML or a script", () => {
  const { html } = render(
    `<script>x</script> [a](javascript:alert(1)) [b](data:text/html,x) ![" onerror="x](https://a.in/b.png "<b>")`,
  );
  assert.ok(!/<script|<b>|href="(javascript|data)|" onerror="/i.test(html), html);
  assert.match(html, /Rates &amp; &lt;Markets&gt;/);
});

test("links and images become complete addresses", () => {
  const { html, text } = render("[home](/about) [part](#two) [mail](mailto:a@b.in)\n\n![Chart](/uploads/x-1600x900.png \"RBI\") ![Dot](/x-40x40.png)");
  for (const url of ["/about", "/articles/rates#two"]) assert.ok(html.includes(`href="${site}${url}"`), url);
  assert.ok(html.includes('href="mailto:a@b.in"'));
  assert.match(html, /src="https:\/\/stayplugged\.in\/uploads\/x-1600x900\.png" alt="Chart" width="552"/);
  assert.match(html, /alt="Dot" width="40"/);
  assert.match(html, />RBI<\/span>/);
  assert.match(text, /\[Image: Chart\] RBI/);
});

test("the unsubscribe link is at the top and the bottom of both versions", () => {
  const { html, text } = render("Body");
  assert.equal(html.split(`${site}/unsubscribe?token=a&amp;b`).length, 3);
  assert.ok(html.indexOf("/unsubscribe") < html.indexOf("Rates"));
  assert.equal(text.split(`${site}/unsubscribe?token=a&b`).length, 3);
});

test("plain text keeps lists, quotes, code and links readable", () => {
  const { text } = render("## Top\n\nOne\ntwo  \nthree\n\n- a\n- b\n  1. c\n  2. d\n\n> q1\n>\n> q2\n\n```\nx = 1\n  y\n```\n\n[site](https://a.in/) <https://b.in/>");
  const body = text.split("Rates & <Markets>\n\n")[1].split("\n\nRead on")[0];
  assert.equal(body, "Top\n\nOne two\nthree\n\n- a\n- b\n  1. c\n  2. d\n\n> q1\n\n> q2\n\nx = 1\n  y\n\nsite (https://a.in/) https://b.in/");
});

test("the size counts bytes, and long issues fit in Gmail", () => {
  const words = "market ".repeat(1000);
  const { html, size } = renderIssue(
    { subject: "Hi", previewText: "नमस्ते", introMd: "", stories: Array.from({ length: 5 }, () => ({ ...story, contentMd: words })) },
    { siteUrl: site, unsubscribeUrl: site },
  );
  assert.equal(size, Buffer.byteLength(html));
  assert.ok(size > 35_000 && size < 60_000, String(size));
});
