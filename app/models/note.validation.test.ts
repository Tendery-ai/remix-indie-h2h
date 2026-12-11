import { parseNoteFields } from "./note.validation";

function form(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }
  return formData;
}

test("parseNoteFields trims title and body", () => {
  expect(parseNoteFields(form({ title: "  Hi ", body: "\n there  " }))).toEqual(
    { ok: true, title: "Hi", body: "there" },
  );
});

test("parseNoteFields rejects missing, empty and whitespace-only title", () => {
  const expected = {
    ok: false,
    errors: { title: "Title is required", body: null },
  };
  expect(parseNoteFields(form({ body: "b" }))).toEqual(expected);
  expect(parseNoteFields(form({ title: "", body: "b" }))).toEqual(expected);
  expect(parseNoteFields(form({ title: " \t\n", body: "b" }))).toEqual(
    expected,
  );
});

test("parseNoteFields rejects missing, empty and whitespace-only body", () => {
  const expected = {
    ok: false,
    errors: { title: null, body: "Body is required" },
  };
  expect(parseNoteFields(form({ title: "t" }))).toEqual(expected);
  expect(parseNoteFields(form({ title: "t", body: "" }))).toEqual(expected);
  expect(parseNoteFields(form({ title: "t", body: "  \n " }))).toEqual(
    expected,
  );
});
