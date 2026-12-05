// PATCH  /api/instinct/items/:id   same as the page: { action: "toggle" | "postpone" } or { ...fields }
// DELETE /api/instinct/items/:id   remove it and its subtasks

import type { NextRequest } from "next/server";
import { checkInstinct } from "@/lib/instinctAuth";
import { deleteItem, postponeItem, toggleItem, updateItem } from "@/lib/actions";
import { parseItemInput } from "@/lib/validate";
import { errorResponse, readJson } from "@/lib/respond";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/instinct/items/[id]">) {
  const denied = checkInstinct(request);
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

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/instinct/items/[id]">) {
  const denied = checkInstinct(request);
  if (denied) return denied;
  const { id } = await ctx.params;
  try {
    await deleteItem(id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
