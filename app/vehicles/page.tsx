import type { Metadata } from "next";
import { gate } from "@/lib/auth/gate";
import { loadFleet } from "@/controllers/vehicles";
import { VehicleList } from "@/views/vehicles/vehicle-list";

export const metadata: Metadata = { title: "Vehicles" };

export default async function VehiclesPage() {
  const denied = await gate("vehicles.read");
  if (denied) return denied;
  const fleet = await loadFleet();
  return <VehicleList vehicles={fleet.vehicles} seeAll={fleet.seeAll} canCreate={fleet.canCreate} />;
}
