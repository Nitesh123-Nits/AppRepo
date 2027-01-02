import { forwardRef, type ComponentPropsWithoutRef } from "react";

type Variant = "primary" | "quiet" | "danger";

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: Variant;
  /** Keeps its size and label, blocks clicks, and announces that it is busy. */
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary: "bg-[--color-action] text-[--color-on-action]",
  quiet: "bg-transparent text-[--color-text] border border-[--color-border]",
  danger: "bg-[--color-danger] text-[--color-on-danger]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", loading = false, className = "", type = "button", onClick, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type} // the HTML default is "submit", which surprises people inside forms
      aria-disabled={loading || undefined} // stays focusable, unlike "disabled"
      aria-busy={loading || undefined}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-medium ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});
