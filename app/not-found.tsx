import Link from "next/link";
import { StatusPage, primaryBtn, secondaryBtn } from "@/components/ui/StatusPage";

export default function NotFound() {
  return (
    <StatusPage code="404" title={{ pre: "Page not", accent: "found." }} body="This page doesn't exist, or it has moved.">
      <Link href="/" className={primaryBtn}>
        Go to the homepage
      </Link>
      <Link href="/dashboard" className={secondaryBtn}>
        Your dashboard
      </Link>
    </StatusPage>
  );
}
