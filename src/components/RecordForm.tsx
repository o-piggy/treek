"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { MoneyInput } from "@/components/MoneyInput";
import { invalidClass, useFieldErrors } from "@/components/useFieldErrors";
import type { Field } from "@/lib/resources";
import type { Option } from "@/lib/data";
import type { FormState } from "@/app/(app)/[resource]/actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Field[];
  values?: Record<string, unknown>;
  refOptions: Record<string, Option[]>;
  cancelHref: string;
  disabled?: boolean;
};

const inputClass =
  "w-full rounded-md border border-slate-300 bg-surface px-3 py-2 text-sm transition-colors hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-100";

export function RecordForm({ action, fields, values: initialValues = {}, refOptions, cancelHref, disabled }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Setelah gagal simpan, React mengosongkan form; pakai isian terakhir dari server sebagai nilai awal.
  const values = state?.values ?? initialValues;

  // Nilai terkini field yang jadi pemicu `showWhen` (mis. Status BPKB -> tampilkan File BPKB).
  const [live, setLive] = useState<Record<string, string>>({});
  const current = (name: string) => live[name] ?? String(values[name] ?? "");
  const visibleFields = fields.filter((f) => !f.showWhen || current(f.showWhen.field) === f.showWhen.equals);

  // Validasi field wajib di browser + tandai field yang ditolak server.
  const required = visibleFields
    .filter((f) => f.required && f.type !== "file" && f.type !== "boolean")
    .map((f) => ({ name: f.name, label: f.label }));
  const { errors, formProps, banner } = useFieldErrors(state, required);

  return (
    <form
      action={formAction}
      className="space-y-5"
      {...formProps}
      onChange={(e) => {
        formProps.onChange(e);
        const t = e.target as unknown as HTMLInputElement;
        if (t.name) setLive((prev) => ({ ...prev, [t.name]: t.value }));
      }}
    >
      {banner && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {banner}
        </div>
      )}

      <fieldset disabled={disabled || pending} className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visibleFields.map((field) => {
          const error = errors[field.name];
          return (
            <div key={field.name} className={field.type === "textarea" ? "sm:col-span-2 lg:col-span-3 xl:col-span-4" : ""}>
              <label htmlFor={field.name} className="mb-1 block text-sm font-medium text-slate-700">
                {field.label}
                {field.required && <span className="text-red-500"> *</span>}
                {field.ownerOnly && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">owner</span>
                )}
              </label>
              <FieldInput
                field={field}
                value={values[field.name]}
                options={field.ref ? refOptions[field.ref] : undefined}
                invalid={!!error}
              />
              {error ? (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {error}
                </p>
              ) : (
                field.help && <p className="mt-1 text-xs text-slate-500">{field.help}</p>
              )}
            </div>
          );
        })}
      </fieldset>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={disabled || pending}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {pending && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
          )}
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
        <Link
          href={cancelHref}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm transition hover:bg-slate-50 active:scale-95"
        >
          Batal
        </Link>
      </div>
    </form>
  );
}

function FieldInput({
  field,
  value,
  options,
  invalid,
}: {
  field: Field;
  value: unknown;
  options?: Option[];
  invalid: boolean;
}) {
  const str = value === null || value === undefined ? "" : String(value);
  const cls = invalid ? `${inputClass} ${invalidClass}` : inputClass;
  const aria = { "aria-invalid": invalid || undefined };

  switch (field.type) {
    case "textarea":
      return <textarea id={field.name} name={field.name} defaultValue={str} rows={3} className={cls} {...aria} />;

    case "money":
      return <MoneyInput name={field.name} defaultValue={str} className={cls} />;

    case "number":
      return (
        <input id={field.name} name={field.name} type="number" step="1" min="0" defaultValue={str} className={cls} {...aria} />
      );

    case "date":
      return <input id={field.name} name={field.name} type="date" defaultValue={str} className={cls} {...aria} />;

    case "boolean":
      return (
        <input
          id={field.name}
          name={field.name}
          type="checkbox"
          defaultChecked={value === undefined ? true : Boolean(value)}
          className="h-4 w-4 cursor-pointer"
        />
      );

    case "select":
    case "ref": {
      const opts: Option[] =
        field.type === "select"
          ? (field.options ?? []).map((o) => ({ value: o, label: o }))
          : (options ?? []);
      return (
        <select id={field.name} name={field.name} defaultValue={str} className={cls} {...aria}>
          <option value="">— pilih —</option>
          {opts.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }

    case "file":
      return (
        <div className="space-y-1">
          {str && (
            <a href={`/api/file?path=${encodeURIComponent(str)}`} target="_blank" className="text-xs text-link underline">
              Lihat file saat ini
            </a>
          )}
          <input
            id={field.name}
            name={field.name}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="block w-full text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:transition-colors hover:file:bg-slate-200"
          />
        </div>
      );

    default:
      return <input id={field.name} name={field.name} type="text" defaultValue={str} className={cls} {...aria} />;
  }
}
