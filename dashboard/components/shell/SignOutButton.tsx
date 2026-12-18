import { signOut } from "@/lib/auth/action";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="rounded-full border border-ink/15 px-3.5 py-1.5 text-[12px] font-semibold text-ink-soft transition hover:bg-sand/60 hover:text-ink"
      >
        Sign out
      </button>
    </form>
  );
}
