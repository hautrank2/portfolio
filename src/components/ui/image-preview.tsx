"use client";

/* eslint-disable @next/next/no-img-element -- the viewer shows the original file at any zoom; next/image would resize it. */

import {
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { cn } from "~/lib/utils";

/*
  Ported from the ops-desk / front-end-origin `image.tsx` viewer: the image is
  anchored to the stage (never dragged or zoomed off screen), zoom keeps the
  point under the cursor still, and the wheel only zooms over the image itself.
  The trigger here wraps any child (usually a `next/image`) instead of
  rendering its own `<img>`, so pages keep Next's optimised thumbnails.
*/

export type PreviewItem = { src: string; alt?: string };

const MIN_SCALE = 0.25;
const MAX_SCALE = 8;
const ZOOM_STEP = 1.25;

type Transform = { scale: number; rotate: number; flipX: boolean; flipY: boolean; x: number; y: number };
type DragStart = { x: number; y: number; ox: number; oy: number };

const INITIAL: Transform = { scale: 1, rotate: 0, flipX: false, flipY: false, x: 0, y: 0 };

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

const toolButton = cn(
  "inline-flex size-9 items-center justify-center rounded-full text-white/85",
  "cursor-pointer transition-colors hover:bg-white/15 hover:text-white",
  "disabled:pointer-events-none disabled:opacity-35"
);

const navButton = cn(
  "absolute top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center",
  "cursor-pointer rounded-full bg-white/10 text-white backdrop-blur-xl transition-colors hover:bg-white/20"
);

// ─── Viewer ────────────────────────────────────────────────────────────────

export type ImagePreviewProps = {
  items: PreviewItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  index: number;
  onIndexChange: (index: number) => void;
};

/** Full-screen viewer: zoom, rotate, flip and pan, with prev / next and thumbnails for several images. */
export const ImagePreview = ({ items, open, onOpenChange, index, onIndexChange }: ImagePreviewProps) => {
  const [transform, setTransform] = useState<Transform>(INITIAL);
  const drag = useRef<DragStart | null>(null);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const multiple = items.length > 1;
  const current = items[index];

  // Every image starts untransformed: reset while rendering when the shown image changes.
  const viewKey = `${open}:${index}`;
  const [seenKey, setSeenKey] = useState(viewKey);
  if (seenKey !== viewKey) {
    setSeenKey(viewKey);
    setTransform(INITIAL);
  }

  /**
   * Keeps the image on the stage: along an axis where it is smaller than the
   * stage it is centred, where it is larger its edge may not come inside.
   */
  const anchor = useCallback((p: Transform): Transform => {
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img) return p;
    // offsetWidth/Height ignore CSS transforms: this is the size at scale 1.
    const sideways = Math.abs(p.rotate / 90) % 2 === 1;
    const width = (sideways ? img.offsetHeight : img.offsetWidth) * p.scale;
    const height = (sideways ? img.offsetWidth : img.offsetHeight) * p.scale;
    const maxX = Math.max(0, (width - stage.clientWidth) / 2);
    const maxY = Math.max(0, (height - stage.clientHeight) / 2);
    return { ...p, x: Math.min(maxX, Math.max(-maxX, p.x)), y: Math.min(maxY, Math.max(-maxY, p.y)) };
  }, []);

  /** Zoom around a fixed point, measured from the stage centre. */
  const zoomAt = (factor: number, point = { x: 0, y: 0 }) =>
    setTransform((p) => {
      const scale = clampScale(p.scale * factor);
      const ratio = scale / p.scale;
      return anchor({ ...p, scale, x: point.x - (point.x - p.x) * ratio, y: point.y - (point.y - p.y) * ratio });
    });

  const pointFromEvent = (e: { clientX: number; clientY: number }) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - (rect.left + rect.width / 2), y: e.clientY - (rect.top + rect.height / 2) };
  };

  const go = (delta: number) => {
    if (multiple) onIndexChange((index + delta + items.length) % items.length);
  };
  const zoom = (factor: number) => zoomAt(factor);
  const rotate = (deg: number) => setTransform((p) => anchor({ ...p, rotate: p.rotate + deg }));

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "+" || e.key === "=") zoom(ZOOM_STEP);
    else if (e.key === "-") zoom(1 / ZOOM_STEP);
    else return;
    e.preventDefault();
  };

  // Only on the <img>: scrolling over the empty stage does nothing.
  const onWheel = (e: ReactWheelEvent<HTMLImageElement>) =>
    zoomAt(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, pointFromEvent(e));

  const onPointerDown = (e: ReactPointerEvent<HTMLImageElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: transform.x, oy: transform.y };
    setDragging(true);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const start = drag.current;
    if (!start) return;
    setTransform((p) => ({ ...p, x: start.ox + e.clientX - start.x, y: start.oy + e.clientY - start.y }));
  };
  // Free drag while held; on release the image snaps back inside its anchor.
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
    setTransform(anchor);
  };

  const tools: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean }[] = [
    { icon: <FlipHorizontal2 />, label: "Flip horizontally", onClick: () => setTransform((p) => ({ ...p, flipX: !p.flipX })) },
    { icon: <FlipVertical2 />, label: "Flip vertically", onClick: () => setTransform((p) => ({ ...p, flipY: !p.flipY })) },
    { icon: <RotateCcw />, label: "Rotate left", onClick: () => rotate(-90) },
    { icon: <RotateCw />, label: "Rotate right", onClick: () => rotate(90) },
    { icon: <ZoomOut />, label: "Zoom out", onClick: () => zoom(1 / ZOOM_STEP), disabled: transform.scale <= MIN_SCALE },
    { icon: <ZoomIn />, label: "Zoom in", onClick: () => zoom(ZOOM_STEP), disabled: transform.scale >= MAX_SCALE },
    { icon: <Undo2 />, label: "Reset", onClick: () => setTransform(INITIAL) },
  ];

  const scaleX = transform.flipX ? -transform.scale : transform.scale;
  const scaleY = transform.flipY ? -transform.scale : transform.scale;
  const cssTransform = `translate3d(${transform.x}px, ${transform.y}px, 0) scale3d(${scaleX}, ${scaleY}, 1) rotate(${transform.rotate}deg)`;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-black/70 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          className="fixed inset-0 z-50 text-white outline-none select-none"
        >
          <DialogPrimitive.Title className="sr-only">{current?.alt || "Image preview"}</DialogPrimitive.Title>

          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent px-4 py-3">
            <span className="text-sm text-white/70 tabular-nums">{multiple && `${index + 1} / ${items.length}`}</span>
            <DialogPrimitive.Close aria-label="Close" className={toolButton}>
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <div
            ref={stageRef}
            className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden px-4 py-16"
            onClick={(e) => {
              if (e.target === e.currentTarget) onOpenChange(false);
            }}
          >
            {current && (
              <img
                ref={imgRef}
                key={current.src}
                src={current.src}
                alt={current.alt ?? ""}
                draggable={false}
                onWheel={onWheel}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onDoubleClick={(e) =>
                  transform.scale === 1 ? zoomAt(2, pointFromEvent(e)) : setTransform((p) => ({ ...p, scale: 1, x: 0, y: 0 }))
                }
                style={{ transform: cssTransform }}
                className={cn(
                  "max-h-full max-w-full rounded-lg object-contain",
                  "cursor-grab active:cursor-grabbing",
                  !dragging && "transition-transform duration-200 ease-out"
                )}
              />
            )}

            {multiple && (
              <>
                <button type="button" aria-label="Previous image" onClick={() => go(-1)} className={cn(navButton, "left-4")}>
                  <ChevronLeft className="size-6" />
                </button>
                <button type="button" aria-label="Next image" onClick={() => go(1)} className={cn(navButton, "right-4")}>
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>

          {/* Bottom controls sit over the stage; only the buttons take pointer events. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 bg-gradient-to-t from-black/50 to-transparent pt-6 pb-4">
            <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 backdrop-blur-xl">
              {tools.map((tool) => (
                <button
                  key={tool.label}
                  type="button"
                  title={tool.label}
                  aria-label={tool.label}
                  onClick={tool.onClick}
                  disabled={tool.disabled}
                  className={cn(toolButton, "[&_svg]:size-[18px]")}
                >
                  {tool.icon}
                </button>
              ))}
              <span className="ml-1 w-12 text-center text-xs text-white/70 tabular-nums">
                {Math.round(transform.scale * 100)}%
              </span>
            </div>

            {multiple && (
              <div className="pointer-events-auto flex max-w-full justify-center gap-2 overflow-x-auto px-4 py-2">
                {items.map((item, i) => (
                  <button
                    key={`${item.src}-${i}`}
                    type="button"
                    aria-label={`Show image ${i + 1}`}
                    aria-current={i === index}
                    onClick={() => onIndexChange(i)}
                    className={cn(
                      "size-14 shrink-0 cursor-pointer overflow-hidden rounded-lg opacity-50 ring-2 ring-transparent transition-all hover:opacity-90",
                      i === index && "opacity-100 ring-white"
                    )}
                  >
                    <img src={item.src} alt="" draggable={false} className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

// ─── Group ─────────────────────────────────────────────────────────────────

type GroupEntry = { id: string; el: HTMLElement | null; item: PreviewItem };
type GroupContextValue = { register: (entry: GroupEntry) => () => void; openAt: (id: string) => void };

const GroupContext = createContext<GroupContextValue | null>(null);

/** Every `PreviewImage` inside opens one shared viewer, ordered by position in the DOM. */
export const ImageGroup = ({ children }: { children: ReactNode }) => {
  const entries = useRef(new Map<string, GroupEntry>());
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  const value: GroupContextValue = {
    register: (entry) => {
      entries.current.set(entry.id, entry);
      return () => {
        entries.current.delete(entry.id);
      };
    },
    openAt: (id) => {
      const list = [...entries.current.values()].sort((a, b) =>
        a.el && b.el && a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
      );
      setItems(list.map((entry) => entry.item));
      setIndex(Math.max(0, list.findIndex((entry) => entry.id === id)));
      setOpen(true);
    },
  };

  return (
    <GroupContext.Provider value={value}>
      {children}
      <ImagePreview items={items} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} />
    </GroupContext.Provider>
  );
};

// ─── Trigger ───────────────────────────────────────────────────────────────

export type PreviewImageProps = PreviewItem & {
  /** The thumbnail shown on the page, usually a `next/image`. */
  children: ReactNode;
  className?: string;
};

/**
 * Makes its child open the viewer on click — alone, or with every other
 * `PreviewImage` in the nearest `ImageGroup`.
 */
export const PreviewImage = ({ src, alt, children, className }: PreviewImageProps) => {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const group = useContext(GroupContext);
  const [open, setOpen] = useState(false);
  const register = group?.register;

  useEffect(() => register?.({ id, el: ref.current, item: { src, alt } }), [register, id, src, alt]);

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={alt ? `Preview: ${alt}` : "Preview image"}
        onClick={() => (group ? group.openAt(id) : setOpen(true))}
        className={cn("group/preview relative block w-full cursor-zoom-in text-left", className)}
      >
        {children}
        <span
          aria-hidden
          className="pointer-events-none absolute top-3 right-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-md transition-opacity group-hover/preview:opacity-100 group-focus-visible/preview:opacity-100"
        >
          <Maximize2 className="size-4" />
        </span>
      </button>
      {!group && <ImagePreview items={[{ src, alt }]} open={open} onOpenChange={setOpen} index={0} onIndexChange={() => {}} />}
    </>
  );
};
