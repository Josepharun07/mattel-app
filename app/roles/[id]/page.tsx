import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { gate } from "@/lib/auth/gate";
import { getCurrentSession } from "@/lib/auth/current";
import { getRole } from "@/controllers/roles";
import { listRoleMembers } from "@/models/access-roles";
import { RoleAccess } from "@/views/roles/role-access";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const role = await getRole(id);
  return { title: role?.name ?? "Role" };
}

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const denied = await gate("roles.manage");
  if (denied) return denied;
  const { id } = await params;
  const role = await getRole(id);
  if (!role) notFound();
  const session = await getCurrentSession();
  const superAdmin = session?.role === "SUPER_ADMIN";
  const canEdit = Boolean(superAdmin || (session && session.level > role.level));
  const members = await listRoleMembers(id);
  return <RoleAccess role={role} members={members} canEdit={canEdit} />;
}
