"use client";

import { useActionState, useRef, useState } from "react";
import { MoneyInput } from "@/components/MoneyInput";
import { FotoPicker } from "@/components/FotoPicker";
import { enterGoesNext, inputClass, labelClass, Stepper, StepPanel, WizardNav } from "@/components/FormWizard";
import { invalidClass, useFieldErrors } from "@/components/useFieldErrors";
import { rapikanPlatSaatKetik } from "@/lib/plat";
import { perkecilFoto } from "@/lib/compressImage";
import type { Field, Step } from "@/lib/resources";
import type { Option } from "@/lib/data";
import type { FormState } from "@/app/(app)/[resource]/actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Field[];
  /** Langkah-langkah form (stepper). Tanpa ini = form satu halaman. */
  steps?: Step[];
  values?: Record<string, unknown>;
  refOptions: Record<string, Option[]>;
  cancelHref: string;
  disabled?: boolean;
};

type Group = { title: string; desc?: string; items: Field[] };

/** Bagi field yang sedang tampil ke dalam langkah; langkah kosong dibuang, field tak terdaftar ikut langkah terakhir. */
function buildGroups(visible: Field[], steps?: Step[]): Group[] {
  if (!steps) return [{ title: "", items: visible }];
  const byName = new Map(visible.map((f) => [f.name, f]));
  const placed = new Set<string>();
  const groups: Group[] = [];
  for (const s of steps) {
    const items = s.fields.map((n) => byName.get(n)).filter((f): f is Field => !!f);
    items.forEach((f) => placed.add(f.name));
    if (items.length) groups.push({ title: s.title, desc: s.desc, items });
  }
  const rest = visible.filter((f) => !placed.has(f.name));
  if (rest.length) {
    if (groups.length) groups[groups.length - 1].items.push(...rest);
    else groups.push({ title: "", items: rest });
  }
  return groups;
}

const mustFill = (f: Field) => f.required && f.type !== "file" && f.type !== "boolean";

export function RecordForm({ action, fields, steps, values: initialValues = {}, refOptions, cancelHref, disabled }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Setelah gagal simpan, React mengosongkan form; pakai isian terakhir dari server sebagai nilai awal.
  const values = state?.values ?? initialValues;
  const formRef = useRef<HTMLFormElement>(null);

  // Nilai terkini field yang jadi pemicu `showWhen` (mis. Status BPKB -> tampilkan File BPKB).
  const [live, setLive] = useState<Record<string, string>>({});
  const current = (name: string) => live[name] ?? String(values[name] ?? "");
  const visibleFields = fields.filter((f) => !f.showWhen || current(f.showWhen.field) === f.showWhen.equals);

  const groups = buildGroups(visibleFields, steps);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const cur = Math.min(step, groups.length - 1);
  const last = cur === groups.length - 1;

  const goToField = (name: string) => {
    const i = groups.findIndex((g) => g.items.some((f) => f.name === name));
    if (i < 0) return;
    setStep(i);
    setReached((r) => Math.max(r, i));
  };

  const required = visibleFields.filter(mustFill).map((f) => ({ name: f.name, label: f.label }));
  const { errors, formProps, validate, banner } = useFieldErrors(state, required, goToField);

  // Saat server menolak satu field, pindah ke langkah yang memuat field itu.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.field) goToField(state.field);
  }

  const next = () => {
    const names = groups[cur].items.filter(mustFill).map((f) => f.name);
    if (formRef.current && !validate(formRef.current, names)) return;
    const n = Math.min(cur + 1, groups.length - 1);
    setStep(n);
    setReached((r) => Math.max(r, n));
    requestAnimationFrame(() => document.getElementById(groups[n].items[0]?.name)?.focus());
  };

  return (
    <form
      ref={formRef}
      action={formAction}
      data-jaga
      {...formProps}
      onChange={(e) => {
        formProps.onChange(e);
        const t = e.target as unknown as HTMLInputElement;
        if (t.name) setLive((prev) => ({ ...prev, [t.name]: t.value }));
      }}
      onKeyDown={(e) => enterGoesNext(e, last, next)}
    >
      {banner && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {banner}
        </div>
      )}

      <Stepper steps={groups.map((g) => g.title)} current={cur} reached={reached} onSelect={setStep} />

      <div className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
        <fieldset disabled={disabled || pending} className="min-w-0">
          {groups.map((group, i) => (
            <StepPanel key={group.title || i} title={group.title} desc={group.desc} active={i === cur}>
              {group.items.map((field) => {
                const error = errors[field.name];
                return (
                  <div key={field.name} className={field.type === "textarea" || field.type === "images" ? "sm:col-span-2" : ""}>
                    <label htmlFor={field.name} className={labelClass}>
                      {field.label}
                      {field.required && <span className="text-red-500"> *</span>}
                      {field.ownerOnly && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-800">
                          owner
                        </span>
                      )}
                    </label>
                    <FieldInput
                      field={field}
                      value={values[field.name]}
                      options={field.ref ? refOptions[field.ref] : undefined}
                      invalid={!!error}
                    />
                    {error ? (
                      <p role="alert" className="mt-1.5 text-xs text-red-600">
                        {error}
                      </p>
                    ) : (
                      field.help && <p className="mt-1.5 text-xs text-slate-500">{field.help}</p>
                    )}
                  </div>
                );
              })}
            </StepPanel>
          ))}
        </fieldset>

        <WizardNav
          step={cur}
          last={last}
          pending={pending}
          disabled={disabled}
          cancelHref={cancelHref}
          onBack={() => setStep(Math.max(cur - 1, 0))}
          onNext={next}
        />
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
      return (
        <textarea
          id={field.name}
          name={field.name}
          defaultValue={str}
          rows={3}
          autoCapitalize="characters"
          className={`${cls} uppercase`}
          {...aria}
        />
      );

    case "images":
      return <FotoPicker name={field.name} id={field.name} />;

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
          className="h-5 w-5 cursor-pointer rounded accent-blue-600"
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
        <div className="space-y-1.5">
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
            onChange={async (e) => {
              // Foto diperkecil di browser sebelum diunggah (hemat ruang & kuota, kualitas tetap tajam).
              const input = e.currentTarget;
              const asli = input.files?.[0];
              if (!asli) return;
              const kecil = await perkecilFoto(asli);
              if (kecil === asli) return;
              const dt = new DataTransfer();
              dt.items.add(kecil);
              input.files = dt.files;
            }}
            className="block w-full rounded-lg border border-slate-300 bg-surface text-sm shadow-sm file:mr-3 file:cursor-pointer file:border-0 file:bg-slate-100 file:px-3 file:py-2.5 file:text-sm file:transition-colors hover:file:bg-slate-200"
          />
        </div>
      );

    default: {
      // Kolom teks bebas selalu kapital (tampilan di sini, nilai sebenarnya dikapitalkan di server).
      const upper = field.type === "text";
      return (
        <input
          id={field.name}
          name={field.name}
          type="text"
          defaultValue={str}
          className={upper ? `${cls} uppercase` : cls}
          {...(upper ? { autoCapitalize: "characters" } : {})}
          {...(field.name === "tnkb" ? { onInput: rapikanPlatSaatKetik } : {})}
          {...aria}
        />
      );
    }
  }
}
