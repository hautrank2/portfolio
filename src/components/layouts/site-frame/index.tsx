"use client";

import { useSiteFrame } from "./hook";
import type { SiteFrameProps } from "./type";

export const SiteFrame = ({ children, header, footer, effects, overlay }: SiteFrameProps) => {
  const { immersive, roomHome, admin, standalone } = useSiteFrame();

  if (standalone) return <><main>{children}</main>{overlay}</>;

  return (
    <>
      {header}
      <main className="pt-16 print:pt-0">{children}</main>
      {!immersive && !admin && footer}
      {(!immersive || roomHome) && !admin && effects}
      {overlay}
    </>
  );
};
