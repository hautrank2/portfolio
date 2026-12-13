import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { homeVariantData } from "~/data/home";
import { profileData } from "~/data/site";

import styles from "./_components/gallery.module.css";
import { VariantSwitcher } from "./_components/variant-switcher";

export const metadata: Metadata = {
  title: "home",
  description: `Four experimental home pages for ${profileData.name}, next to the 3D room.`,
  // Experiments next to the real home on `/`; kept out of search until one is promoted.
  robots: { index: false, follow: true },
};

const previewClass: Record<string, string> = {
  "1": styles.previewBento,
  "2": styles.previewPoster,
  "3": styles.previewAurora,
  "4": styles.previewArcade,
};

const PreviewArt = ({ slug }: { slug: string }) => {
  if (slug === "1") return <>{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</>;
  if (slug === "2") return <><b>HAU<br />TRAN</b><i /></>;
  if (slug === "3") return <><i /><i /><i /><span /></>;
  return <><b>PRESS START</b><span>{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</span></>;
};

const HomeStylesPage = () => (
  <div className={styles.gallery}>
    <section className={styles.hero}>
      <p className={styles.kicker}><span />home / styles</p>
      <h1>
        Five ways into <em>my corner</em> of the web.
      </h1>
      <p className={styles.lede}>
        The 3D room stays on <Link href="/">/</Link>. These four are experiments — same person, same keepsakes and
        the same 46 figures, dressed four different ways. Open one, then flip between them with the pill at the bottom.
      </p>
    </section>

    <ol className={styles.grid}>
      <li style={{ "--i": 0 } as CSSProperties}>
        <Link href="/" className={styles.card}>
          <div className={`${styles.preview} ${styles.previewRoom}`} aria-hidden="true"><i /><i /><i /><span /></div>
          <div className={styles.body}>
            <p className={styles.meta}><span>00</span>Live on /</p>
            <h2>The 3D room</h2>
            <p>The current home: a room modelled entirely in code, with a turntable for every figure and a corgi on the floor.</p>
            <span className={styles.open}>Walk in<ArrowUpRight size={16} /></span>
          </div>
        </Link>
      </li>
      {homeVariantData.map((variant, index) => (
        <li key={variant.slug} style={{ "--i": index + 1 } as CSSProperties}>
          <Link href={`/home/${variant.slug}`} className={styles.card}>
            <div className={`${styles.preview} ${previewClass[variant.slug] ?? ""}`} aria-hidden="true">
              <PreviewArt slug={variant.slug} />
            </div>
            <div className={styles.body}>
              <p className={styles.meta}><span>{variant.slug.padStart(2, "0")}</span>{variant.mood}</p>
              <h2>{variant.title}</h2>
              <p>{variant.description}</p>
              <span className={styles.open}>Open style<ArrowUpRight size={16} /></span>
            </div>
          </Link>
        </li>
      ))}
    </ol>

    <VariantSwitcher current="all" />
  </div>
);

export default HomeStylesPage;
