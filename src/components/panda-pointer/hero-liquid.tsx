"use client";

import type { CSSProperties } from "react";
import { useHeroLiquid } from "./hero-liquid-hook";
import styles from "./hero-liquid.module.css";

export const HeroLiquid = ({ motion = true }: { motion?: boolean }) => {
  const { layerRef, mapRef, filterRef, lensRef, wakeRef, filterId } = useHeroLiquid(motion);
  return (
    <div
      ref={layerRef}
      className={styles.layer}
      aria-hidden="true"
      style={{ "--hero-liquid-filter": `url(#${filterId})`, "--hero-liquid-glow": 0.7 } as CSSProperties}
    >
      <svg className={styles.filterSvg} aria-hidden="true">
        <filter ref={filterRef} id={filterId} x="0" y="0" width="200" height="200" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage ref={mapRef} x="0" y="0" width="200" height="200" preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="216" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <span ref={wakeRef} className={styles.wake}><i /><i /><i /></span>
      <span
        ref={lensRef}
        className={styles.lens}
      >
        <span className={styles.shine} />
      </span>
    </div>
  );
};
