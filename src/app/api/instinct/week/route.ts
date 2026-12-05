// GET /api/instinct/week  the seven days starting tomorrow, as text and as data.

import { checkInstinct } from "@/lib/instinctAuth";
import { getStore } from "@/lib/store";
import { buildWeek } from "@/lib/today";
import { weekText } from "@/lib/docket";
import { todayPT } from "@/lib/dates";

export async function GET(request: Request) {
  const denied = checkInstinct(request);
  if (denied) return denied;
  const today = todayPT();
  const week = buildWeek(await getStore().list(), today);
  return Response.json({ text: weekText(week, today), week });
}
