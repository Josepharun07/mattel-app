"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accessRoles, appUsers, staff } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { legacyAccountRole, loginAccessRole, pagesForRole } from "@/lib/auth/access-roles";
import { getCurrentSession } from "@/lib/auth/current";
import { canAssignLevel, canEditEmployeeAccess } from "@/lib/auth/hierarchy";
import { findAccessRole, listAccessRoles } from "@/models/access-roles";

function slugFor(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "role";
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function getRoles() {
  if (!(await allowed("roles.manage"))) return [];
  return listAccessRoles();
}

export async function getRole(id: string) {
  if (!(await allowed("roles.manage"))) return null;
  return findAccessRole(id);
}

export async function createAccessRole(name: string) {
  if (!(await allowed("roles.manage"))) return { ok: false as const, message: "You do not have access to this." };
  const label = name.trim();
  if (!label) return { ok: false as const, message: "Enter a role name." };
  const [clash] = await db
    .select({ id: accessRoles.id })
    .from(accessRoles)
    .where(and(isNull(accessRoles.deletedAt), sql`lower(${accessRoles.name}) = ${label.toLowerCase()}`))
    .limit(1);
  if (clash) return { ok: false as const, message: "That role already exists." };
  const [created] = await db
    .insert(accessRoles)
    .values({ name: label, slug: slugFor(label), pages: ["dashboard"], builtIn: false })
    .returning({ id: accessRoles.id });
  revalidatePath("/roles");
  return { ok: true as const, id: created.id, message: "Role created." };
}

export async function saveAccessRole(id: string, name: string, pages: string[], level: number) {
  const session = await getCurrentSession();
  const empty = { ok: false as const, message: "You do not have access to this.", name: "", pages: [] as string[], level: 0 };
  if (!session || !(await allowed("roles.manage"))) return empty;
  const label = name.trim();
  if (!label) return { ...empty, message: "Enter a role name." };
  const role = await findAccessRole(id);
  if (!role) return { ...empty, message: "That role was not found." };
  const superAdmin = session.role === "SUPER_ADMIN";
  if (role.slug === "super-admin" && !superAdmin) return { ...empty, message: "Only a super admin can change the super admin role.", name: role.name, pages: role.pages, level: role.level };
  if (!superAdmin && role.level >= session.level) return { ...empty, message: "You cannot change a role at or above your level.", name: role.name, pages: role.pages, level: role.level };
  const nextLevel = role.slug === "super-admin" ? 100 : level;
  if (!canAssignLevel(session.level, superAdmin, nextLevel)) return { ...empty, message: "Choose a level below your own.", name: role.name, pages: role.pages, level: role.level };
  const [clash] = await db
    .select({ id: accessRoles.id })
    .from(accessRoles)
    .where(and(isNull(accessRoles.deletedAt), sql`lower(${accessRoles.name}) = ${label.toLowerCase()}`))
    .limit(1);
  if (clash && clash.id !== id) return { ...empty, message: "That role already exists.", name: role.name, pages: role.pages, level: role.level };
  const next = pagesForRole(role.slug, pages);
  await db.transaction(async (tx) => {
    await tx.update(accessRoles).set({ name: label, pages: next, level: nextLevel }).where(eq(accessRoles.id, id));
    await tx.update(staff).set({ role: label, pageAccess: next }).where(eq(staff.accessRoleId, id));
  });
  revalidatePath("/roles");
  revalidatePath(`/roles/${id}`);
  revalidatePath("/staff");
  return { ok: true as const, message: "Role saved.", name: label, pages: next, level: nextLevel };
}

export async function deleteAccessRole(id: string) {
  if (!(await allowed("roles.manage"))) return { ok: false as const, message: "You do not have access to this." };
  const role = await findAccessRole(id);
  if (!role) return { ok: false as const, message: "That role was not found." };
  if (role.builtIn) return { ok: false as const, message: "Built-in roles stay on the list." };
  if (role.employeeCount > 0) return { ok: false as const, message: "Move the employees on this role to another role first." };
  await db.delete(accessRoles).where(eq(accessRoles.id, id));
  revalidatePath("/roles");
  return { ok: true as const, message: "Role removed." };
}

const employeeAccessInput = z.object({
  staffId: z.uuid(),
  roleId: z.uuid().optional(),
  newRoleName: z.string().trim().max(80).optional(),
  level: z.number().int().min(1).max(100),
  pages: z.array(z.string()),
});

export async function saveEmployeeAccess(input: z.infer<typeof employeeAccessInput>) {
  const session = await getCurrentSession();
  if (!session) return { ok: false as const, message: "Sign in required." };
  const parsed = employeeAccessInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Check the role and try again." };
  const data = parsed.data;
  const superAdmin = session.role === "SUPER_ADMIN";
  const [person] = await db
    .select({ id: staff.id, accessRoleId: staff.accessRoleId })
    .from(staff)
    .where(and(eq(staff.id, data.staffId), isNull(staff.deletedAt)))
    .limit(1);
  if (!person) return { ok: false as const, message: "That employee was not found." };
  const current = person.accessRoleId ? await findAccessRole(person.accessRoleId) : null;
  if (!canEditEmployeeAccess({ staffId: session.staffId, level: session.level, superAdmin }, { staffId: person.id, level: current?.level ?? 0 })) {
    return { ok: false as const, message: "You can change access only for people below your level." };
  }
  if (!canAssignLevel(session.level, superAdmin, data.level)) {
    return { ok: false as const, message: "Choose a level below your own." };
  }
  let pages = pagesForRole("custom", data.pages);
  let roleId = "";
  let slug = "";
  let name = "";
  if (!data.roleId) {
    const label = data.newRoleName?.trim() ?? "";
    if (!label) return { ok: false as const, message: "Enter a role name." };
    const [clash] = await db
      .select({ id: accessRoles.id })
      .from(accessRoles)
      .where(and(isNull(accessRoles.deletedAt), sql`lower(${accessRoles.name}) = ${label.toLowerCase()}`))
      .limit(1);
    if (clash) return { ok: false as const, message: "That role already exists." };
    slug = slugFor(label);
    name = label;
    const [created] = await db
      .insert(accessRoles)
      .values({ name, slug, pages, level: data.level, builtIn: false })
      .returning({ id: accessRoles.id });
    roleId = created.id;
  } else {
    const role = await findAccessRole(data.roleId);
    if (!role) return { ok: false as const, message: "That role was not found." };
    if (role.slug === "super-admin" && !superAdmin) {
      return { ok: false as const, message: "Only a super admin can change the super admin role." };
    }
    if (!superAdmin && role.level >= session.level) {
      return { ok: false as const, message: "You cannot change a role at or above your level." };
    }
    slug = role.slug;
    name = role.name;
    pages = pagesForRole(slug, data.pages);
    const nextLevel = slug === "super-admin" ? 100 : data.level;
    await db.update(accessRoles).set({ pages, level: nextLevel }).where(eq(accessRoles.id, role.id));
    await db.update(staff).set({ role: name, pageAccess: pages }).where(eq(staff.accessRoleId, role.id));
    roleId = role.id;
  }
  await db
    .update(staff)
    .set({ accessRoleId: roleId, role: name, pageAccess: pages, accountRole: legacyAccountRole(slug) })
    .where(eq(staff.id, person.id));
  await db.update(appUsers).set({ accessRole: loginAccessRole(slug) }).where(eq(appUsers.staffId, person.id));
  revalidatePath("/staff");
  revalidatePath(`/staff/${person.id}`);
  revalidatePath(`/staff/${person.id}/access`);
  return { ok: true as const, roleId, message: "Roles and access saved." };
}
