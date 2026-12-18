export function ShellFallback() {
  return (
    <div className="min-h-dvh">
      <div className="border-b border-line bg-sand/40">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4 md:px-8">
          <span className="size-9 rounded-full bg-ink/10" />
          <span className="h-4 w-40 rounded-full bg-ink/10" />
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 py-8 text-sm text-ink-soft md:px-8" role="status">
        Loading…
      </p>
    </div>
  );
}
