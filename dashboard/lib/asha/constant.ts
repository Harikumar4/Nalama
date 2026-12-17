/**
 * Description:
 *   Drawing values for Asha, on a 400 by 400 canvas.
 *   INK: the colour of her eyes, brows and mouth.
 *   BODY: the outline of her soft, slightly uneven orb body.
 *   BLUSH_OPACITY: her cheeks warm up when she reassures.
 */
export class AshaConstant {
  static readonly INK = "#1f4a36";
  static readonly BODY =
    "M200 60 C292 56 347 126 343 207 C339 292 279 346 195 344 C110 342 56 282 58 200 C60 118 117 64 200 60Z";
  static readonly BLUSH_OPACITY = { normal: 0.28, reassuring: 0.42 };
}
