"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addRecordNote, setRecordNoteHidden, type RecordNote } from "@/controllers/notes";
import { Button } from "@/views/ui/button";
import { Textarea } from "@/views/ui/textarea";

export function RecordNotes({
  subjectType,
  subjectId,
  notes,
  canHide,
}: {
  subjectType: "project" | "client" | "staff";
  subjectId: string;
  notes: RecordNote[];
  canHide: boolean;
  grant?: { userId: string; enabled: boolean } | null;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [hidden, setHidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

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

  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">Notes</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Anyone who can open this page can add a note. A role at level 40 or above can hide a note. People at a higher level can still read it.
        </p>
      </div>
      <div className="space-y-2 rounded-xl border bg-card p-4">
        <Textarea aria-label="Note" placeholder="Add a note" value={body} onChange={(event) => setBody(event.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {canHide ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
              Hide from people below me
            </label>
          ) : <span />}
          <Button type="button" disabled={saving || body.trim().length === 0} onClick={() => void add()}>
            {saving ? "Saving" : "Add note"}
          </Button>
        </div>
      </div>
      <ul className="divide-y rounded-xl border bg-card text-sm">
        {notes.length === 0 ? <li className="px-4 py-6 text-muted-foreground">No notes yet.</li> : null}
        {notes.map((note) => (
          <li key={note.id} className="space-y-2 px-4 py-3">
            <p className="whitespace-pre-wrap">{note.body}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
              <p>
                {note.authorName}
                {" · "}
                {new Date(note.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                {note.hidden ? " · Hidden" : ""}
              </p>
              {note.canToggleHidden ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void toggle(note)}>
                  {note.hidden ? "Show to everyone" : "Hide"}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
    </section>
  );
}
