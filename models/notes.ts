import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { accessRoles, appUsers, recordNotes, staff } from "@/db/schema";

export async function listSubjectNotes(subjectType: string, subjectId: string) {
  const rows = await db
    .select({
      id: recordNotes.id,
      body: recordNotes.body,
      hidden: recordNotes.hidden,
      createdAt: recordNotes.createdAt,
      authorId: recordNotes.authorId,
      authorName: appUsers.displayName,
      authorLevel: accessRoles.level,
    })
    .from(recordNotes)
    .leftJoin(appUsers, eq(appUsers.id, recordNotes.authorId))
    .leftJoin(staff, eq(staff.id, appUsers.staffId))
    .leftJoin(accessRoles, eq(accessRoles.id, staff.accessRoleId))
    .where(and(eq(recordNotes.subjectType, subjectType), eq(recordNotes.subjectId, subjectId), isNull(recordNotes.deletedAt)))
    .orderBy(desc(recordNotes.createdAt));

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    hidden: row.hidden,
    createdAt: row.createdAt.toISOString(),
    authorId: row.authorId,
    authorName: row.authorName || "Former account",
    authorLevel: row.authorLevel ?? 0,
  }));
}
