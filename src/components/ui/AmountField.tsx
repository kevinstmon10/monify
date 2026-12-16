"use client";

import TextField, { type TextFieldProps } from "@mui/material/TextField";
import { useLayoutEffect, useRef } from "react";
import { formatAmountTyping } from "@core/utils/money";
import { useFinance } from "@/features/data/FinanceDataProvider";

type Props = Omit<TextFieldProps, "value" | "onChange"> & { value: string; onValueChange: (v: string) => void };

/** Campo de monto: agrupa miles mientras se escribe ("1000" -> "1,000") sin mover el cursor de lugar. */
export function AmountField({ value, onValueChange, ...props }: Props) {
  const { numLocale } = useFinance();
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  // Al insertar o quitar separadores el texto cambia de largo: se deja el cursor tras el mismo dígito.
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    input.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  return (
    <TextField
      {...props}
      inputRef={input}
      value={formatAmountTyping(value, numLocale)}
      onChange={(e) => {
        const raw = e.target.value;
        const pos = e.target.selectionStart ?? raw.length;
        const next = formatAmountTyping(raw, numLocale);
        if (pos < raw.length) {
          const digits = raw.slice(0, pos).replace(/\D/g, "").length;
          let at = 0;
          for (let seen = 0; at < next.length && seen < digits; at++) if (/\d/.test(next[at])) seen++;
          caret.current = at;
        }
        onValueChange(next);
      }}
    />
  );
}
