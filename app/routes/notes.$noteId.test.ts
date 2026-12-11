import type { ActionFunctionArgs } from "@remix-run/node";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("~/session.server", () => ({
  requireUserId: vi.fn(async () => "user-1"),
}));

vi.mock("~/models/note.server", () => ({
  getNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}));

import { deleteNote, updateNote } from "~/models/note.server";
import { action } from "~/routes/notes.$noteId";

const mockedUpdateNote = vi.mocked(updateNote);
const mockedDeleteNote = vi.mocked(deleteNote);

function post(fields: Record<string, string>, noteId = "note-1") {
  const body = new URLSearchParams(fields);
  const request = new Request(`http://localhost/notes/${noteId}`, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return action({
    request,
    params: { noteId },
    context: {},
  } as ActionFunctionArgs);
}

async function thrownBy(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the action to throw");
}

describe("note detail action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates the title and body of the user's own note and goes back to it", async () => {
    mockedUpdateNote.mockResolvedValue({ count: 1 });

    const response = (await post({
      intent: "update",
      title: "New title",
      body: "New body",
    })) as Response;

    expect(mockedUpdateNote).toHaveBeenCalledWith({
      id: "note-1",
      userId: "user-1",
      title: "New title",
      body: "New body",
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/notes/note-1");
    expect(mockedDeleteNote).not.toHaveBeenCalled();
  });

  it("returns 404 when the note does not exist or belongs to someone else", async () => {
    mockedUpdateNote.mockResolvedValue({ count: 0 });

    const error = await thrownBy(
      post({ intent: "update", title: "t", body: "b" }, "someone-elses-note"),
    );

    expect(error).toBeInstanceOf(Response);
    expect((error as Response).status).toBe(404);
  });

  it("rejects an empty title without saving and keeps what was typed", async () => {
    const response = (await post({
      intent: "update",
      title: "",
      body: "Kept body",
    })) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      errors: { title: "Title is required", body: null },
      values: { title: "", body: "Kept body" },
    });
    expect(mockedUpdateNote).not.toHaveBeenCalled();
  });

  it("rejects an empty body without saving", async () => {
    const response = (await post({
      intent: "update",
      title: "Kept title",
      body: "",
    })) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      errors: { title: null, body: "Body is required" },
      values: { title: "Kept title", body: "" },
    });
    expect(mockedUpdateNote).not.toHaveBeenCalled();
  });

  it("still deletes the note when Delete is pressed", async () => {
    const response = (await post({ intent: "delete" })) as Response;

    expect(mockedDeleteNote).toHaveBeenCalledWith({
      id: "note-1",
      userId: "user-1",
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/notes");
    expect(mockedUpdateNote).not.toHaveBeenCalled();
  });

  it("does nothing for a post without a known intent", async () => {
    const error = await thrownBy(post({ title: "t", body: "b" }));

    expect(error).toBeInstanceOf(Response);
    expect((error as Response).status).toBe(400);
    expect(mockedUpdateNote).not.toHaveBeenCalled();
    expect(mockedDeleteNote).not.toHaveBeenCalled();
  });
});
