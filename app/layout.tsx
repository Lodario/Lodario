import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import "./coach-inversion.css";
import "./coach-light-palette.css";
import { AuthProvider } from "@/lib/AuthContext";
import { RootAppShell } from "@/components/RootAppShell";
import { MarketingTransitions } from "@/components/landing/MarketingTransitions";
import { DobReviewMonitor } from "@/components/guardian/DobReviewMonitor";
import { OverlayScrollbars } from "@/components/OverlayScrollbars";
import { getSiteUrl } from "@/lib/env/server";
import { AppStartupProvider } from "@/components/AppLoadingScreen";
import { nativeAppBootstrap } from "@/lib/native-app";

const outfit = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });

const siteUrl = getSiteUrl();
const siteDescription =
  "Football training, wellness, readiness, calendar, and team tools for players, coaches, and Guardians.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  applicationName: "Lodario",
  title: "Lodario",
  description: siteDescription,
  manifest: "/manifest.webmanifest",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    title: "Lodario",
    description: siteDescription,
    siteName: "Lodario",
  },
  twitter: {
    card: "summary",
    title: "Lodario",
    description: siteDescription,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lodario",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/icons/apple-touch-icon.png",
  },
  category: "sports",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Lodario",
    url: siteUrl.toString(),
    applicationCategory: "SportsApplication",
    operatingSystem: "Web",
    description: siteDescription,
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: nativeAppBootstrap }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className={`${outfit.className} antialiased min-h-screen`}>
        <AppStartupProvider>
          <AuthProvider>
            <MarketingTransitions />
            <DobReviewMonitor />
            <RootAppShell>{children}</RootAppShell>
          </AuthProvider>
        </AppStartupProvider>
        <OverlayScrollbars />
      </body>
    </html>
  );
}
