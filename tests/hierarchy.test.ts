import { describe, expect, it } from "vitest";
import { canAssignLevel, canEditEmployeeAccess } from "@/lib/auth/hierarchy";
import { canHideNotes, canSeeNote } from "@/lib/notes/access";

describe("role hierarchy", () => {
  const owner = { staffId: "owner", level: 80, superAdmin: false };
  const lead = { staffId: "lead", level: 40, superAdmin: false };

  it("lets a higher role change access for someone below, and blocks editing your own access", () => {
    expect(canEditEmployeeAccess(owner, { staffId: "lead", level: 40 })).toBe(true);
    expect(canEditEmployeeAccess(lead, { staffId: "owner", level: 80 })).toBe(false);
    expect(canEditEmployeeAccess(lead, { staffId: "lead", level: 40 })).toBe(false);
    expect(canEditEmployeeAccess({ staffId: "root", level: 100, superAdmin: true }, { staffId: "owner", level: 80 })).toBe(true);
  });

  it("keeps a new role below the person who creates it", () => {
    expect(canAssignLevel(80, false, 60)).toBe(true);
    expect(canAssignLevel(80, false, 80)).toBe(false);
    expect(canAssignLevel(100, true, 100)).toBe(true);
    expect(canAssignLevel(80, false, 0)).toBe(false);
  });

  it("shows a hidden note only to the author and to a higher level", () => {
    const hidden = { authorId: "owner", authorLevel: 80, hidden: true };
    expect(canSeeNote({ userId: "staff", level: 20 }, hidden)).toBe(false);
    expect(canSeeNote({ userId: "peer", level: 80 }, hidden)).toBe(false);
    expect(canSeeNote({ userId: "owner", level: 80 }, hidden)).toBe(true);
    expect(canSeeNote({ userId: "root", level: 100 }, hidden)).toBe(true);
    expect(canSeeNote({ userId: "staff", level: 20 }, { ...hidden, hidden: false })).toBe(true);
    expect(canHideNotes(20)).toBe(false);
    expect(canHideNotes(40)).toBe(true);
  });
});