"use client";

import { Shuffle } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Image from "next/image";
import { Button } from "~/components/ui/button";
import type { Scatter, ScatterBox } from "~/utils/travel-scatter";
import { PhotoPrint } from "../photo-print";
import { PhotoViewer } from "../photo-viewer";
import { useLoosePiece, useTripScatter } from "./hook";
import type { LoosePieceProps, TripScatterProps } from "./type";

/** Hands a box to the stylesheet for all three page widths. */
const boxStyle = ({ stages: { narrow, medium, wide } }: Scatter, boxOf: (stage: Scatter["stages"]["wide"]) => ScatterBox) => {
  const [n, m, w] = [boxOf(narrow), boxOf(medium), boxOf(wide)];
  return {
    "--nx": n.x,
    "--ny": n.y,
    "--nw": n.w,
    "--mx": m.x,
    "--my": m.y,
    "--mw": m.w,
    "--wx": w.x,
    "--wy": w.y,
    "--ww": w.w,
  } as React.CSSProperties;
};

/** A photo or a cut-out. It can be picked up and put down anywhere; a photo also opens. */
const LoosePiece = ({ toss, depth, turn, style, onLift, ...piece }: LoosePieceProps) => {
  const { x, y, depth: z, wasDragged, onPointerDown, onDragStart } = useLoosePiece({ toss, depth, onLift });
  const held = { rotate: turn * 0.25, scale: 1.06 };

  const shared = {
    drag: true,
    dragMomentum: false,
    onPointerDown,
    onDragStart,
    className: "scatter-box scatter-piece touch-pan-y cursor-grab select-none active:cursor-grabbing",
    style: { ...style, x, y, "--z": z, "--nth": depth },
  };

  if (piece.cutout) {
    const { src, alt, width, height } = piece.cutout;
    return (
      <motion.div {...shared}>
        <motion.div initial={false} animate={{ rotate: turn }} whileHover={held} className="sticker">
          <Image src={src} alt={alt} width={width} height={height} sizes="10rem" draggable={false} className="h-auto w-full" />
        </motion.div>
      </motion.div>
    );
  }

  const { photo, layoutId, onOpen } = piece;
  return (
    <motion.button
      {...shared}
      type="button"
      data-photo={layoutId}
      onClick={(event) => !wasDragged(event) && onOpen(photo.id)}
    >
      <motion.span layoutId={layoutId} initial={false} animate={{ rotate: turn }} whileHover={held} className="block">
        <PhotoPrint photo={photo} sizes="14rem" />
      </motion.span>
    </motion.button>
  );
};

/** Every photo of the trip tipped out over the page around its name, in no order at all. */
export const TripScatter = ({ trip, initial, children }: TripScatterProps) => {
  const { toss, layout, cutouts, lift, shuffle, layoutIdOf, photoId, open, step, close } = useTripScatter({ trip, initial });
  const { stages, turns, depths } = layout;

  const pieceProps = (index: number) => ({
    toss,
    depth: depths[index],
    turn: turns[index],
    style: boxStyle(layout, (stage) => stage.boxes[index]),
    onLift: lift,
  });

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      <div className="scatter">
        <div
          className="scatter-stage"
          data-shuffled={toss > 0 || undefined}
          style={{ "--nh": stages.narrow.height, "--mh": stages.medium.height, "--wh": stages.wide.height } as React.CSSProperties}
        >
          <div className="scatter-box scatter-name" style={boxStyle(layout, (stage) => stage.name)}>
            {children}
            <Button onClick={shuffle} className="mt-3 ml-3 h-10 rounded-full px-4">
              <Shuffle /> Shuffle
            </Button>
          </div>
          {trip.photos.map((photo, index) => (
            <LoosePiece key={photo.id} {...pieceProps(index)} photo={photo} layoutId={layoutIdOf(photo.id)} onOpen={open} />
          ))}
          {cutouts.map((cutout, index) => (
            <LoosePiece key={cutout.name} {...pieceProps(trip.photos.length + index)} cutout={cutout} />
          ))}
        </div>
      </div>
      <PhotoViewer photos={trip.photos} photoId={photoId} place={trip.place} layoutIdOf={layoutIdOf} onStep={step} onClose={close} />
    </MotionConfig>
  );
};
