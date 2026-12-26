import type { Metadata, Viewport } from "next";
import { mona } from "@/components/landing-v2/fonts";
import "./globals.css";
import "./theme-light.css";

const description =
  "Learn to trade with clarity. Video lessons, live breakdowns and a proven framework for price action, risk and discipline.";

export const metadata: Metadata = {
  title: {
    default: "Roshan Trading Academy: Master the markets",
    template: "%s · Roshan Trading Academy",
  },
  description,
  openGraph: {
    title: "Roshan Trading Academy",
    description,
    type: "website",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: "Roshan Trading Academy", description },
};

export const viewport: Viewport = {
  themeColor: "#f6f7f9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mona.variable} antialiased`}>
      <body className="theme-light">
        {children}
      </body>
    </html>
  );
}
