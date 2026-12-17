import { AshaEye } from "@/components/asha/AshaEye";
import { AshaConstant } from "@/lib/asha/constant";
import type { Mood } from "@/lib/asha/type";

/**
 * Description:
 *   Asha's eyes, brows and mouth for each mood. Concerned means attentive and caring, never
 *   frightened or cross: the inner ends of her brows lift. Reassuring closes her eyes into
 *   happy arcs.
 * Args:
 *   mood: her expression.
 * Returns:
 *   The face shapes.
 */
export function AshaFace({ mood }: { mood: Mood }) {
  const line = { fill: "none", stroke: AshaConstant.INK, strokeLinecap: "round" as const };

  switch (mood) {
    case "speaking":
      return (
        <>
          <AshaEye x={170} y={168} />
          <AshaEye x={248} y={165} />
          <ellipse className="asha-talk" cx="210" cy="212" rx="12" ry="10" fill={AshaConstant.INK} />
        </>
      );
    case "listening":
      return (
        <>
          <AshaEye x={170} y={170} />
          <AshaEye x={248} y={167} />
          <path d="M200 208 Q210 214 220 208" {...line} strokeWidth="6" />
        </>
      );
    case "concerned":
      return (
        <>
          <path d="M152 146 Q166 138 182 138" {...line} strokeWidth="5.5" />
          <path d="M236 136 Q251 135 265 143" {...line} strokeWidth="5.5" />
          <AshaEye x={170} y={170} />
          <AshaEye x={248} y={167} />
          <ellipse cx="210" cy="212" rx="6" ry="7" fill={AshaConstant.INK} />
        </>
      );
    case "reassuring":
      return (
        <>
          <path d="M157 172 Q170 158 183 172" {...line} strokeWidth="7" />
          <path d="M235 169 Q248 155 261 169" {...line} strokeWidth="7" />
          <path d="M192 204 Q210 224 228 203" {...line} strokeWidth="7" />
        </>
      );
    default:
      return (
        <>
          <AshaEye x={170} y={168} />
          <AshaEye x={248} y={165} />
          <path d="M198 206 Q210 218 222 205" {...line} strokeWidth="6.5" />
        </>
      );
  }
}
