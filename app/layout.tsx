import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dhakar Chaka — Bangladesh Bus Simulator",
  description: "Drive across Bangladesh in a 3D browser bus simulator.",
  applicationName: "Dhakar Chaka",
  metadataBase: new URL("https://dhakar-chaka.vercel.app"),
  openGraph: { title: "Dhakar Chaka — Bangladesh Bus Simulator", description: "Drive Bangladesh city routes in a 3D browser bus simulator.", type: "website" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}