export function canEditEmployeeAccess(
  viewer: { staffId: string | null; level: number; superAdmin: boolean },
  target: { staffId: string; level: number },
) {
  if (viewer.staffId && viewer.staffId === target.staffId) return false;
  if (viewer.superAdmin) return true;
  return viewer.level > target.level;
}

export function canAssignLevel(viewerLevel: number, superAdmin: boolean, nextLevel: number) {
  if (!Number.isInteger(nextLevel) || nextLevel < 1 || nextLevel > 100) return false;
  if (superAdmin) return true;
  return nextLevel < viewerLevel;
}
