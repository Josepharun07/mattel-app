export function canHideNotes(level: number) {
  return level >= 40;
}

export function canReviseNote(
  viewer: { userId: string; level: number },
  note: { authorId: string | null; authorLevel: number },
) {
  if (note.authorId && note.authorId === viewer.userId) return true;
  return viewer.level > note.authorLevel;
}

export function canSeeNote(
  viewer: { userId: string; level: number },
  note: { authorId: string | null; authorLevel: number; hidden: boolean },
) {
  if (!note.hidden) return true;
  if (note.authorId && note.authorId === viewer.userId) return true;
  return viewer.level > note.authorLevel;
}
