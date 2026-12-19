export class ShellConstant {
  static readonly LINKS: { href: string; label: string; adminOnly: boolean }[] = [
    { href: "/patients", label: "Patients", adminOnly: false },
    { href: "/documents", label: "Documents", adminOnly: true },
    { href: "/staff", label: "Staff", adminOnly: true },
    { href: "/settings", label: "Settings", adminOnly: true },
  ];
  static readonly ROLE_LABEL: Record<string, string> = { admin: "Admin", doctor: "Doctor", nurse: "Nurse" };
}
