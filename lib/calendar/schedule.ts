import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isValid, parse, startOfMonth, startOfWeek } from "date-fns";

export const activityKinds = [
  { id: "material_supply", label: "Material supply", chip: "bg-amber-100 text-amber-950", dot: "bg-amber-400" },
  { id: "incoming_load", label: "Incoming load", chip: "bg-sky-100 text-sky-950", dot: "bg-sky-400" },
  { id: "attendance", label: "Required attendance", chip: "bg-emerald-100 text-emerald-950", dot: "bg-emerald-500" },
  { id: "site_action", label: "Site action", chip: "bg-rose-100 text-rose-950", dot: "bg-rose-400" },
  { id: "other", label: "Other", chip: "bg-stone-200 text-stone-800", dot: "bg-stone-400" },
] as const;

export const activityStatuses = [
  { id: "PLANNED", label: "Planned" },
  { id: "DONE", label: "Done" },
  { id: "CANCELLED", label: "Cancelled" },
] as const;

export type ActivityKind = (typeof activityKinds)[number]["id"];
export type ActivityStatus = (typeof activityStatuses)[number]["id"];

export function isActivityKind(value: string): value is ActivityKind {
  return activityKinds.some((kind) => kind.id === value);
}

export function activityKindLabel(value: string) {
  return activityKinds.find((kind) => kind.id === value)?.label ?? "Activity";
}

export function activityChip(value: string) {
  return activityKinds.find((kind) => kind.id === value)?.chip ?? "bg-stone-200 text-stone-800";
}

export function activityDot(value: string) {
  return activityKinds.find((kind) => kind.id === value)?.dot ?? "bg-stone-400";
}

export function formatClock(value: string) {
  if (!/^\d{2}:\d{2}$/.test(value)) return "";
  const hour = Number(value.slice(0, 2));
  const minute = value.slice(3);
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 || 12;
  return `${twelve}:${minute} ${suffix}`;
}

export function currentMonthKey(date = new Date()) {
  return format(date, "yyyy-MM");
}

export function shiftMonth(month: string, amount: number) {
  const cursor = parse(`${month}-01`, "yyyy-MM-dd", new Date());
  if (!isValid(cursor)) return currentMonthKey();
  return format(addMonths(cursor, amount), "yyyy-MM");
}

export function monthGrid(month: string, today = new Date()) {
  const cursor = parse(`${month}-01`, "yyyy-MM-dd", new Date());
  const safe = isValid(cursor) ? cursor : startOfMonth(today);
  const start = startOfWeek(startOfMonth(safe), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(safe), { weekStartsOn: 0 });
  const todayKey = format(today, "yyyy-MM-dd");
  const monthKey = format(safe, "yyyy-MM");
  return {
    key: monthKey,
    label: format(safe, "MMMM yyyy"),
    start: format(start, "yyyy-MM-dd"),
    end: format(end, "yyyy-MM-dd"),
    days: eachDayOfInterval({ start, end }).map((day) => {
      const date = format(day, "yyyy-MM-dd");
      return {
        date,
        inMonth: date.startsWith(monthKey),
        isToday: date === todayKey,
        day: Number(date.slice(8)),
      };
    }),
  };
}

export function coversDate(startsOn: string, endsOn: string | null, date: string) {
  const finish = endsOn && endsOn >= startsOn ? endsOn : startsOn;
  return date >= startsOn && date <= finish;
}

export function canSeeActivity(
  viewer: { role: string | null; userId: string; staffId: string | null; seeAll: boolean },
  activity: { createdBy: string | null; assigneeIds: readonly string[] },
) {
  if (viewer.role === "SUPER_ADMIN" || viewer.seeAll) return true;
  if (activity.createdBy && activity.createdBy === viewer.userId) return true;
  return Boolean(viewer.staffId && activity.assigneeIds.includes(viewer.staffId));
}

export function canEditActivity(
  viewer: { role: string | null; userId: string; seeAll: boolean },
  activity: { createdBy: string | null },
) {
  if (viewer.role === "SUPER_ADMIN" || viewer.seeAll) return true;
  return activity.createdBy === viewer.userId;
}
