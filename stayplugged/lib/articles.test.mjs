import assert from "node:assert/strict";
import { test } from "node:test";

import { canEdit, canFeature, canMove, editableBy, isMove, missingForReview, visibleTo } from "./articles.ts";

const admin = { id: "admin", role: "ADMIN" };
const editor = { id: "editor", role: "EDITOR" };
const own = (status) => ({ authorId: "editor", status });
const other = (status) => ({ authorId: "someone", status });
const STATUSES = ["DRAFT", "REVIEW", "PUBLISHED"];

test("editors never publish, whatever the status and author", () => {
  for (const status of STATUSES) {
    assert.equal(canMove(editor, own(status), "publish"), false);
    assert.equal(canMove(editor, other(status), "publish"), false);
  }
});

test("admins publish only articles in review", () => {
  assert.deepEqual(STATUSES.map((status) => canMove(admin, other(status), "publish")), [false, true, false]);
});

test("editors submit and take back only their own articles", () => {
  assert.equal(canMove(editor, own("DRAFT"), "submit"), true);
  assert.equal(canMove(editor, own("REVIEW"), "return"), true);
  assert.equal(canMove(editor, other("DRAFT"), "submit"), false);
  assert.equal(canMove(editor, other("REVIEW"), "return"), false);
});

test("a published article can only be taken down, and only by an admin", () => {
  for (const move of ["submit", "return", "publish"]) {
    assert.equal(canMove(admin, own("PUBLISHED"), move), false);
  }
  assert.deepEqual(STATUSES.map((status) => canMove(admin, other(status), "takeDown")), [false, false, true]);
  for (const status of STATUSES) assert.equal(canMove(editor, own(status), "takeDown"), false);
});

test("editors edit only their own drafts; admins edit anything", () => {
  assert.deepEqual(STATUSES.map((status) => canEdit(editor, own(status))), [true, false, false]);
  for (const status of STATUSES) {
    assert.equal(canEdit(editor, other(status)), false);
    assert.equal(canEdit(admin, other(status)), true);
  }
});

test("database filters match the rules", () => {
  assert.deepEqual(visibleTo(editor), { authorId: "editor" });
  assert.deepEqual(editableBy(editor), { authorId: "editor", status: "DRAFT" });
  assert.deepEqual(visibleTo(admin), {});
  assert.deepEqual(editableBy(admin), {});
});

test("only admins feature articles, and only published ones", () => {
  assert.deepEqual(STATUSES.map((status) => canFeature(admin, other(status))), [false, false, true]);
  for (const status of STATUSES) assert.equal(canFeature(editor, own(status)), false);
});

test("only listed moves are accepted", () => {
  assert.equal(isMove("publish"), true);
  for (const value of ["unpublish", "toString", "__proto__", "", null, undefined, {}]) assert.equal(isMove(value), false);
});

test("review needs a summary and text", () => {
  assert.equal(missingForReview({ summary: "s", contentMd: "c", coverImage: null }), null);
  assert.equal(missingForReview({ summary: "s", contentMd: "c", coverImage: { alt: "A kite" } }), null);
  assert.ok(missingForReview({ summary: "s", contentMd: "c", coverImage: { alt: " " } }));
  assert.ok(missingForReview({ summary: " ", contentMd: "c" }));
  assert.ok(missingForReview({ summary: "s", contentMd: "\n" }));
});
