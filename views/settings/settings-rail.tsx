"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePageState } from "@/lib/navigation/page-memory";
import { Building2, CreditCard, Database, FileSignature, Settings, Sliders, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const settingsSections: { id: SettingsSectionId; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Company Profile", icon: Building2 },
  { id: "bank", label: "Bank Account Details", icon: CreditCard },
  { id: "branding", label: "Branding & Assets", icon: FileSignature },
  { id: "units", label: "Measurement Units", icon: Sliders },
  { id: "defaults", label: "Invoice Defaults", icon: Settings },
  { id: "database", label: "Database", icon: Database },
];

export type SettingsSectionId = "profile" | "bank" | "branding" | "units" | "defaults" | "database";

const SettingsSectionContext = createContext<{
  section: SettingsSectionId;
  setSection: (id: SettingsSectionId) => void;
} | null>(null);

export function SettingsSectionProvider({ children }: { children: ReactNode }) {
  const [section, setSection] = usePageState<SettingsSectionId>("tab", "profile");
  return <SettingsSectionContext.Provider value={{ section, setSection }}>{children}</SettingsSectionContext.Provider>;
}

export function useSettingsSection() {
  const value = useContext(SettingsSectionContext);
  if (!value) {
    throw new Error("Settings sections must render inside SettingsSectionProvider.");
  }
  return value;
}

export function SettingsRail({ pages }: { pages: "all" | string[] }) {
  const { section, setSection } = useSettingsSection();
  const visible = settingsSections.filter((item) => pages === "all" || pages.includes(`settings.${item.id}`));
  const current = visible.some((item) => item.id === section) ? section : visible[0]?.id;

  return (
    <aside className="no-print border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0 lg:px-2 lg:py-3">
      <p className="hidden px-2.5 pb-2 text-xs text-white/40 lg:block">Settings</p>
      <nav className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:overflow-visible lg:px-0 lg:py-0">
        {visible.map((item) => {
          const Icon = item.icon;
          const active = current === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={cn(
                "flex h-11 shrink-0 items-center gap-2 rounded-md px-3 text-left text-sm whitespace-nowrap text-white/75 hover:bg-white/8 hover:text-white lg:h-9 lg:w-full lg:px-2.5",
                active && "bg-white/8 text-white shadow-[inset_0_-2px_0_var(--gold)] lg:shadow-[inset_2px_0_0_var(--gold)]",
              )}
              aria-current={active ? "page" : undefined}
              onClick={() => setSection(item.id)}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
