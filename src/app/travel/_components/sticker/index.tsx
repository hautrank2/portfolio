"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { cn } from "~/lib/utils";
import { useSticker } from "./hook";
import type { StickerProps } from "./type";

/** A loose piece of paper: it can be picked up and put down anywhere. */
export const Sticker = ({ cutout, sizes, preload, className, style }: StickerProps) => {
  const { lifted, lift } = useSticker();

  return (
    <motion.div
      drag
      dragMomentum={false}
      onDragStart={lift}
      whileHover={{ rotate: -3 }}
      whileDrag={{ scale: 1.06, rotate: 3 }}
      className={cn("sticker cursor-grab touch-pan-y select-none active:cursor-grabbing", className)}
      style={lifted ? { ...style, zIndex: 30 } : style}
    >
      <Image src={cutout.src} alt={cutout.alt} width={cutout.width} height={cutout.height} sizes={sizes} preload={preload} draggable={false} className="h-auto w-full" />
    </motion.div>
  );
};
