import { and, desc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { accessRoles, appUsers, recordNotes, staff } from "@/db/schema";

const editors = alias(appUsers, "note_editors");

export async function listSubjectNotes(subjectType: string, subjectId: string) {
  const rows = await db
    .select({
      id: recordNotes.id,
      body: recordNotes.body,
      hidden: recordNotes.hidden,
      createdAt: recordNotes.createdAt,
      editedAt: recordNotes.editedAt,
      authorId: recordNotes.authorId,
      authorName: appUsers.displayName,
      authorLevel: accessRoles.level,
      editorName: editors.displayName,
    })
    .from(recordNotes)
    .leftJoin(appUsers, eq(appUsers.id, recordNotes.authorId))
    .leftJoin(editors, eq(editors.id, recordNotes.editedById))
    .leftJoin(staff, eq(staff.id, appUsers.staffId))
    .leftJoin(accessRoles, eq(accessRoles.id, staff.accessRoleId))
    .where(and(eq(recordNotes.subjectType, subjectType), eq(recordNotes.subjectId, subjectId), isNull(recordNotes.deletedAt)))
    .orderBy(desc(recordNotes.createdAt));

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    hidden: row.hidden,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    authorId: row.authorId,
    authorName: row.authorName || "Former account",
    editorName: row.editorName || null,
    authorLevel: row.authorLevel ?? 0,
  }));
}
