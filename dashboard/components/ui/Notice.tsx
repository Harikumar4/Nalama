export function Notice({ kind = "note", children }: { kind?: "error" | "success" | "note"; children?: React.ReactNode }) {
  if (!children) return null;
  const styles = {
    error: "bg-alarm/10 text-alarm",
    success: "bg-leaf-tint text-leaf",
    note: "bg-sand/60 text-ink-soft",
  };
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm ${styles[kind]}`}>
      {children}
    </p>
  );
}
