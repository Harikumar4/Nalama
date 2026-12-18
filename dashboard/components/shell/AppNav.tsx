"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShellConstant } from "@/lib/shell/constant";
import type { Role } from "@/lib/auth/type";

export function AppNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const links = ShellConstant.LINKS.filter((link) => !link.adminOnly || role === "admin");
  return (
    <nav aria-label="Sections" className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <ul className="flex items-center gap-1">
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                  active ? "bg-ink text-paper" : "text-ink-soft hover:bg-sand/60 hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
