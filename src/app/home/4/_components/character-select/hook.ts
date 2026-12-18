import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { collectionRows, figureList } from "~/app/_components/room/collection";

/**
 * Roving focus over the whole shelf: ← → walk the reading order, ↑ ↓ jump to
 * the same slot on the shelf above or below (or its last figure, if shorter).
 */
export const useCharacterSelect = () => {
  const [index, setIndex] = useState(0);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (next: number) => {
    const wrapped = (next + figureList.length) % figureList.length;
    setIndex(wrapped);
    tiles.current[wrapped]?.focus();
  };

  const verticalTarget = (step: 1 | -1) => {
    const current = figureList[index];
    const row = (current.row + step + collectionRows.length) % collectionRows.length;
    const shelf = figureList.filter((figure) => figure.row === row);
    return figureList.indexOf(shelf[Math.min(current.column, shelf.length - 1)]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const targets: Record<string, () => number> = {
      ArrowRight: () => index + 1,
      ArrowLeft: () => index - 1,
      ArrowDown: () => verticalTarget(1),
      ArrowUp: () => verticalTarget(-1),
      Home: () => 0,
      End: () => figureList.length - 1,
    };
    const target = targets[event.key];
    if (!target) return;
    event.preventDefault();
    select(target());
  };

  return {
    index,
    figure: figureList[index],
    figures: figureList,
    rows: collectionRows,
    tiles,
    choose: setIndex,
    onKeyDown,
    random: () => select(Math.floor(Math.random() * figureList.length)),
  };
};
