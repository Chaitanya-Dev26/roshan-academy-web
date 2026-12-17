/**
 * Class strings shared by server and client components (kept out of "use client" files so server pages can call them).
 * App look: solid surfaces, hairline borders, 6px radius, rectangular buttons, blue only for actions.
 */

export const inputClass =
  "block w-full rounded-md border border-line-strong bg-bg px-3 py-2 text-sm text-fg outline-none transition-colors placeholder:text-muted/70 hover:border-white/20 focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-60";

export const labelClass = "text-[13px] font-medium text-fg/85";

export const buttonStyles = {
  primary: "bg-accent text-white hover:bg-accent-soft",
  ghost: "border border-line-strong bg-surface text-fg/85 hover:bg-surface-2 hover:text-fg",
  danger: "border border-down/35 bg-surface text-[#ff8a9c] hover:bg-down/10",
} as const;

export type ButtonVariant = keyof typeof buttonStyles;

export const buttonSizes = {
  sm: "h-8 min-w-8 px-3 text-[13px]",
  md: "h-9 px-4 text-sm",
  lg: "h-10 px-5 text-sm",
  xl: "h-12 px-6 text-[15px]",
} as const;

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/** Classes for a button, or a link that looks like one */
export function buttonClass(variant: ButtonVariant = "primary", size: keyof typeof buttonSizes = "md") {
  return `${buttonBase} ${buttonSizes[size]} ${buttonStyles[variant]}`;
}

/** Text link inside copy */
export const textLink = "text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg";
