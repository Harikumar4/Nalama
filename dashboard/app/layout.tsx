import type { Metadata } from "next";
import { Anek_Tamil, Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});
const body = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});
const tamil = Anek_Tamil({
  variable: "--font-anek-tamil",
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Nalama · Asha calls patients after surgery",
  description:
    "Asha is an AI voice agent that phones patients after surgery, in Tamil and English, listens for warning signs and alerts their nurse.",
};

/**
 * Description:
 *   The page shell with its three fonts. Display: heavy, characterful headlines. Body: calm
 *   and readable. Tamil: Anek Tamil, so Tamil script sits well next to the Latin fonts.
 *   The fonts and metadata stay at module level because Next.js requires it there, the one
 *   allowed exception to the module-level rule.
 * Args:
 *   children: the route's page.
 * Returns:
 *   The html element.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${tamil.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
