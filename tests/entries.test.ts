import { describe, expect, it } from "vitest";
import { collectionStatus, entryGaps } from "@/lib/entries/catalog";

describe("activity entry", () => {
  it("asks for the amount and the way the money moved before an advance can be saved", () => {
    const gaps = entryGaps({
      subjectType: "staff",
      subjectId: "020878eb-e673-4966-93d3-70921beb5cf1",
      kind: "advance",
      occurredOn: "2026-12-16",
    });
    expect(gaps).toContain("Enter an amount greater than zero.");
    expect(gaps).toContain("Choose how the money moved.");
    expect(entryGaps({
      subjectType: "staff",
      subjectId: "020878eb-e673-4966-93d3-70921beb5cf1",
      kind: "advance",
      occurredOn: "2026-12-16",
      amount: 1000,
      paymentMode: "CASH",
    })).toEqual([]);
  });

  it("marks an invoice paid only when the collected amount covers the total", () => {
    expect(collectionStatus(5000, 1000)).toBe("Partially Paid");
    expect(collectionStatus(5000, 5000)).toBe("Paid");
    expect(collectionStatus(5000, 0)).toBe("Unpaid");
  });
});
