// Small helpers so every API route answers in the same shape.

import "server-only";
import { InputError, isInputError } from "@/lib/validate";

/** Rule breaks (bad input, missing item) are 400 with the message; anything else is 500. */
export function errorResponse(error: unknown): Response {
  if (isInputError(error)) return Response.json({ error: error.message }, { status: 400 });
  console.error(error);
  return Response.json({ error: "Something went wrong saving that." }, { status: 500 });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new InputError("Body must be JSON.");
  }
}
