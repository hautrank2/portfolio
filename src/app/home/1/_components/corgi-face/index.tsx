"use client";

import { Heart } from "lucide-react";

import { cn } from "~/lib/utils";

import styles from "../bento.module.css";
import { useCorgiFace } from "./hook";
import type { CorgiFaceProps } from "./type";

export const CorgiFace = ({ className }: CorgiFaceProps) => {
  const { faceRef, pets, pet } = useCorgiFace();
  return (
    <div className={cn(styles.corgiWrap, className)}>
      <button type="button" className={styles.corgiButton} onClick={pet} aria-label="Pet the corgi">
        <span ref={faceRef} className={styles.corgi} aria-hidden="true">
          <span className={styles.earLeft} />
          <span className={styles.earRight} />
          <span className={styles.head}>
            <span className={styles.blaze} />
            <span className={styles.eyeLeft}><i /></span>
            <span className={styles.eyeRight}><i /></span>
            <span className={styles.cheekLeft} />
            <span className={styles.cheekRight} />
            <span className={styles.muzzle}><span className={styles.nose} /><span className={styles.mouth} /></span>
          </span>
        </span>
        {pets > 0 && <Heart key={pets} className={styles.heart} size={22} fill="currentColor" aria-hidden="true" />}
      </button>
      <p className={styles.petCount} aria-live="polite">{pets === 0 ? "Tap to pet" : `Pets: ${pets}`}</p>
    </div>
  );
};
