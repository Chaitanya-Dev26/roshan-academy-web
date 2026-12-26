/**
 * Class strings for the signed-in areas, shared by server and client components.
 * One radius for controls (8px), one for cards (12px), nothing smaller than 12px text, black for the main action.
 */

const buttonBase =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

const variants = {
  /** The one main action in a view */
  primary: "bg-fg text-white hover:bg-accent-soft",
  secondary: "border border-line-strong bg-surface text-fg hover:border-fg/40 hover:bg-surface-2",
  /** For toolbars and rows, where a border on every button would be noise */
  quiet: "text-fg/70 hover:bg-surface-2 hover:text-fg",
  /** On black panels */
  inverse: "on-dark bg-white text-fg hover:bg-white/85",
  /** On black panels and dark pictures, beside or instead of the white one */
  outline: "on-dark border border-white/40 bg-black/30 text-white hover:border-white hover:bg-black/50",
} as const;

const sizes = {
  sm: "h-9 px-3 text-[13px]",
  md: "h-10 px-4 text-[14px]",
  lg: "h-11 px-5 text-[15px]",
  /** Square, for a single icon */
  icon: "size-9",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

/** Classes for a button, or a link that looks like one */
export const button = (variant: ButtonVariant = "secondary", size: ButtonSize = "md") => `${buttonBase} ${sizes[size]} ${variants[variant]}`;

export const field =
  "block w-full rounded-lg border border-line-strong bg-surface px-3 text-[14px] text-fg outline-none transition-[border-color,box-shadow] placeholder:text-muted/80 hover:border-fg/35 focus:border-fg focus:shadow-[0_0_0_1px_var(--fg)] disabled:bg-surface-2 disabled:text-muted disabled:hover:border-line-strong";

export const label = "text-[13px] font-medium text-fg";

export const card = "rounded-xl border border-line bg-surface";

/** Text link inside copy */
export const link = "font-medium underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg";

/** Page title and card title */
export const h1 = "v2-display text-[24px] font-semibold leading-tight sm:text-[26px]";
export const h2 = "text-[15px] font-semibold leading-tight";
