import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dhakar Chaka — Bangladesh Bus Simulator",
  description: "Drive across Bangladesh in a 3D browser bus simulator.",
  applicationName: "Dhakar Chaka",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Dhakar Chaka" },
  icons: { icon: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }], apple: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }] },
  openGraph: { title: "Dhakar Chaka — Bangladesh Bus Simulator", description: "Drive Bangladesh city routes in a 3D browser bus simulator.", type: "website" }
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#102c59" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}