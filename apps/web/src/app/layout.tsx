import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "@kracs/design-tokens/tokens.css";
import "./globals.css";
import { CursorRefGuard } from "@/components/dev/cursor-ref-guard";
import { RouteGuard } from "@/components/auth/route-guard";
import { I18nProvider } from "@/lib/i18n";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const text = Outfit({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  title: { default: "KRACS", template: "%s · KRACS" },
  description: "A multi-vendor marketplace. One checkout, many makers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        {process.env.NODE_ENV === "development" ? <CursorRefGuard /> : null}
        <RouteGuard />
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
