"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  Boxes,
  CalendarCheck,
  CalendarDays,
  FileText,
  HardHat,
  LayoutDashboard,
  LogOut,
  Landmark,
  FolderKanban,
  Contact,
  PanelLeft,
  RotateCcw,
  Settings2,
  Stamp,
  Truck,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { signOutAction } from "@/controllers/auth";
import { BrandLogo } from "@/views/brand/logo";
import { SettingsRail, SettingsSectionProvider } from "@/views/settings/settings-rail";
import { ConfirmProvider, useConfirm } from "@/views/shell/confirm";
import { ToastProvider } from "@/views/shell/toast";
import { PortalHome } from "@/views/site/control-desks";
import type { CurrentSession } from "@/lib/auth/current";
import { seesPage } from "@/lib/auth/pages";
import type { RaBill } from "@/lib/site/book";
import { noteNavigation, recallScroll, rememberScroll } from "@/lib/navigation/page-memory";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/store";

const groups: { label: string; links: { href: string; label: string; icon: LucideIcon; page: string }[] }[] = [
  {
    label: "Work",
    links: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, page: "dashboard" },
      { href: "/invoices", label: "Invoices", icon: FileText, page: "invoices" },
      { href: "/projects", label: "Projects", icon: FolderKanban, page: "projects" },
      { href: "/calendar", label: "Calendar", icon: CalendarDays, page: "calendar" },
      { href: "/clients", label: "Clients", icon: Contact, page: "clients" },
      { href: "/inventory", label: "Inventory", icon: Boxes, page: "inventory" },
      { href: "/rentals", label: "Rentals", icon: Wrench, page: "rentals" },
      { href: "/attendance", label: "Attendance", icon: CalendarCheck, page: "attendance" },
      { href: "/payroll", label: "Payroll", icon: Wallet, page: "payroll" },
      { href: "/subcontracts", label: "Subcontracts", icon: Users, page: "subcontracts" },
      { href: "/resort-rental", label: "Resort", icon: Landmark, page: "resort" },
      { href: "/equipment", label: "Equipment", icon: Truck, page: "equipment" },
    ],
  },
  {
    label: "People",
    links: [{ href: "/staff", label: "Employees", icon: HardHat, page: "employees" }],
  },
  {
    label: "Administration",
    links: [
      { href: "/approvals", label: "Approvals", icon: Stamp, page: "approvals" },
    ],
  },
  {
    label: "System",
    links: [
      { href: "/settings", label: "Settings", icon: Settings2, page: "settings" },
      { href: "/settings/recycle-bin", label: "Recycle bin", icon: RotateCcw, page: "recycle" },
    ],
  },
];

const navKey = "mattel.nav.collapsed";
const navEvent = "mattel-nav-collapsed";
let collapsedSnapshot = false;
let preferStored = false;

function readCollapsed() {
  if (preferStored && typeof window !== "undefined") {
    collapsedSnapshot = window.localStorage.getItem(navKey) === "1";
  }
  return collapsedSnapshot;
}

function subscribeCollapsed(onStoreChange: () => void) {
  const notify = () => onStoreChange();
  window.addEventListener(navEvent, notify);
  return () => window.removeEventListener(navEvent, notify);
}

function isActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }
  if (href === "/settings") {
    return pathname === "/settings";
  }
  if (href === "/invoices") {
    return pathname === "/invoices" || pathname.startsWith("/invoices/");
  }
  if (href === "/roles") {
    return pathname === "/roles" || pathname.startsWith("/roles/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ collapsed, pathname, session }: { collapsed: boolean; pathname: string; session: CurrentSession }) {
  const visible = groups
    .map((group) => {
      const links = group.links.filter((link) => seesPage(session.pages, link.page));
      return { ...group, links };
    })
    .filter((group) => group.links.length > 0);
  return (
    <>
      {visible.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          {collapsed ? null : (
            <p className="px-2.5 pt-2 pb-1 text-xs text-white/40">{group.label}</p>
          )}
          {group.links.map((link) => {
            const active = isActive(pathname, link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                title={link.label}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-white/75 hover:bg-white/8 hover:text-white",
                  collapsed && "justify-center px-0",
                  active && "bg-white/8 text-white shadow-[inset_2px_0_0_var(--gold)]",
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className={cn("truncate", collapsed && "sr-only")}>{link.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}

export function AppShell(props: {
  children: ReactNode;
  session: CurrentSession;
  portal: { bills: RaBill[] } | null;
}) {
  return (
    <ConfirmProvider>
      <ToastProvider>
        <OfficeShell {...props} />
      </ToastProvider>
    </ConfirmProvider>
  );
}

function OfficeShell({
  children,
  session,
  portal,
}: {
  children: ReactNode;
  session: CurrentSession;
  portal: { bills: RaBill[] } | null;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const workspace = useWorkspace();
  useEffect(() => {
    noteNavigation(pathname);
    const top = recallScroll(pathname);
    requestAnimationFrame(() => window.scrollTo(0, top));
  }, [pathname]);
  useEffect(() => {
    const save = () => rememberScroll(pathname, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [pathname]);
  useEffect(() => {
    if (session.kind === "staff" && session.role && session.role !== workspace.role) {
      workspace.setRole(session.role);
    }
  }, [session, workspace, workspace.role, workspace.setRole]);
  const confirm = useConfirm();
  async function signOut() {
    const accepted = await confirm({ title: "Sign out?", detail: "This ends the session on this browser." });
    if (!accepted) return;
    await signOutAction();
    window.location.assign("/");
  }
  if (session.kind !== "staff") {
    return (
      <div className="min-h-dvh bg-canvas">
        <header className="no-print flex h-14 items-center justify-between border-b border-border bg-card px-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <BrandLogo className="h-8 w-auto" />
            {session.name}
          </p>
          <button type="button" className="text-sm" onClick={() => void signOut()}>
            Sign out
          </button>
        </header>
        <PortalHome kind={session.kind} name={session.name} bills={portal?.bills ?? []} />
      </div>
    );
  }
  function toggle() {
    preferStored = true;
    collapsedSnapshot = !readCollapsed();
    window.localStorage.setItem(navKey, collapsedSnapshot ? "1" : "0");
    window.dispatchEvent(new Event(navEvent));
  }

  return (
    <div className="flex min-h-full flex-1">
      <aside
        className={cn(
          "no-print sticky top-0 flex h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground",
          collapsed ? "w-12" : "w-56",
        )}
      >
        <div className={cn("flex items-center px-4", collapsed ? "h-16 justify-center px-1" : "h-20")}>
          <Link href="/" className="flex min-w-0 items-center gap-2.5" title="Mattel Infrastructures">
            <BrandLogo className={cn("shrink-0 object-contain brightness-0 invert", collapsed ? "h-8 w-8" : "h-10 w-auto")} />
            {collapsed ? null : (
              <span className="flex shrink-0 flex-col justify-center gap-1.5">
                <span className="font-serif text-lg leading-none font-normal text-white">Mattel</span>
                <span className="h-px w-8 bg-[var(--gold)]" />
                <span className="text-xs leading-none text-white/60">Infrastructures</span>
              </span>
            )}
          </Link>
        </div>
        <nav className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2.5 pb-4 [scrollbar-color:rgb(255_255_255_/_0.2)_transparent] [scrollbar-width:thin]">
          <NavLinks collapsed={collapsed} pathname={pathname} session={session} />
        </nav>
        <div className={cn("mt-auto flex flex-col gap-1 border-t border-sidebar-border px-2 py-2", collapsed && "items-center px-1")}>
          <button
            type="button"
            onClick={toggle}
            className={cn(
              "inline-flex h-9 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/8 hover:text-white",
              collapsed ? "size-8" : "w-full justify-start gap-2 px-2",
            )}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
          >
            <PanelLeft className="size-4 shrink-0" />
            {collapsed ? null : <span className="text-sm">Collapse</span>}
          </button>
          <Link
            href={session.staffId ? `/staff/${session.staffId}` : "/staff"}
            title={session.name}
            aria-label={session.name}
            className={cn(
              "inline-flex h-9 items-center rounded-md text-white/80 hover:bg-white/8 hover:text-white",
              collapsed ? "size-8 justify-center" : "w-full justify-start gap-2 px-1",
            )}
          >
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--gold)] text-xs text-white">
              {(session.name.trim()[0] ?? "M").toUpperCase()}
            </span>
            {collapsed ? null : <span className="min-w-0 truncate text-sm">{session.name}</span>}
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-md px-2 text-sm text-white/70 hover:bg-white/8 hover:text-white",
              collapsed && "size-8 justify-center px-0",
            )}
            aria-label="Sign out"
          >
            <LogOut className="size-4 shrink-0" />
            {collapsed ? null : <span>Sign out</span>}
          </button>
        </div>
      </aside>
      <SettingsSectionProvider>
        {pathname === "/settings" ? <SettingsRail pages={session.pages} /> : null}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </SettingsSectionProvider>
    </div>
  );
}
