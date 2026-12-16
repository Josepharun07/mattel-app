import { describe, expect, it } from "vitest";
import { canEditActivity, canSeeActivity, coversDate, monthGrid } from "@/lib/calendar/schedule";

const viewer = { role: "MANAGER", userId: "user-1", staffId: "staff-1", seeAll: false };

describe("site calendar", () => {
  it("shows an activity only to the people assigned to it", () => {
    const activity = { createdBy: "user-2", assigneeIds: ["staff-9"] };
    expect(canSeeActivity(viewer, activity)).toBe(false);
    expect(canSeeActivity(viewer, { ...activity, assigneeIds: ["staff-1"] })).toBe(true);
    expect(canSeeActivity(viewer, { createdBy: "user-1", assigneeIds: [] })).toBe(true);
  });

  it("lets a super admin and a granted account see every activity", () => {
    const activity = { createdBy: "someone-else", assigneeIds: [] as string[] };
    expect(canSeeActivity({ ...viewer, role: "SUPER_ADMIN" }, activity)).toBe(true);
    expect(canSeeActivity({ ...viewer, seeAll: true }, activity)).toBe(true);
    expect(canEditActivity({ ...viewer, seeAll: true }, activity)).toBe(true);
    expect(canEditActivity(viewer, { createdBy: "user-2" })).toBe(false);
    expect(canEditActivity(viewer, { createdBy: "user-1" })).toBe(true);
  });

  it("keeps a multi-day activity on each date it covers", () => {
    expect(coversDate("2026-12-16", "2026-12-18", "2026-12-17")).toBe(true);
    expect(coversDate("2026-12-16", null, "2026-12-16")).toBe(true);
    expect(coversDate("2026-12-16", "2026-12-18", "2026-12-19")).toBe(false);
  });

  it("builds a Sunday-first month that includes the edges of the neighbouring months", () => {
    const grid = monthGrid("2020-07", new Date(2020, 6, 14));
    expect(grid.label).toBe("July 2020");
    expect(grid.days[0]?.date).toBe("2020-06-28");
    expect(grid.days.at(-1)?.date).toBe("2020-08-01");
    expect(grid.days.find((day) => day.date === "2020-07-14")?.isToday).toBe(true);
    expect(grid.days.filter((day) => day.inMonth)).toHaveLength(31);
  });
});
