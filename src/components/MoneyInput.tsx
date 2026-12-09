"use client";

import { useState } from "react";

const fmt = (digits: string) => (digits ? Number(digits).toLocaleString("id-ID") : "");
const onlyDigits = (v: string) => v.replace(/\D/g, "").replace(/^0+(?=\d)/, "");

type Props = {
  name: string;
  id?: string;
  className?: string;
  /** Nilai awal (angka, boleh berdesimal dari database). Dipakai jika tidak controlled. */
  defaultValue?: string | number | null;
  /** Mode controlled: nilai angka mentah tanpa titik. */
  value?: string;
  onValueChange?: (raw: string) => void;
};

/** Input nominal dengan pemisah ribuan ("."). Yang dikirim ke server tetap angka mentah. */
export function MoneyInput({ name, id, className, defaultValue, value, onValueChange }: Props) {
  const initial =
    defaultValue === null || defaultValue === undefined || defaultValue === ""
      ? ""
      : String(Math.round(Number(defaultValue)));
  const [inner, setInner] = useState(onlyDigits(initial));
  const raw = value ?? inner;

  return (
    <>
      <input
        id={id ?? name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className={className}
        value={fmt(raw)}
        onChange={(e) => {
          const next = onlyDigits(e.target.value);
          setInner(next);
          onValueChange?.(next);
        }}
      />
      <input type="hidden" name={name} value={raw} />
    </>
  );
}
