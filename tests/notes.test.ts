import { describe, expect, it } from "vitest";
import { canHideNotes, canReviseNote, canSeeNote } from "@/lib/notes/access";

describe("record notes follow role level", () => {
  it("hides a note from the same level and from everyone below the author", () => {
    const note = { authorId: "author", authorLevel: 60, hidden: true };
    expect(canSeeNote({ userId: "author", level: 60 }, note)).toBe(true);
    expect(canSeeNote({ userId: "peer", level: 60 }, note)).toBe(false);
    expect(canSeeNote({ userId: "junior", level: 20 }, note)).toBe(false);
    expect(canSeeNote({ userId: "senior", level: 80 }, note)).toBe(true);
    expect(canHideNotes(20)).toBe(false);
    expect(canHideNotes(60)).toBe(true);
  });

  it("lets the author and anyone above them change a note", () => {
    const note = { authorId: "author", authorLevel: 60 };
    expect(canReviseNote({ userId: "author", level: 20 }, note)).toBe(true);
    expect(canReviseNote({ userId: "peer", level: 60 }, note)).toBe(false);
    expect(canReviseNote({ userId: "senior", level: 80 }, note)).toBe(true);
  });
});
