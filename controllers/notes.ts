"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accessRoles, appUsers, clients, projects, recordNotes, staff } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { canHideNotes, canReviseNote, canSeeNote } from "@/lib/notes/access";
import { listSubjectNotes } from "@/models/notes";

const subjects = ["project", "client", "staff"] as const;
type SubjectType = (typeof subjects)[number];

const noteInput = z.object({
  subjectType: z.enum(subjects),
  subjectId: z.uuid(),
  body: z.string().trim().min(1).max(2000),
  hidden: z.boolean().optional(),
});

async function currentViewer() {
  const session = await getCurrentSession();
  if (!session) return null;
  return { userId: session.userId, staffId: session.staffId, level: session.level };
}

async function canReadSubject(type: SubjectType, id: string, staffId: string | null) {
  if (type === "project") return allowed("projects.read");
  if (type === "client") return allowed("clients.read");
  return staffId === id || (await allowed("staff.read"));
}

async function subjectExists(type: SubjectType, id: string) {
  if (type === "project") {
    const [row] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), isNull(projects.deletedAt))).limit(1);
    return Boolean(row);
  }
  if (type === "client") {
    const [row] = await db.select({ id: clients.id }).from(clients).where(and(eq(clients.id, id), isNull(clients.deletedAt))).limit(1);
    return Boolean(row);
  }
  const [row] = await db.select({ id: staff.id }).from(staff).where(and(eq(staff.id, id), isNull(staff.deletedAt))).limit(1);
  return Boolean(row);
}

function refreshSubject(type: SubjectType, id: string) {
  if (type === "project") revalidatePath(`/projects/${id}`);
  if (type === "client") revalidatePath(`/clients/${id}`);
  if (type === "staff") revalidatePath(`/staff/${id}`);
}

export type RecordNote = {
  id: string;
  body: string;
  hidden: boolean;
  createdAt: string;
  editedAt: string | null;
  authorName: string;
  editorName: string | null;
  canEdit: boolean;
  canToggleHidden: boolean;
};

export async function getRecordNotes(subjectType: SubjectType, subjectId: string) {
  const empty = { notes: [] as RecordNote[], canHide: false, grant: null as { userId: string; enabled: boolean } | null };
  const viewer = await currentViewer();
  if (!viewer || !(await canReadSubject(subjectType, subjectId, viewer.staffId))) return empty;
  const rows = await listSubjectNotes(subjectType, subjectId);
  const notes = rows.flatMap((note) => {
    if (!canSeeNote(viewer, note)) return [];
    const canEdit = canReviseNote(viewer, note);
    return [{
      id: note.id,
      body: note.body,
      hidden: note.hidden,
      createdAt: note.createdAt,
      editedAt: note.editedAt,
      authorName: note.authorName,
      editorName: note.editorName,
      canEdit,
      canToggleHidden: canHideNotes(viewer.level) && canEdit,
    }];
  });
  return { notes, canHide: canHideNotes(viewer.level), grant: null };
}

export async function addRecordNote(input: z.infer<typeof noteInput>) {
  const viewer = await currentViewer();
  if (!viewer) return { ok: false as const, message: "You do not have access to this." };
  const parsed = noteInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Write a note before saving it." };
  const data = parsed.data;
  if (!(await canReadSubject(data.subjectType, data.subjectId, viewer.staffId)) || !(await subjectExists(data.subjectType, data.subjectId))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  await db.insert(recordNotes).values({
    subjectType: data.subjectType,
    subjectId: data.subjectId,
    body: data.body,
    hidden: Boolean(data.hidden) && canHideNotes(viewer.level),
    authorId: viewer.userId,
  });
  refreshSubject(data.subjectType, data.subjectId);
  return { ok: true as const, message: "Note added." };
}

async function loadNote(id: string) {
  const [note] = await db
    .select({
      id: recordNotes.id,
      subjectType: recordNotes.subjectType,
      subjectId: recordNotes.subjectId,
      authorId: recordNotes.authorId,
      hidden: recordNotes.hidden,
      body: recordNotes.body,
    })
    .from(recordNotes)
    .where(and(eq(recordNotes.id, id), isNull(recordNotes.deletedAt)))
    .limit(1);
  return note;
}

async function authorLevelFor(authorId: string | null) {
  if (!authorId) return 0;
  const [author] = await db
    .select({ authorLevel: accessRoles.level })
    .from(appUsers)
    .leftJoin(staff, eq(staff.id, appUsers.staffId))
    .leftJoin(accessRoles, eq(accessRoles.id, staff.accessRoleId))
    .where(eq(appUsers.id, authorId))
    .limit(1);
  return author?.authorLevel ?? 0;
}

export async function updateRecordNote(id: string, body: string) {
  const viewer = await currentViewer();
  if (!viewer) return { ok: false as const, message: "You do not have access to this." };
  const text = body.trim();
  if (!text || text.length > 2000) return { ok: false as const, message: "Write the note before saving it." };
  const note = await loadNote(id);
  if (!note || (note.subjectType !== "project" && note.subjectType !== "client" && note.subjectType !== "staff")) {
    return { ok: false as const, message: "That note was not found." };
  }
  if (!(await canReadSubject(note.subjectType, note.subjectId, viewer.staffId))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  const authorLevel = await authorLevelFor(note.authorId);
  if (!canSeeNote(viewer, { authorId: note.authorId, authorLevel, hidden: note.hidden }) || !canReviseNote(viewer, { authorId: note.authorId, authorLevel })) {
    return { ok: false as const, message: "You cannot edit this note." };
  }
  await db.update(recordNotes).set({ body: text, editedAt: new Date(), editedById: viewer.userId }).where(eq(recordNotes.id, id));
  refreshSubject(note.subjectType, note.subjectId);
  return { ok: true as const, message: "Note updated." };
}

export async function deleteRecordNote(id: string) {
  const viewer = await currentViewer();
  if (!viewer) return { ok: false as const, message: "You do not have access to this." };
  const note = await loadNote(id);
  if (!note || (note.subjectType !== "project" && note.subjectType !== "client" && note.subjectType !== "staff")) {
    return { ok: false as const, message: "That note was not found." };
  }
  if (!(await canReadSubject(note.subjectType, note.subjectId, viewer.staffId))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  const authorLevel = await authorLevelFor(note.authorId);
  if (!canSeeNote(viewer, { authorId: note.authorId, authorLevel, hidden: note.hidden }) || !canReviseNote(viewer, { authorId: note.authorId, authorLevel })) {
    return { ok: false as const, message: "You cannot delete this note." };
  }
  await db.update(recordNotes).set({ deletedAt: new Date() }).where(eq(recordNotes.id, id));
  refreshSubject(note.subjectType, note.subjectId);
  return { ok: true as const, message: "Note deleted." };
}

export async function setRecordNoteHidden(id: string, hidden: boolean) {
  const viewer = await currentViewer();
  if (!viewer || !canHideNotes(viewer.level)) return { ok: false as const, message: "You cannot change who sees this note." };
  const note = await loadNote(id);
  if (!note || (note.subjectType !== "project" && note.subjectType !== "client" && note.subjectType !== "staff")) {
    return { ok: false as const, message: "That note was not found." };
  }
  if (!(await canReadSubject(note.subjectType, note.subjectId, viewer.staffId))) {
    return { ok: false as const, message: "You do not have access to this." };
  }
  const authorLevel = await authorLevelFor(note.authorId);
  const visible = canSeeNote(viewer, { authorId: note.authorId, authorLevel, hidden: note.hidden });
  const allowedToChange = visible && canHideNotes(viewer.level) && canReviseNote(viewer, { authorId: note.authorId, authorLevel });
  if (!allowedToChange) return { ok: false as const, message: "You cannot change who sees this note." };
  await db.update(recordNotes).set({ hidden }).where(eq(recordNotes.id, id));
  refreshSubject(note.subjectType, note.subjectId);
  return { ok: true as const, message: hidden ? "Note hidden from people below you." : "Note shown to everyone on this page." };
}
