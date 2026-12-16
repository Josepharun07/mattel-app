"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { addRecordNote, deleteRecordNote, setRecordNoteHidden, updateRecordNote, type RecordNote } from "@/controllers/notes";
import { useConfirm } from "@/views/shell/confirm";
import { Button } from "@/views/ui/button";
import { Textarea } from "@/views/ui/textarea";

export function RecordNotes({
  subjectType,
  subjectId,
  notes,
  canHide,
  compact = false,
}: {
  subjectType: "project" | "client" | "staff";
  subjectId: string;
  notes: RecordNote[];
  canHide: boolean;
  grant?: { userId: string; enabled: boolean } | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [body, setBody] = useState("");
  const [hidden, setHidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  function stamp(value: string) {
    return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function openNote(note: RecordNote) {
    if (!note.canEdit) return;
    setEditingId(null);
    setOpenId((current) => (current === note.id ? null : note.id));
  }

  async function add() {
    setSaving(true);
    const result = await addRecordNote({ subjectType, subjectId, body, hidden: canHide && hidden });
    setNotice(result.message);
    if (result.ok) {
      setBody("");
      setHidden(false);
      router.refresh();
    }
    setSaving(false);
  }

  async function toggle(note: RecordNote) {
    const result = await setRecordNoteHidden(note.id, !note.hidden);
    setNotice(result.message);
    if (result.ok) router.refresh();
  }

  async function saveEdit(note: RecordNote) {
    setSaving(true);
    const result = await updateRecordNote(note.id, draft);
    setSaving(false);
    setNotice(result.message);
    if (result.ok) {
      setEditingId(null);
      router.refresh();
    }
  }

  async function remove(note: RecordNote) {
    const accepted = await confirm({ title: "Delete this note?", detail: "It leaves this page." });
    if (!accepted) return;
    const result = await deleteRecordNote(note.id);
    setNotice(result.message);
    if (result.ok) {
      setOpenId(null);
      router.refresh();
    }
  }

  return (
    <section className={compact ? "rounded-xl border bg-card p-4" : "space-y-3"}>
      <div className="space-y-1">
        <h2 className={compact ? "font-serif text-lg font-medium" : "text-sm font-medium"}>Notes</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {compact
            ? "A note stays on this project. Hide it, and only a higher level can still read it."
            : "Anyone who can open this page can add a note. A role at level 40 or above can hide a note. People at a higher level can still read it."}
        </p>
      </div>
      <div className={compact ? "mt-4 space-y-3 border-t pt-4" : "space-y-2 rounded-xl border bg-card p-4"}>
        <Textarea aria-label="Note" className={compact ? "min-h-20" : undefined} placeholder="Add a note" value={body} onChange={(event) => setBody(event.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {canHide ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
              Hide from people below me
            </label>
          ) : <span />}
          <Button type="button" size={compact ? "sm" : "default"} disabled={saving || body.trim().length === 0} onClick={() => void add()}>
            {saving ? "Saving" : "Add note"}
          </Button>
        </div>
      </div>
      <ul className={compact ? "mt-3 space-y-3 text-sm" : "divide-y rounded-xl border bg-card text-sm"}>
        {notes.length === 0 ? <li className={compact ? "text-sm text-muted-foreground" : "px-4 py-6 text-muted-foreground"}>No notes yet.</li> : null}
        {notes.map((note) => {
          const open = openId === note.id;
          return (
            <li key={note.id} className={compact ? "space-y-2 border-t pt-3" : "space-y-2 px-4 py-3"}>
              <div className="flex items-start gap-2">
                {note.canEdit ? (
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openNote(note)}>
                    <p className="whitespace-pre-wrap">{note.body}</p>
                    <p className="mt-1 text-muted-foreground">{note.authorName} · {stamp(note.createdAt)}</p>
                  </button>
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap">{note.body}</p>
                    <p className="mt-1 text-muted-foreground">{note.authorName} · {stamp(note.createdAt)}</p>
                  </div>
                )}
                {note.canEdit ? (
                  <button type="button" className="mt-0.5 text-muted-foreground hover:text-foreground" aria-label="Note actions" onClick={() => openNote(note)}>
                    <Pencil className="size-3.5" />
                  </button>
                ) : null}
              </div>
              {open && editingId === note.id ? (
                <div className="space-y-2">
                  <Textarea aria-label="Edit note" value={draft} onChange={(event) => setDraft(event.target.value)} />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={saving || draft.trim().length === 0} onClick={() => void saveEdit(note)}>Save</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                  </div>
                </div>
              ) : null}
              {open && editingId !== note.id ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => { setDraft(note.body); setEditingId(note.id); }}>Edit</Button>
                    {note.canToggleHidden ? (
                      <Button type="button" size="sm" variant="outline" onClick={() => void toggle(note)}>
                        {note.hidden ? "Show" : "Hide"}
                      </Button>
                    ) : null}
                    <Button type="button" size="sm" variant="outline" onClick={() => void remove(note)}>Delete</Button>
                  </div>
                  {note.editorName && note.editedAt ? (
                    <p className="text-muted-foreground">Edited by {note.editorName} · {stamp(note.editedAt)}</p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {notice ? <p className="mt-3 text-sm text-muted-foreground">{notice}</p> : null}
    </section>
  );
}
