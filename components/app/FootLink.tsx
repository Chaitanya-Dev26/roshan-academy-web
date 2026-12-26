import Link from "next/link";
import { Icon, type IconName } from "@/components/kit/icons";

/** Bottom of the sidebar: switches between the admin pages and the student pages */
export default function FootLink({ href, icon, label }: { href: string; icon: IconName; label: string }) {
  return (
    <div className="border-t border-line p-3">
      <Link href={href} className="flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-fg/65 transition-colors hover:bg-surface-2 hover:text-fg">
        <Icon name={icon} className="size-[18px]" /> {label}
      </Link>
    </div>
  );
}
