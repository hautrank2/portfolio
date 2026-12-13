"use client";

import { cn } from "~/lib/utils";

import styles from "../bento.module.css";
import { useSaigonClock } from "./hook";
import type { SaigonClockProps } from "./type";

export const SaigonClock = ({ className }: SaigonClockProps) => {
  const { hours, minutes, mood } = useSaigonClock();
  return (
    <div className={cn(styles.clock, className)}>
      <p className={styles.label}>Right now in Saigon</p>
      <p className={styles.time} aria-live="off">
        {hours}<span aria-hidden="true">:</span>{minutes}
      </p>
      <p className={styles.mood}>{mood}</p>
    </div>
  );
};
