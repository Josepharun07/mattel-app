import { allPageGrants, officePages, settingsPages, type PageGrant } from "@/lib/auth/pages";
import type { AccessRole } from "@/lib/settings/appearance";

const work = officePages.filter((page) => page.group === "Work").map((page) => page.id);
const people = ["employees"] as const satisfies readonly PageGrant[];

export const builtInAccessRoles: { slug: string; name: string; level: number; pages: PageGrant[] }[] = [
  { slug: "super-admin", name: "Super admin", level: 100, pages: [...allPageGrants] },
  {
    slug: "admin",
    name: "Admin",
    level: 60,
    pages: [...work, ...people, "approvals", "settings.profile", "settings.bank", "settings.branding", "settings.units", "settings.defaults", "settings.appearance"],
  },
  { slug: "owner", name: "Owner", level: 80, pages: [...allPageGrants] },
  { slug: "driver", name: "Driver", level: 20, pages: ["dashboard", "attendance", "equipment", "calendar"] },
  { slug: "construction", name: "Construction employee", level: 20, pages: ["dashboard", "attendance", "projects", "equipment", "calendar"] },
  { slug: "agriculture", name: "Agriculture employee", level: 20, pages: ["dashboard", "attendance", "calendar"] },
];

export const payrollExemptSlugs = new Set(["super-admin", "owner"]);

export function knownPage(value: string): value is PageGrant {
  return allPageGrants.includes(value as PageGrant);
}

export function cleanRolePages(pages: readonly string[]) {
  return [...new Set(pages.filter(knownPage))];
}

export function legacyAccountRole(slug: string) {
  if (slug === "owner") return "OWNER";
  if (slug === "super-admin") return "SUPER_USER";
  if (slug === "admin") return "MANAGER";
  if (slug === "driver") return "DRIVER";
  return "STAFF";
}

export function loginAccessRole(slug: string): AccessRole {
  if (slug === "owner") return "OWNER";
  if (slug === "super-admin") return "SUPER_ADMIN";
  return "MANAGER";
}

export const rolePageGroups = [
  ...["Work", "People", "Administration", "System"].map((group) => ({
    label: group,
    pages: officePages.filter((page) => page.group === group).map((page) => ({ id: page.id, label: page.label })),
  })),
  { label: "Settings", pages: settingsPages.map((page) => ({ id: page.id, label: page.label })) },
];
