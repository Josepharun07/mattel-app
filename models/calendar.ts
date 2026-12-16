import { and, asc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUsers, projects, siteActivities, siteActivityAssignees, staff } from "@/db/schema";
import { canEditActivity, canSeeActivity } from "@/lib/calendar/schedule";

export type CalendarViewer = {
  userId: string;
  role: string | null;
  staffId: string | null;
  seeAll: boolean;
};

export type CalendarActivity = {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  kind: string;
  title: string;
  notes: string;
  startsOn: string;
  endsOn: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  createdBy: string | null;
  assignees: { id: string; name: string }[];
  canEdit: boolean;
};

function visibleTo(viewer: CalendarViewer) {
  if (viewer.role === "SUPER_ADMIN" || viewer.seeAll) return undefined;
  const assigned = viewer.staffId
    ? sql`exists (
        select 1 from site_activity_assignees assignee
        where assignee.activity_id = ${siteActivities.id}
          and assignee.staff_id = ${viewer.staffId}::uuid
      )`
    : sql`false`;
  return or(eq(siteActivities.createdBy, viewer.userId), assigned);
}

function groupActivities(
  rows: {
    id: string;
    projectId: string;
    projectName: string;
    projectCode: string | null;
    kind: string;
    title: string;
    notes: string;
    startsOn: string;
    endsOn: string | null;
    startsAt: string;
    endsAt: string;
    status: string;
    createdBy: string | null;
    staffId: string | null;
    staffName: string | null;
  }[],
  viewer: CalendarViewer,
) {
  const byId = new Map<string, CalendarActivity>();
  for (const row of rows) {
    let activity = byId.get(row.id);
    if (!activity) {
      activity = {
        id: row.id,
        projectId: row.projectId,
        projectName: row.projectName,
        projectCode: row.projectCode ?? "",
        kind: row.kind,
        title: row.title,
        notes: row.notes,
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        status: row.status,
        createdBy: row.createdBy,
        assignees: [],
        canEdit: false,
      };
      byId.set(row.id, activity);
    }
    if (row.staffId && row.staffName && !activity.assignees.some((person) => person.id === row.staffId)) {
      activity.assignees.push({ id: row.staffId, name: row.staffName });
    }
  }
  return [...byId.values()].filter((activity) =>
    canSeeActivity(viewer, { createdBy: activity.createdBy, assigneeIds: activity.assignees.map((person) => person.id) }),
  ).map((activity) => ({
    ...activity,
    canEdit: canEditActivity(viewer, activity),
  }));
}

const activityColumns = {
  id: siteActivities.id,
  projectId: siteActivities.projectId,
  projectName: projects.name,
  projectCode: projects.publicCode,
  kind: siteActivities.kind,
  title: siteActivities.title,
  notes: siteActivities.notes,
  startsOn: siteActivities.startsOn,
  endsOn: siteActivities.endsOn,
  startsAt: siteActivities.startsAt,
  endsAt: siteActivities.endsAt,
  status: siteActivities.status,
  createdBy: siteActivities.createdBy,
  staffId: siteActivityAssignees.staffId,
  staffName: staff.fullName,
};

export async function listCalendarActivities(viewer: CalendarViewer, start: string, end: string) {
  const scope = visibleTo(viewer);
  const rows = await db
    .select(activityColumns)
    .from(siteActivities)
    .innerJoin(projects, eq(projects.id, siteActivities.projectId))
    .leftJoin(siteActivityAssignees, eq(siteActivityAssignees.activityId, siteActivities.id))
    .leftJoin(staff, eq(staff.id, siteActivityAssignees.staffId))
    .where(
      and(
        isNull(siteActivities.deletedAt),
        isNull(projects.deletedAt),
        lte(siteActivities.startsOn, end),
        sql`coalesce(${siteActivities.endsOn}, ${siteActivities.startsOn}) >= ${start}`,
        scope,
      ),
    )
    .orderBy(asc(siteActivities.startsOn), asc(siteActivities.startsAt), asc(siteActivities.title));
  return groupActivities(rows, viewer);
}

export async function listUpcomingProjectActivities(viewer: CalendarViewer, projectId: string) {
  const scope = visibleTo(viewer);
  const rows = await db
    .select(activityColumns)
    .from(siteActivities)
    .innerJoin(projects, eq(projects.id, siteActivities.projectId))
    .leftJoin(siteActivityAssignees, eq(siteActivityAssignees.activityId, siteActivities.id))
    .leftJoin(staff, eq(staff.id, siteActivityAssignees.staffId))
    .where(
      and(
        eq(siteActivities.projectId, projectId),
        isNull(siteActivities.deletedAt),
        isNull(projects.deletedAt),
        sql`coalesce(${siteActivities.endsOn}, ${siteActivities.startsOn}) >= current_date`,
        scope,
      ),
    )
    .orderBy(asc(siteActivities.startsOn), asc(siteActivities.startsAt))
    .limit(40);
  return groupActivities(rows, viewer).slice(0, 8);
}

export async function findActivity(viewer: CalendarViewer, id: string) {
  const rows = await db
    .select(activityColumns)
    .from(siteActivities)
    .innerJoin(projects, eq(projects.id, siteActivities.projectId))
    .leftJoin(siteActivityAssignees, eq(siteActivityAssignees.activityId, siteActivities.id))
    .leftJoin(staff, eq(staff.id, siteActivityAssignees.staffId))
    .where(and(eq(siteActivities.id, id), isNull(siteActivities.deletedAt), isNull(projects.deletedAt)));
  return groupActivities(rows, viewer)[0] ?? null;
}

export async function listCalendarProjects() {
  return db
    .select({ id: projects.id, name: projects.name, publicCode: projects.publicCode })
    .from(projects)
    .where(isNull(projects.deletedAt))
    .orderBy(asc(projects.name));
}

export async function listAssignableStaff() {
  return db
    .select({ id: staff.id, name: staff.fullName, publicCode: staff.publicCode })
    .from(staff)
    .where(and(isNull(staff.deletedAt), eq(staff.active, true)))
    .orderBy(asc(staff.fullName));
}

export async function findStaffCalendarAccess(staffId: string) {
  const [account] = await db
    .select({ seeAll: appUsers.calendarSeeAll, role: appUsers.accessRole })
    .from(appUsers)
    .where(eq(appUsers.staffId, staffId))
    .limit(1);
  return account ?? null;
}
