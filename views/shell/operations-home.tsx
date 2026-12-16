"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarCheck, FileText, HardHat, Package } from "lucide-react";
import { formatInr } from "@/lib/money";
import type { SiteBook } from "@/lib/site/book";
import { BackButton } from "@/views/shell/back-button";
import { Badge } from "@/views/ui/badge";
import { Button } from "@/views/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/views/ui/card";

export function OperationsHome({
  book,
  name,
  lowStock,
  overdueTools,
}: {
  book: SiteBook;
  name: string;
  lowStock: number;
  overdueTools: number;
}) {
  const personName = name;
  const pending = book.payments.filter((payment) => payment.status === "PENDING");
  const payable = pending.reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <BackButton />
          <div className="min-w-0 space-y-1.5">
            <h1 className="font-serif text-2xl font-medium text-balance text-foreground">Welcome back, {personName}</h1>
            <p className="max-w-xl text-pretty text-sm text-muted-foreground">Work, money, and people that need a look today.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/approvals">
              Approvals
              {pending.length > 0 ? <Badge tone="warning">{pending.length}</Badge> : null}
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/entries/new">Add entry</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/invoices">New invoice</Link>
          </Button>
        </div>
      </header>

      <section className="grid overflow-hidden rounded-xl border border-border bg-card shadow-paper sm:grid-cols-3">
        <Metric href="/approvals" label="Waiting to pay" value={formatInr(payable)} detail={`${pending.length} open`} />
        <Metric href="/equipment" label="Equipment logs" value={String(book.equipment.length)} detail="Machines recorded" />
        <Metric href="/inventory" label="Needs attention" value={String(lowStock + overdueTools)} detail={`${lowStock} stock, ${overdueTools} tools`} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-foreground">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile href="/invoices" icon={FileText} title="Invoice" detail="Project folders" />
          <Tile href="/inventory" icon={Package} title="Stock" detail="Materials on hand" />
          <Tile href="/attendance" icon={CalendarCheck} title="Attendance" detail="Day and overtime" />
          <Tile href="/staff" icon={HardHat} title="Employees" detail="People and pay" />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Equipment" description="Logs" stat={String(book.equipment.length)} href="/equipment" empty="No equipment logs yet.">
          {book.equipment.slice(0, 4).map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 truncate">{log.machineName}</span>
              <span className="shrink-0 text-muted-foreground">{log.runHours} h</span>
            </div>
          ))}
        </ListCard>
        <ListCard title="Approvals" description="Waiting" stat={String(pending.length)} href="/approvals" empty="Nothing waiting.">
          {pending.slice(0, 4).map((payment) => (
            <div key={payment.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="truncate">{payment.payee}</span>
              <span className="text-muted-foreground">{formatInr(payment.amount)}</span>
            </div>
          ))}
        </ListCard>
      </section>
    </div>
  );
}

function Metric({ href, label, value, detail }: { href: string; label: string; value: string; detail: string }) {
  return (
    <Link href={href} className="block px-4 py-3 transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:border-l sm:border-border sm:first:border-l-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-balance tabular-nums">{value}</p>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">{detail}</p>
    </Link>
  );
}

function Tile({ href, icon: Icon, title, detail }: { href: string; icon: typeof FileText; title: string; detail: string }) {
  return (
    <Link href={href} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full gap-2 py-4 transition-colors hover:bg-secondary/50">
        <CardHeader className="gap-2">
          <span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-foreground">
            <Icon className="size-4" />
          </span>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{detail}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}

function ListCard({
  title,
  description,
  stat,
  href,
  empty,
  children,
}: {
  title: string;
  description: string;
  stat: string;
  href: string;
  empty: string;
  children: ReactNode;
}) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <p className="text-lg font-semibold tracking-tight">{stat}</p>
      </CardHeader>
      <CardContent className="divide-y">{items.length > 0 ? children : <p className="py-2 text-sm text-muted-foreground">{empty}</p>}</CardContent>
      <CardFooter>
        <Button asChild variant="link" size="sm" className="h-auto px-0 text-[var(--app-accent)]">
          <Link href={href}>View all</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
