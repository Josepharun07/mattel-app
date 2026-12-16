import type { Metadata } from "next";
import { gate } from "@/lib/auth/gate";
import { allowed } from "@/lib/auth/access";
import { entrySubjects, type EntrySubject } from "@/lib/entries/catalog";
import { listEntryChoices } from "@/models/entries";
import { EntryDesk } from "@/views/entries/entry-desk";

export const metadata: Metadata = { title: "Add entry" };

export default async function NewEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; id?: string }>;
}) {
  const denied = await gate("dashboard.view");
  if (denied) return denied;
  const query = await searchParams;
  const choices = await listEntryChoices();
  const subject = entrySubjects.some((item) => item.id === query.subject) ? (query.subject as EntrySubject) : "";
  const [payroll, inventory, projects, invoices] = await Promise.all([
    allowed("payroll.write"),
    allowed("inventory.write"),
    allowed("projects.write"),
    allowed("invoices.write"),
  ]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return (
    <EntryDesk
      today={today}
      initialSubject={subject}
      initialId={query.id ?? ""}
      {...choices}
      can={{ "payroll.write": payroll, "inventory.write": inventory, "projects.write": projects, "invoices.write": invoices }}
    />
  );
}
