import assert from "node:assert/strict";
import { test } from "node:test";
import { pickSchemes } from "@/lib/search";

const list = ["Parag Parikh Flexi Cap Fund - Regular Plan - Growth", "Parag Parikh Flexi Cap Fund - Direct Plan - IDCW", "Parag Parikh Flexi Cap Fund - Direct Plan - Growth", "SBI Small Cap Fund - Direct Plan - Growth"].map((name, code) => ({ code, name }));

test("search wants every word, and puts direct growth plans first", () => {
  assert.deepEqual(pickSchemes(list, "parag flexi").map((item) => item.code), [2, 0, 1]);
  assert.deepEqual(pickSchemes(list, "sbi smallcap").map((item) => item.code), [3]);
  assert.deepEqual(pickSchemes(list, "  "), []);
});
