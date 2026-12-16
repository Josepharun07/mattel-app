import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { gate } from "@/lib/auth/gate";
import { getCurrentSession } from "@/lib/auth/current";
import { canEditEmployeeAccess } from "@/lib/auth/hierarchy";
import { getEmployeeForProfile } from "@/controllers/staff";
import { listAccessRoles } from "@/models/access-roles";
import { findStaffCalendarAccess } from "@/models/calendar";
import { EmployeeAccess } from "@/views/staff/employee-access";

export const metadata: Metadata = { title: "Roles and access" };

export default async function EmployeeAccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCurrentSession();
  if (session?.staffId !== id) {
    const denied = await gate("staff.read");
    if (denied) return denied;
  }
  const profile = await getEmployeeForProfile(id);
  const person = profile?.person;
  if (!profile || !person) notFound();
  const [roles, calendarAccount] = await Promise.all([listAccessRoles(), findStaffCalendarAccess(person.id)]);
  const current = roles.find((role) => role.id === person.accessRoleId);
  const superAdmin = session?.role === "SUPER_ADMIN";
  const editable = session
    ? canEditEmployeeAccess(
        { staffId: session.staffId, level: session.level, superAdmin },
        { staffId: person.id, level: current?.level ?? 0 },
      )
    : false;
  return (
    <EmployeeAccess
      staffId={person.id}
      employeeName={person.fullName}
      roleId={person.accessRoleId ?? ""}
      roles={roles}
      editable={editable}
      viewerLevel={session?.level ?? 0}
      superAdmin={superAdmin}
      calendar={
        calendarAccount
          ? {
              seeAll: calendarAccount.seeAll,
              locked: calendarAccount.role === "SUPER_ADMIN",
              canChange: Boolean(superAdmin && editable && calendarAccount.role !== "SUPER_ADMIN"),
            }
          : null
      }
    />
  );
}
