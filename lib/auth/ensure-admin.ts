import { and, eq, isNull, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../../db/schema";
import { ensureNeonSuperuser, syncLoginPassword } from "@/lib/auth/accounts";
import { allPageGrants } from "@/lib/auth/pages";
import { builtInAccessRoles, fullOfficeSlugs } from "@/lib/auth/access-roles";
import { nextPublicCode } from "@/lib/records/public-code";
import { hashPassword } from "./passwords";

let accessRolesReady: Promise<void> | undefined;

export function ensureAccessRoles(database: PostgresJsDatabase<typeof schema>) {
  accessRolesReady ??= prepareAccessRoles(database).catch((error) => {
    accessRolesReady = undefined;
    console.error("Access roles could not be prepared.", error);
  });
  return accessRolesReady;
}

async function prepareAccessRoles(database: PostgresJsDatabase<typeof schema>) {
  await database.execute(sql`
    CREATE TABLE IF NOT EXISTS access_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL UNIQUE,
      slug text NOT NULL UNIQUE,
      pages text[] DEFAULT '{}'::text[] NOT NULL,
      built_in boolean DEFAULT false NOT NULL,
      created_at timestamptz DEFAULT now() NOT NULL,
      deleted_at timestamptz
    )
  `);
  await database.execute(sql`
    ALTER TABLE staff ADD COLUMN IF NOT EXISTS access_role_id uuid REFERENCES access_roles(id) ON DELETE SET NULL
  `);
  for (const role of builtInAccessRoles) {
    const [existing] = await database.select({ id: schema.accessRoles.id }).from(schema.accessRoles).where(eq(schema.accessRoles.slug, role.slug)).limit(1);
    if (!existing) {
      await database.insert(schema.accessRoles).values({ name: role.name, slug: role.slug, pages: [...role.pages], level: role.level, builtIn: true });
    }
  }
  await introduceVehicleAccess(database);
  await keepFullOffice(database);
}

async function introduceVehicleAccess(database: PostgresJsDatabase<typeof schema>) {
  await database.execute(sql`
    CREATE TABLE IF NOT EXISTS schema_seeds (
      id text PRIMARY KEY
    )
  `);
  await database.execute(sql`
    CREATE TABLE IF NOT EXISTS vehicles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      registration text NOT NULL DEFAULT '',
      kind text NOT NULL DEFAULT '',
      make text NOT NULL DEFAULT '',
      model text NOT NULL DEFAULT '',
      hourly_rate numeric(14, 2) NOT NULL DEFAULT 0,
      notes text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz
    )
  `);
  await database.execute(sql`
    CREATE TABLE IF NOT EXISTS vehicle_drivers (
      vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
      PRIMARY KEY (vehicle_id, staff_id)
    )
  `);
  await database.execute(sql`
    CREATE INDEX IF NOT EXISTS vehicle_drivers_staff_idx ON vehicle_drivers (staff_id)
  `);
  const seeded = await database.execute<{ id: string }>(sql`SELECT id FROM schema_seeds WHERE id = 'vehicles-menu'`);
  if (seeded.length > 0) return;
  const roles = await database
    .select({ id: schema.accessRoles.id, slug: schema.accessRoles.slug, pages: schema.accessRoles.pages })
    .from(schema.accessRoles)
    .where(isNull(schema.accessRoles.deletedAt));
  for (const role of roles) {
    const pages = new Set(role.pages ?? []);
    if (role.slug === "super-admin" || role.slug === "admin" || role.slug === "owner") {
      pages.add("vehicles");
      pages.add("vehicles.create");
      pages.add("equipment.create");
    }
    if (role.slug === "driver") pages.add("vehicles");
    if (pages.has("equipment")) pages.add("equipment.create");
    const next = [...pages];
    const current = role.pages ?? [];
    if (next.length === current.length && next.every((page) => current.includes(page))) continue;
    await database.update(schema.accessRoles).set({ pages: next }).where(eq(schema.accessRoles.id, role.id));
    await database.update(schema.staff).set({ pageAccess: next }).where(eq(schema.staff.accessRoleId, role.id));
  }
  await database.execute(sql`INSERT INTO schema_seeds (id) VALUES ('vehicles-menu') ON CONFLICT (id) DO NOTHING`);
}

async function keepFullOffice(database: PostgresJsDatabase<typeof schema>) {
  const full = [...allPageGrants];
  const roles = await database
    .select({ id: schema.accessRoles.id, slug: schema.accessRoles.slug, pages: schema.accessRoles.pages })
    .from(schema.accessRoles)
    .where(isNull(schema.accessRoles.deletedAt));
  for (const role of roles) {
    if (!fullOfficeSlugs.has(role.slug)) continue;
    const current = role.pages ?? [];
    if (full.length === current.length && full.every((page) => current.includes(page))) continue;
    await database.update(schema.accessRoles).set({ pages: full }).where(eq(schema.accessRoles.id, role.id));
    await database.update(schema.staff).set({ pageAccess: full }).where(eq(schema.staff.accessRoleId, role.id));
  }
}

async function roleIdFor(database: PostgresJsDatabase<typeof schema>, slug: string) {
  const [role] = await database.select({ id: schema.accessRoles.id }).from(schema.accessRoles).where(eq(schema.accessRoles.slug, slug)).limit(1);
  return role?.id ?? null;
}

export function adminCredentials() {
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase() ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!username || !password) {
    throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD must be set.");
  }
  return { username, password };
}

export async function attachStaffProfile(
  database: PostgresJsDatabase<typeof schema>,
  user: { id: string; username: string; name: string; role: string | null; staffId: string | null },
) {
  const slug = user.role === "OWNER" ? "owner" : "super-admin";
  const accessRoleId = user.role === "SUPER_ADMIN" || user.role === "OWNER" ? await roleIdFor(database, slug) : null;
  if (user.staffId) {
    const [linked] = await database.select({ id: schema.staff.id }).from(schema.staff).where(eq(schema.staff.id, user.staffId)).limit(1);
    if (linked) {
      if (accessRoleId) {
        await database.update(schema.staff).set({ accessRoleId }).where(and(eq(schema.staff.id, linked.id), isNull(schema.staff.accessRoleId)));
      }
      return user.staffId;
    }
  }
  const [byEmail] = await database
    .select({ id: schema.staff.id })
    .from(schema.staff)
    .where(eq(schema.staff.email, user.username))
    .limit(1);
  if (byEmail) {
    await database.update(schema.appUsers).set({ staffId: byEmail.id }).where(eq(schema.appUsers.id, user.id));
    return byEmail.id;
  }
  if (user.role !== "SUPER_ADMIN" && user.role !== "OWNER") return user.staffId;
  const codes = await database.select({ code: schema.staff.publicCode }).from(schema.staff);
  const [created] = await database
    .insert(schema.staff)
    .values({
      fullName: user.name || "Super admin",
      publicCode: nextPublicCode(codes.map((row) => row.code).filter((code): code is string => Boolean(code)), user.name || "Super admin"),
      role: user.role === "OWNER" ? "Owner" : "Super admin",
      accountRole: user.role === "OWNER" ? "OWNER" : "SUPER_USER",
      accessRoleId,
      hourlyRate: "0.00",
      dailyBaseRate: "0.00",
      email: user.username.includes("@") ? user.username : "",
    })
    .returning({ id: schema.staff.id });
  await database.update(schema.appUsers).set({ staffId: created.id }).where(eq(schema.appUsers.id, user.id));
  return created.id;
}

export async function ensureSuperAdmin(database: PostgresJsDatabase<typeof schema>) {
  await ensureAccessRoles(database);
  const { username, password } = adminCredentials();
  const passwordHash = hashPassword(password);
  const [existing] = await database
    .select({ id: schema.appUsers.id, staffId: schema.appUsers.staffId })
    .from(schema.appUsers)
    .where(eq(schema.appUsers.accessRole, "SUPER_ADMIN"))
    .limit(1);
  await ensureNeonSuperuser(username, password);
  const synced = await syncLoginPassword(username, password, "Super admin");
  if (!synced.ok) {
    console.error(synced.message);
  }
  if (existing) {
    await database
      .update(schema.appUsers)
      .set({ username, passwordHash, displayName: "Super admin", kind: "staff", accessRole: "SUPER_ADMIN" })
      .where(eq(schema.appUsers.id, existing.id));
    await attachStaffProfile(database, { id: existing.id, username, name: "Super admin", role: "SUPER_ADMIN", staffId: existing.staffId });
    return;
  }
  const [created] = await database
    .insert(schema.appUsers)
    .values({
      username,
      passwordHash,
      kind: "staff",
      displayName: "Super admin",
      accessRole: "SUPER_ADMIN",
    })
    .returning({ id: schema.appUsers.id });
  await attachStaffProfile(database, { id: created.id, username, name: "Super admin", role: "SUPER_ADMIN", staffId: null });
}
