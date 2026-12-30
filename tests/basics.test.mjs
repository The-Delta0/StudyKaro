import test from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "../lib/safe-next.js";
import { cleanSettings, decodeSettings, encodeSettings, DEFAULTS } from "../lib/settings.js";
import { matchSyllabus } from "../lib/textbook.js";
import { branch, canMove, choices, pathOf } from "../lib/my-tree.js";

test("redirects stay on this site", () => {
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "/\t/evil.com", "", null]) assert.equal(safeNext(bad), "/");
  assert.equal(safeNext("/c/abc?tab=test"), "/c/abc?tab=test");
});
test("appearance settings ignore unknown values", () => {
  assert.deepEqual(cleanSettings({ font: "<script>", size: "xl" }), { ...DEFAULTS, size: "xl" });
  const look = { ...DEFAULTS, theme: "contrast", font: "readable" };
  assert.deepEqual(decodeSettings(encodeSettings(look)), look);
});
test("textbook chapters are matched to the syllabus", () => {
  const syllabus = ["Chapter 1 – Matter in Our Surroundings", "Chapter 5 – The Fundamental Unit of Life"];
  assert.equal(matchSyllabus("1. Matter in our surroundings", syllabus), syllabus[0]);
  assert.equal(matchSyllabus("Gravitation", syllabus), null);
  assert.equal(matchSyllabus("Chapter 1", syllabus), null);
});
test("my files folders move safely", () => {
  const f = [["a", null], ["b", "a"], ["c", "b"], ["d", null], ["e", "d"], ["g", "e"]].map(([id, parent_id]) => ({ id, name: id, parent_id }));
  assert.deepEqual(branch(f, "a"), ["a", "b", "c"]);
  assert.equal(canMove(f, "a", "c"), false); // into itself
  assert.equal(canMove(f, "a", "a"), false);
  assert.equal(canMove(f, "a", "g"), false); // too deep
  assert.equal(canMove(f, "a", "e"), true);
  assert.equal(canMove(f, "c", null), true);
  assert.deepEqual(pathOf(f, "c").map((x) => x.id), ["a", "b", "c"]);
  assert.equal(choices(f)[2].path, "a / b / c");
});
