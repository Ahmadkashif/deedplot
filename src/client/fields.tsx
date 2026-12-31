"use client";
import { useEffect, useId, useState } from "react";

type Base = { label: string; value: string; onChange: (v: string) => void; hint?: string; hideLabel?: boolean; max?: number; area?: boolean; place?: string; deed?: boolean; read?: (s: string) => string | null; wrong?: string };
/** A box that saves when the person leaves it. `read` turns what they typed into what we keep, or null when it can't be read. */
export function Text({ label, value, onChange, hint, hideLabel, read, wrong, max = 120, area, place, deed }: Base) {
  const id = useId(), [text, setText] = useState(value), [bad, setBad] = useState(false);
  useEffect(() => { setText(value); setBad(false); }, [value]);
  const done = () => { const t = text.trim(), v = read ? read(t) : t; setBad(v === null); if (v !== null) { if (v !== value) onChange(v); else setText(value); } };
  const about = [hint && `${id}-h`, bad && `${id}-e`].filter(Boolean).join(" ") || undefined;
  const props = { id, value: text, maxLength: max, placeholder: place, className: deed ? "deed" : undefined, "aria-label": hideLabel ? label : undefined, "aria-describedby": about, "aria-invalid": bad || undefined, onBlur: done, onChange: (e: { target: { value: string } }) => setText(e.target.value) };
  return <div className="field">{!hideLabel && <label htmlFor={id}>{label}</label>}{area ? <textarea {...props} /> : <input type="text" autoComplete="off" {...props} onKeyDown={(e) => { if (e.key === "Enter") done(); }} />}{hint && <small id={`${id}-h`}>{hint}</small>}{bad && <small id={`${id}-e`} role="alert">{wrong}</small>}</div>;
}
export function Pick<T extends string>({ label, value, options, onChange, hint, hideLabel }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hint?: string; hideLabel?: boolean }) {
  const id = useId();
  return <div className="field">{!hideLabel && <label htmlFor={id}>{label}</label>}<select id={id} value={value} aria-label={hideLabel ? label : undefined} aria-describedby={hint ? `${id}-h` : undefined} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>{hint && <small id={`${id}-h`}>{hint}</small>}</div>;
}
