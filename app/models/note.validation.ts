export interface NoteFieldErrors {
  title: string | null;
  body: string | null;
}

export type NoteFieldsResult =
  | { ok: true; title: string; body: string }
  | { ok: false; errors: NoteFieldErrors };

/**
 * Reads and validates the `title` and `body` fields of a note form.
 * Both values are trimmed; empty or whitespace-only values are rejected.
 * Only the first failing field is reported.
 */
export function parseNoteFields(formData: FormData): NoteFieldsResult {
  const title = formData.get("title");
  const body = formData.get("body");

  if (typeof title !== "string" || title.trim().length === 0) {
    return { ok: false, errors: { body: null, title: "Title is required" } };
  }

  if (typeof body !== "string" || body.trim().length === 0) {
    return { ok: false, errors: { body: "Body is required", title: null } };
  }

  return { ok: true, title: title.trim(), body: body.trim() };
}
