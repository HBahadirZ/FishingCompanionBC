import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/lib/context/Providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "BC Fishing Companion",
    template: "%s | BC Fishing Companion",
  },
  description:
    "Explore BC fishable waters, stocking events, fishing conditions, and your offline logbook.",
  applicationName: "BC Fishing Companion",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FishBC",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f4862",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
