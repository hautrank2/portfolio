import Image from "next/image";
import { cn } from "~/lib/utils";
import type { TravelPhotoModel } from "~/types";

export type PhotoPrintProps = {
  photo: Pick<TravelPhotoModel, "src" | "alt" | "width" | "height" | "blur">;
  sizes: string;
  className?: string;
};

/** A small photo on white paper, never cropped. */
export const PhotoPrint = ({ photo, sizes, className }: PhotoPrintProps) => (
  <span className={cn("print block", className)}>
    <span className="relative block h-full overflow-hidden" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
      <Image src={photo.src} alt={photo.alt} fill sizes={sizes} placeholder="blur" blurDataURL={photo.blur} draggable={false} className="object-cover" />
    </span>
  </span>
);
