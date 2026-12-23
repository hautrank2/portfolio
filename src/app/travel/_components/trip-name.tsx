import { cn } from "~/lib/utils";
import type { TripSummaryModel } from "~/types";
import { Sticker } from "./sticker";

const DOT_BELOW = "\u0323";

export type TripNameProps = {
  trip: Pick<TripSummaryModel, "place" | "cutouts">;
  as?: "h1" | "h2" | "span";
  /** Puts the traveller among the letters. Without it only the dots are dressed up. */
  withFigures?: boolean;
  /** Sets the font size; everything else follows from it. */
  className?: string;
  style?: React.CSSProperties;
};

/** The place name, with the pieces cut for it standing on, in and under its letters. */
export const TripName = ({ trip, as: Tag = "span", withFigures, className, style }: TripNameProps) => {
  const pieceOf = (name: string) => trip.cutouts.find((cutout) => cutout.name === name);
  const dot = pieceOf("dot");
  const stand = withFigures ? pieceOf("stand") : undefined;
  const sit = withFigures ? pieceOf("sit") : undefined;
  const words = trip.place.split(/\s+/).map((word) => [...word.normalize("NFC")]);

  return (
    <Tag className={cn("travel-name text-(--lettering)", className)} style={style}>
      <span className="sr-only">{trip.place}</span>
      <span aria-hidden className="trip-name">
        {words.map((letters, wordIndex) => (
          <span key={wordIndex} className="trip-word">
            {letters.map((letter, index) => {
              const parts = letter.normalize("NFD");
              const hasDot = parts.includes(DOT_BELOW);
              const isLast = wordIndex === words.length - 1 && index === letters.length - 1;
              return (
                <span key={index} className="trip-letter">
                  {hasDot ? parts.replace(DOT_BELOW, "").normalize("NFC") : letter}
                  {hasDot && (
                    <span className="trip-dot">{dot && <Sticker cutout={dot} sizes="8rem" className="stuck" />}</span>
                  )}
                  {isLast && sit && <Sticker cutout={sit} sizes="14rem" preload className="trip-sit stuck absolute" style={{ "--nth": 2 } as React.CSSProperties} />}
                </span>
              );
            })}
            {wordIndex === 0 && stand && (
              <Sticker cutout={stand} sizes="16rem" preload className="trip-stand stuck absolute" style={{ "--nth": 1 } as React.CSSProperties} />
            )}
          </span>
        ))}
      </span>
    </Tag>
  );
};
