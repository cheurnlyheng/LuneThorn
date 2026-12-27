import type { Metadata, Viewport } from "next";
import { icons } from "../lib/icons";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/cormorant-garamond/index.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./globals.css";
import "./lab.css";
export const metadata: Metadata = {
  title: "Lunethorn · Ambient soundscapes",
  description: "Build a soundscape for focus, relaxation or sleep.",
  manifest: "/manifest.webmanifest",
  icons: { icon: icons[192], apple: icons[180] },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  themeColor: "#0d0e1a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
