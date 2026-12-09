"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MoneyInput } from "@/components/MoneyInput";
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
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100";

export function RecordForm({ action, fields, values = {}, refOptions, cancelHref, disabled }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </div>
      )}

      <fieldset disabled={disabled || pending} className="grid gap-5 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.name} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
            <label htmlFor={field.name} className="mb-1 block text-sm font-medium text-slate-700">
              {field.label}
              {field.required && <span className="text-red-500"> *</span>}
              {field.ownerOnly && (
                <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">owner</span>
              )}
            </label>
            <FieldInput field={field} value={values[field.name]} options={field.ref ? refOptions[field.ref] : undefined} />
            {field.help && <p className="mt-1 text-xs text-slate-500">{field.help}</p>}
          </div>
        ))}
      </fieldset>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={disabled || pending}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
        <Link href={cancelHref} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
          Batal
        </Link>
      </div>
    </form>
  );
}

function FieldInput({ field, value, options }: { field: Field; value: unknown; options?: Option[] }) {
  const str = value === null || value === undefined ? "" : String(value);

  switch (field.type) {
    case "textarea":
      return <textarea id={field.name} name={field.name} defaultValue={str} rows={3} className={inputClass} />;

    case "money":
      return <MoneyInput name={field.name} defaultValue={str} className={inputClass} />;

    case "number":
      return (
        <input id={field.name} name={field.name} type="number" step="1" min="0" defaultValue={str} className={inputClass} />
      );

    case "date":
      return <input id={field.name} name={field.name} type="date" defaultValue={str} className={inputClass} />;

    case "boolean":
      return (
        <input
          id={field.name}
          name={field.name}
          type="checkbox"
          defaultChecked={value === undefined ? true : Boolean(value)}
          className="h-4 w-4"
        />
      );

    case "select":
    case "ref": {
      const opts: Option[] =
        field.type === "select"
          ? (field.options ?? []).map((o) => ({ value: o, label: o }))
          : (options ?? []);
      return (
        <select id={field.name} name={field.name} defaultValue={str} className={inputClass}>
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
            <a href={`/api/file?path=${encodeURIComponent(str)}`} target="_blank" className="text-xs text-blue-600 underline">
              Lihat file saat ini
            </a>
          )}
          <input
            id={field.name}
            name={field.name}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="block w-full text-sm"
          />
        </div>
      );

    default:
      return <input id={field.name} name={field.name} type="text" defaultValue={str} className={inputClass} />;
  }
}
