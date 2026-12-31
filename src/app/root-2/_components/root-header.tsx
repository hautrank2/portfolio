import Link from "next/link";

import { profileData } from "~/data/site";

import styles from "./root-header.module.css";
import { rootNavData } from "./root-nav";

/** The plain header for drafts that do not draw their own. Takes the page's colours. */
export const RootHeader = () => (
  <header className={styles.header}>
    <Link href="/" className={styles.brand}>{profileData.name}</Link>
    <nav aria-label="Main">
      {rootNavData.map((item) => <Link key={item.href} href={item.href}>{item.title}</Link>)}
    </nav>
  </header>
);
