"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRole } from "@/lib/auth";
import { ChartIcon, DumbbellIcon, HomeIcon, MediaIcon } from "./icons";

const items = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/log", label: "Log", Icon: DumbbellIcon },
  { href: "/progress", label: "Progress", Icon: ChartIcon },
  { href: "/media", label: "Media", Icon: MediaIcon },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  // Readers only have the All users and Account pages.
  if (useRole() === "reader") return null;
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 mt-auto grid grid-cols-4 border-t border-line bg-bar px-2 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]"
    >
      {items.map(({ href, label, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-13 flex-col items-center justify-center gap-1 text-xs ${
              active ? "text-accent" : "text-muted hover:text-fg"
            }`}
          >
            <Icon />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
