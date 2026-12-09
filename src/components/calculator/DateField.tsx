"use client";

import { useId } from "react";

// src/components/calculator/DateField.tsx
// 날짜 입력란. InputField 와 같은 모양을 쓰되 브라우저의 날짜 입력을 그대로 쓴다.
// 값은 "YYYY-MM-DD" 로 주고받는다. 날짜가 완성되지 않았거나 지워지면 "" 이 온다.

interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD" 또는 "" */
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string;
  name?: string;
}

export default function DateField({
  label, value, onChange, hint, error, name,
}: DateFieldProps) {
  const id = useId();
  const inputId = `calc-${name ?? "date"}-${id}`;
  const description = [
    hint && `${inputId}-hint`,
    error && `${inputId}-error`,
  ].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-semibold text-slate-600">{label}</label>
      <input
        type="date"
        id={inputId}
        name={name}
        autoComplete="off"
        // 범위를 주지 않으면 연도 칸에 여섯 자리까지 들어간다.
        min="2000-01-01"
        max="2100-12-31"
        className={`
          block w-full min-w-0 rounded-xl border bg-white
          px-4 py-3 text-lg font-bold tabular-nums text-slate-800
          transition focus:outline-none focus:ring-2 focus:border-transparent
          ${error
            ? "border-red-300 focus:ring-red-400"
            : "border-slate-200 focus:ring-brand-400"}
        `}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={description}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-red-600">{error}</p>
      )}
      {hint && (
        <p id={`${inputId}-hint`} className="text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}
