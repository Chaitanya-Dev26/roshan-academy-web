import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/**
 * Data access layer for the signed-in user. With Cache Components on, anything that calls these
 * reads the request, so it must render inside a <Suspense> boundary.
 * `cache` dedupes the lookup within one request.
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
};

/** The signed-in user, or a redirect to /login. */
export async function requireUser(next?: string): Promise<CurrentUser> {
  const session = await getSession();
  if (!session) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  const u = session.user;
  return { id: u.id, name: u.name, email: u.email, image: u.image ?? null, role: u.role ?? "user" };
}

/** The signed-in admin, or a redirect away. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
