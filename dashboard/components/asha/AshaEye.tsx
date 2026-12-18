import { AshaConstant } from "@/lib/asha/constant";

export function AshaEye({ x, y }: { x: number; y: number }) {
  return (
    <g className="asha-blink">
      <ellipse cx={x} cy={y} rx="10" ry="14" fill={AshaConstant.INK} />
      <circle cx={x + 3} cy={y - 5} r="3.4" fill="#fff" />
    </g>
  );
}
