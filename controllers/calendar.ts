"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appUsers, siteActivities, siteActivityAssignees } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { canEditActivity, canSeeActivity, isActivityKind } from "@/lib/calendar/schedule";
import {
  findActivity,
  listAssignableStaff,
  listCalendarActivities,
  listCalendarProjects,
  listUpcomingProjectActivities,
  type CalendarViewer,
} from "@/models/calendar";

const timePattern = /^$|^([01]\d|2[0-3]):[0-5]\d$/;

const activityInput = z.object({
  id: z.uuid().optional(),
  projectId: z.uuid(),
  kind: z.string().trim(),
  title: z.string().trim().min(1).max(160),
  notes: z.string().trim().max(2000).optional(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/).optional(),
  startsAt: z.string().regex(timePattern).optional(),
  endsAt: z.string().regex(timePattern).optional(),
  status: z.enum(["PLANNED", "DONE", "CANCELLED"]),
  assigneeIds: z.array(z.uuid()),
});

async function viewer(): Promise<CalendarViewer | null> {
  const session = await getCurrentSession();
  if (!session || !(await allowed("calendar.read"))) return null;
  const [account] = await db
    .select({ seeAll: appUsers.calendarSeeAll })
    .from(appUsers)
    .where(eq(appUsers.id, session.userId))
    .limit(1);
  return {
    userId: session.userId,
    role: session.role,
    staffId: session.staffId,
    seeAll: Boolean(account?.seeAll),
  };
}

export async function getCalendarMonth(start: string, end: string) {
  const person = await viewer();
  if (!person) {
    return { activities: [], projects: [], staff: [], viewer: null };
  }
  const [activities, projectRows, people] = await Promise.all([
    listCalendarActivities(person, start, end),
    listCalendarProjects(),
    listAssignableStaff(),
  ]);
  return {
    activities,
    projects: projectRows.map((project) => ({
      id: project.id,
      name: project.name || "Untitled project",
      publicCode: project.publicCode ?? "",
    })),
    staff: people.map((member) => ({
      id: member.id,
      name: member.publicCode ? `${member.name} · ${member.publicCode}` : member.name,
    })),
    viewer: { userId: person.userId, seeAll: person.seeAll, superAdmin: person.role === "SUPER_ADMIN" },
  };
}

export async function getProjectSchedule(projectId: string) {
  const person = await viewer();
  if (!person) return [];
  return listUpcomingProjectActivities(person, projectId);
}

export async function saveSiteActivity(input: z.infer<typeof activityInput>) {
  const person = await viewer();
  if (!person || !(await allowed("calendar.write"))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  const parsed = activityInput.safeParse(input);
  if (!parsed.success || !isActivityKind(parsed.data.kind)) {
    return { ok: false as const, message: "Check the activity details and try again." };
  }
  const data = parsed.data;
  const endsOn = data.endsOn && data.endsOn.length > 0 ? data.endsOn : null;
  if (endsOn && endsOn < data.startsOn) {
    return { ok: false as const, message: "The end date has to be on or after the start date." };
  }
  const assigneeIds = [...new Set(data.assigneeIds)];
  if (data.id) {
    const existing = await findActivity(person, data.id);
    if (!existing || !canSeeActivity(person, { createdBy: existing.createdBy, assigneeIds: existing.assignees.map((member) => member.id) })) {
      return { ok: false as const, message: "That activity was not found." };
    }
    if (!canEditActivity(person, existing)) {
      return { ok: false as const, message: "You can view this activity. Ask the person who added it to change it." };
    }
    await db
      .update(siteActivities)
      .set({
        projectId: data.projectId,
        kind: data.kind,
        title: data.title,
        notes: data.notes ?? "",
        startsOn: data.startsOn,
        endsOn,
        startsAt: data.startsAt ?? "",
        endsAt: data.endsAt ?? "",
        status: data.status,
      })
      .where(eq(siteActivities.id, data.id));
    await db.delete(siteActivityAssignees).where(eq(siteActivityAssignees.activityId, data.id));
    if (assigneeIds.length > 0) {
      await db.insert(siteActivityAssignees).values(assigneeIds.map((staffId) => ({ activityId: data.id!, staffId })));
    }
  } else {
    const [created] = await db
      .insert(siteActivities)
      .values({
        projectId: data.projectId,
        kind: data.kind,
        title: data.title,
        notes: data.notes ?? "",
        startsOn: data.startsOn,
        endsOn,
        startsAt: data.startsAt ?? "",
        endsAt: data.endsAt ?? "",
        status: data.status,
        createdBy: person.userId,
      })
      .returning({ id: siteActivities.id });
    if (assigneeIds.length > 0) {
      await db.insert(siteActivityAssignees).values(assigneeIds.map((staffId) => ({ activityId: created.id, staffId })));
    }
  }
  revalidatePath("/calendar");
  revalidatePath(`/projects/${data.projectId}`);
  return { ok: true as const, message: data.id ? "Activity updated." : "Activity added to the calendar." };
}

export async function removeSiteActivity(id: string) {
  const person = await viewer();
  if (!person || !(await allowed("calendar.write"))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  const existing = await findActivity(person, id);
  if (!existing) return { ok: false as const, message: "That activity was not found." };
  if (!canEditActivity(person, existing)) {
    return { ok: false as const, message: "You can view this activity. Ask the person who added it to remove it." };
  }
  await db.update(siteActivities).set({ deletedAt: new Date() }).where(eq(siteActivities.id, id));
  revalidatePath("/calendar");
  revalidatePath(`/projects/${existing.projectId}`);
  return { ok: true as const, message: "Activity removed from the calendar." };
}

export async function setCalendarSeeAll(staffId: string, seeAll: boolean) {
  const session = await getCurrentSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { ok: false as const, message: "Only a super admin can change who sees every activity." };
  }
  const parsed = z.uuid().safeParse(staffId);
  if (!parsed.success) return { ok: false as const, message: "That employee was not found." };
  const [account] = await db
    .select({ id: appUsers.id, role: appUsers.accessRole })
    .from(appUsers)
    .where(eq(appUsers.staffId, parsed.data))
    .limit(1);
  if (!account) return { ok: false as const, message: "This employee has no login yet." };
  if (account.role === "SUPER_ADMIN") {
    return { ok: false as const, message: "A super admin already sees every activity." };
  }
  await db.update(appUsers).set({ calendarSeeAll: seeAll }).where(eq(appUsers.id, account.id));
  revalidatePath("/calendar");
  revalidatePath(`/staff/${parsed.data}/access`);
  return { ok: true as const, message: seeAll ? "This account can see every activity." : "This account sees assigned activities only." };
}
