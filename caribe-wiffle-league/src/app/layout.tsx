import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BottomNav } from "@/components/ui/BottomNav";

export const metadata: Metadata = {
  title: "Caribe Media Wiffle League",
  description: "Estadísticas en vivo de la Caribe Media Wiffle League",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CM Wiffle",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#05070d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-dvh bg-liga-bg font-display antialiased">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col pb-16">
          {children}
        </div>
        <BottomNav />
      </body>
    </html>
  );
}
