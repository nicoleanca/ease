import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/react";

export const metadata: Metadata = {
  metadataBase: new URL("https://ease2026.vercel.app"),
  title: "Ease — big days, bite-sized",
  description:
    "Ease is a calm personal planner that eases mental load and keeps you organised, turning big daunting days and goals into bite-sized steps, so you get time back, feel inspired, and empowered.",
  // SEO is deliberately light: Ease is a private planner behind Google
  // sign-in, so only the public sign-in page can ever be indexed. There is
  // no noindex here — the sign-in page may be found, but no user data is
  // ever in the HTML, so there is nothing private for a crawler to see.
  openGraph: {
    title: "Ease — big days, bite-sized",
    description:
      "A calm personal planner that eases mental load and turns big daunting days into bite-sized steps.",
    url: "https://ease2026.vercel.app",
    siteName: "Ease",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Ease — big days, bite-sized",
    description:
      "A calm personal planner that eases mental load and turns big daunting days into bite-sized steps.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Sacramento&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
