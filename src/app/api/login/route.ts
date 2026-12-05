// POST /api/login   the login form posts { password } here
// DELETE /api/login  signs out

import { cookies } from "next/headers";
import { checkPassword, cookieOptions, loginConfigured, newSession, SESSION_COOKIE } from "@/lib/session";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const password = String(form?.get("password") ?? "");
  const back = (error: string) => Response.redirect(new URL(`/login?error=${error}`, request.url), 303);

  if (!loginConfigured()) return back("setup");
  if (!checkPassword(password)) {
    await sleep(800); // slow down guessing
    return back("wrong");
  }

  const session = newSession();
  (await cookies()).set(SESSION_COOKIE, session.value, { ...cookieOptions, maxAge: session.maxAge });
  return Response.redirect(new URL("/", request.url), 303);
}

export async function DELETE() {
  (await cookies()).delete(SESSION_COOKIE);
  return new Response(null, { status: 204 });
}
