import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import {
  Form,
  isRouteErrorResponse,
  useActionData,
  useLoaderData,
  useNavigation,
  useRouteError,
} from "@remix-run/react";
import { useEffect, useRef, useState } from "react";
import invariant from "tiny-invariant";

import { deleteNote, getNote, updateNote } from "~/models/note.server";
import { parseNoteFields } from "~/models/note.validation";
import { requireUserId } from "~/session.server";

export const loader = async ({ params, request }: LoaderFunctionArgs) => {
  const userId = await requireUserId(request);
  invariant(params.noteId, "noteId not found");

  const note = await getNote({ id: params.noteId, userId });
  if (!note) {
    throw new Response("Not Found", { status: 404 });
  }
  return json({ note });
};

export const action = async ({ params, request }: ActionFunctionArgs) => {
  const userId = await requireUserId(request);
  invariant(params.noteId, "noteId not found");

  // A legacy delete may have no body or content-type, which makes
  // `formData()` throw. Treat that as a request without any fields.
  const formData = await request.formData().catch(() => new FormData());
  // A request without an intent is a legacy delete from the old form.
  const intent = formData.get("intent") ?? "delete";

  if (intent === "update") {
    // Check ownership first so another user's note is a 404, not a 400.
    const existing = await getNote({ id: params.noteId, userId });
    if (!existing) {
      throw new Response("Not Found", { status: 404 });
    }

    const fields = parseNoteFields(formData);
    if (!fields.ok) {
      return json({ errors: fields.errors }, { status: 400 });
    }

    const { count } = await updateNote({
      id: params.noteId,
      title: fields.title,
      body: fields.body,
      userId,
    });
    if (count === 0) {
      throw new Response("Not Found", { status: 404 });
    }

    return redirect(`/notes/${params.noteId}`);
  }

  if (intent === "delete") {
    const { count } = await deleteNote({ id: params.noteId, userId });
    if (count === 0) {
      throw new Response("Not Found", { status: 404 });
    }

    return redirect("/notes");
  }

  // Unknown intents must never fall through to a destructive action.
  return json({ errors: { body: null, title: null } }, { status: 400 });
};

const buttonClass =
  "rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600 focus:bg-blue-400";

export default function NoteDetailsPage() {
  const data = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const [isEditing, setIsEditing] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const isSaving = useRef(false);

  // Leave edit mode once a save has completed without validation errors.
  useEffect(() => {
    if (
      navigation.state !== "idle" &&
      navigation.formData?.get("intent") === "update"
    ) {
      isSaving.current = true;
    } else if (navigation.state === "idle" && isSaving.current) {
      isSaving.current = false;
      if (!actionData?.errors) {
        setIsEditing(false);
      }
    }
  }, [navigation.state, navigation.formData, actionData]);

  useEffect(() => {
    if (actionData?.errors?.title) {
      titleRef.current?.focus();
    } else if (actionData?.errors?.body) {
      bodyRef.current?.focus();
    }
  }, [actionData]);

  if (isEditing) {
    return (
      <Form
        method="post"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          width: "100%",
        }}
      >
        <input type="hidden" name="intent" value="update" />
        <div>
          <label className="flex w-full flex-col gap-1">
            <span>Title: </span>
            <input
              ref={titleRef}
              name="title"
              defaultValue={data.note.title}
              className="flex-1 rounded-md border-2 border-blue-500 px-3 text-lg leading-loose"
              aria-invalid={actionData?.errors?.title ? true : undefined}
              aria-errormessage={
                actionData?.errors?.title ? "title-error" : undefined
              }
            />
          </label>
          {actionData?.errors?.title ? (
            <div className="pt-1 text-red-700" id="title-error">
              {actionData.errors.title}
            </div>
          ) : null}
        </div>

        <div>
          <label className="flex w-full flex-col gap-1">
            <span>Body: </span>
            <textarea
              ref={bodyRef}
              name="body"
              rows={8}
              defaultValue={data.note.body}
              className="w-full flex-1 rounded-md border-2 border-blue-500 px-3 py-2 text-lg leading-6"
              aria-invalid={actionData?.errors?.body ? true : undefined}
              aria-errormessage={
                actionData?.errors?.body ? "body-error" : undefined
              }
            />
          </label>
          {actionData?.errors?.body ? (
            <div className="pt-1 text-red-700" id="body-error">
              {actionData.errors.body}
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded border border-blue-500 px-4 py-2 text-blue-500 hover:bg-blue-50"
            onClick={() => setIsEditing(false)}
          >
            Cancel
          </button>
          <button type="submit" className={buttonClass}>
            Save
          </button>
        </div>
      </Form>
    );
  }

  return (
    <div>
      <h3 className="text-2xl font-bold">{data.note.title}</h3>
      <p className="py-6">{data.note.body}</p>
      <hr className="my-4" />
      <div className="flex gap-2">
        <button
          type="button"
          className={buttonClass}
          onClick={() => setIsEditing(true)}
        >
          Edit
        </button>
        <Form method="post">
          <input type="hidden" name="intent" value="delete" />
          <button type="submit" className={buttonClass}>
            Delete
          </button>
        </Form>
      </div>
    </div>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();

  if (error instanceof Error) {
    return <div>An unexpected error occurred: {error.message}</div>;
  }

  if (!isRouteErrorResponse(error)) {
    return <h1>Unknown Error</h1>;
  }

  if (error.status === 404) {
    return <div>Note not found</div>;
  }

  return <div>An unexpected error occurred: {error.statusText}</div>;
}
