"use client";

import { usePathname } from "next/navigation";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideTopNav = pathname.startsWith("/posts/") || pathname.startsWith("/dev/");
  const hideFooter = pathname.startsWith("/posts/") || pathname.startsWith("/dev/") || pathname === "/collect";

  return (
    <>
      {!hideTopNav && <TopNav />}
      {children}
      {!hideFooter && <Footer />}
    </>
  );
}
