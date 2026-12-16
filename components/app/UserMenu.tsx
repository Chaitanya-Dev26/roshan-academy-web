import { requireUser } from "@/lib/session";
import UserMenuClient from "./UserMenuClient";

export default async function UserMenu() {
  const user = await requireUser();
  return <UserMenuClient name={user.name} email={user.email} image={user.image} isAdmin={user.role === "admin"} />;
}
