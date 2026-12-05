import assert from "node:assert/strict";
import { test } from "node:test";
import { gradeCoverage, summarizeCoverage } from "./dist/coverage.js";

test("assigns the documented coverage grade at each threshold", () => {
  assert.deepEqual(
    [95, 94, 80, 79, 60, 59, 40, 39, 1, 0].map((observed) => gradeCoverage(observed, 100)),
    ["A", "B", "B", "C", "C", "D", "D", "E", "E", "F"],
  );
  assert.throws(() => gradeCoverage(1, 0), RangeError);
  assert.throws(() => gradeCoverage(3, 2), RangeError);
});

test("summarizes complete, partial, and absent observations", () => {
  assert.deepEqual(summarizeCoverage(2000, 2002, new Set([2000, 2001, 2002])), {
    observedYears: 3,
    firstObservedYear: 2000,
    lastObservedYear: 2002,
    missingYears: [],
  });
  assert.deepEqual(summarizeCoverage(2000, 2002, new Set([2000, 2002])), {
    observedYears: 2,
    firstObservedYear: 2000,
    lastObservedYear: 2002,
    missingYears: [2001],
    longestMissingStart: 2001,
    longestMissingEnd: 2001,
  });
  assert.deepEqual(summarizeCoverage(2000, 2002, new Set()), {
    observedYears: 0,
    missingYears: [2000, 2001, 2002],
    longestMissingStart: 2000,
    longestMissingEnd: 2002,
  });
});

test("returns the earliest of equally long missing runs", () => {
  const summary = summarizeCoverage(2000, 2005, new Set([2000, 2003]));
  assert.deepEqual(summary.missingYears, [2001, 2002, 2004, 2005]);
  assert.equal(summary.longestMissingStart, 2001);
  assert.equal(summary.longestMissingEnd, 2002);
  assert.equal(summary.lastObservedYear, 2003);
});
