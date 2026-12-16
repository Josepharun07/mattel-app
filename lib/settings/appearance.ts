export const accessRoles = ["OPERATOR", "MANAGER", "OWNER", "SUPER_ADMIN"] as const;

export type AccessRole = (typeof accessRoles)[number];

export function isAccessRole(value: string): value is AccessRole {
  return (accessRoles as readonly string[]).includes(value);
}
