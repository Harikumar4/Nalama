/**
 * Description:
 *   Three bouncing dots shown while Asha thinks.
 * Returns:
 *   The dots.
 */
export function ThinkingDots() {
  return (
    <div className="flex gap-1.5 px-2 py-1" aria-label="Asha is thinking">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-2 animate-bounce rounded-full bg-ink/30"
          style={{ animationDelay: `${dot * 0.15}s` }}
        />
      ))}
    </div>
  );
}
