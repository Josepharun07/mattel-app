"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { deleteAccessRole, saveAccessRole } from "@/controllers/roles";
import { rolePageGroups } from "@/lib/auth/access-roles";
import { leavePage } from "@/lib/navigation/page-memory";
import { PageFrame } from "@/views/shell/page-frame";
import { useConfirm } from "@/views/shell/confirm";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import { Switch } from "@/views/ui/switch";
import type { AccessRoleRow } from "@/models/access-roles";

export function RoleAccess({
  role,
  members,
  canEdit,
}: {
  role: AccessRoleRow;
  members: { id: string; name: string; active: boolean }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const confirm = useConfirm();
  const [name, setName] = useState(role.name);
  const [level, setLevel] = useState(role.slug === "super-admin" ? 100 : role.level);
  const [pages, setPages] = useState(role.pages);
  const [savedName, setSavedName] = useState(role.name);
  const [savedLevel, setSavedLevel] = useState(role.slug === "super-admin" ? 100 : role.level);
  const [savedPages, setSavedPages] = useState(role.pages);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const lockedSuper = role.slug === "super-admin";
  const dirty = name.trim() !== savedName || level !== savedLevel || pages.length !== savedPages.length || pages.some((page) => !savedPages.includes(page));

  function toggle(page: string, checked: boolean) {
    setPages((current) => checked ? [...current, page] : current.filter((item) => item !== page));
  }

  async function save() {
    if (!canEdit || !dirty) return;
    setSaving(true);
    const result = await saveAccessRole(role.id, name, pages, lockedSuper ? 100 : level);
    setSaving(false);
    toast(result.message, result.ok);
    if (!result.ok) return;
    router.push(leavePage(pathname) ?? "/roles");
  }

  async function remove() {
    const accepted = await confirm({
      title: "Delete this role?",
      detail: members.length > 0 ? "Move everyone on this role to another role first." : "This removes the role. It cannot be restored from here.",
    });
    if (!accepted) return;
    setBusy(true);
    const result = await deleteAccessRole(role.id);
    setBusy(false);
    toast(result.message, result.ok);
    if (result.ok) router.push("/roles");
  }

  return (
    <PageFrame
      eyebrow="Administration"
      title={role.name}
      description={`${members.length} ${members.length === 1 ? "person has" : "people have"} this role. The pages turned on here open for each of them. Saving updates everyone who has it.`}
      width="wide"
      action={
        <div className="flex gap-2">
          <Link href="/roles" className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm">All roles</Link>
          {role.builtIn || !canEdit ? null : <Button type="button" variant="outline" disabled={busy || saving} onClick={() => void remove()}>Delete role</Button>}
          {canEdit ? (
            <Button
              type="button"
              variant={dirty ? "default" : "outline"}
              disabled={!dirty || saving}
              className={dirty ? "ring-2 ring-[var(--app-accent)] ring-offset-2" : undefined}
              onClick={() => void save()}
            >
              {saving ? "Saving" : "Save"}
            </Button>
          ) : null}
        </div>
      }
    >
      {canEdit ? null : <p className="text-sm text-muted-foreground">You can look at this role. Only someone at a higher level can change it.</p>}
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-sm font-medium">Role</h2>
          <label className="block space-y-1 text-sm">
            <span className="text-xs text-muted-foreground">Name</span>
            <Input aria-label="Role name" value={name} disabled={!canEdit} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-xs text-muted-foreground">Level</span>
            <Input
              aria-label="Level"
              type="number"
              min={1}
              max={100}
              value={lockedSuper ? 100 : level}
              disabled={!canEdit || lockedSuper}
              onChange={(event) => setLevel(Number(event.target.value))}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            {lockedSuper ? "Super admin stays at level 100 and cannot be deleted." : role.builtIn ? "This built-in role stays on the list." : "A higher level can change people below it."}
          </p>
          <div className="border-t pt-3">
            <h2 className="text-sm font-medium">People with this role</h2>
            {members.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No one has this role.</p> : null}
            <ul className="mt-2 space-y-2 text-sm">
              {members.map((person) => (
                <li key={person.id}>
                  <Link href={`/staff/${person.id}`} className="hover:underline">{person.name}</Link>
                  {person.active ? null : <span className="text-muted-foreground"> · Inactive</span>}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <div className="grid gap-4 sm:grid-cols-2">
          {rolePageGroups.map((group) => (
            <section key={group.label} className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.label}</h2>
              {group.pages.map((page) => (
                <label key={page.id} className="flex items-center justify-between gap-3 text-sm">
                  {page.label}
                  <Switch checked={pages.includes(page.id)} disabled={!canEdit} onCheckedChange={(checked) => toggle(page.id, checked)} />
                </label>
              ))}
            </section>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}
