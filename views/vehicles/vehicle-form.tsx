"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { removeVehicle, saveVehicle, type VehicleInput } from "@/controllers/vehicles";
import type { VehicleDriver, VehicleRecord } from "@/models/vehicles";
import { formatInr } from "@/lib/money";
import { PageFrame } from "@/views/shell/page-frame";
import { useConfirm } from "@/views/shell/confirm";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import { Label } from "@/views/ui/label";
import { Textarea } from "@/views/ui/textarea";

function draftFrom(vehicle?: VehicleRecord): VehicleInput {
  return {
    name: vehicle?.name ?? "",
    registration: vehicle?.registration ?? "",
    kind: vehicle?.kind ?? "",
    make: vehicle?.make ?? "",
    model: vehicle?.model ?? "",
    hourlyRate: vehicle?.hourlyRate ?? 0,
    notes: vehicle?.notes ?? "",
    driverIds: vehicle?.drivers.map((driver) => driver.id) ?? [],
  };
}

export function VehicleForm({
  vehicle,
  drivers,
  canCreate,
}: {
  vehicle?: VehicleRecord;
  drivers: VehicleDriver[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState(draftFrom(vehicle));
  const [saving, setSaving] = useState(false);

  function toggleDriver(id: string, checked: boolean) {
    setDraft((current) => ({
      ...current,
      driverIds: checked ? [...current.driverIds, id] : current.driverIds.filter((item) => item !== id),
    }));
  }

  async function save() {
    const accepted = await confirm({
      title: vehicle ? "Save this vehicle?" : "Add this vehicle?",
      detail: "This stores the vehicle, its hourly rate, and the people who can see it.",
    });
    if (!accepted) return;
    setSaving(true);
    const result = await saveVehicle({ ...draft, hourlyRate: Number(draft.hourlyRate) || 0 }, vehicle?.id);
    setSaving(false);
    toast(result.message, result.ok);
    if (result.ok && result.id) router.push(`/vehicles/${result.id}`);
  }

  async function remove() {
    if (!vehicle) return;
    const accepted = await confirm({ title: "Remove this vehicle?", detail: "The people selected for it will no longer see it." });
    if (!accepted) return;
    setSaving(true);
    const result = await removeVehicle(vehicle.id);
    setSaving(false);
    toast(result.message, result.ok);
    if (result.ok) router.push("/vehicles");
  }

  const title = vehicle?.name || "New vehicle";
  const description = canCreate
    ? "Registration, type, hourly rate, and the people who can see this vehicle."
    : "Details of a vehicle you can see.";

  return (
    <PageFrame
      eyebrow="Work"
      title={title}
      description={description}
      action={<Link href="/vehicles" className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm">Vehicles</Link>}
    >
      {canCreate ? (
        <form className="grid max-w-3xl gap-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <Field label="Name">
            <Input aria-label="Name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Registration">
              <Input aria-label="Registration" value={draft.registration} onChange={(event) => setDraft({ ...draft, registration: event.target.value })} />
            </Field>
            <Field label="Type">
              <Input aria-label="Type" placeholder="Tipper, pickup, truck" value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })} />
            </Field>
            <Field label="Make">
              <Input aria-label="Make" value={draft.make} onChange={(event) => setDraft({ ...draft, make: event.target.value })} />
            </Field>
            <Field label="Model">
              <Input aria-label="Model" value={draft.model} onChange={(event) => setDraft({ ...draft, model: event.target.value })} />
            </Field>
          </div>
          <Field label="Hourly rate">
            <Input aria-label="Hourly rate" inputMode="decimal" value={String(draft.hourlyRate)} onChange={(event) => setDraft({ ...draft, hourlyRate: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="Notes">
            <Textarea aria-label="Notes" value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-xs text-muted-foreground">Who can see this vehicle</legend>
            <p className="text-xs text-muted-foreground">Anyone selected gets the Vehicles page. They see this vehicle.</p>
            {drivers.length === 0 ? <p className="text-sm text-muted-foreground">Add an employee before selecting someone.</p> : null}
            {drivers.map((person) => (
              <label key={person.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 rounded border"
                  checked={draft.driverIds.includes(person.id)}
                  onChange={(event) => toggleDriver(person.id, event.target.checked)}
                />
                {person.role ? `${person.name} · ${person.role}` : person.name}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>{saving ? "Saving" : vehicle ? "Save" : "Add vehicle"}</Button>
            {vehicle ? <Button type="button" variant="outline" disabled={saving} onClick={() => void remove()}>Remove</Button> : null}
          </div>
        </form>
      ) : vehicle ? (
        <dl className="grid max-w-3xl gap-4 rounded-xl border bg-card p-4 text-sm sm:grid-cols-2">
          <Detail label="Registration" value={vehicle.registration} />
          <Detail label="Type" value={vehicle.kind} />
          <Detail label="Make" value={vehicle.make} />
          <Detail label="Model" value={vehicle.model} />
          <Detail label="Hourly rate" value={formatInr(vehicle.hourlyRate)} />
          <Detail label="Who can see this" value={vehicle.drivers.map((person) => person.name).join(", ")} />
          <div className="sm:col-span-2">
            <Detail label="Notes" value={vehicle.notes} />
          </div>
        </dl>
      ) : null}
    </PageFrame>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </label>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value || "—"}</dd>
    </div>
  );
}
