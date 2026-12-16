"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatInr } from "@/lib/money";
import { Input } from "@/views/ui/input";

export type ActivityRecord = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  details: string;
  occurredOn: string;
  amount: number | null;
};

export function EntryLog({
  subjectType,
  subjectId,
  entries,
  advanceBalance = 0,
}: {
  subjectType: "staff" | "project" | "client";
  subjectId: string;
  entries: ActivityRecord[];
  advanceBalance?: number;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      needle
        ? entries.filter((entry) => `${entry.title} ${entry.summary} ${entry.details} ${entry.occurredOn}`.toLowerCase().includes(needle))
        : entries,
    [entries, needle],
  );

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-normal tracking-tight">Records</h2>
          {subjectType === "staff" ? (
            <p className="text-sm text-muted-foreground">Outstanding advance {formatInr(advanceBalance)}. This is deducted from the next pay.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Entries saved from the day book.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {entries.length > 0 ? (
            <Input
              aria-label="Search records"
              className="w-48 bg-card"
              placeholder="Search records"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          ) : null}
          <Link href={`/entries/new?subject=${subjectType}&id=${subjectId}`} className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm">
            Add a record
          </Link>
        </div>
      </div>
      <ul className="divide-y rounded-xl border bg-card text-sm">
        {entries.length === 0 ? <li className="px-4 py-3 text-muted-foreground">No records yet.</li> : null}
        {entries.length > 0 && visible.length === 0 ? <li className="px-4 py-3 text-muted-foreground">No records match that search.</li> : null}
        {visible.map((entry) => (
          <li key={entry.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:items-center">
            <p className="text-muted-foreground">{entry.occurredOn}</p>
            <div className="min-w-0">
              <p className="font-medium">{entry.title}</p>
              {entry.details ? <p className="text-muted-foreground">{entry.details}</p> : null}
            </div>
            <p className="font-medium tabular-nums">{entry.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
