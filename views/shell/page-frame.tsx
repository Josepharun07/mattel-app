import type { ReactNode } from "react";
import { BackButton } from "@/views/shell/back-button";
import { cn } from "@/lib/utils";

const sectionLabels = new Set([
  "Work",
  "People",
  "System",
  "Resort",
  "Yard",
  "Contracts",
  "Workforce",
  "Warehouse",
  "Site",
  "Administration",
  "Settings",
  "Invoices",
  "Access",
  "Vendor",
  "Client",
]);

const widths = {
  narrow: "max-w-4xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
} as const;

export function PageFrame({
  eyebrow,
  title,
  description,
  width = "default",
  action,
  leading,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  width?: keyof typeof widths;
  action?: ReactNode;
  leading?: ReactNode;
  children: ReactNode;
}) {
  const caption = sectionLabels.has(eyebrow) ? null : eyebrow;
  return (
    <div className={cn("mx-auto flex w-full min-w-0 max-w-full flex-col gap-8 px-5 py-8 sm:px-8 sm:py-10", widths[width])}>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-6">
        <div className="flex min-w-0 items-start gap-3">
          <BackButton />
          <div className="min-w-0 space-y-3">
            {leading}
            <h1 className="font-serif text-3xl font-normal tracking-tight text-balance text-foreground sm:text-4xl">{title}</h1>
            <span className="block h-px w-12 bg-[var(--gold)]" />
            {caption ? <p className="text-sm text-muted-foreground">{caption}</p> : null}
            {description ? <p className="max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}
