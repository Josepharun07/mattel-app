import type { Metadata } from "next";
import { gate } from "@/lib/auth/gate";
import { loadFleet } from "@/controllers/vehicles";
import { VehicleForm } from "@/views/vehicles/vehicle-form";

export const metadata: Metadata = { title: "New vehicle" };

export default async function NewVehiclePage() {
  const denied = await gate("vehicles.write");
  if (denied) return denied;
  const fleet = await loadFleet();
  return <VehicleForm drivers={fleet.drivers} canCreate />;
}
