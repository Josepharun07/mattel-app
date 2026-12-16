import { describe, expect, it } from "vitest";
import { pagesForVehicleAccess, seesEveryVehicle } from "@/lib/auth/pages";

describe("vehicle visibility", () => {
  it("shows the whole fleet to super admin, admin, and owner", () => {
    expect(seesEveryVehicle("all", null)).toBe(true);
    expect(seesEveryVehicle(["vehicles"], "super-admin")).toBe(true);
    expect(seesEveryVehicle(["vehicles"], "admin")).toBe(true);
    expect(seesEveryVehicle(["vehicles"], "owner")).toBe(true);
    expect(seesEveryVehicle(["vehicles"], "driver")).toBe(false);
    expect(seesEveryVehicle(["vehicles"], "construction")).toBe(false);
  });

  it("turns the vehicles page on for a person who is selected for a vehicle", () => {
    expect(pagesForVehicleAccess(["dashboard", "projects"], true)).toEqual(["dashboard", "projects", "vehicles"]);
    expect(pagesForVehicleAccess(["dashboard", "vehicles"], true)).toEqual(["dashboard", "vehicles"]);
    expect(pagesForVehicleAccess(["dashboard"], false)).toEqual(["dashboard"]);
    expect(pagesForVehicleAccess("all", true)).toBe("all");
  });
});
