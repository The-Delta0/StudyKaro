import test from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "../lib/safe-next.js";
import { cleanSettings, decodeSettings, encodeSettings, DEFAULTS } from "../lib/settings.js";
import { matchSyllabus } from "../lib/textbook.js";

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
