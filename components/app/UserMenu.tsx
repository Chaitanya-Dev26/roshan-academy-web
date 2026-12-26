import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { tierLabels } from "@/lib/course-meta";
import UserMenuClient from "./UserMenuClient";

/** `light`: styling for the light student area (the admin area is still dark). `bar` shows the name and plan, for the top bar. */
export default async function UserMenu({ variant, light = false }: { variant: "sidebar" | "compact" | "bar"; light?: boolean }) {
  const user = await requireUser();
  const tier = variant === "bar" ? (await getAccess(user.id)).tier : null;
  return <UserMenuClient variant={variant} name={user.name} email={user.email} image={user.image} isAdmin={user.role === "admin"} light={light} plan={tier ? `${tierLabels[tier]} plan` : "Free plan"} />;
}
