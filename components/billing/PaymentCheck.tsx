"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/kit/controls";
import { Notice } from "@/components/kit/ui";
import { siteAnswers } from "@/lib/reach";

const EVERY_MS = 4000;
const TIMES = 15;

/**
 * While Razorpay hasn't confirmed a payment yet: looks again by itself for a minute, and has a button after that.
 * Without a connection it waits, because loading a page then would end on the browser's "no internet" page.
 */
export default function PaymentCheck({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [looking, start] = useTransition();
  const [offline, setOffline] = useState(false);
  const left = useRef(TIMES);

  const look = useCallback(async () => {
    const answers = await siteAnswers();
    setOffline(!answers);
    if (answers) start(() => router.refresh());
    return answers;
  }, [router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(async () => {
        // Only a look that got through counts, so the minute starts again after the connection is back
        if (document.visibilityState === "visible" && (await look())) left.current--;
        if (left.current > 0) next();
      }, EVERY_MS);
    };
    next();
    return () => clearTimeout(timer);
  }, [look]);

  return (
    <Notice
      action={
        <Button size="sm" onClick={look} pending={looking} className="shrink-0">
          Check again
        </Button>
      }
    >
      {offline ? "You're offline. We'll look again as soon as you're connected. If money was taken, it isn't lost." : children}
    </Notice>
  );
}
