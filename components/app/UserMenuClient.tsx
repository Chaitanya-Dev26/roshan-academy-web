"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { icons } from "./icons";

type Props = { variant: "sidebar" | "compact" | "bar"; name: string; email: string; image: string | null; isAdmin: boolean; light?: boolean; /** Shown under the name in the top bar */ plan?: string };

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export default function UserMenuClient({ variant, name, email, image, isAdmin, light = false, plan }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.replace("/");
    router.refresh();
  }

  const item = light
    ? "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] text-fg/80 transition-colors hover:bg-surface-2 hover:text-fg"
    : "flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-[13px] text-fg/80 transition-colors hover:bg-surface-2 hover:text-fg";
  const close = () => setOpen(false);

  const avatar = (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full ${
        light ? "size-9 bg-accent/10 text-[12px] font-semibold text-accent" : "size-8 border border-line-strong bg-surface-2 text-[11px] font-medium text-fg/80"
      }`}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar from Google; tiny, no optimisation needed
        <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        initials(name) || "?"
      )}
    </span>
  );

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={variant === "bar" ? `${name}, ${plan}, account menu` : "Account menu"}
        className={
          variant === "sidebar"
            ? `flex w-full items-center gap-2.5 p-1.5 text-left transition-colors hover:bg-surface-2 ${light ? "rounded-xl" : "rounded-md"}`
            : variant === "bar"
              ? "flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 text-left transition-colors hover:bg-surface-2"
              : "rounded-full transition-opacity hover:opacity-80"
        }
      >
        {avatar}
        {variant === "sidebar" && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{name}</span>
            <span className="block truncate text-xs text-muted">{email}</span>
          </span>
        )}
        {variant === "bar" && (
          <>
            <span className="min-w-0">
              <span className="block max-w-40 truncate text-[14px] font-medium leading-tight">{name}</span>
              <span className="mt-0.5 block text-[12px] leading-tight text-muted">{plan}</span>
            </span>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`ml-1 size-3.5 shrink-0 text-fg/45 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
              <path d="m4 6 4 4 4-4" />
            </svg>
          </>
        )}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute z-50 w-60 p-1.5 ${
            light ? "rounded-2xl border border-line bg-white shadow-[0_18px_48px_-12px_rgba(16,24,40,0.22)]" : "rounded-lg border border-line-strong bg-surface-2 shadow-xl shadow-black/40"
          } ${
            variant === "sidebar" ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2"
          }`}
        >
          {variant !== "sidebar" && (
            <div className="mb-1.5 border-b border-line px-2.5 pb-2.5 pt-1.5">
              <p className="truncate text-[13px] font-medium">{name}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
          )}
          <Link href="/account" role="menuitem" className={item} onClick={close}>
            <icons.account /> Account
          </Link>
          <Link href="/billing" role="menuitem" className={item} onClick={close}>
            <icons.billing /> Billing
          </Link>
          {isAdmin && (
            <Link href="/admin" role="menuitem" className={item} onClick={close}>
              <icons.admin /> Admin panel
            </Link>
          )}
          <div className="my-1.5 h-px bg-line" />
          <button type="button" role="menuitem" onClick={signOut} disabled={signingOut} className={item}>
            <icons.logout /> {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
