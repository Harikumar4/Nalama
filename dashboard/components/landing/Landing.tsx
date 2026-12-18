import { CallSection } from "@/components/call/CallSection";
import { Hero } from "@/components/landing/Hero";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { WhatSheDoes } from "@/components/landing/WhatSheDoes";

export function Landing() {
  return (
    <main className="overflow-x-clip">
      <Hero />
      <WhatSheDoes />
      <CallSection />
      <SiteFooter />
    </main>
  );
}
