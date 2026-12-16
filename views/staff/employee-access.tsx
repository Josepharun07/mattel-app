"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { setCalendarSeeAll } from "@/controllers/calendar";
import { saveEmployeeAccess } from "@/controllers/roles";
import { rolePageGroups } from "@/lib/auth/access-roles";
import { leavePage } from "@/lib/navigation/page-memory";
import { PageFrame } from "@/views/shell/page-frame";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import { Switch } from "@/views/ui/switch";
import type { AccessRoleRow } from "@/models/access-roles";

export function EmployeeAccess({
  staffId,
  employeeName,
  roleId,
  roles,
  editable,
  viewerLevel,
  superAdmin,
  calendar,
}: {
  staffId: string;
  employeeName: string;
  roleId: string;
  roles: AccessRoleRow[];
  editable: boolean;
  viewerLevel: number;
  superAdmin: boolean;
  calendar: { seeAll: boolean; locked: boolean; canChange: boolean } | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const ordered = useMemo(() => [...roles].sort((left, right) => right.level - left.level || left.name.localeCompare(right.name)), [roles]);
  const starting = ordered.find((role) => role.id === roleId) ?? ordered[0];
  const [selectedId, setSelectedId] = useState(starting?.id ?? "");
  const [creating, setCreating] = useState(ordered.length === 0);
  const [newName, setNewName] = useState("");
  const [level, setLevel] = useState(starting?.level ?? 20);
  const [pages, setPages] = useState<string[]>(starting?.pages ?? ["dashboard"]);
  const [saving, setSaving] = useState(false);
  const [seeAll, setSeeAll] = useState(calendar?.seeAll ?? false);
  const [savingCalendar, setSavingCalendar] = useState(false);
  const selected = ordered.find((role) => role.id === selectedId);
  const ceiling = superAdmin ? 100 : Math.max(viewerLevel - 1, 1);
  const lockedSuper = selected?.slug === "super-admin";
  const dirty = creating
    || selectedId !== roleId
    || level !== (selected?.level ?? level)
    || pages.length !== (selected?.pages.length ?? 0)
    || pages.some((page) => !selected?.pages.includes(page));

  function choose(id: string) {
    const role = ordered.find((item) => item.id === id);
    setCreating(false);
    setSelectedId(id);
    if (!role) return;
    setLevel(role.slug === "super-admin" ? 100 : role.level);
    setPages(role.pages);
  }

  function toggle(page: string, checked: boolean) {
    setPages((current) => (checked ? [...current, page] : current.filter((item) => item !== page)));
  }

  async function toggleCalendar(checked: boolean) {
    if (!calendar?.canChange) return;
    setSavingCalendar(true);
    const result = await setCalendarSeeAll(staffId, checked);
    setSavingCalendar(false);
    toast(result.message, result.ok);
    if (result.ok) setSeeAll(checked);
  }

  async function save() {
    if (!editable || !dirty) return;
    setSaving(true);
    const result = await saveEmployeeAccess({
      staffId,
      roleId: creating ? undefined : selectedId,
      newRoleName: creating ? newName : undefined,
      level: lockedSuper ? 100 : level,
      pages,
    });
    setSaving(false);
    toast(result.message, result.ok);
    if (result.ok) {
      router.push(leavePage(pathname) ?? `/staff/${staffId}`);
    }
  }

  return (
    <PageFrame
      eyebrow="People"
      title="Roles and access"
      description={`${employeeName} has one role. The role’s level decides who is above whom, and its pages decide what they can open. Saving a role updates everyone who has it.`}
      width="wide"
      action={
        <div className="flex gap-2">
          <Link href={`/staff/${staffId}`} className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm">Back to employee</Link>
          {editable ? (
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
      {editable ? null : <p className="text-sm text-muted-foreground">You can look at this access. Only someone at a higher level can change it.</p>}
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-sm font-medium">Role</h2>
          <select
            aria-label="Role"
            className="h-9 w-full rounded-lg border bg-card px-3 text-sm"
            value={creating ? "new" : selectedId}
            disabled={!editable}
            onChange={(event) => {
              if (event.target.value === "new") {
                setCreating(true);
                setLevel(Math.min(20, ceiling));
                setPages(["dashboard"]);
                return;
              }
              choose(event.target.value);
            }}
          >
            {ordered.map((role) => (
              <option key={role.id} value={role.id}>{role.name} · level {role.level}</option>
            ))}
            {editable ? <option value="new">New role</option> : null}
          </select>
          {creating ? (
            <label className="block space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Role name</span>
              <Input aria-label="Role name" value={newName} disabled={!editable} onChange={(event) => setNewName(event.target.value)} />
            </label>
          ) : (
            <p className="text-sm text-muted-foreground">
              {selected ? `${selected.employeeCount} ${selected.employeeCount === 1 ? "employee has" : "employees have"} this role.` : "No role assigned."}
            </p>
          )}
          <label className="block space-y-1 text-sm">
            <span className="text-xs text-muted-foreground">Level</span>
            <Input
              aria-label="Level"
              type="number"
              min={1}
              max={ceiling}
              value={lockedSuper ? 100 : level}
              disabled={!editable || lockedSuper}
              onChange={(event) => setLevel(Number(event.target.value))}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            {lockedSuper
              ? "Super admin stays at level 100."
              : `Use a level from 1 to ${ceiling}. A higher level can open this page for people below it and can read their hidden notes.`}
          </p>
          {calendar ? (
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <div>
                <p className="text-sm">See every activity</p>
                <p className="text-xs text-muted-foreground">
                  {calendar.locked
                    ? "A super admin already sees every scheduled activity."
                    : "Opens every scheduled activity, including ones this account is not assigned to."}
                </p>
              </div>
              <Switch
                aria-label="See every activity"
                checked={calendar.locked || seeAll}
                disabled={!calendar.canChange || savingCalendar}
                onCheckedChange={(checked) => void toggleCalendar(checked)}
              />
            </div>
          ) : (
            <p className="border-t pt-3 text-xs text-muted-foreground">This employee has no login, so the calendar shows assigned activities only.</p>
          )}
        </section>
        <div className="grid gap-4 sm:grid-cols-2">
          {rolePageGroups.map((group) => (
            <section key={group.label} className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.label}</h2>
              {group.pages.map((page) => (
                <label key={page.id} className="flex items-center justify-between gap-3 text-sm">
                  {page.label}
                  <Switch checked={pages.includes(page.id)} disabled={!editable} onCheckedChange={(checked) => toggle(page.id, checked)} />
                </label>
              ))}
            </section>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}
