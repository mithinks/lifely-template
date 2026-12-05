// PATCH  /api/items/:id
//   { action: "toggle" }    tick on or off
//   { action: "postpone" }  move to tomorrow; the reply includes `undo` fields
//   { ...fields }           edit, e.g. { dueDate: "2026-11-21" }; null clears a field
// DELETE /api/items/:id     remove it and its subtasks

import type { NextRequest } from "next/server";
import { deleteItem, postponeItem, toggleItem, updateItem } from "@/lib/actions";
import { parseItemInput } from "@/lib/validate";
import { errorResponse, readJson } from "@/lib/respond";
import { apiDenied } from "@/lib/session";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/items/[id]">) {
  const denied = await apiDenied();
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    const body = await readJson(request);
    const action = (body as { action?: unknown })?.action;
    if (action === "toggle") return Response.json({ item: await toggleItem(id) });
    if (action === "postpone") return Response.json(await postponeItem(id));
    return Response.json({ item: await updateItem(id, parseItemInput(body)) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/items/[id]">) {
  const denied = await apiDenied();
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    await deleteItem(id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
