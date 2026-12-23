import type { Metadata } from "next";
import { Suspense } from "react";
import { PhonePage } from "@/components/phone/PhonePage";
import { PhoneConstant } from "@/lib/phone/constant";

export const metadata: Metadata = {
  title: PhoneConstant.PAGE_TITLE,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function PhoneContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PhonePage token={token} />;
}

export default function CallPage(props: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-ink-soft">Checking this link…</p>}>
      <PhoneContent params={props.params} />
    </Suspense>
  );
}
