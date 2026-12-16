import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { accessRoles, staff, vehicleDrivers, vehicles } from "@/db/schema";

export type VehicleDriver = { id: string; name: string; role?: string | null };

export type VehicleRecord = {
  id: string;
  name: string;
  registration: string;
  kind: string;
  make: string;
  model: string;
  hourlyRate: number;
  notes: string;
  drivers: VehicleDriver[];
};

function money(value: string | null) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

async function attachDrivers(rows: Omit<VehicleRecord, "drivers">[]): Promise<VehicleRecord[]> {
  if (rows.length === 0) return [];
  const links = await db
    .select({ vehicleId: vehicleDrivers.vehicleId, id: staff.id, name: staff.fullName })
    .from(vehicleDrivers)
    .innerJoin(staff, eq(staff.id, vehicleDrivers.staffId))
    .where(and(inArray(vehicleDrivers.vehicleId, rows.map((row) => row.id)), isNull(staff.deletedAt)))
    .orderBy(asc(staff.fullName));
  return rows.map((row) => ({
    ...row,
    drivers: links.filter((link) => link.vehicleId === row.id).map((link) => ({ id: link.id, name: link.name })),
  }));
}

function mapRow(row: typeof vehicles.$inferSelect): Omit<VehicleRecord, "drivers"> {
  return {
    id: row.id,
    name: row.name,
    registration: row.registration,
    kind: row.kind,
    make: row.make,
    model: row.model,
    hourlyRate: money(row.hourlyRate),
    notes: row.notes,
  };
}

export async function listVehicles() {
  const rows = await db.select().from(vehicles).where(isNull(vehicles.deletedAt)).orderBy(asc(vehicles.name));
  return attachDrivers(rows.map(mapRow));
}

export async function listVehiclesForStaff(staffId: string) {
  const rows = await db
    .select({ vehicle: vehicles })
    .from(vehicleDrivers)
    .innerJoin(vehicles, eq(vehicles.id, vehicleDrivers.vehicleId))
    .where(and(eq(vehicleDrivers.staffId, staffId), isNull(vehicles.deletedAt)))
    .orderBy(asc(vehicles.name));
  return attachDrivers(rows.map((row) => mapRow(row.vehicle)));
}

export async function findVehicle(id: string) {
  const [row] = await db.select().from(vehicles).where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt))).limit(1);
  if (!row) return null;
  const [vehicle] = await attachDrivers([mapRow(row)]);
  return vehicle ?? null;
}

export async function listAssignableStaff() {
  return db
    .select({ id: staff.id, name: staff.fullName, role: accessRoles.name })
    .from(staff)
    .leftJoin(accessRoles, eq(accessRoles.id, staff.accessRoleId))
    .where(and(isNull(staff.deletedAt), eq(staff.active, true)))
    .orderBy(asc(staff.fullName));
}

export async function roleSlugForStaff(staffId: string) {
  const [row] = await db
    .select({ slug: accessRoles.slug })
    .from(staff)
    .leftJoin(accessRoles, eq(accessRoles.id, staff.accessRoleId))
    .where(eq(staff.id, staffId))
    .limit(1);
  return row?.slug ?? null;
}
