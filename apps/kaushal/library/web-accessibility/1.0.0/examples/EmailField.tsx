import { useId, type ComponentPropsWithoutRef } from "react";

interface EmailFieldProps extends Omit<ComponentPropsWithoutRef<"input">, "type" | "id"> {
  label: string;
  hint?: string;
  /** Says how to fix the problem, for example "Enter an address like name@example.com". */
  error?: string;
}

export function EmailField({ label, hint, error, ...input }: EmailFieldProps) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`}>{hint}</p>}
      <input {...input} id={id} type="email" autoComplete="email" aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
      {/* The container is always present, so that screen readers notice when text appears in it. */}
      <p id={`${id}-error`} aria-live="polite">{error}</p>
    </div>
  );
}
