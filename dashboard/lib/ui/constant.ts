export class UiConstant {
  static readonly CONTROL =
    "w-full rounded-xl border border-line bg-white/80 px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-ink/35 focus:border-leaf focus:ring-2 focus:ring-leaf/20 disabled:opacity-60";
  static readonly BUTTON =
    "inline-flex items-center justify-center gap-2 rounded-full bg-leaf px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-leaf-bright disabled:cursor-not-allowed disabled:opacity-60";
  static readonly BUTTON_QUIET =
    "inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 px-5 py-2.5 text-[13px] font-bold uppercase tracking-[0.1em] text-ink transition hover:bg-sand/60 disabled:cursor-not-allowed disabled:opacity-60";
  static readonly BUTTON_DANGER =
    "inline-flex items-center justify-center gap-2 rounded-full border border-alarm/30 bg-white/60 px-4 py-2 text-[12px] font-bold uppercase tracking-[0.1em] text-alarm transition hover:bg-alarm/10 disabled:cursor-not-allowed disabled:opacity-60";
  static readonly BUTTON_SMALL =
    "inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/15 bg-white/60 px-3.5 py-1.5 text-[12px] font-semibold text-ink transition hover:bg-sand/60 disabled:cursor-not-allowed disabled:opacity-60";
  static readonly CARD = "rounded-3xl border border-line bg-white/60 p-5 md:p-7";
  static readonly DEMO_NOTE = "This demo is for made-up patients only. Never upload real patient data.";
}
