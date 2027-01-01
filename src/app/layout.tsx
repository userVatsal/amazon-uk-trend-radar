import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Amazon UK Trend Radar",
  description: "See which UK products are trending, for how long, and whether the move is still worth buying for.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
