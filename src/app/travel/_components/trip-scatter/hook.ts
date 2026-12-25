import { animate, useMotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { scatter } from "~/utils/travel-scatter";
import { looseCutouts, toScatterPieces } from "~/utils/travel-view";
import { usePhotoParam } from "../photo-viewer/hook";
import type { UseLoosePieceProps, UseTripScatterProps } from "./type";

/** Anything picked up lies above the name, which lies above everything that was thrown. */
const LIFTED = 100;

export const useTripScatter = ({ trip, initial }: UseTripScatterProps) => {
  const [{ toss, layout }, setThrown] = useState({ toss: 0, layout: initial });
  const top = useRef(LIFTED);

  return {
    toss,
    layout,
    cutouts: looseCutouts(trip.cutouts),
    lift: () => ++top.current,
    shuffle: () => {
      const next = scatter(toScatterPieces(trip), Math.floor(Math.random() * 2 ** 32));
      setThrown({ toss: toss + 1, layout: next });
    },
    layoutIdOf: (id: string) => `${trip.slug}/wall/${id}`,
    ...usePhotoParam(),
  };
};

export const useLoosePiece = ({ toss, depth, onLift }: UseLoosePieceProps) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const dragged = useRef(false);
  const [lifted, setLifted] = useState({ toss, depth });

  useEffect(() => {
    if (toss === 0) return;
    const moves = [x, y].map((value) => animate(value, 0, { duration: 0.8, ease: [0.22, 1, 0.36, 1] }));
    return () => moves.forEach((move) => move.stop());
  }, [toss, x, y]);

  return {
    x,
    y,
    depth: lifted.toss === toss ? lifted.depth : depth,
    /** Putting a photo down ends in a click as well, and that one should not open it. */
    wasDragged: (event: React.MouseEvent) => dragged.current && event.detail > 0,
    onPointerDown: () => {
      dragged.current = false;
    },
    onDragStart: () => {
      dragged.current = true;
      setLifted({ toss, depth: onLift() });
    },
  };
};
