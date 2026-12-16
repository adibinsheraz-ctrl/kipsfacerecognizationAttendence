import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import FirebaseAnalyticsProvider from "@/components/FirebaseAnalyticsProvider";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-VDGGQCSFQ0";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5f7f9",
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "Kips College G-9 Attendance",
  title: {
    default: "Kips College G-9 — Attendance System",
    template: "%s | Kips College G-9",
  },
  description:
    "Face recognition attendance kiosk and academic roster portal for Kips College G-9.",
  openGraph: {
    type: "website",
    title: "Kips College G-9 — Attendance System",
    description:
      "Face recognition attendance kiosk and academic roster portal for Kips College G-9.",
    siteName: "Kips College G-9 Attendance",
  },
  twitter: {
    card: "summary",
    title: "Kips College G-9 — Attendance System",
    description: "Face recognition attendance system for Kips College G-9.",
  },
  icons: {
    icon: [{ url: "/kips-favicon.png", type: "image/png" }],
    shortcut: "/kips-favicon.png",
    apple: "/kips-favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${hanken.variable} h-full`}>
      <body className="min-h-full antialiased">
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_ID}', {
              page_path: window.location.pathname,
            });
          `}
        </Script>
        <FirebaseAnalyticsProvider>{children}</FirebaseAnalyticsProvider>
      </body>
    </html>
  );
}
