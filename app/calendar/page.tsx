import { gate } from "@/lib/auth/gate";
import { currentMonthKey, monthGrid } from "@/lib/calendar/schedule";
import { getCalendarMonth } from "@/controllers/calendar";
import { CalendarDesk } from "@/views/calendar/calendar-desk";

export const dynamic = "force-dynamic";

export const metadata = { title: "Calendar" };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; project?: string; new?: string }>;
}) {
  const denied = await gate("calendar.read");
  if (denied) return denied;
  const query = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(query.month ?? "") ? query.month! : currentMonthKey();
  const grid = monthGrid(month);
  const data = await getCalendarMonth(grid.start, grid.end);
  return (
    <CalendarDesk
      month={grid.key}
      label={grid.label}
      days={grid.days}
      activities={data.activities}
      projects={data.projects}
      staff={data.staff}
      initialProject={query.project ?? ""}
      startOpen={query.new === "1"}
    />
  );
}
