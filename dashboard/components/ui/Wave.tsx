/**
 * Description:
 *   Asha's voice wave: bars that move while she speaks and rest flat otherwise. Sized in em,
 *   so it scales with the text it sits in. The motion lives in globals.css (.wave).
 * Args:
 *   active: whether the bars move.
 *   bars: how many bars to draw.
 * Returns:
 *   The wave.
 */
export function Wave({ active, bars = 9 }: { active: boolean; bars?: number }) {
  return (
    <span className="wave" data-active={active} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ animationDelay: `${(i * 0.11).toFixed(2)}s` }} />
      ))}
    </span>
  );
}
