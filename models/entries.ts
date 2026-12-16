import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityEntries, clients, inventoryItems, invoices, projects, staff, staffAdvances } from "@/db/schema";

export async function listEntryChoices() {
  const [people, sites, buyers, items, bills] = await Promise.all([
    db
      .select({ id: staff.id, name: staff.fullName, code: staff.publicCode })
      .from(staff)
      .where(and(isNull(staff.deletedAt), eq(staff.active, true)))
      .orderBy(asc(staff.fullName)),
    db
      .select({ id: projects.id, name: projects.name, code: projects.publicCode })
      .from(projects)
      .where(and(isNull(projects.deletedAt), eq(projects.active, true)))
      .orderBy(asc(projects.name)),
    db
      .select({ id: clients.id, name: clients.name, code: clients.publicCode })
      .from(clients)
      .where(and(isNull(clients.deletedAt), eq(clients.active, true)))
      .orderBy(asc(clients.name)),
    db
      .select({
        id: inventoryItems.id,
        name: inventoryItems.name,
        unit: inventoryItems.unitType,
        stock: inventoryItems.currentStock,
        rate: inventoryItems.centralRate,
      })
      .from(inventoryItems)
      .where(isNull(inventoryItems.deletedAt))
      .orderBy(asc(inventoryItems.name)),
    db
      .select({
        id: invoices.id,
        clientId: invoices.clientId,
        number: invoices.invoiceNumber,
        name: invoices.invoiceName,
        total: invoices.grandTotal,
        paid: invoices.amountPaid,
        status: invoices.paymentStatus,
      })
      .from(invoices)
      .where(and(isNull(invoices.deletedAt), ne(invoices.paymentStatus, "Paid")))
      .orderBy(desc(invoices.issueDate)),
  ]);

  return {
    staff: people.map((person) => ({ id: person.id, label: person.name, detail: person.code ?? "" })),
    projects: sites.map((site) => ({ id: site.id, label: site.name, detail: site.code ?? "" })),
    clients: buyers.map((buyer) => ({ id: buyer.id, label: buyer.name, detail: buyer.code ?? "" })),
    items: items.map((item) => ({
      id: item.id,
      label: item.name,
      unit: item.unit,
      stock: Number(item.stock),
      rate: Number(item.rate),
    })),
    invoices: bills
      .filter((bill) => bill.clientId)
      .map((bill) => ({
        id: bill.id,
        clientId: bill.clientId as string,
        label: bill.name ? `${bill.name} · ${bill.number}` : bill.number,
        balance: Math.max(Number(bill.total) - Number(bill.paid), 0),
      })),
  };
}

export async function listSubjectEntries(subjectType: string, subjectId: string) {
  const rows = await db
    .select({
      id: activityEntries.id,
      kind: activityEntries.kind,
      title: activityEntries.title,
      summary: activityEntries.summary,
      details: activityEntries.details,
      occurredOn: activityEntries.occurredOn,
      amount: activityEntries.amount,
    })
    .from(activityEntries)
    .where(and(eq(activityEntries.subjectType, subjectType), eq(activityEntries.subjectId, subjectId), isNull(activityEntries.deletedAt)))
    .orderBy(desc(activityEntries.occurredOn), desc(activityEntries.createdAt));

  let advanceBalance = 0;
  if (subjectType === "staff") {
    const [balance] = await db
      .select({ total: sql<string>`coalesce(sum(${staffAdvances.amount}), 0)` })
      .from(staffAdvances)
      .where(and(eq(staffAdvances.staffId, subjectId), isNull(staffAdvances.settlementId)));
    advanceBalance = Number(balance?.total ?? 0);
  }

  return {
    advanceBalance,
    entries: rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      summary: row.summary,
      details: row.details,
      occurredOn: row.occurredOn,
      amount: row.amount === null ? null : Number(row.amount),
    })),
  };
}
