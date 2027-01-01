"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="shell">
      <header className="top">
        <div>
          <p className="eyebrow">Leicester · Amazon.co.uk</p>
          <h1>Trend Radar</h1>
        </div>
        <p className="top-note">Discount-store buys, checked against live UK signals.</p>
      </header>
      <main>{children}</main>
      <nav className="dock" aria-label="Main">
        <Link className={path === "/" ? "active" : ""} href="/">
          Radar
        </Link>
        <Link className={path === "/keywords" ? "active" : ""} href="/keywords">
          Keywords
        </Link>
      </nav>
    </div>
  );
}
