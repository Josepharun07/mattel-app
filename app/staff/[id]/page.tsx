import { gate } from "@/lib/auth/gate";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pendingProfileRequest } from "@/controllers/account-controls";
import { getRecordNotes } from "@/controllers/notes";
import { listSubjectEntries } from "@/models/entries";
import { getEmployeeForProfile } from "@/controllers/staff";
import { listAccessRoles } from "@/models/access-roles";
import { StaffEditor } from "@/views/staff/staff-editor";
import { getCurrentSession } from "@/lib/auth/current";
import { seesPage } from "@/lib/auth/pages";
import { assignedVehicles } from "@/controllers/vehicles";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const profile = await getEmployeeForProfile(id);
  return { title: profile?.person?.fullName ?? "Employee" };
}

export default async function StaffProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCurrentSession();
  if (session?.staffId !== id) {
    const denied = await gate("staff.read");
    if (denied) return denied;
  }
  const profile = await getEmployeeForProfile(id);
  const person = profile?.person ?? null;
  if (!profile || !person) {
    notFound();
  }
  const admin = session?.role === "OWNER" || session?.role === "SUPER_ADMIN";
  const self = session?.staffId === id;
  const [pending, roles, notes, records, vehicles] = await Promise.all([
    pendingProfileRequest(id),
    listAccessRoles(),
    getRecordNotes("staff", id),
    listSubjectEntries("staff", id),
    assignedVehicles(id),
  ]);
  const role = roles.find((item) => item.id === person.accessRoleId);
  const showVehicles = role?.pages.includes("vehicles") || vehicles.length > 0;
  return (
    <StaffEditor
      directory={profile.directory}
      role={session?.role ?? "OPERATOR"}
      person={person}
      canEdit={admin || self}
      requestMode={self && !admin}
      admin={admin}
      pending={pending}
      accessRoles={roles}
      notes={notes}
      records={records}
      vehicles={showVehicles ? vehicles : null}
      canOpenVehicles={seesPage(session?.pages ?? [], "vehicles")}
    />
  );
}
