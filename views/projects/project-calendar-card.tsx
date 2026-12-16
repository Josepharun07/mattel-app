"use client";

import { useRouter } from "next/navigation";
import { activityDot, activityKindLabel, coversDate, currentMonthKey, formatClock, monthGrid } from "@/lib/calendar/schedule";
import { cn } from "@/lib/utils";

export type ProjectScheduleItem = {
  id: string;
  title: string;
  kind: string;
  startsOn: string;
  endsOn?: string | null;
  startsAt: string;
};

const weekdayLabels = ["S", "M", "T", "W", "T", "F", "S"];

export function ProjectCalendarCard({
  projectId,
  activities,
  className,
}: {
  projectId: string;
  activities: ProjectScheduleItem[];
  className?: string;
}) {
  const router = useRouter();
  const grid = monthGrid(currentMonthKey());
  const today = grid.days.find((day) => day.isToday)?.date ?? "";

  function kindOn(date: string) {
    return activities.find((activity) => coversDate(activity.startsOn, activity.endsOn ?? null, date) && (!today || date >= today))?.kind ?? "";
  }

  function openCalendar(month = grid.key) {
    router.push(`/calendar?project=${projectId}&month=${month}`);
  }

  return (
    <aside className={cn("rounded-xl border bg-card p-4 lg:sticky lg:top-4", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-lg font-medium">{grid.label}</h2>
        <button type="button" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => openCalendar()}>
          Open
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {weekdayLabels.map((label, index) => (
          <div key={`${label}-${index}`}>{label}</div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-y-1">
        {grid.days.map((day) => {
          const kind = kindOn(day.date);
          return (
            <button
              key={day.date}
              type="button"
              aria-label={`${day.date}${kind ? `, ${activityKindLabel(kind)}` : ""}`}
              className="flex h-9 flex-col items-center justify-center"
              onClick={() => {
                if (kind) openCalendar(day.date.slice(0, 7));
              }}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-sm",
                  day.inMonth ? "text-foreground" : "text-muted-foreground/45",
                  day.isToday && "bg-[var(--app-accent)] font-medium text-white",
                )}
              >
                {day.day}
              </span>
              <span className={cn("size-1.5 rounded-full", kind ? activityDot(kind) : "bg-transparent")} />
            </button>
          );
        })}
      </div>
      <div className="mt-4 space-y-2.5 border-t pt-4">
        <p className="text-sm font-medium text-muted-foreground">Coming up</p>
        {activities.length === 0 ? <p className="text-sm text-muted-foreground">Nothing coming up on this project.</p> : null}
        <ul className="space-y-2">
          {activities.slice(0, 4).map((activity) => (
            <li key={activity.id}>
              <button type="button" className="w-full text-left" onClick={() => openCalendar(activity.startsOn.slice(0, 7))}>
                <span className="block truncate text-sm font-medium">{activity.title}</span>
                <span className="block text-sm text-muted-foreground">
                  {activityKindLabel(activity.kind)}
                  {" · "}
                  {new Date(`${activity.startsOn}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  {activity.startsAt ? ` · ${formatClock(activity.startsAt)}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
