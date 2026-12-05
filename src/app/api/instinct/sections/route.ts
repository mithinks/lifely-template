// GET /api/instinct/sections  the categories this Lifely has, so Instinct
// knows which `section` to use. They come from src/config/lifely.ts.

import { checkInstinct } from "@/lib/instinctAuth";
import { SECTIONS, TIME_ZONE } from "@/config/lifely";
import { CALENDAR_ID } from "@/lib/sections";

export async function GET(request: Request) {
  const denied = checkInstinct(request);
  if (denied) return denied;
  return Response.json({
    timeZone: TIME_ZONE,
    sections: [
      { id: CALENDAR_ID, label: "Calendar", kind: "calendar" },
      ...SECTIONS.map(({ id, label, kind }) => ({ id, label, kind })),
    ],
  });
}
