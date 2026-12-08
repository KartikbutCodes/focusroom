import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { GroupPresenceProvider } from "@/components/GroupPresenceProvider";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { SiteFooter } from "@/components/SiteFooter";
import { VisibilityMotionController } from "@/components/VisibilityMotionController";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: "variable",
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-fraunces",
});

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-hanken-grotesk",
});

export const metadata: Metadata = {
  title: "Focusroom",
  description: "A calm solo study space with focus timer and exam countdown.",
};

export const viewport: Viewport = {
  themeColor: "#080b09",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full ${fraunces.variable} ${hankenGrotesk.variable}`}>
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <GroupPresenceProvider>
            <ServiceWorkerRegistration />
            <VisibilityMotionController />
            <div className="flex min-h-full flex-1 flex-col">
              {children}
              <SiteFooter />
            </div>
          </GroupPresenceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
