export function Wave({ active, bars = 9 }: { active: boolean; bars?: number }) {
  return (
    <span className="wave" data-active={active} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ animationDelay: `${(i * 0.11).toFixed(2)}s` }} />
      ))}
    </span>
  );
}
