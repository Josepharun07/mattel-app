"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { vehicleDrivers, vehicles } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { seesEveryVehicle, seesPage } from "@/lib/auth/pages";
import { findVehicle, listAssignableStaff, listVehicles, listVehiclesForStaff, roleSlugForStaff, type VehicleRecord } from "@/models/vehicles";

const vehicleInput = z.object({
  name: z.string().trim().min(1).max(120),
  registration: z.string().trim().max(40),
  kind: z.string().trim().max(80),
  make: z.string().trim().max(80),
  model: z.string().trim().max(80),
  hourlyRate: z.number().min(0).max(100000000),
  notes: z.string().trim().max(2000),
  driverIds: z.array(z.uuid()),
});

export type VehicleInput = z.infer<typeof vehicleInput>;

async function fleetView() {
  const session = await getCurrentSession();
  if (!session || !(await allowed("vehicles.read"))) return null;
  const slug = session.staffId ? await roleSlugForStaff(session.staffId) : null;
  const canCreate = seesPage(session.pages, "vehicles.create");
  return {
    session,
    seeAll: seesEveryVehicle(session.pages, slug) || canCreate,
    canCreate,
  };
}

function refresh(staffIds: string[]) {
  revalidatePath("/vehicles");
  for (const id of staffIds) revalidatePath(`/staff/${id}`);
}

async function knownStaffIds(ids: string[]) {
  const people = await listAssignableStaff();
  const allowedIds = new Set(people.map((person) => person.id));
  return [...new Set(ids.filter((id) => allowedIds.has(id)))];
}

async function writeDrivers(vehicleId: string, driverIds: string[]) {
  await db.delete(vehicleDrivers).where(eq(vehicleDrivers.vehicleId, vehicleId));
  if (driverIds.length === 0) return;
  await db.insert(vehicleDrivers).values(driverIds.map((staffId) => ({ vehicleId, staffId })));
}

export async function loadFleet() {
  const view = await fleetView();
  if (!view) return { vehicles: [] as VehicleRecord[], seeAll: false, canCreate: false, drivers: [] as { id: string; name: string }[] };
  try {
    const rows = view.seeAll ? await listVehicles() : view.session.staffId ? await listVehiclesForStaff(view.session.staffId) : [];
    return { vehicles: rows, seeAll: view.seeAll, canCreate: view.canCreate, drivers: view.canCreate ? await listAssignableStaff() : [] };
  } catch (error) {
    console.error("Vehicles could not be loaded.", error);
    return { vehicles: [] as VehicleRecord[], seeAll: view.seeAll, canCreate: view.canCreate, drivers: [] };
  }
}

export async function loadVehicle(id: string) {
  const view = await fleetView();
  if (!view) return null;
  const vehicle = await findVehicle(id);
  if (!vehicle) return null;
  if (!view.seeAll && !vehicle.drivers.some((driver) => driver.id === view.session.staffId)) return null;
  return { vehicle, canCreate: view.canCreate, drivers: view.canCreate ? await listAssignableStaff() : [] };
}

export async function assignedVehicles(staffId: string) {
  const session = await getCurrentSession();
  if (!session) return [];
  if (session.staffId !== staffId && !(await allowed("staff.read"))) return [];
  try {
    return await listVehiclesForStaff(staffId);
  } catch (error) {
    console.error("Assigned vehicles could not be loaded.", error);
    return [];
  }
}

export async function saveVehicle(input: VehicleInput, id?: string) {
  if (!(await allowed("vehicles.write"))) return { ok: false as const, message: "You do not have access to this." };
  const parsed = vehicleInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Enter the vehicle name and a valid hourly rate." };
  const driverIds = await knownStaffIds(parsed.data.driverIds);
  const values = {
    name: parsed.data.name,
    registration: parsed.data.registration,
    kind: parsed.data.kind,
    make: parsed.data.make,
    model: parsed.data.model,
    hourlyRate: parsed.data.hourlyRate.toFixed(2),
    notes: parsed.data.notes,
  };
  let vehicleId = id ?? "";
  if (id) {
    const [existing] = await db.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt))).limit(1);
    if (!existing) return { ok: false as const, message: "That vehicle was not found." };
    const previous = await findVehicle(id);
    await db.update(vehicles).set(values).where(eq(vehicles.id, id));
    await writeDrivers(id, driverIds);
    refresh([...(previous?.drivers.map((driver) => driver.id) ?? []), ...driverIds]);
  } else {
    const [created] = await db.insert(vehicles).values(values).returning({ id: vehicles.id });
    vehicleId = created?.id ?? "";
    if (!vehicleId) return { ok: false as const, message: "The vehicle could not be saved." };
    await writeDrivers(vehicleId, driverIds);
    refresh(driverIds);
  }
  revalidatePath(`/vehicles/${vehicleId}`);
  return { ok: true as const, message: "Vehicle saved.", id: vehicleId };
}

export async function removeVehicle(id: string) {
  if (!(await allowed("vehicles.write"))) return { ok: false as const, message: "You do not have access to this." };
  const previous = await findVehicle(id);
  if (!previous) return { ok: false as const, message: "That vehicle was not found." };
  await db.update(vehicles).set({ deletedAt: new Date() }).where(eq(vehicles.id, id));
  refresh(previous.drivers.map((driver) => driver.id));
  return { ok: true as const, message: "Vehicle removed." };
}
