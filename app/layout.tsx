import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dhakar Chaka — Bangladesh Bus Simulator",
  description: "Drive across Bangladesh in a 3D browser bus simulator.",
  applicationName: "Dhakar Chaka"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}