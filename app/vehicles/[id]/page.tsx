import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { gate } from "@/lib/auth/gate";
import { loadVehicle } from "@/controllers/vehicles";
import { VehicleForm } from "@/views/vehicles/vehicle-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const loaded = await loadVehicle(id);
  return { title: loaded?.vehicle.name ?? "Vehicle" };
}

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const denied = await gate("vehicles.read");
  if (denied) return denied;
  const { id } = await params;
  const loaded = await loadVehicle(id);
  if (!loaded) notFound();
  return <VehicleForm vehicle={loaded.vehicle} drivers={loaded.drivers} canCreate={loaded.canCreate} />;
}
