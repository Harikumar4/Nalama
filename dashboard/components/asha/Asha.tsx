import { useId } from "react";
import { AshaFace } from "@/components/asha/AshaFace";
import { AshaConstant } from "@/lib/asha/constant";
import type { Mood } from "@/lib/asha/type";

/**
 * Description:
 *   Asha, the character: a soft green orb with a sound ribbon around her. Based on the asset
 *   pack's character reference, redrawn so the ribbon wraps below her face instead of across
 *   it. The ribbon is drawn in two halves: the back half behind her body, the front half in
 *   front of it. Little sound marks appear while she speaks. Motion lives in globals.css
 *   (asha-* classes). Gradient ids come from useId, so two Ashas on a page don't clash.
 * Args:
 *   mood: her expression.
 *   className: size and position.
 * Returns:
 *   The SVG character.
 */
export function Asha({ mood, className }: { mood: Mood; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const body = `b${id}`;
  const ribbon = `r${id}`;
  const blur = `s${id}`;
  const glow = `g${id}`;
  const blush =
    mood === "reassuring" ? AshaConstant.BLUSH_OPACITY.reassuring : AshaConstant.BLUSH_OPACITY.normal;

  return (
    <svg viewBox="0 0 400 400" className={className} data-mood={mood} aria-hidden="true">
      <defs>
        <radialGradient id={body} cx="0.36" cy="0.3" r="0.78">
          <stop offset="0" stopColor="#dcefcf" />
          <stop offset="0.45" stopColor="#a3d199" />
          <stop offset="1" stopColor="#5f9e69" />
        </radialGradient>
        <linearGradient id={ribbon} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#eef7e8" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#b4dcab" stopOpacity="0.9" />
          <stop offset="1" stopColor="#5c9d6c" stopOpacity="0.95" />
        </linearGradient>
        <filter id={blur} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>

      <ellipse
        className="asha-shadow"
        cx="200"
        cy="374"
        rx="104"
        ry="13"
        fill="#4f7d55"
        opacity="0.24"
        filter={`url(#${blur})`}
      />

      <g className="asha-float">
        <g className="asha-ribbon">
          <ellipse
            cx="200"
            cy="262"
            rx="178"
            ry="44"
            transform="rotate(-8 200 262)"
            fill="none"
            stroke={`url(#${ribbon})`}
            strokeWidth="15"
            opacity="0.5"
          />
        </g>

        <path d={AshaConstant.BODY} fill={`url(#${body})`} />
        <path d={AshaConstant.BODY} fill="none" stroke="#5f9e69" strokeOpacity="0.35" strokeWidth="2" />
        <ellipse
          cx="148"
          cy="118"
          rx="56"
          ry="30"
          transform="rotate(-28 148 118)"
          fill="#fff"
          opacity="0.38"
          filter={`url(#${glow})`}
        />
        <path
          d="M118 126 C134 101 160 88 188 86"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.55"
          strokeWidth="8"
          strokeLinecap="round"
        />

        <ellipse cx="148" cy="206" rx="19" ry="9" fill="#e8958a" opacity={blush} />
        <ellipse cx="270" cy="202" rx="19" ry="9" fill="#e8958a" opacity={blush} />

        <g key={mood} className={`asha-face ${mood === "listening" ? "asha-lean" : ""}`}>
          <AshaFace mood={mood} />
        </g>

        <g className="asha-ribbon">
          <path
            d="M24 262 A178 44 0 0 0 376 262"
            transform="rotate(-8 200 262)"
            fill="none"
            stroke={`url(#${ribbon})`}
            strokeWidth="17"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M44 292 C104 330 160 312 204 298 C252 283 300 318 362 280"
            fill="none"
            stroke="#f3f9ef"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>
      </g>

      {mood === "speaking" && (
        <g className="asha-sound" fill="none" stroke="#5f9e69" strokeWidth="7" strokeLinecap="round">
          <path d="M338 120 Q352 136 338 152" />
          <path d="M358 104 Q382 136 358 168" />
        </g>
      )}
    </svg>
  );
}
