import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPlace, swipe } from "@/lib/swipe";

test("only a quick sideways drag changes the page", () => {
  assert.equal(swipe(-120, 10, 200), 1);
  assert.equal(swipe(120, -10, 200), -1);
  assert.equal(swipe(-120, 90, 200), 0, "mostly a scroll");
  assert.equal(swipe(-40, 0, 200), 0, "too short");
  assert.equal(swipe(-120, 0, 900), 0, "too slow");
});

test("swiping follows the menu and stops at its ends", () => {
  assert.equal(nextPlace("planner", 1), "wealth");
  assert.equal(nextPlace("wealth", -1), "planner");
  assert.equal(nextPlace("holdings", -1), null);
  assert.equal(nextPlace("live", 1), null);
});
