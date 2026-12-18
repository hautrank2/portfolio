"use client";

import { useCountUp } from "./hook";
import type { CountUpProps } from "./type";

export const CountUp = ({ value, className }: CountUpProps) => {
  const ref = useCountUp({ value });
  return <span ref={ref} className={className}>{value}</span>;
};
