import Image from "next/image";
import Link from "next/link";

import { cvData } from "~/data/cv";
import { profileData } from "~/data/site";

import { rootNavData } from "../root-nav";
import styles from "./backstage-hero.module.css";
import type { StageLayerProps } from "./type";

const letters = [
  { glyph: "H", code: "U+0048" },
  { glyph: "Ậ", code: "U+1EAC" },
  { glyph: "U", code: "U+0055" },
];

/** The skill groups worth pinning beside the portrait, top of the stack first. */
const stackLabels = ["Design", "Frontend", "Backend", "Database"];
const stack = stackLabels.flatMap((label) => {
  const group = cvData.skills.find((item) => item.label === label);
  return group ? [{ label, items: group.items.slice(0, 3).join(", ") }] : [];
});

/**
 * One layout, drawn twice. Both sides must place everything identically, or the
 * lens stops lining up: anything only one side shows has to be out of the flow.
 */
export const StageLayer = ({ side }: StageLayerProps) => {
  const back = side === "back";
  const Name = back ? "p" : "h1";

  return (
    <div className={`${styles.layer} ${back ? styles.back : styles.front}`}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>{profileData.name}</Link>
        <nav aria-label="Main" className={styles.nav}>
          {rootNavData.map((item) => <Link key={item.href} href={item.href}>{item.title}</Link>)}
        </nav>
      </header>

      <Name className={styles.name} lang="vi" aria-label={back ? undefined : "Hậu"}>
        {letters.map(({ glyph, code }) => (
          <span key={code} className={styles.letter} aria-hidden="true">
            {glyph}
            {back && <span className={styles.codepoint}>{code}</span>}
          </span>
        ))}
      </Name>

      <div className={styles.portrait} data-portrait={back ? undefined : ""}>
        <Image
          src={back ? "/img/root/hau-lines.webp" : "/img/root-test/hau-hero-v2.png"}
          alt={back ? "" : `${cvData.name}, arms crossed, in a pale shirt and glasses`}
          fill
          sizes="(max-width: 767px) 80vw, 42vw"
          preload={!back}
        />
        {back && (
          <dl className={styles.stack}>
            {stack.map(({ label, items }) => <div key={label}><dt>{label}</dt><dd>{items}</dd></div>)}
          </dl>
        )}
      </div>

      <div className={styles.player}>
        {back ? (
          <>
            <div className={styles.cells}>{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</div>
            <p>HLS, else MSE, else MP4</p>
          </>
        ) : (
          <>
            <div className={styles.screen}>
              <Image src="/projects/vms/liveview.webp" alt="The video management system I work on, playing nine cameras" fill sizes="640px" />
            </div>
            <p><span className={styles.live} />Up to 32 live streams on one screen</p>
          </>
        )}
      </div>

      <div className={styles.copy}>
        <p className={styles.lead}>
          {back ? "Then I build the part they don’t." : "I design the part people see."}
        </p>
        <p className={styles.detail}>
          {back ? (
            <><span lang="vi">Hậu trường</span> is Vietnamese for backstage. My name is the first half of it.</>
          ) : (
            <>Full-stack developer, UI/UX designer and AI builder in Ho Chi Minh City.</>
          )}
        </p>
        <div className={styles.links}>
          <a href="#work">See the work</a>
          <Link href="/about">About me</Link>
        </div>
      </div>
    </div>
  );
};
