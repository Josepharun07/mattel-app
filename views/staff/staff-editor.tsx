"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requestProfileUpdate, reviewProfileUpdate } from "@/controllers/account-controls";
import { saveStaffAction } from "@/controllers/staff";
import type { AccessRoleRow } from "@/models/access-roles";
import type { VehicleRecord } from "@/models/vehicles";
import { formatInr } from "@/lib/money";
import { PageFrame } from "@/views/shell/page-frame";
import { useConfirm } from "@/views/shell/confirm";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/views/ui/card";
import { Input } from "@/views/ui/input";
import { Label } from "@/views/ui/label";
import { Textarea } from "@/views/ui/textarea";
import { PasswordReset } from "@/views/staff/password-reset";
import { RecordActions } from "@/views/shell/record-actions";
import { EntryLog, type ActivityRecord } from "@/views/entries/entry-log";
import { RecordNotes } from "@/views/notes/record-notes";
import type { RecordNote } from "@/controllers/notes";
import type { AccessRole } from "@/lib/settings/appearance";
import type { StaffDirectory, StaffPhone, StaffRecord } from "@/lib/staff/directory";

function emptyDraft() {
  return {
    fullName: "",
    publicCode: "",
    address: "",
    phones: [{ id: crypto.randomUUID(), label: "Mobile", number: "" }] as StaffPhone[],
    email: "",
    panNumber: "",
    aadhaarNumber: "",
    upiId: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    emergencyName: "",
    emergencyPhone: "",
    emergencyRelation: "",
    dailyBaseRate: 0,
    hourlyRate: 0,
    joiningDate: "",
    bloodGroup: "",
    notes: "",
  };
}

function fromRecord(person: StaffRecord) {
  return {
    ...person,
    publicCode: person.publicCode ?? "",
    phones: person.phones.length > 0 ? person.phones : [{ id: crypto.randomUUID(), label: "Mobile", number: "" }],
  };
}

export function StaffEditor({
  person,
  canEdit = false,
  requestMode = false,
  admin = false,
  pending,
  accessRoles,
  notes = { notes: [], canHide: false, grant: null },
  records = { entries: [], advanceBalance: 0 },
  vehicles = null,
  canOpenVehicles = false,
}: {
  directory: StaffDirectory;
  role: AccessRole;
  person?: StaffRecord;
  canEdit?: boolean;
  requestMode?: boolean;
  admin?: boolean;
  pending?: { id: string; fullName: string; email: string; address: string } | null;
  accessRoles: Pick<AccessRoleRow, "id" | "name" | "slug">[];
  notes?: { notes: RecordNote[]; canHide: boolean; grant: { userId: string; enabled: boolean } | null };
  records?: { entries: ActivityRecord[]; advanceBalance: number };
  vehicles?: VehicleRecord[] | null;
  canOpenVehicles?: boolean;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const creating = !person;
  const [editing, setEditing] = useState(creating && canEdit);
  const [inform, setInform] = useState(false);
  const [draft, setDraft] = useState(person ? fromRecord(person) : emptyDraft);
  const fallbackRole = accessRoles.find((item) => item.slug === "construction")?.id ?? accessRoles[0]?.id ?? "";
  const [accessRoleId, setAccessRoleId] = useState(person?.accessRoleId || fallbackRole);
  const roleName = accessRoles.find((item) => item.id === accessRoleId)?.name ?? person?.accessRoleName ?? "No role";

  function set<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft({ ...draft, [key]: value });
  }

  async function save() {
    const accepted = await confirm({ title: creating ? "Save this employee?" : "Save these employee changes?", detail: creating && inform ? "This saves the person and sends the onboarding email when an address is present." : "This writes the employee record." });
    if (!accepted) return;
    if (requestMode && person) {
      const requested = await requestProfileUpdate(person.id, draft);
      toast(requested.message, requested.ok);
      if (requested.ok) setEditing(false);
      return;
    }
    const result = await saveStaffAction({ ...draft, accessRoleId }, person?.id, creating && inform);
    if (!result.ok) {
      toast(result.message, false);
      return;
    }
    toast(result.message, true);
    setEditing(false);
    router.push(`/staff/${result.record.id}`);
    router.refresh();
  }

  async function review(decision: "APPROVED" | "REJECTED") {
    if (!pending) return;
    const accepted = await confirm({
      title: decision === "APPROVED" ? "Approve this profile update?" : "Decline this profile update?",
      detail: decision === "APPROVED" ? "The employee record is updated from the request." : "The current record stays as it is.",
    });
    if (!accepted) return;
    const result = await reviewProfileUpdate(pending.id, decision);
    toast(result.message, result.ok);
    if (result.ok) router.refresh();
  }

  return (
    <PageFrame
      eyebrow="People"
      title={creating ? "New employee" : draft.fullName || "Employee profile"}
      description={creating ? "Create the employee record. Inform employee sends an onboarding email when an email address is present." : roleName}
      width="wide"
      action={
        <div className="flex max-w-xl flex-wrap items-center justify-end gap-2">
          {!creating && canEdit && !editing ? (
            <Button type="button" onClick={() => setEditing(true)}>Edit</Button>
          ) : null}
          {person ? (
            <Link href={`/staff/${person.id}/access`} className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm">
              Roles and access
            </Link>
          ) : null}
          {person && admin ? (
            <>
              <RecordActions kind="employee" id={person.id} active={person.active !== false} label={person.fullName} />
              <PasswordReset staffId={person.id} />
            </>
          ) : null}
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Personal information">
          <Line label="Full name" value={draft.fullName} editing={editing} onChange={(value) => set("fullName", value)} />
          <Line label="Employee id" value={draft.publicCode ?? ""} editing={editing && !requestMode} onChange={(value) => set("publicCode", value.toUpperCase())} />
          <Line label="Blood group" value={draft.bloodGroup} editing={editing} onChange={(value) => set("bloodGroup", value)} />
          <Line label="PAN" value={draft.panNumber} editing={editing} onChange={(value) => set("panNumber", value)} />
          <Line label="Aadhaar" value={draft.aadhaarNumber} editing={editing} onChange={(value) => set("aadhaarNumber", value)} />
        </Section>
        <Section title="Contact">
          <Line label="Email" value={draft.email} editing={editing} onChange={(value) => set("email", value)} />
          <Line label="Phone" value={draft.phones[0]?.number ?? ""} editing={editing} onChange={(value) => set("phones", [{ ...draft.phones[0], id: draft.phones[0]?.id ?? crypto.randomUUID(), label: "Mobile", number: value }])} />
          <Line label="Address" value={draft.address} editing={editing} onChange={(value) => set("address", value)} />
        </Section>
        <Section title="Employment">
          <Line label="Joining date" value={draft.joiningDate} editing={editing} onChange={(value) => set("joiningDate", value)} type="date" />
          <Line label="Daily rate" value={String(draft.dailyBaseRate)} editing={editing} onChange={(value) => set("dailyBaseRate", Number(value) || 0)} />
          <Line label="Hourly rate" value={String(draft.hourlyRate)} editing={editing} onChange={(value) => set("hourlyRate", Number(value) || 0)} />
          <div className="py-2">
            <p className="text-xs text-muted-foreground">Role</p>
            {creating && editing ? (
              <select
                aria-label="Role"
                className="mt-2 h-9 w-full rounded-md border bg-white px-3 text-sm"
                value={accessRoleId}
                onChange={(event) => setAccessRoleId(event.target.value)}
              >
                {accessRoles.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            ) : (
              <p className="text-sm">{roleName}</p>
            )}
          </div>
        </Section>
        <Section title="Bank and emergency">
          <Line label="Bank" value={draft.bankName} editing={editing} onChange={(value) => set("bankName", value)} />
          <Line label="Account" value={draft.accountNumber} editing={editing} onChange={(value) => set("accountNumber", value)} />
          <Line label="IFSC" value={draft.ifscCode} editing={editing} onChange={(value) => set("ifscCode", value)} />
          <Line label="UPI" value={draft.upiId} editing={editing} onChange={(value) => set("upiId", value)} />
          <Line label="Emergency name" value={draft.emergencyName} editing={editing} onChange={(value) => set("emergencyName", value)} />
          <Line label="Emergency phone" value={draft.emergencyPhone} editing={editing} onChange={(value) => set("emergencyPhone", value)} />
          <Line label="Relation" value={draft.emergencyRelation} editing={editing} onChange={(value) => set("emergencyRelation", value)} />
        </Section>
      </div>
      <Card>
        <CardHeader><CardTitle>Profile note</CardTitle></CardHeader>
        <CardContent>
          {editing ? <Textarea aria-label="Notes" value={draft.notes} onChange={(event) => set("notes", event.target.value)} /> : <p className="text-sm">{draft.notes || "—"}</p>}
        </CardContent>
      </Card>
      {pending && admin ? (
        <Card>
          <CardHeader><CardTitle>Waiting for approval</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>{pending.fullName} · {pending.email || "No email"} · {pending.address || "No address"}</p>
            <div className="flex gap-2">
              <Button type="button" onClick={() => void review("APPROVED")}>Approve</Button>
              <Button type="button" variant="outline" onClick={() => void review("REJECTED")}>Decline</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
      {editing ? (
        <div className="flex flex-wrap items-center gap-4">
          <Button type="button" onClick={() => void save()}>{requestMode ? "Request update" : "Save"}</Button>
          {creating ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 rounded border" checked={inform} onChange={(event) => setInform(event.target.checked)} />
              Inform employee
            </label>
          ) : null}
        </div>
      ) : null}
      {vehicles ? (
        <Card>
          <CardHeader><CardTitle>Vehicles</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {vehicles.length === 0 ? <p className="text-muted-foreground">No vehicle is selected for this employee yet.</p> : null}
            {vehicles.map((vehicle) => {
              const details = [vehicle.registration, vehicle.kind, [vehicle.make, vehicle.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
              const body = (
                <>
                  <p className="font-medium">{vehicle.name}</p>
                  <p className="text-muted-foreground">{details || "No details yet"} · {formatInr(vehicle.hourlyRate)} / hour</p>
                  {vehicle.notes ? <p>{vehicle.notes}</p> : null}
                </>
              );
              return canOpenVehicles ? (
                <Link key={vehicle.id} href={`/vehicles/${vehicle.id}`} className="block rounded-lg border p-3 hover:bg-secondary">{body}</Link>
              ) : (
                <div key={vehicle.id} className="rounded-lg border p-3">{body}</div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
      {person ? (
        <EntryLog subjectType="staff" subjectId={person.id} entries={records.entries} advanceBalance={records.advanceBalance} />
      ) : null}
      {person ? <RecordNotes subjectType="staff" subjectId={person.id} notes={notes.notes} canHide={notes.canHide} grant={notes.grant} /> : null}
    </PageFrame>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="divide-y">{children}</CardContent>
    </Card>
  );
}

function Line({
  label,
  value,
  editing,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[9rem_1fr] sm:items-center">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {editing ? <Input aria-label={label} type={type} value={value} onChange={(event) => onChange(event.target.value)} /> : <p className="text-sm">{value || "—"}</p>}
    </div>
  );
}
