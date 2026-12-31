"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import styles from "./root-switcher.module.css";
import { rootVariantData } from "./variants";

/** Hops between the drafts, by click or with the number keys. Goes away with them. */
export const RootSwitcher = () => {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const jump = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]");
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
      const variant = /^[1-9]$/.test(event.key) ? rootVariantData[Number(event.key) - 1] : undefined;
      if (variant) router.push(variant.href);
    };
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, [router]);

  return (
    <nav aria-label="Home page drafts" className={styles.switcher}>
      {rootVariantData.map(({ href, name }, index) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} title={`${name} (press ${index + 1})`}>
          <span>{index + 1}</span>
          <span className={styles.name}>{name}</span>
        </Link>
      ))}
    </nav>
  );
};
