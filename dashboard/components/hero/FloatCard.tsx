import type { ReactNode } from "react";

export function FloatCard({
  show,
  className,
  from,
  tone = "card",
  children,
}: {
  show: boolean;
  className: string;
  from: "left" | "right";
  tone?: "card" | "patient";
  children: ReactNode;
}) {
  const hidden = from === "left" ? "-translate-x-3" : "translate-x-3";
  const look =
    tone === "patient" ? "rounded-tr-md bg-leaf text-white" : "bg-white/90 ring-1 ring-line backdrop-blur";

  return (
    <div
      className={`absolute rounded-2xl px-3 py-2 text-[10px] leading-snug shadow-[0_14px_34px_-18px_rgb(31_27_22/0.45)] transition-all duration-500 ease-out md:text-[12.5px] ${className} ${look} ${
        show ? "translate-x-0 opacity-100" : `${hidden} pointer-events-none opacity-0`
      }`}
    >
      {children}
    </div>
  );
}
