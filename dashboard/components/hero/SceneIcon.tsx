/**
 * Description:
 *   A round, outlined icon used on the scene's cards.
 * Args:
 *   className: background and text colours, plus any animation.
 *   path: the icon's SVG path data on a 24 by 24 grid.
 * Returns:
 *   The icon.
 */
export function SceneIcon({ className, path }: { className: string; path: string }) {
  return (
    <span className={`grid size-6 shrink-0 place-items-center rounded-full md:size-8 ${className}`}>
      <svg
        viewBox="0 0 24 24"
        className="size-3.5 md:size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </span>
  );
}
