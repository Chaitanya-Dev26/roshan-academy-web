"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";

const NO_ANSWER = "That didn't work. Check your connection and try again.";

/**
 * Runs a server action. If the server can't be reached the answer is a message, where an uncaught error would replace
 * the whole page. An action that ends by opening another page arrives here as an error too: that one goes on.
 */
export async function reach<T>(run: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await run();
  } catch (e) {
    unstable_rethrow(e);
    return { error: NO_ANSWER };
  }
}

/** For an action that ends by opening another page: `done` runs in the browser once it has worked */
export async function thenLeave(run: () => Promise<unknown>, done: () => void) {
  try {
    await run();
  } catch (e) {
    try {
      unstable_rethrow(e);
    } catch {
      done();
    }
    throw e;
  }
}

type Answer = { error?: string; saved?: unknown } | undefined;

/**
 * A form that's sent to a server action. Unlike with `action=`, everything typed stays in the fields when the answer
 * is an error. With `clear` they're emptied once it's saved. Put `onSubmit` on the form.
 */
export function useServerForm<S extends Answer>(action: (state: S, data: FormData) => Promise<S>, { clear = false } = {}) {
  const [state, setState] = useState<S>();
  const [pending, start] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>, change?: (data: FormData) => void) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    change?.(data);
    start(async () => {
      const result = (await reach(() => action(state as S, data))) as S;
      setState(result);
      if (clear && result?.saved) form.reset();
    });
  };
  return { state, pending, onSubmit };
}
