import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { tierLabels } from "@/lib/course-meta";
import UserMenuClient from "./UserMenuClient";

/** Your account, at the top right. In the admin area the line under the name says "Admin" instead of the plan. */
export default async function UserMenu({ area, compact = false }: { area: "student" | "admin"; /** Only the picture */ compact?: boolean }) {
  const user = await requireUser();
  const tier = area === "student" && !compact ? (await getAccess(user.id)).tier : null;
  const detail = area === "admin" ? "Admin" : tier ? `${tierLabels[tier]} plan` : user.role === "admin" ? "Admin" : "Free plan";
  return <UserMenuClient name={user.name} email={user.email} image={user.image} isAdmin={user.role === "admin"} area={area} detail={detail} compact={compact} />;
}
