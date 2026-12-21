import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/app/globals.css";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cn } from "@/lib/utils";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TAI: tender intelligence for bid teams",
    template: "%s · TAI",
  },
  description:
    "TAI reads public tenders for you: it extracts every requirement, checks them against your company, gives a GO/NO-GO verdict and answers questions with cited sources.",
};

type RootLayoutProps = {
  children: ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={cn("font-sans", display.variable, plexSans.variable, plexMono.variable)}>
      <body className="min-h-screen bg-background">{children}</body>
    </html>
  );
}
