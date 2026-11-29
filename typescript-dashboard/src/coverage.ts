export interface CoverageSummary {
  observedYears: number;
  firstObservedYear?: number;
  lastObservedYear?: number;
  missingYears: number[];
  longestMissingStart?: number;
  longestMissingEnd?: number;
}

export function summarizeCoverage(
  fromYear: number,
  toYear: number,
  availableYears: ReadonlySet<number>,
): CoverageSummary {
  const summary: CoverageSummary = { observedYears: 0, missingYears: [] };
  let gapStart: number | undefined;
  let longestGapLength = 0;

  for (let year = fromYear; year <= toYear; year++) {
    if (!availableYears.has(year)) {
      summary.missingYears.push(year);
      gapStart ??= year;
      continue;
    }

    summary.observedYears += 1;
    summary.firstObservedYear ??= year;
    summary.lastObservedYear = year;
    if (gapStart !== undefined) {
      const gapLength = year - gapStart;
      if (gapLength > longestGapLength) {
        summary.longestMissingStart = gapStart;
        summary.longestMissingEnd = year - 1;
        longestGapLength = gapLength;
      }
      gapStart = undefined;
    }
  }

  if (gapStart !== undefined) {
    const gapLength = toYear - gapStart + 1;
    if (gapLength > longestGapLength) {
      summary.longestMissingStart = gapStart;
      summary.longestMissingEnd = toYear;
    }
  }

  return summary;
}
