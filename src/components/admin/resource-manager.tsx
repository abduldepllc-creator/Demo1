"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useLayoutEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteRecord, saveRecord } from "@/actions/admin";
import { Drawer } from "@/components/ui/drawer";
import type { EditableTable } from "@/lib/validation-admin";
import { confirmDelete, confirmDiscard } from "./confirm";
import { Fields, Toggle, type Field, type Values } from "./fields";
import { Nothing, Panel } from "./ui";
import { useAction } from "./use-action";

type BaseRow = { id: string; is_active: boolean };

export type Column<T> = { label: string; render: (row: T) => React.ReactNode };

type Props<T> = {
  table: EditableTable;
  /** One item, such as "popup". */
  noun: string;
  rows: T[];
  nameOf: (row: T) => string;
  /** The first column is the title of a row, so it gets no label on phones. */
  columns: Column<T>[];
  fields: Field[];
  defaults: Values;
  empty: string;
  deleteNote?: string;
  /** Changes other fields along with the edited one. */
  onEdit?: (values: Values, name: string, isNew: boolean) => Values;
  preview?: (values: Values) => React.ReactNode;
};

/** A list with add, edit, on/off and delete. Categories, coupons, banners and popups use it. */
export function ResourceManager<T extends BaseRow>(props: Props<T>) {
  const { table, noun, rows, nameOf, columns, empty, deleteNote } = props;
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const { pending, run } = useAction();

  // Next.js keeps this page alive after leaving it. Do not come back to an open form.
  useLayoutEffect(() => () => setEditing(null), []);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button type="button" onClick={() => setEditing("new")} className="btn btn-primary">
          <Plus aria-hidden className="size-5" />
          Add {noun}
        </button>
      </div>
      <Panel>
        {rows.length === 0 ? (
          <Nothing>{empty}</Nothing>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.label}>{column.label}</th>
                ))}
                <th>On</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((column, index) => (
                    <td key={column.label} data-label={index ? column.label : undefined}>
                      {column.render(row)}
                    </td>
                  ))}
                  <td data-label="On">
                    <Toggle
                      hideLabel
                      label={`${nameOf(row)} is on`}
                      checked={row.is_active}
                      disabled={pending}
                      onChange={(is_active) =>
                        run(
                          () => saveRecord(table, row.id, { ...row, is_active }),
                          is_active ? `${nameOf(row)} is on` : `${nameOf(row)} is off`,
                        )
                      }
                    />
                  </td>
                  <td>
                    <div className="flex gap-1 md:justify-end">
                      <button
                        type="button"
                        onClick={() => setEditing(row)}
                        className="icon-btn text-navy-700"
                        aria-label={`Edit ${nameOf(row)}`}
                      >
                        <Pencil aria-hidden className="size-4.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={async () => {
                          if (await confirmDelete(nameOf(row), deleteNote)) {
                            run(() => deleteRecord(table, row.id), `${nameOf(row)} deleted`);
                          }
                        }}
                        className="icon-btn text-danger"
                        aria-label={`Delete ${nameOf(row)}`}
                      >
                        <Trash2 aria-hidden className="size-4.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Editor
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        {...props}
        row={editing}
        onDone={() => setEditing(null)}
      />
    </>
  );
}

function Editor<T extends BaseRow>({
  table,
  noun,
  row,
  nameOf,
  fields,
  defaults,
  onEdit,
  preview,
  onDone,
}: Props<T> & { row: T | "new" | null; onDone: () => void }) {
  const isNew = row === "new";
  const [values, setValues] = useState<Values>(() =>
    row === null || isNew ? defaults : { ...defaults, ...(row as unknown as Values) },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, startSaving] = useTransition();

  function save() {
    startSaving(async () => {
      try {
        const result = await saveRecord(table, row === null || isNew ? null : (row as T).id, values);
        if (result.ok) {
          toast.success(isNew ? `The ${noun} was added` : "Changes saved");
          onDone();
        } else {
          setErrors(result.fields ?? {});
          setMessage(result.message);
        }
      } catch {
        setMessage("No connection to the server. Check your internet and try again.");
      }
    });
  }

  const form = (
    <Fields
      fields={fields}
      values={values}
      errors={errors}
      onChange={(name, value) => {
        setDirty(true);
        setMessage("");
        setErrors((current) => ({ ...current, [name]: "" }));
        setValues((current) => {
          const next = { ...current, [name]: value };
          return onEdit ? onEdit(next, name, isNew) : next;
        });
      }}
    />
  );

  return (
    <Drawer
      open={row !== null}
      onClose={async () => {
        if (!dirty || (await confirmDiscard())) onDone();
      }}
      title={row === null || isNew ? `Add ${noun}` : `Edit ${nameOf(row as T)}`}
      side="right"
      className={preview ? "max-w-5xl" : "max-w-xl"}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {preview ? (
            <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
              <div className="p-5">{form}</div>
              <div className="border-t border-line bg-surface p-5 lg:border-t-0 lg:border-l">
                <div className="lg:sticky lg:top-5">
                  <p className="mb-3 font-medium">Preview</p>
                  {/* Only to look at: nothing in it can be clicked. */}
                  <div inert>{preview(values)}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5">{form}</div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line p-4">
          {message && (
            <p role="alert" className="mr-auto text-sm font-medium text-danger">
              {message}
            </p>
          )}
          <button type="submit" disabled={saving} className="btn btn-primary min-w-32">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
