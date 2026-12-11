import { prisma } from "~/db.server";

import { deleteNote, updateNote } from "./note.server";

vi.mock("~/db.server", () => ({
  prisma: { note: { updateMany: vi.fn(), deleteMany: vi.fn() } },
}));

afterEach(() => {
  vi.clearAllMocks();
});

test("updateNote only matches notes owned by the user", async () => {
  vi.mocked(prisma.note.updateMany).mockResolvedValue({ count: 0 });

  const result = await updateNote({
    id: "note-1",
    userId: "user-1",
    title: "New title",
    body: "New body",
  });

  expect(result).toEqual({ count: 0 });
  expect(prisma.note.updateMany).toHaveBeenCalledWith({
    where: { id: "note-1", userId: "user-1" },
    data: { title: "New title", body: "New body" },
  });
});

test("deleteNote only matches notes owned by the user", async () => {
  vi.mocked(prisma.note.deleteMany).mockResolvedValue({ count: 1 });

  await deleteNote({ id: "note-1", userId: "user-1" });

  expect(prisma.note.deleteMany).toHaveBeenCalledWith({
    where: { id: "note-1", userId: "user-1" },
  });
});
