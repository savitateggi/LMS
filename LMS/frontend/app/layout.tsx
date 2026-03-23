import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import AuthBootstrap from "../components/Auth/AuthBootstrap";
import HeaderNav from "../components/Layout/HeaderNav";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthBootstrap />
        <header style={{ background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
          <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Link href="/"><strong>LMS</strong></Link>
            <HeaderNav />
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
