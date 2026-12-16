export const entrySubjects = [
  { id: "staff", label: "Employee", detail: "An advance, a return, or an item issued to a person." },
  { id: "project", label: "Project", detail: "A delivery or a purchase on a site." },
  { id: "client", label: "Client", detail: "Money received from a client." },
] as const;

export const entryKinds = [
  {
    id: "advance",
    subject: "staff",
    label: "Advance borrowed",
    detail: "Cash given now. It is deducted from the next pay.",
    permission: "payroll.write",
    fields: ["amount", "paymentMode"],
  },
  {
    id: "advance_return",
    subject: "staff",
    label: "Advance returned",
    detail: "Money paid back. The outstanding advance goes down.",
    permission: "payroll.write",
    fields: ["amount", "paymentMode"],
  },
  {
    id: "inventory_issue",
    subject: "staff",
    label: "Release an inventory item",
    detail: "Stock leaves the store for this person.",
    permission: "inventory.write",
    fields: ["item", "quantity"],
  },
  {
    id: "load_delivery",
    subject: "project",
    label: "Load delivery",
    detail: "A load that arrived on site. It is added to the project calendar.",
    permission: "projects.write",
    fields: ["title"],
  },
  {
    id: "purchase",
    subject: "project",
    label: "Item purchased",
    detail: "A cost line on the project, waiting to be invoiced.",
    permission: "projects.write",
    fields: ["itemName", "quantity", "unitPrice"],
  },
  {
    id: "payment",
    subject: "client",
    label: "Payment received",
    detail: "Money collected. An open invoice is marked paid or partly paid.",
    permission: "invoices.write",
    fields: ["amount", "paymentMode"],
  },
] as const;

export const paymentModes = [
  { id: "CASH", label: "Cash" },
  { id: "UPI", label: "UPI" },
  { id: "BANK_TRANSFER", label: "Bank transfer" },
] as const;

export type EntrySubject = (typeof entrySubjects)[number]["id"];
export type EntryKind = (typeof entryKinds)[number]["id"];
export type PaymentMode = (typeof paymentModes)[number]["id"];

export type EntryDraft = {
  subjectType: EntrySubject;
  subjectId: string;
  kind: EntryKind;
  occurredOn: string;
  amount?: number;
  quantity?: number;
  unitPrice?: number;
  paymentMode?: PaymentMode;
  inventoryItemId?: string;
  invoiceId?: string;
  title?: string;
  itemName?: string;
  details?: string;
};

export function kindsFor(subject: string) {
  return entryKinds.filter((kind) => kind.subject === subject);
}

export function findEntryKind(kind: string) {
  return entryKinds.find((item) => item.id === kind);
}

export function paymentModeLabel(mode: string) {
  return paymentModes.find((item) => item.id === mode)?.label ?? mode;
}

export function collectionStatus(total: number, paid: number) {
  if (paid <= 0) return "Unpaid" as const;
  if (paid + 0.009 >= total) return "Paid" as const;
  return "Partially Paid" as const;
}

export function kindHas(kind: { fields: readonly string[] } | undefined, field: string) {
  return Boolean(kind && (kind.fields as readonly string[]).includes(field));
}

export function entryGaps(draft: Partial<EntryDraft>) {
  const gaps: string[] = [];
  if (!draft.subjectType || !entrySubjects.some((item) => item.id === draft.subjectType)) gaps.push("Choose an employee, a project, or a client.");
  if (!draft.subjectId) gaps.push("Choose the record this entry belongs to.");
  const kind = findEntryKind(draft.kind ?? "");
  if (!kind || kind.subject !== draft.subjectType) gaps.push("Choose what happened.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.occurredOn ?? "")) gaps.push("Choose the date.");
  if (!kind) return gaps;
  if (kindHas(kind, "amount") && !(Number(draft.amount) > 0)) gaps.push("Enter an amount greater than zero.");
  if (kindHas(kind, "paymentMode") && !paymentModes.some((mode) => mode.id === draft.paymentMode)) gaps.push("Choose how the money moved.");
  if (kindHas(kind, "item") && !draft.inventoryItemId) gaps.push("Choose the inventory item.");
  if (kindHas(kind, "quantity") && !(Number(draft.quantity) > 0)) gaps.push("Enter a quantity greater than zero.");
  if (kindHas(kind, "unitPrice") && !(Number(draft.unitPrice) >= 0)) gaps.push("Enter the unit price.");
  if (kindHas(kind, "title") && !(draft.title ?? "").trim()) gaps.push("Name the delivery.");
  if (kindHas(kind, "itemName") && !(draft.itemName ?? "").trim()) gaps.push("Name the item.");
  return gaps;
}
