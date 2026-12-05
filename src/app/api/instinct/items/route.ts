// GET  /api/instinct/items?section=selfcare&q=dentist&done=true
//      find items (open ones only unless done=true), with their subtasks
// POST /api/instinct/items
//      add one item: { section, title, ... }
//      or several:   { items: [ { section, title, ... }, ... ] }  (e.g. the Sunday ingredient list)

import { checkInstinct } from "@/lib/instinctAuth";
import { getStore } from "@/lib/store";
import { withSubtasks } from "@/lib/today";
import { createItem } from "@/lib/actions";
import { InputError, parseItemInput } from "@/lib/validate";
import { errorResponse, readJson } from "@/lib/respond";

export async function GET(request: Request) {
  const denied = checkInstinct(request);
  if (denied) return denied;

  const url = new URL(request.url);
  const section = url.searchParams.get("section");
  const q = url.searchParams.get("q")?.toLowerCase().trim();
  const includeDone = url.searchParams.get("done") === "true";

  const items = withSubtasks(await getStore().list()).filter(
    (i) =>
      (!section || i.section === section) &&
      (includeDone || i.status === "open") &&
      (!q || [i.title, i.notes, i.location, i.gift].some((t) => t?.toLowerCase().includes(q))),
  );
  return Response.json({ items });
}

export async function POST(request: Request) {
  const denied = checkInstinct(request);
  if (denied) return denied;
  try {
    const body = await readJson(request);
    const many = (body as { items?: unknown }).items;
    if (many !== undefined) {
      if (!Array.isArray(many) || many.length > 100) throw new InputError("items must be a list of up to 100.");
      const inputs = many.map(parseItemInput); // check them all before saving any
      const created = [];
      for (const input of inputs) created.push(await createItem(input));
      return Response.json({ items: created }, { status: 201 });
    }
    return Response.json({ item: await createItem(parseItemInput(body)) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
