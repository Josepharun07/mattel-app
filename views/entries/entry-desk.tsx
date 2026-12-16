"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveActivityEntry } from "@/controllers/entries";
import { entryGaps, entryKinds, entrySubjects, kindHas, kindsFor, paymentModes, type EntryKind, type EntrySubject, type PaymentMode } from "@/lib/entries/catalog";
import { PageFrame } from "@/views/shell/page-frame";
import { useToast } from "@/views/shell/toast";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import { Textarea } from "@/views/ui/textarea";

type Choice = { id: string; label: string; detail: string };
type ItemChoice = { id: string; label: string; unit: string; stock: number; rate: number };
type InvoiceChoice = { id: string; clientId: string; label: string; balance: number };

export function EntryDesk({
  today,
  initialSubject,
  initialId,
  staff,
  projects,
  clients,
  items,
  invoices,
  can,
}: {
  today: string;
  initialSubject: EntrySubject | "";
  initialId: string;
  staff: Choice[];
  projects: Choice[];
  clients: Choice[];
  items: ItemChoice[];
  invoices: InvoiceChoice[];
  can: { "payroll.write": boolean; "inventory.write": boolean; "projects.write": boolean; "invoices.write": boolean };
}) {
  const router = useRouter();
  const toast = useToast();
  const [subject, setSubject] = useState<EntrySubject | "">(initialSubject);
  const [subjectId, setSubjectId] = useState(initialId);
  const [kind, setKind] = useState<EntryKind | "">("");
  const [occurredOn, setOccurredOn] = useState(today);
  const [amount, setAmount] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode | "">("");
  const [inventoryItemId, setInventoryItemId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [title, setTitle] = useState("");
  const [itemName, setItemName] = useState("");
  const [details, setDetails] = useState("");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const choices = subject === "staff" ? staff : subject === "project" ? projects : subject === "client" ? clients : [];
  const visibleChoices = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return choices;
    return choices.filter((choice) => `${choice.label} ${choice.detail}`.toLowerCase().includes(needle));
  }, [choices, query]);
  const selectedKind = entryKinds.find((item) => item.id === kind);
  const clientInvoices = invoices.filter((invoice) => invoice.clientId === subjectId);
  const item = items.find((row) => row.id === inventoryItemId);
  const draft = {
    subjectType: subject || undefined,
    subjectId,
    kind: kind || undefined,
    occurredOn,
    amount: amount === "" ? undefined : Number(amount),
    quantity: quantity === "" ? undefined : Number(quantity),
    unitPrice: unitPrice === "" ? undefined : Number(unitPrice),
    paymentMode: paymentMode || undefined,
    inventoryItemId: inventoryItemId || undefined,
    invoiceId: invoiceId || undefined,
    title,
    itemName,
    details,
  };
  const ready = subject !== "" && kind !== "" && entryGaps({ ...draft, subjectType: subject, kind }).length === 0;

  function chooseSubject(next: EntrySubject) {
    setSubject(next);
    setSubjectId("");
    setKind("");
    setQuery("");
    setInvoiceId("");
  }

  async function save() {
    if (subject === "" || kind === "") return;
    if (entryGaps({ ...draft, subjectType: subject, kind }).length > 0) return;
    setSaving(true);
    const result = await saveActivityEntry({
      subjectType: subject,
      subjectId,
      kind,
      occurredOn,
      amount: draft.amount,
      quantity: draft.quantity,
      unitPrice: draft.unitPrice,
      paymentMode: draft.paymentMode,
      inventoryItemId: draft.inventoryItemId,
      invoiceId: draft.invoiceId,
      title,
      itemName,
      details,
    });
    setSaving(false);
    toast(result.message, result.ok);
    if (result.ok) router.push(result.href);
  }

  return (
    <PageFrame
      eyebrow="Work"
      title="Add entry"
      description="Choose who this is about, then what happened. Saving writes the record on that page and updates the related payment, stock, or project."
      width="wide"
      action={
        <Button
          type="button"
          variant={ready ? "default" : "outline"}
          disabled={!ready || saving}
          className={ready ? "ring-2 ring-[var(--app-accent)] ring-offset-2" : undefined}
          onClick={() => void save()}
        >
          {saving ? "Saving" : "Save"}
        </Button>
      }
    >
      <section className="space-y-3">
        <h2 className="text-sm font-medium">What is this about?</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {entrySubjects.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={subject === item.id}
              className={`rounded-xl border bg-card p-4 text-left ${subject === item.id ? "ring-2 ring-[var(--app-accent)]" : ""}`}
              onClick={() => chooseSubject(item.id)}
            >
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{item.detail}</span>
            </button>
          ))}
        </div>
      </section>

      {subject ? (
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h2 className="text-sm font-medium">{entrySubjects.find((item) => item.id === subject)?.label}</h2>
          <Input aria-label="Find a record" placeholder="Find a record" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="max-h-64 space-y-1 overflow-auto">
            {visibleChoices.length === 0 ? <p className="text-sm text-muted-foreground">Nothing matches.</p> : null}
            {visibleChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                aria-pressed={subjectId === choice.id}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary ${subjectId === choice.id ? "bg-secondary" : ""}`}
                onClick={() => {
                  setSubjectId(choice.id);
                  setKind("");
                  setInvoiceId("");
                }}
              >
                <span>{choice.label}</span>
                <span className="text-muted-foreground">{choice.detail}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {subjectId ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">What happened?</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {kindsFor(subject).map((item) => {
              const allowed = can[item.permission];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!allowed}
                  aria-pressed={kind === item.id}
                  className={`rounded-xl border bg-card p-4 text-left disabled:opacity-50 ${kind === item.id ? "ring-2 ring-[var(--app-accent)]" : ""}`}
                  onClick={() => setKind(item.id)}
                >
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{allowed ? item.detail : "Your role cannot record this."}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {selectedKind ? (
        <section className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="text-xs text-muted-foreground">Date</span>
            <Input aria-label="Date" type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} />
          </label>
          {kindHas(selectedKind, "title") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Delivery</span>
              <Input aria-label="Delivery" value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
          ) : null}
          {kindHas(selectedKind, "itemName") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Item</span>
              <Input aria-label="Item" value={itemName} onChange={(event) => setItemName(event.target.value)} />
            </label>
          ) : null}
          {kindHas(selectedKind, "item") ? (
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="text-xs text-muted-foreground">Inventory item</span>
              <select aria-label="Inventory item" className="h-9 w-full rounded-lg border bg-card px-3 text-sm" value={inventoryItemId} onChange={(event) => setInventoryItemId(event.target.value)}>
                <option value="">Choose an item</option>
                {items.map((row) => (
                  <option key={row.id} value={row.id}>{row.label} · {row.stock} {row.unit}</option>
                ))}
              </select>
            </label>
          ) : null}
          {kindHas(selectedKind, "amount") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Amount</span>
              <Input aria-label="Amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
          ) : null}
          {kindHas(selectedKind, "quantity") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Quantity{item ? ` (${item.unit})` : ""}</span>
              <Input aria-label="Quantity" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
          ) : null}
          {kindHas(selectedKind, "unitPrice") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Unit price</span>
              <Input aria-label="Unit price" inputMode="decimal" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} />
            </label>
          ) : null}
          {kindHas(selectedKind, "paymentMode") ? (
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Paid by</span>
              <select aria-label="Paid by" className="h-9 w-full rounded-lg border bg-card px-3 text-sm" value={paymentMode} onChange={(event) => setPaymentMode(event.target.value as PaymentMode)}>
                <option value="">Choose</option>
                {paymentModes.map((mode) => (
                  <option key={mode.id} value={mode.id}>{mode.label}</option>
                ))}
              </select>
            </label>
          ) : null}
          {selectedKind.id === "payment" ? (
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="text-xs text-muted-foreground">Invoice</span>
              <select aria-label="Invoice" className="h-9 w-full rounded-lg border bg-card px-3 text-sm" value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}>
                <option value="">Record the receipt without an invoice</option>
                {clientInvoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>{invoice.label} · {invoice.balance.toFixed(2)} left</option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="text-xs text-muted-foreground">Details</span>
            <Textarea aria-label="Details" value={details} onChange={(event) => setDetails(event.target.value)} />
          </label>
        </section>
      ) : null}
    </PageFrame>
  );
}
