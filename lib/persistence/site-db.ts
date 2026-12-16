import { desc } from "drizzle-orm";
import { db } from "@/db";
import { equipmentLogs, paymentRequests, raBills } from "@/db/schema";
import type { SiteBook } from "@/lib/site/book";

function num(value: string | null) {
  return Number(value ?? 0);
}

export async function loadSiteBook(): Promise<SiteBook> {
  const [bills, equipment, payments] = await Promise.all([
    db.select().from(raBills).orderBy(desc(raBills.issuedOn)),
    db.select().from(equipmentLogs).orderBy(desc(equipmentLogs.logDate)),
    db.select().from(paymentRequests).orderBy(desc(paymentRequests.id)),
  ]);

  return {
    raBills: bills.map((row) => ({
      id: row.id,
      billNumber: row.billNumber,
      boqId: row.boqId,
      quantity: num(row.quantity),
      subtotal: num(row.subtotal),
      cgst: num(row.cgst),
      sgst: num(row.sgst),
      igst: num(row.igst),
      total: num(row.total),
      retentionPercent: num(row.retentionPercent),
      retentionAmount: num(row.retentionAmount),
      netPayable: num(row.netPayable),
      issuedOn: row.issuedOn,
    })),
    equipment: equipment.map((row) => ({
      id: row.id,
      machineName: row.machineName,
      ownership: row.ownership === "OWNED" ? "OWNED" : "HIRED",
      operatorName: row.operatorName,
      siteName: row.siteName,
      logDate: row.logDate,
      openingReading: num(row.openingReading),
      closingReading: num(row.closingReading),
      runHours: num(row.runHours),
      idleHours: num(row.idleHours),
      fuelLitres: num(row.fuelLitres),
      hireRate: num(row.hireRate),
      breakdown: row.breakdown,
    })),
    payments: payments.map((row) => ({
      id: row.id,
      payee: row.payee,
      amount: num(row.amount),
      purpose: row.purpose,
      costCode: row.costCode,
      requestedBy: row.requestedBy,
      status: row.status === "APPROVED" || row.status === "REJECTED" ? row.status : "PENDING",
    })),
  };
}
