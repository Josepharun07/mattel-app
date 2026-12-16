"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activityEntries, clients, inventoryItems, invoicePayments, invoices, projectEntries, projects, siteActivities, staff, staffAdvances } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { collectionStatus, entryGaps, findEntryKind, paymentModeLabel, type EntryDraft, type EntryKind, type EntrySubject } from "@/lib/entries/catalog";
import { adjustStock } from "@/controllers/inventory";
import { formatInr, roundMoney } from "@/lib/money";

const entryInput = z.object({
  subjectType: z.enum(["staff", "project", "client"]),
  subjectId: z.uuid(),
  kind: z.enum(["advance", "advance_return", "inventory_issue", "load_delivery", "purchase", "payment"]),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive().optional(),
  quantity: z.number().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
  paymentMode: z.enum(["CASH", "UPI", "BANK_TRANSFER"]).optional(),
  inventoryItemId: z.uuid().optional(),
  invoiceId: z.uuid().optional(),
  title: z.string().trim().max(160).optional(),
  itemName: z.string().trim().max(160).optional(),
  details: z.string().trim().max(2000).optional(),
});

function money(amount: number) {
  return roundMoney(amount).toFixed(2);
}

function when(day: string) {
  return new Date(`${day}T12:00:00Z`);
}

export async function saveActivityEntry(input: EntryDraft) {
  const session = await getCurrentSession();
  if (!session) return { ok: false as const, message: "Sign in required." };
  const parsed = entryInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Check the entry and try again." };
  const data = parsed.data;
  const gaps = entryGaps(data);
  if (gaps.length > 0) return { ok: false as const, message: gaps[0] };
  const kind = findEntryKind(data.kind);
  if (!kind || !(await allowed(kind.permission))) {
    return { ok: false as const, message: "You do not have access to record this." };
  }

  try {
    const posted = await postEntry(data, session.userId);
    if (!posted.ok) return posted;
    await db.insert(activityEntries).values({
      subjectType: data.subjectType,
      subjectId: data.subjectId,
      kind: data.kind,
      occurredOn: data.occurredOn,
      title: posted.title,
      summary: posted.summary,
      details: data.details?.trim() ?? "",
      amount: data.amount === undefined ? null : money(data.amount),
      quantity: data.quantity === undefined ? null : money(data.quantity),
      unitPrice: data.unitPrice === undefined ? null : money(data.unitPrice),
      paymentMode: data.paymentMode ?? null,
      inventoryItemId: data.inventoryItemId ?? null,
      invoiceId: data.invoiceId ?? null,
      sourceId: posted.sourceId,
      authorId: session.userId,
    });
    refreshEntry(data.subjectType, data.subjectId);
    return { ok: true as const, message: posted.message, href: posted.href };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this entry.";
    return { ok: false as const, message };
  }
}

function refreshEntry(subject: EntrySubject, id: string) {
  if (subject === "staff") {
    revalidatePath(`/staff/${id}`);
    revalidatePath("/payroll");
  }
  if (subject === "project") {
    revalidatePath(`/projects/${id}`);
    revalidatePath("/calendar");
  }
  if (subject === "client") {
    revalidatePath(`/clients/${id}`);
    revalidatePath("/invoices");
  }
}

async function postEntry(data: z.infer<typeof entryInput>, userId: string) {
  if (data.kind === "advance" || data.kind === "advance_return") return postAdvance(data);
  if (data.kind === "inventory_issue") return postIssue(data);
  if (data.kind === "load_delivery") return postDelivery(data, userId);
  if (data.kind === "purchase") return postPurchase(data);
  return postPayment(data);
}

async function postAdvance(data: z.infer<typeof entryInput>) {
  const [person] = await db
    .select({ id: staff.id, name: staff.fullName })
    .from(staff)
    .where(and(eq(staff.id, data.subjectId), isNull(staff.deletedAt)))
    .limit(1);
  if (!person) return { ok: false as const, message: "That employee was not found." };
  const amount = data.amount ?? 0;
  const signed = data.kind === "advance_return" ? -amount : amount;
  if (data.kind === "advance_return") {
    const [balance] = await db
      .select({ total: sql<string>`coalesce(sum(${staffAdvances.amount}), 0)` })
      .from(staffAdvances)
      .where(and(eq(staffAdvances.staffId, person.id), isNull(staffAdvances.settlementId)));
    if (amount > Number(balance?.total ?? 0) + 0.009) {
      return { ok: false as const, message: `The outstanding advance is ${formatInr(Number(balance?.total ?? 0))}.` };
    }
  }
  const [row] = await db
    .insert(staffAdvances)
    .values({
      staffId: person.id,
      requestDate: when(data.occurredOn),
      amount: money(signed),
      paymentMode: data.paymentMode ?? "CASH",
      notes: data.details?.trim() || (data.kind === "advance_return" ? "Returned" : "Advance"),
    })
    .returning({ id: staffAdvances.id });
  const mode = paymentModeLabel(data.paymentMode ?? "CASH");
  return {
    ok: true as const,
    sourceId: row.id,
    title: data.kind === "advance_return" ? "Advance returned" : "Advance borrowed",
    summary: `${data.kind === "advance_return" ? "−" : ""}${formatInr(amount)} · ${mode}`,
    message: data.kind === "advance_return" ? `Return recorded for ${person.name}` : `Advance recorded for ${person.name}`,
    href: `/staff/${person.id}`,
  };
}

async function postIssue(data: z.infer<typeof entryInput>) {
  const [person] = await db
    .select({ id: staff.id, name: staff.fullName })
    .from(staff)
    .where(and(eq(staff.id, data.subjectId), isNull(staff.deletedAt)))
    .limit(1);
  const [item] = data.inventoryItemId
    ? await db
        .select({ id: inventoryItems.id, name: inventoryItems.name, unit: inventoryItems.unitType })
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, data.inventoryItemId), isNull(inventoryItems.deletedAt)))
        .limit(1)
    : [undefined];
  if (!person || !item) return { ok: false as const, message: "Choose an employee and an item that are still on file." };
  const result = await adjustStock(item.id, data.quantity ?? 0, "MANUAL_CORRECTION", person.id, `Issued to ${person.name}. ${data.details?.trim() ?? ""}`.trim());
  if (!result.success) return { ok: false as const, message: result.message };
  return {
    ok: true as const,
    sourceId: null,
    title: `Issued ${item.name}`,
    summary: `${money(data.quantity ?? 0)} ${item.unit}`,
    message: `${item.name} issued to ${person.name}.`,
    href: `/staff/${person.id}`,
  };
}

async function postDelivery(data: z.infer<typeof entryInput>, userId: string) {
  const [site] = await db
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(and(eq(projects.id, data.subjectId), isNull(projects.deletedAt)))
    .limit(1);
  if (!site) return { ok: false as const, message: "That project was not found." };
  const title = data.title?.trim() || "Load delivery";
  const [row] = await db
    .insert(siteActivities)
    .values({
      projectId: site.id,
      kind: "incoming_load",
      title,
      notes: data.details?.trim() ?? "",
      startsOn: data.occurredOn,
      status: "DONE",
      createdBy: userId,
    })
    .returning({ id: siteActivities.id });
  return {
    ok: true as const,
    sourceId: row.id,
    title,
    summary: "Incoming load",
    message: `Delivery recorded on ${site.name}.`,
    href: `/projects/${site.id}`,
  };
}

async function postPurchase(data: z.infer<typeof entryInput>) {
  const [site] = await db
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(and(eq(projects.id, data.subjectId), isNull(projects.deletedAt)))
    .limit(1);
  if (!site) return { ok: false as const, message: "That project was not found." };
  const item = data.itemName?.trim() || "Item";
  const [row] = await db
    .insert(projectEntries)
    .values({
      projectId: site.id,
      enteredAt: when(data.occurredOn),
      item,
      description: data.details?.trim() ?? "",
      quantity: money(data.quantity ?? 0),
      unitPrice: money(data.unitPrice ?? 0),
    })
    .returning({ id: projectEntries.id });
  return {
    ok: true as const,
    sourceId: row.id,
    title: item,
    summary: `${data.quantity ?? 0} × ${formatInr(data.unitPrice ?? 0)}`,
    message: `Purchase added to ${site.name}.`,
    href: `/projects/${site.id}`,
  };
}

async function postPayment(data: z.infer<typeof entryInput>) {
  const [buyer] = await db
    .select({ id: clients.id, name: clients.name })
    .from(clients)
    .where(and(eq(clients.id, data.subjectId), isNull(clients.deletedAt)))
    .limit(1);
  if (!buyer) return { ok: false as const, message: "That client was not found." };
  const amount = data.amount ?? 0;
  const mode = paymentModeLabel(data.paymentMode ?? "CASH");
  if (!data.invoiceId) {
    return {
      ok: true as const,
      sourceId: null,
      title: "Payment received",
      summary: `${formatInr(amount)} · ${mode}`,
      message: `Payment recorded for ${buyer.name}.`,
      href: `/clients/${buyer.id}`,
    };
  }
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, data.invoiceId), eq(invoices.clientId, buyer.id), isNull(invoices.deletedAt)))
    .limit(1);
  if (!invoice) return { ok: false as const, message: "That invoice is not for this client." };
  const already = Number(invoice.amountPaid);
  const remaining = roundMoney(Number(invoice.grandTotal) - already);
  if (amount > remaining + 0.009) {
    return { ok: false as const, message: `This invoice has ${formatInr(remaining)} left.` };
  }
  const nextPaid = roundMoney(already + amount);
  const status = collectionStatus(Number(invoice.grandTotal), nextPaid);
  const [payment] = await db
    .insert(invoicePayments)
    .values({
      invoiceId: invoice.id,
      paymentDate: data.occurredOn,
      amountPaid: money(amount),
      paymentMode: data.paymentMode ?? "CASH",
      notes: data.details?.trim() || null,
    })
    .returning({ id: invoicePayments.id });
  await db.update(invoices).set({ amountPaid: money(nextPaid), paymentStatus: status }).where(eq(invoices.id, invoice.id));
  revalidatePath(`/invoices/${invoice.id}`);
  return {
    ok: true as const,
    sourceId: payment.id,
    title: `Payment on ${invoice.invoiceNumber}`,
    summary: `${formatInr(amount)} · ${mode}`,
    message: `Payment recorded. The invoice is ${status.toLowerCase()}.`,
    href: `/clients/${buyer.id}`,
  };
}

export type { EntryKind, EntrySubject };
