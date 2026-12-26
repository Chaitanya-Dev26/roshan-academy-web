import type { Metadata } from "next";
import "@/app/theme-mono.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The video player: full width on white, without the student sidebar. Each page brings its own top bar. */
export default function PlayerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="theme-mono min-h-svh" style={{ background: "#fff" }}>
      {children}
    </div>
  );
}
