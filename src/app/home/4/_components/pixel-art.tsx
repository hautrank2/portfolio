type PixelArtProps = {
  /** One string per row; each character is a palette key, `.` is transparent. */
  rows: string[];
  palette: Record<string, string>;
  className?: string;
};

/**
 * Draws a pixel map as an SVG, merging runs of one colour into a single rect so
 * a 10 × 14 sprite costs a couple of dozen nodes, not 140.
 */
export const PixelArt = ({ rows, palette, className }: PixelArtProps) => {
  const width = Math.max(...rows.map((row) => row.length));
  const rects = rows.flatMap((row, y) => {
    const runs: { x: number; length: number; fill: string }[] = [];
    for (let x = 0; x < row.length; ) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end += 1;
      const fill = palette[row[x]];
      if (fill) runs.push({ x, length: end - x, fill });
      x = end;
    }
    return runs.map((run) => <rect key={`${run.x}-${y}`} x={run.x} y={y} width={run.length} height={1} fill={run.fill} />);
  });
  return (
    <svg viewBox={`0 0 ${width} ${rows.length}`} className={className} shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  );
};
