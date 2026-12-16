"use client";

import Link from "next/link";
import { formatInr } from "@/lib/money";
import type { VehicleRecord } from "@/models/vehicles";
import { PageFrame } from "@/views/shell/page-frame";

export function VehicleList({ vehicles, seeAll, canCreate }: { vehicles: VehicleRecord[]; seeAll: boolean; canCreate: boolean }) {
  return (
    <PageFrame
      eyebrow="Work"
      title="Vehicles"
      description={seeAll ? "Every vehicle, its hourly rate, and the people who can see it." : "Vehicles you can see."}
      action={canCreate ? <Link href="/vehicles/new" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm text-primary-foreground">Add vehicle</Link> : null}
    >
      {vehicles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{seeAll ? "No vehicles yet." : "No vehicle is assigned to you yet."}</p>
      ) : (
        <ul className="grid gap-3">
          {vehicles.map((vehicle) => (
            <li key={vehicle.id}>
              <Link href={`/vehicles/${vehicle.id}`} className="block rounded-xl border bg-card p-4 transition-colors hover:bg-secondary">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-medium">{vehicle.name}</h2>
                  <p className="text-sm">{formatInr(vehicle.hourlyRate)} / hour</p>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[vehicle.registration, vehicle.kind, [vehicle.make, vehicle.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "No details yet"}
                </p>
                <p className="mt-2 text-sm">{vehicle.drivers.length > 0 ? vehicle.drivers.map((driver) => driver.name).join(", ") : "No one selected"}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageFrame>
  );
}
