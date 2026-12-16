"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { equipmentLogs, paymentRequests } from "@/db/schema";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { loadSiteBook } from "@/lib/persistence/site-db";
import { canApprove, emptySiteBook, equipmentLogError, paymentRequestError, type EquipmentLog, type PaymentRequest, type SiteBook } from "@/lib/site/book";

function money(amount: number) {
  return amount.toFixed(2);
}

async function staffSession() {
  const session = await getCurrentSession();
  if (!session || session.kind !== "staff" || !session.role) return null;
  return { ...session, role: session.role };
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function getSiteBook() {
  if (!(await allowed("site.read"))) return emptySiteBook();
  const session = await staffSession();
  if (!session) return emptySiteBook();
  return loadSiteBook();
}

export async function getPortalData() {
  const session = await getCurrentSession();
  if (!session || session.kind === "vendor") {
    return { bills: [] as SiteBook["raBills"] };
  }
  const book = await loadSiteBook();
  return { bills: book.raBills };
}

export async function createEquipmentLog(log: Omit<EquipmentLog, "id">) {
  if (!(await allowed("equipment.write"))) return { ok: false as const, message: "You do not have access to this." };
  const session = await staffSession();
  if (!session) return { ok: false as const, message: "Sign in required." };
  const problem = equipmentLogError(log);
  if (problem) return { ok: false as const, message: problem };
  await db.insert(equipmentLogs).values({
    machineName: log.machineName.trim(),
    ownership: log.ownership,
    operatorName: log.operatorName,
    siteName: log.siteName,
    logDate: log.logDate,
    openingReading: money(log.openingReading),
    closingReading: money(log.closingReading),
    runHours: money(log.runHours),
    idleHours: money(log.idleHours),
    fuelLitres: money(log.fuelLitres),
    hireRate: money(log.hireRate),
    breakdown: log.breakdown,
  });
  refresh();
  return { ok: true as const, message: "Saved." };
}

export async function createPayment(payment: Omit<PaymentRequest, "id" | "status">) {
  if (!(await allowed("site.write"))) return { ok: false as const, message: "You do not have access to this." };
  const session = await staffSession();
  if (!session) return { ok: false as const, message: "Sign in required." };
  const problem = paymentRequestError(payment);
  if (problem) return { ok: false as const, message: problem };
  await db.insert(paymentRequests).values({
    payee: payment.payee.trim(),
    amount: money(payment.amount),
    purpose: payment.purpose.trim(),
    costCode: payment.costCode,
    requestedBy: payment.requestedBy || session.name,
    status: "PENDING",
  });
  refresh();
  return { ok: true as const, message: "Saved." };
}

export async function reviewPayment(paymentId: string, status: "APPROVED" | "REJECTED") {
  if (!(await allowed("approvals.review"))) return { ok: false as const, message: "You do not have access to this." };
  const session = await staffSession();
  if (!session) return { ok: false as const, message: "Sign in required." };
  if (!canApprove(session.role)) return { ok: false as const, message: "Only an owner or a super admin can approve a payment." };
  const updated = await db
    .update(paymentRequests)
    .set({ status })
    .where(and(eq(paymentRequests.id, paymentId), eq(paymentRequests.status, "PENDING")))
    .returning({ id: paymentRequests.id });
  if (updated.length === 0) {
    return { ok: false as const, message: "Someone else already decided this payment." };
  }
  refresh();
  return { ok: true as const, message: "Saved." };
}
