import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const origin = "http://localhost:3000";

function authBase() {
  const base = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, "");
  if (!base) {
    throw new Error("NEON_AUTH_BASE_URL is not set.");
  }
  return base;
}

async function authPost(path: string, body: unknown, cookie?: string) {
  return fetch(`${authBase()}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function errorCode(response: Response) {
  try {
    const body = (await response.json()) as { code?: string };
    return body.code ?? "";
  } catch {
    return "";
  }
}

function cookieHeader(response: Response) {
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  return cookies
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter((cookie): cookie is string => Boolean(cookie))
    .join("; ");
}

function resultRows(result: unknown) {
  return Array.isArray(result) ? result : ((result as { rows?: Array<{ id?: unknown }> }).rows ?? []);
}

function firstId(result: unknown) {
  const id = resultRows(result)[0]?.id;
  return typeof id === "string" ? id : "";
}

async function hasNeonAuthSchema() {
  const result = await db.execute(sql`select schema_name from information_schema.schemata where schema_name = 'neon_auth' limit 1`);
  return resultRows(result).length > 0;
}

async function adminCookie() {
  const email = process.env.ADMIN_USERNAME?.trim().toLowerCase() ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) return "";
  const response = await authPost("/sign-in/email", { email, password });
  if (!response.ok) return "";
  return cookieHeader(response);
}

export async function ensureNeonSuperuser(email: string, password: string) {
  if (!process.env.NEON_AUTH_BASE_URL) return;
  const created = await authPost("/sign-up/email", { email, password, name: "Super admin" });
  if (!created.ok) {
    const code = await errorCode(created);
    if (code === "PASSWORD_TOO_SHORT") {
      console.error("ADMIN_PASSWORD must be at least 8 characters before the superuser can sign in.");
    } else if (code && code !== "USER_ALREADY_EXISTS" && code !== "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      console.error("Superuser login was not created.", created.status, code);
    }
  }
  if (!(await hasNeonAuthSchema())) return;
  try {
    await db.execute(sql`
      update neon_auth."user"
      set role = 'admin', "emailVerified" = true
      where lower(email) = ${email}
    `);
  } catch (error) {
    console.error("The sign-in account could not be marked as an admin.", error);
  }
}

export async function ensureNeonLogin(email: string, name: string) {
  if (!process.env.NEON_AUTH_BASE_URL) return { ok: false as const, message: "Sign-in is not configured." };
  const created = await authPost("/sign-up/email", {
    email: email.trim().toLowerCase(),
    password: randomBytes(18).toString("base64url"),
    name,
  });
  if (created.ok) return { ok: true as const };
  const code = await errorCode(created);
  if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") return { ok: true as const };
  return { ok: false as const, message: "The login could not be created." };
}

export async function syncLoginPassword(email: string, password: string, name: string) {
  const normalized = email.trim().toLowerCase();
  if (!process.env.NEON_AUTH_BASE_URL) {
    return { ok: false as const, message: "Sign-in is not configured." };
  }
  if (!(await hasNeonAuthSchema())) {
    const created = await authPost("/sign-up/email", { email: normalized, password, name });
    if (created.ok) return { ok: true as const };
    const code = await errorCode(created);
    if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") return { ok: true as const };
    return { ok: false as const, message: "The login could not be created." };
  }
  let existingId = "";
  try {
    existingId = firstId(
      await db.execute(sql`select id from neon_auth."user" where lower(email) = ${normalized} limit 1`),
    );
  } catch (error) {
    console.error("The sign-in account could not be read.", error);
    return { ok: false as const, message: "The login could not be created." };
  }
  if (!existingId) {
    const created = await authPost("/sign-up/email", { email: normalized, password, name });
    if (created.ok) return { ok: true as const };
    const cookie = await adminCookie();
    if (!cookie) return { ok: false as const, message: "The login could not be created." };
    const again = await authPost("/admin/create-user", { email: normalized, password, name, role: "user" }, cookie);
    if (!again.ok) return { ok: false as const, message: "The login could not be created." };
    return { ok: true as const };
  }
  const cookie = await adminCookie();
  if (!cookie) return { ok: false as const, message: "The password could not be saved." };
  const updated = await authPost("/admin/set-user-password", { userId: existingId, newPassword: password }, cookie);
  if (!updated.ok) return { ok: false as const, message: "The password could not be saved." };
  return { ok: true as const };
}
