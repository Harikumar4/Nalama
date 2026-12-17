import { CallSection } from "@/components/call/CallSection";
import { Hero } from "@/components/landing/Hero";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { WhatSheDoes } from "@/components/landing/WhatSheDoes";

/**
 * Description:
 *   The whole page, one scroll: hero on top, what Asha does, then the call
 *   section further down.
 * Returns:
 *   The page's main element.
 */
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
