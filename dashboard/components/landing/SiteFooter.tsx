/**
 * Description:
 *   The footer: what the project is, and that transcripts are never saved.
 * Returns:
 *   The footer element.
 */
export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-6xl px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-col gap-3 border-t border-ink/10 pt-6 text-sm text-ink-soft md:flex-row md:items-center md:justify-between">
        <span>
          <span className="font-display font-bold text-ink">Nalama</span> · a portfolio project, not a
          medical device.
        </span>
        <span>Call transcripts are shown on screen only and never saved.</span>
      </div>
    </footer>
  );
}
