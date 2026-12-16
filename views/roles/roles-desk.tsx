"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAccessRole } from "@/controllers/roles";
import { rolePageGroups } from "@/lib/auth/access-roles";
import { PageFrame } from "@/views/shell/page-frame";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import type { AccessRoleRow } from "@/models/access-roles";

function turnedOn(pages: string[]) {
  return rolePageGroups.flatMap((group) => group.pages.filter((page) => pages.includes(page.id)).map((page) => page.label));
}

export function RolesDesk({ roles }: { roles: AccessRoleRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  async function create() {
    const label = name.trim();
    if (!label) {
      toast("Enter a role name.", false);
      return;
    }
    setSaving(true);
    const result = await createAccessRole(label);
    setSaving(false);
    if (!result.ok) {
      toast(result.message, false);
      return;
    }
    setName("");
    router.push(`/roles/${result.id}`);
  }

  return (
    <PageFrame
      eyebrow="Administration"
      title="Roles and access"
      description="Every role, the pages it turns on, and the people who have it. Open a role to edit it. Saving a role updates everyone who has it."
      width="wide"
    >
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <Input aria-label="New role name" className="max-w-xs bg-white" placeholder="New role name" value={name} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" disabled={saving}>{saving ? "Creating" : "Create role"}</Button>
      </form>
      <div className="grid gap-3">
        {roles.map((role) => {
          const pages = turnedOn(role.pages);
          return (
            <Link key={role.id} href={`/roles/${role.id}`} className="rounded-xl border bg-card p-4 transition-colors hover:bg-secondary">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-medium">{role.name}</h2>
                <p className="text-sm text-muted-foreground">Level {role.level} · {role.employeeCount} {role.employeeCount === 1 ? "person" : "people"}</p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{pages.length > 0 ? pages.join(", ") : "No pages turned on"}</p>
            </Link>
          );
        })}
      </div>
    </PageFrame>
  );
}
