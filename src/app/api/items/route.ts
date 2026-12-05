// GET  /api/items  every item
// POST /api/items  add an item: { section, title, ...fields, subtasks?: [{ title }] }

import { getStore } from "@/lib/store";
import { createItem } from "@/lib/actions";
import { parseItemInput } from "@/lib/validate";
import { errorResponse, readJson } from "@/lib/respond";
import { apiDenied } from "@/lib/session";

export async function GET() {
  const denied = await apiDenied();
  if (denied) return denied;
  return Response.json({ items: await getStore().list() });
}

export async function POST(request: Request) {
  const denied = await apiDenied();
  if (denied) return denied;
  try {
    const item = await createItem(parseItemInput(await readJson(request)));
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
