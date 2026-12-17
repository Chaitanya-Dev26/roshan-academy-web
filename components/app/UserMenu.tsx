import { requireUser } from "@/lib/session";
import UserMenuClient from "./UserMenuClient";

export default async function UserMenu({ variant }: { variant: "sidebar" | "compact" }) {
  const user = await requireUser();
  return <UserMenuClient variant={variant} name={user.name} email={user.email} image={user.image} isAdmin={user.role === "admin"} />;
}
