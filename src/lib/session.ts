// The dashboard's login. One password (DASHBOARD_PASSWORD) unlocks it, and a
// signed cookie keeps you signed in for 30 days. AUTH_SECRET signs the cookie.
//
// On this computer, with no password set, the dashboard stays open so local
// work is easy. On Vercel a password is always required: if it is not set,
// the dashboard stays locked.
//
// Instinct does not use this. Its routes check INSTINCT_TOKEN instead.

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "lifely_session";
const THIRTY_DAYS = 30 * 24 * 60 * 60;

function secret(): string | undefined {
  const s = process.env.AUTH_SECRET;
  return s && s.length >= 32 ? s : undefined;
}

/** Is a login needed? Always on Vercel; locally only once a password is set. */
export function loginRequired(): boolean {
  return !!process.env.VERCEL || !!process.env.DASHBOARD_PASSWORD;
}

/** Is the login set up properly (password and a long enough secret)? */
export function loginConfigured(): boolean {
  return !!process.env.DASHBOARD_PASSWORD && !!secret();
}

function sign(value: string, key: string): string {
  return createHmac("sha256", key).update(value).digest("base64url");
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(given: string): boolean {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected || !secret()) return false;
  // Compare signatures so the comparison takes the same time whatever the length.
  return sameText(sign(given, secret()!), sign(expected, secret()!));
}

/** A cookie value: when it expires, signed. */
export function newSession(): { value: string; maxAge: number } {
  const expires = Math.floor(Date.now() / 1000) + THIRTY_DAYS;
  return { value: `${expires}.${sign(String(expires), secret()!)}`, maxAge: THIRTY_DAYS };
}

export function validSession(value: string | undefined): boolean {
  const key = secret();
  if (!value || !key) return false;
  const [expires, signature] = value.split(".");
  if (!expires || !signature || !sameText(signature, sign(expires, key))) return false;
  return Number(expires) > Date.now() / 1000;
}

/** True when this request may see the dashboard. */
export function allowed(cookieValue: string | undefined): boolean {
  return !loginRequired() || validSession(cookieValue);
}

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/** For the page's own API routes: a 401 reply if not signed in, otherwise null. */
export async function apiDenied(): Promise<Response | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return allowed(value) ? null : Response.json({ error: "Please sign in." }, { status: 401 });
}

/** For pages: true if this visitor may see the dashboard. */
export async function pageAllowed(): Promise<boolean> {
  return allowed((await cookies()).get(SESSION_COOKIE)?.value);
}
