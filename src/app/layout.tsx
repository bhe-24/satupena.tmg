import * as React from "react";
import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { AppModeProvider } from "@/context/AppModeContext";
import { HeaderSearchProvider } from "@/context/HeaderSearchContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { NotificationProvider } from "@/context/NotificationContext";
import { LiveNotificationCenter } from "@/components/notifications/LiveNotificationCenter";
import { OfflineBanner } from "@/components/layout/OfflineBanner";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { CapacitorBridge } from "@/components/native/CapacitorBridge";
import { AppModeGuard } from "@/components/auth/AppModeGuard";
import { AppLaunchSplash } from "@/components/layout/AppLaunchSplash";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Satupena Temanggung — Ekosistem Digital Literasi",
    template: "%s — Satupena Temanggung",
  },
  description:
    "Platform digital resmi Perkumpulan Penulis Indonesia (Satupena) Kabupaten Temanggung. Ruang bertemu, berkarya, dan bertumbuh.",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Satupena",
  },
};

export const viewport: Viewport = {
  themeColor: "#0756A8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${newsreader.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <link
          rel="preload"
          as="image"
          href="/images/splash-literasi-collage.webp"
        />
        <link
          rel="preload"
          as="image"
          href="/images/logo-satupena-white.png"
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var ua=navigator.userAgent||'';var isNative=ua.indexOf('SatupenaMemberApp')!==-1||ua.indexOf('SatupenaAdminApp')!==-1;if(isNative){document.documentElement.dataset.androidNative='true';}var qs=new URLSearchParams(window.location.search);var forceSplash=qs.get('splash')==='1';var isAppParam=qs.get('app')==='member'||qs.get('app')==='admin';var isStandalone=window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches;var seen=false;try{seen=window.sessionStorage.getItem('satupena_launch_splash_seen')==='1';}catch(e){}if(forceSplash||((isNative||isAppParam||isStandalone)&&!seen)){document.documentElement.dataset.launchSplash='active';window.setTimeout(function(){delete document.documentElement.dataset.launchSplash;},3000);}}catch(e){}",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <AppModeProvider>
          <LanguageProvider>
            <AuthProvider>
              <NotificationProvider>
                <HeaderSearchProvider>
                  <AppLaunchSplash />
                  <div
                    id="satupena-app-shell"
                    className="flex min-h-full flex-1 flex-col"
                  >
                    <PwaRegister />
                    <CapacitorBridge />
                    <React.Suspense fallback={null}>
                      <AppModeGuard />
                    </React.Suspense>
                    <LiveNotificationCenter />
                    <OfflineBanner />
                    <React.Suspense fallback={<div className="h-14 bg-[#0756a8] pt-safe lg:h-16" />}>
                      <Navbar />
                    </React.Suspense>
                    <main className="w-full min-w-0 flex-1">{children}</main>
                    <React.Suspense fallback={null}>
                      <Footer />
                    </React.Suspense>
                    <React.Suspense fallback={null}>
                      <MobileBottomNav />
                    </React.Suspense>
                  </div>
                </HeaderSearchProvider>
              </NotificationProvider>
            </AuthProvider>
          </LanguageProvider>
        </AppModeProvider>
      </body>
    </html>
  );
}
