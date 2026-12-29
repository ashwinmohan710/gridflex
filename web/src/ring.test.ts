import assert from "node:assert/strict";
import { test } from "node:test";
import { dollars, hourName, priceColour, slice } from "./ring.ts";

test("money reads with its sign", () => {
  assert.equal(dollars(12345.6), "$12,346");
  assert.equal(dollars(-900), "-$900");
  assert.equal(dollars(-0.2), "$0");
});

test("hours are named by when they start", () => {
  assert.equal(hourName(0), "12 am");
  assert.equal(hourName(12), "12 pm");
  assert.equal(hourName(23), "11 pm");
});

test("negative prices get their own colour and slices are closed paths", () => {
  assert.equal(priceColour(-1, [-1, 20]), "#3a66d6");
  assert.equal(priceColour(10, [10, 10]), "rgb(43,150,132)");
  assert.match(slice(0, 100, 150), /^M.*Z$/);
});
