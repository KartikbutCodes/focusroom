import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { GroupPresenceProvider } from "@/components/GroupPresenceProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Focusroom",
  description: "A calm solo study space with focus timer and exam countdown.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <GroupPresenceProvider>{children}</GroupPresenceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
