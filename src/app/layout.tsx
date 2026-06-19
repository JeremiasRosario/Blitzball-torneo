import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Torneo Draft ⚾",
  description: "Vota, elige capitanes y arma equipos equilibrados en vivo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
      </body>
    </html>
  );
}
