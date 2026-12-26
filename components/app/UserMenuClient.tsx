"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Icon } from "@/components/kit/icons";
import { Person } from "@/components/kit/ui";
import { usePopover } from "./usePopover";

type Props = { name: string; email: string; image: string | null; isAdmin: boolean; area: "student" | "admin"; /** Under the name, e.g. "Pro plan" */ detail: string; compact: boolean };

const item = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] text-fg/80 transition-colors hover:bg-surface-2 hover:text-fg";

export default function UserMenuClient({ name, email, image, isAdmin, area, detail, compact }: Props) {
  const router = useRouter();
  const { open, setOpen, root } = usePopover();
  const [signingOut, setSigningOut] = useState(false);
  const close = () => setOpen(false);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${name}, ${detail}, account menu`}
        className={`flex items-center gap-2.5 text-left transition-colors ${compact ? "rounded-full" : "rounded-full lg:rounded-lg lg:py-1 lg:pl-1 lg:pr-2 lg:hover:bg-surface-2"}`}
      >
        <Person name={name} image={image} />
        {!compact && (
          <>
            <span className="hidden min-w-0 lg:block">
              <span className="block max-w-40 truncate text-[14px] font-medium leading-tight">{name}</span>
              <span className="mt-0.5 block text-[12px] leading-tight text-muted">{detail}</span>
            </span>
            <Icon name="down" className={`ml-1 hidden size-3.5 text-fg/50 transition-transform lg:block ${open ? "rotate-180" : ""}`} stroke={1.6} />
          </>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.22)]">
          <div className="mb-1.5 border-b border-line px-3 pb-3 pt-2">
            <p className="truncate text-[14px] font-medium">{name}</p>
            <p className="truncate text-[13px] text-muted">{email}</p>
          </div>
          {isAdmin && (
            <Link href={area === "admin" ? "/dashboard" : "/admin"} role="menuitem" className={item} onClick={close}>
              <Icon name={area === "admin" ? "view" : "admin"} /> {area === "admin" ? "See the student view" : "Go to admin"}
            </Link>
          )}
          {area === "student" && (
            <Link href="/billing" role="menuitem" className={item} onClick={close}>
              <Icon name="billing" /> Billing
            </Link>
          )}
          <Link href="/account" role="menuitem" className={item} onClick={close}>
            <Icon name="account" /> Settings
          </Link>
          <button type="button" role="menuitem" onClick={signOut} disabled={signingOut} className={`${item} mt-1.5 border-t border-line`}>
            <Icon name="logout" /> {signingOut ? "Logging out…" : "Log out"}
          </button>
        </div>
      )}
    </div>
  );
}
