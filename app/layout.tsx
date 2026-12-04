import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Títulos: Great Vibes (firma formal, legible). Textos: Cormorant Garamond (serif elegante y legible).
// Incluidas en el proyecto (licencia OFL, ver src/fonts) para no depender de Google Fonts al compilar.
const script = localFont({
  src: "../src/fonts/great-vibes-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-script",
  display: "swap",
});
const serif = localFont({
  src: [
    { path: "../src/fonts/cormorant-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../src/fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../src/fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../src/fonts/cormorant-garamond-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Calendario de Adviento · Shari",
  description: "Un regalo para cada día de diciembre.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${script.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
