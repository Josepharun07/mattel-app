"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { removeSiteActivity, saveSiteActivity } from "@/controllers/calendar";
import {
  activityChip,
  activityKindLabel,
  activityKinds,
  activityStatuses,
  coversDate,
  currentMonthKey,
  formatClock,
  shiftMonth,
  type ActivityKind,
  type ActivityStatus,
} from "@/lib/calendar/schedule";
import { useConfirm } from "@/views/shell/confirm";
import { PageFrame } from "@/views/shell/page-frame";
import { Button } from "@/views/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/views/ui/dialog";
import { Input } from "@/views/ui/input";
import { Textarea } from "@/views/ui/textarea";
import { cn } from "@/lib/utils";

type Activity = {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  kind: string;
  title: string;
  notes: string;
  startsOn: string;
  endsOn: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  assignees: { id: string; name: string }[];
  canEdit: boolean;
};

type ProjectOption = { id: string; name: string; publicCode: string };
type Person = { id: string; name: string };

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function blank(date: string, projectId: string) {
  return {
    id: "",
    projectId,
    kind: "material_supply" as ActivityKind,
    title: "",
    notes: "",
    startsOn: date,
    endsOn: "",
    startsAt: "",
    endsAt: "",
    status: "PLANNED" as ActivityStatus,
    assigneeIds: [] as string[],
  };
}

export function CalendarDesk({
  month,
  label,
  days,
  activities,
  projects,
  staff,
  initialProject,
  startOpen,
}: {
  month: string;
  label: string;
  days: { date: string; inMonth: boolean; isToday: boolean; day: number }[];
  activities: Activity[];
  projects: ProjectOption[];
  staff: Person[];
  initialProject: string;
  startOpen: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [projectId, setProjectId] = useState(projects.some((project) => project.id === initialProject) ? initialProject : "");
  const [kinds, setKinds] = useState<string[]>(activityKinds.map((kind) => kind.id));
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<ReturnType<typeof blank> | null>(
    startOpen ? blank(days.find((day) => day.isToday)?.date ?? days.find((day) => day.inMonth)?.date ?? "", initialProject || projects[0]?.id || "") : null,
  );
  const [readOnly, setReadOnly] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return activities.filter((activity) => {
      if (projectId && activity.projectId !== projectId) return false;
      if (!kinds.includes(activity.kind)) return false;
      if (!needle) return true;
      const haystack = [activity.title, activity.projectName, activity.projectCode, activity.notes, ...activity.assignees.map((person) => person.name)]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [activities, kinds, projectId, query]);

  function openMonth(next: string, project = projectId) {
    const params = new URLSearchParams();
    params.set("month", next);
    if (project) params.set("project", project);
    router.push(`/calendar?${params.toString()}`);
  }

  function openCreate(date: string) {
    setReadOnly(false);
    setEditor(blank(date, projectId || projects[0]?.id || ""));
  }

  function openActivity(activity: Activity) {
    setReadOnly(!activity.canEdit);
    setEditor({
      id: activity.id,
      projectId: activity.projectId,
      kind: (activityKinds.some((kind) => kind.id === activity.kind) ? activity.kind : "other") as ActivityKind,
      title: activity.title,
      notes: activity.notes,
      startsOn: activity.startsOn,
      endsOn: activity.endsOn ?? "",
      startsAt: activity.startsAt,
      endsAt: activity.endsAt,
      status: (activityStatuses.some((status) => status.id === activity.status) ? activity.status : "PLANNED") as ActivityStatus,
      assigneeIds: activity.assignees.map((person) => person.id),
    });
  }

  async function save() {
    if (!editor) return;
    setSaving(true);
    const result = await saveSiteActivity({
      id: editor.id || undefined,
      projectId: editor.projectId,
      kind: editor.kind,
      title: editor.title,
      notes: editor.notes,
      startsOn: editor.startsOn,
      endsOn: editor.endsOn,
      startsAt: editor.startsAt,
      endsAt: editor.endsAt,
      status: editor.status,
      assigneeIds: editor.assigneeIds,
    });
    setNotice(result.message);
    if (result.ok) {
      setEditor(null);
      router.refresh();
    }
    setSaving(false);
  }

  async function remove() {
    if (!editor?.id) return;
    const accepted = await confirm({ title: "Remove this activity?", detail: "It leaves the calendar and the project schedule." });
    if (!accepted) return;
    const result = await removeSiteActivity(editor.id);
    setNotice(result.message);
    if (result.ok) {
      setEditor(null);
      router.refresh();
    }
  }

  return (
    <PageFrame
      eyebrow="Work"
      title="Calendar"
      description="Material deliveries, incoming loads, required attendance, and other work planned on a site."
      width="wide"
    >
      <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 rounded-xl border bg-card p-4">
          <Button type="button" onClick={() => openCreate(days.find((day) => day.isToday)?.date ?? days[0]?.date ?? "")} disabled={projects.length === 0}>
            <Plus />
            Add activity
          </Button>
          <label className="relative block">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input aria-label="Find activities" className="pl-8" placeholder="Find activities" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Activity types</p>
            {activityKinds.map((kind) => (
              <label key={kind.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={kinds.includes(kind.id)}
                  onChange={() => setKinds((current) => (current.includes(kind.id) ? current.filter((item) => item !== kind.id) : [...current, kind.id]))}
                />
                <span className={cn("size-2.5 rounded-full", kind.dot)} />
                {kind.label}
              </label>
            ))}
          </div>
          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">Project</span>
            <select
              aria-label="Project"
              className="h-9 w-full rounded-lg border bg-card px-3 text-sm"
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                openMonth(month, event.target.value);
              }}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.publicCode ? `${project.name} · ${project.publicCode}` : project.name}
                </option>
              ))}
            </select>
          </label>
        </aside>
        <section className="min-w-0 overflow-x-auto rounded-xl border bg-card">
          <div className="min-w-[40rem]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-3xl font-normal tracking-tight">{label}</h2>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => openMonth(shiftMonth(month, -1))}>
                <ChevronLeft />
              </Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => openMonth(shiftMonth(month, 1))}>
                <ChevronRight />
              </Button>
            </div>
            <Button type="button" variant="outline" onClick={() => openMonth(currentMonthKey())}>
              Today
            </Button>
          </div>
          <div className="grid grid-cols-7 border-b text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {weekdays.map((day, index) => (
              <div key={day} className={cn("px-2 py-2", days.some((item) => item.isToday && new Date(`${item.date}T00:00:00`).getDay() === index) && "text-[var(--app-accent)]")}>
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const items = visible.filter((activity) => coversDate(activity.startsOn, activity.endsOn, day.date));
              const shown = items.slice(0, 3);
              return (
                <div key={day.date} className={cn("min-h-28 border-r border-b p-1.5", !day.inMonth && "bg-muted/40")}>
                  <button
                    type="button"
                    className={cn(
                      "mb-1 inline-flex size-7 items-center justify-center rounded-md text-sm",
                      day.isToday && "bg-[var(--app-accent)] font-medium text-white",
                      !day.inMonth && !day.isToday && "text-muted-foreground",
                    )}
                    onClick={() => openCreate(day.date)}
                  >
                    {day.day}
                  </button>
                  <div className="space-y-1">
                    {shown.map((activity) => (
                      <button
                        key={activity.id}
                        type="button"
                        className={cn(
                          "block w-full truncate rounded px-1.5 py-0.5 text-left text-xs",
                          activityChip(activity.kind),
                          activity.status === "CANCELLED" && "line-through opacity-60",
                        )}
                        onClick={() => openActivity(activity)}
                      >
                        {activity.startsAt ? `${formatClock(activity.startsAt)} ` : ""}
                        {activity.title}
                      </button>
                    ))}
                    {items.length > shown.length ? (
                      <p className="px-1 text-xs text-muted-foreground">+{items.length - shown.length} more</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </section>
      </div>
      {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
      <Dialog open={Boolean(editor)} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <DialogContent className="max-h-[calc(100%-2rem)] w-[min(36rem,calc(100%-2rem))] overflow-auto">
          {editor ? (
            <>
              <DialogHeader>
                <DialogTitle>{editor.id ? (readOnly ? editor.title : "Edit activity") : "Add activity"}</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3">
                <label className="space-y-1 text-sm">
                  <span>Project</span>
                  <select
                    aria-label="Activity project"
                    className="h-9 w-full rounded-lg border bg-card px-3"
                    value={editor.projectId}
                    disabled={readOnly}
                    onChange={(event) => setEditor({ ...editor, projectId: event.target.value })}
                  >
                    <option value="">Choose a project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>{project.publicCode ? `${project.name} · ${project.publicCode}` : project.name}</option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Type</span>
                    <select
                      aria-label="Activity type"
                      className="h-9 w-full rounded-lg border bg-card px-3"
                      value={editor.kind}
                      disabled={readOnly}
                      onChange={(event) => setEditor({ ...editor, kind: event.target.value as ActivityKind })}
                    >
                      {activityKinds.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Status</span>
                    <select
                      aria-label="Activity status"
                      className="h-9 w-full rounded-lg border bg-card px-3"
                      value={editor.status}
                      disabled={readOnly}
                      onChange={(event) => setEditor({ ...editor, status: event.target.value as ActivityStatus })}
                    >
                      {activityStatuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="space-y-1 text-sm">
                  <span>Title</span>
                  <Input aria-label="Activity title" value={editor.title} disabled={readOnly} onChange={(event) => setEditor({ ...editor, title: event.target.value })} />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Starts</span>
                    <Input aria-label="Start date" type="date" value={editor.startsOn} disabled={readOnly} onChange={(event) => setEditor({ ...editor, startsOn: event.target.value })} />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Ends</span>
                    <Input aria-label="End date" type="date" value={editor.endsOn} disabled={readOnly} onChange={(event) => setEditor({ ...editor, endsOn: event.target.value })} />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>From</span>
                    <Input aria-label="Start time" type="time" value={editor.startsAt} disabled={readOnly} onChange={(event) => setEditor({ ...editor, startsAt: event.target.value })} />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Until</span>
                    <Input aria-label="End time" type="time" value={editor.endsAt} disabled={readOnly} onChange={(event) => setEditor({ ...editor, endsAt: event.target.value })} />
                  </label>
                </div>
                <label className="space-y-1 text-sm">
                  <span>Notes</span>
                  <Textarea aria-label="Notes" value={editor.notes} disabled={readOnly} onChange={(event) => setEditor({ ...editor, notes: event.target.value })} />
                </label>
                <fieldset className="space-y-2">
                  <legend className="text-sm">Assigned people</legend>
                  <p className="text-xs text-muted-foreground">Only these people see this activity, unless a super admin has let their account see every activity.</p>
                  <div className="max-h-36 space-y-1 overflow-auto rounded-lg border p-2">
                    {staff.length === 0 ? <p className="text-sm text-muted-foreground">No active employees.</p> : null}
                    {staff.map((person) => (
                      <label key={person.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={editor.assigneeIds.includes(person.id)}
                          onChange={() =>
                            setEditor({
                              ...editor,
                              assigneeIds: editor.assigneeIds.includes(person.id)
                                ? editor.assigneeIds.filter((id) => id !== person.id)
                                : [...editor.assigneeIds, person.id],
                            })
                          }
                        />
                        {person.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {readOnly ? (
                  <p className="text-sm text-muted-foreground">{activityKindLabel(editor.kind)}. You can see this because you are assigned to it.</p>
                ) : (
                  <div className="flex flex-wrap justify-end gap-2">
                    {editor.id ? <Button type="button" variant="outline" onClick={() => void remove()}>Remove</Button> : null}
                    <Button type="button" variant="outline" onClick={() => setEditor(null)}>Cancel</Button>
                    <Button type="button" disabled={saving || !editor.projectId || !editor.title.trim()} onClick={() => void save()}>
                      {saving ? "Saving" : "Save activity"}
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
}
