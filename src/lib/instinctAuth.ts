// Instinct's routes only answer requests that carry the shared secret:
//   Authorization: Bearer <INSTINCT_TOKEN>
// The secret lives in an environment variable on the server (.env.local on
// this computer, a Vercel environment variable once deployed), never in code.

import "server-only";
import { timingSafeEqual } from "node:crypto";

export function checkInstinct(request: Request): Response | null {
  const expected = process.env.INSTINCT_TOKEN;
  if (!expected || expected.length < 32) {
    return Response.json({ error: "The Instinct connection is not set up on this server." }, { status: 503 });
  }
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  return null;
}
