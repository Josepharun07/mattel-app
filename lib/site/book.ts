import { roundMoney } from "@/lib/money";
import type { AccessRole } from "@/lib/settings/appearance";
import { canAssignStaffRoles } from "@/lib/staff/directory";

export function canApprove(role: AccessRole) {
  return canAssignStaffRoles(role);
}

export type RaBill = {
  id: string;
  billNumber: string;
  boqId: string;
  quantity: number;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  retentionPercent: number;
  retentionAmount: number;
  netPayable: number;
  issuedOn: string;
};

export type EquipmentLog = {
  id: string;
  machineName: string;
  ownership: "OWNED" | "HIRED";
  operatorName: string;
  siteName: string;
  logDate: string;
  openingReading: number;
  closingReading: number;
  runHours: number;
  idleHours: number;
  fuelLitres: number;
  hireRate: number;
  breakdown: string;
};

export type PaymentRequest = {
  id: string;
  payee: string;
  amount: number;
  purpose: string;
  costCode: string;
  requestedBy: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
};

export type SiteBook = {
  raBills: RaBill[];
  equipment: EquipmentLog[];
  payments: PaymentRequest[];
};

export function hireCost(log: EquipmentLog) {
  return roundMoney(log.runHours * log.hireRate);
}

export function equipmentLogError(log: Omit<EquipmentLog, "id">) {
  if (!log.machineName.trim() || log.runHours < 0 || log.idleHours < 0 || log.fuelLitres < 0 || log.hireRate < 0) {
    return "Enter the machine and zero or more hours, fuel, and hire rate.";
  }
  return null;
}

export function paymentRequestError(payment: Omit<PaymentRequest, "id" | "status">) {
  if (!payment.payee.trim() || !payment.purpose.trim() || payment.amount <= 0) {
    return "Enter the payee, purpose, and amount.";
  }
  return null;
}

export function emptySiteBook(): SiteBook {
  return { raBills: [], equipment: [], payments: [] };
}
