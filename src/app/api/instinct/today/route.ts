// GET /api/instinct/today  the morning docket, as text and as data.

import { checkInstinct } from "@/lib/instinctAuth";
import { getStore } from "@/lib/store";
import { buildToday } from "@/lib/today";
import { todayText } from "@/lib/docket";
import { todayPT } from "@/lib/dates";

export async function GET(request: Request) {
  const denied = checkInstinct(request);
  if (denied) return denied;
  const view = buildToday(await getStore().list(), todayPT());
  return Response.json({ date: view.date, text: todayText(view), today: view });
}
