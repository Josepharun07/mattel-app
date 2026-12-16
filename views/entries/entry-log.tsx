import Link from "next/link";
import { formatInr } from "@/lib/money";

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
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-medium">Records</h2>
          {subjectType === "staff" ? (
            <p className="text-sm text-muted-foreground">Outstanding advance {formatInr(advanceBalance)}. This is deducted from the next pay.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Entries saved from the day book.</p>
          )}
        </div>
        <Link href={`/entries/new?subject=${subjectType}&id=${subjectId}`} className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-sm">
          Add a record
        </Link>
      </div>
      <ul className="divide-y rounded-xl border bg-card text-sm">
        {entries.length === 0 ? <li className="px-4 py-3 text-muted-foreground">No records yet.</li> : null}
        {entries.map((entry) => (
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
