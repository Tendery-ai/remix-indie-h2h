import { deleteNote, getNote, updateNote } from "~/models/note.server";

import { action } from "./notes.$noteId";

vi.mock("~/session.server", () => ({
  requireUserId: vi.fn().mockResolvedValue("user-1"),
}));
vi.mock("~/models/note.server", () => ({
  getNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}));

const note = { id: "note-1", title: "Old title", body: "Old body" };

function post(fields?: Record<string, string>, hasBody = true) {
  const body = hasBody ? new URLSearchParams(fields) : undefined;
  return action({
    request: new Request("http://localhost/notes/note-1", {
      method: "POST",
      body,
    }),
    params: { noteId: "note-1" },
    context: {},
  });
}

async function thrownResponse(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as Response;
  }
  throw new Error("Expected a Response to be thrown");
}

beforeEach(() => {
  vi.mocked(getNote).mockResolvedValue(note as never);
  vi.mocked(updateNote).mockResolvedValue({ count: 1 } as never);
  vi.mocked(deleteNote).mockResolvedValue({ count: 1 } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("intent=update", () => {
  test("saves trimmed title and body and redirects to the note", async () => {
    const response = (await post({
      intent: "update",
      title: "  New title ",
      body: " New body\n",
    })) as Response;

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/notes/note-1");
    expect(updateNote).toHaveBeenCalledWith({
      id: "note-1",
      userId: "user-1",
      title: "New title",
      body: "New body",
    });
    expect(deleteNote).not.toHaveBeenCalled();
  });

  test.each([
    [
      { title: "", body: "b" },
      { title: "Title is required", body: null },
    ],
    [
      { title: "   ", body: "b" },
      { title: "Title is required", body: null },
    ],
    [
      { title: "t", body: "" },
      { title: null, body: "Body is required" },
    ],
    [
      { title: "t", body: " \n\t" },
      { title: null, body: "Body is required" },
    ],
  ])("returns 400 with field errors for %j", async (fields, errors) => {
    const response = (await post({ intent: "update", ...fields })) as Response;

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors });
    expect(updateNote).not.toHaveBeenCalled();
  });

  test("returns 404 when the note does not exist or is not owned", async () => {
    vi.mocked(getNote).mockResolvedValue(null);

    const response = await thrownResponse(
      post({ intent: "update", title: "t", body: "b" }),
    );

    expect(response.status).toBe(404);
    expect(getNote).toHaveBeenCalledWith({ id: "note-1", userId: "user-1" });
    expect(updateNote).not.toHaveBeenCalled();
  });

  test("returns 404 instead of 400 for invalid input on a missing note", async () => {
    vi.mocked(getNote).mockResolvedValue(null);

    const response = await thrownResponse(
      post({ intent: "update", title: " ", body: " " }),
    );

    expect(response.status).toBe(404);
  });

  test("returns 404 when the note disappears before the update", async () => {
    vi.mocked(updateNote).mockResolvedValue({ count: 0 } as never);

    const response = await thrownResponse(
      post({ intent: "update", title: "t", body: "b" }),
    );

    expect(response.status).toBe(404);
  });
});

describe("delete", () => {
  test.each([
    ["intent=delete", { intent: "delete" }],
    ["no intent (legacy)", undefined],
  ])("deletes the note and redirects with %s", async (_name, fields) => {
    const response = (await post(fields)) as Response;

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/notes");
    expect(deleteNote).toHaveBeenCalledWith({ id: "note-1", userId: "user-1" });
    expect(updateNote).not.toHaveBeenCalled();
  });

  test("deletes on a legacy POST with no body at all", async () => {
    const response = (await post(undefined, false)) as Response;

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/notes");
    expect(deleteNote).toHaveBeenCalledWith({ id: "note-1", userId: "user-1" });
  });

  test("returns 404 when the note does not exist or is not owned", async () => {
    vi.mocked(deleteNote).mockResolvedValue({ count: 0 } as never);

    const response = await thrownResponse(post({ intent: "delete" }));

    expect(response.status).toBe(404);
  });

  test("returns 404 for a legacy delete of a missing note", async () => {
    vi.mocked(deleteNote).mockResolvedValue({ count: 0 } as never);

    const response = await thrownResponse(post());

    expect(response.status).toBe(404);
  });
});

test("an unknown intent returns 400 and neither updates nor deletes", async () => {
  const response = (await post({ intent: "archive" })) as Response;

  expect(response.status).toBe(400);
  expect(deleteNote).not.toHaveBeenCalled();
  expect(updateNote).not.toHaveBeenCalled();
});
