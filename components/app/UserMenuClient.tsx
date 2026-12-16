"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Props = { name: string; email: string; image: string | null; isAdmin: boolean };

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export default function UserMenuClient({ name, email, image, isAdmin }: Props) {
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

  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm text-fg/80 transition-colors hover:bg-white/[0.06] hover:text-fg";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="grid size-9 place-items-center overflow-hidden rounded-full border border-line bg-white/[0.04] font-mono text-xs text-fg/80 transition-colors hover:border-fg/30"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatar from Google; tiny, no optimisation needed
          <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          initials(name) || "?"
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 rounded-xl border border-line bg-tile p-2 shadow-2xl shadow-black/50">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
          <div className="pt-2">
            <Link href="/dashboard" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Dashboard
            </Link>
            <Link href="/account" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Account
            </Link>
            <Link href="/billing" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Billing
            </Link>
            {isAdmin && (
              <Link href="/admin" role="menuitem" className={item} onClick={() => setOpen(false)}>
                Admin panel
              </Link>
            )}
            <button type="button" role="menuitem" onClick={signOut} disabled={signingOut} className={`${item} text-[#ff8a9c] hover:text-[#ffb0bd]`}>
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
