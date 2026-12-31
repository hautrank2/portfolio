"use client";

import { useBackstageHero } from "./hook";
import styles from "./backstage-hero.module.css";
import type { BackstageHeroProps } from "./type";

export const BackstageHero = ({ front, back }: BackstageHeroProps) => {
  const { trackRef, stageRef, backRef, open, follow, release, toggle } = useBackstageHero();

  return (
    <section ref={trackRef} className={styles.track} aria-label="Introduction">
      <div
        ref={stageRef}
        className={styles.stage}
        onPointerDown={follow}
        onPointerMove={follow}
        onPointerLeave={release}
        onPointerCancel={release}
      >
        {front}
        <div ref={backRef} className={styles.lens} aria-hidden="true" inert>
          {back}
        </div>
        <button type="button" className={styles.toggle} aria-pressed={open} onClick={toggle}>
          {open ? "Back to the front" : "Look backstage"}
        </button>
      </div>
    </section>
  );
};
