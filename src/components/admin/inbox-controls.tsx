"use client";

import { Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteRecord, saveRecord } from "@/actions/admin";
import { confirmDelete } from "./confirm";
import { useAction } from "./use-action";

const changed = () => window.dispatchEvent(new Event("admin-changed"));

export function DeleteButton({
  table,
  id,
  name,
}: {
  table: "reviews" | "contact_messages" | "subscribers" | "stock_requests";
  id: string;
  name: string;
}) {
  const { pending, run } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Delete ${name}`}
      onClick={async () => {
        if (await confirmDelete(name)) run(() => deleteRecord(table, id), "Deleted", changed);
      }}
      className="icon-btn text-danger"
    >
      <Trash2 aria-hidden className="size-5" />
    </button>
  );
}

export function ReadButton({ id, read }: { id: string; read: boolean }) {
  const { pending, run } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => saveRecord("contact_messages", id, { is_read: !read }), undefined, changed)}
      className={`btn ${read ? "btn-outline" : "btn-dark"}`}
    >
      {!read && <Check aria-hidden className="size-4" />}
      {read ? "Mark as new" : "Mark as done"}
    </button>
  );
}

export function RequestDone({ id, done }: { id: string; done: boolean }) {
  const { pending, run } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => saveRecord("stock_requests", id, { is_done: !done }), undefined, changed)}
      className="btn btn-outline"
    >
      {!done && <Check aria-hidden className="size-4" />}
      {done ? "Mark as open" : "Mark as done"}
    </button>
  );
}

export function ReviewControls({
  id,
  approved,
  reply,
}: {
  id: string;
  approved: boolean;
  reply: string | null;
}) {
  const { pending, run } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(
              () => saveRecord("reviews", id, { is_approved: !approved }),
              approved ? "The review is hidden" : "The review is on the website",
              changed,
            )
          }
          className={`btn ${approved ? "btn-outline" : "btn-primary"}`}
        >
          {approved ? "Hide" : "Approve"}
        </button>
        {draft === null && (
          <button type="button" onClick={() => setDraft(reply ?? "")} className="btn btn-outline">
            {reply ? "Edit reply" : "Reply"}
          </button>
        )}
      </div>
      {draft !== null && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => saveRecord("reviews", id, { reply: draft }),
              "Reply saved",
              () => setDraft(null),
            );
          }}
          className="mt-3 basis-full"
        >
          <textarea
            autoFocus
            aria-label="Your reply"
            placeholder="Customers see your reply under the review."
            rows={3}
            maxLength={1000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="field"
          />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={pending} className="btn btn-dark">
              Save reply
            </button>
            <button type="button" onClick={() => setDraft(null)} className="btn btn-outline">
              Cancel
            </button>
          </div>
        </form>
      )}
    </>
  );
}
