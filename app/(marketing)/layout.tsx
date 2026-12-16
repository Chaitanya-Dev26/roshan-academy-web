import SmoothScroll from "@/components/providers/SmoothScroll";

// Lenis smooth scrolling is only for the landing page, not the app or auth screens
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return <SmoothScroll>{children}</SmoothScroll>;
}
