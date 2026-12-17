import { IconConstant } from "@/lib/icon/constant";
import type { Feature, NavLink } from "@/lib/landing/type";

/**
 * Description:
 *   Content for the landing page, a single scroll page.
 *   BUILT_WITH: the stack, shown in place of partner logos.
 *   LOGO_BARS: heights, in percent, of the three bars in the logo mark, a still voice wave.
 */
export class LandingConstant {
  static readonly NAV_LINKS: NavLink[] = [
    { href: "#what", label: "What she does" },
    { href: "#try", label: "Try it" },
    { href: "#built", label: "Built with" },
  ];
  static readonly BUILT_WITH = ["LiveKit", "Sarvam Saaras", "Sarvam Bulbul", "Claude Haiku", "Silero VAD"];
  static readonly LOGO_BARS = [45, 100, 65];
  static readonly FEATURES: Feature[] = [
    {
      title: "Calls in Tamil & English",
      body: "Asha speaks the way patients do: everyday Tamil, English, and the mix of both that people actually use at home.",
      tag: "Tamil · English · mixed",
      iconPath: IconConstant.LANGUAGE,
    },
    {
      title: "Spots warning signs",
      body: "Fever, a wound that looks wrong, breathlessness. Clear rules from discharge guidance decide how worried to be, not a guess.",
      tag: "🟢 🟡 🔴 levels",
      iconPath: IconConstant.PULSE,
    },
    {
      title: "Alerts the nurse",
      body: "When something needs attention, the right nurse hears about it quickly, with the call's transcript and what was said.",
      tag: "Transcript · alert",
      iconPath: IconConstant.BELL,
    },
  ];
}
