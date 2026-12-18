"use client";

import { useEffect, useId, useRef } from "react";
import { createDisplacementMap, supportsRefraction } from "./refraction";

export const useHeroLiquid = (motion: boolean) => {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const layerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);
  const filterRef = useRef<SVGFilterElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const wakeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const hero = layer?.closest<HTMLElement>("[data-panda-hero]");
    const surface = layer?.parentElement;
    const lens = lensRef.current;
    const wake = wakeRef.current;
    if (!layer || !hero || !surface || !lens || !wake) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let previous = 0;
    let visible = false;
    let placed = false;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let wakeX = 0;
    let wakeY = 0;
    let mapSize = 0;
    let clientX = 0;
    let clientY = 0;
    let pointerDirty = false;
    let size = 200;
    let bounds = surface.getBoundingClientRect();
    let boundsDirty = false;

    const setStyle = (element: HTMLElement, property: string, value: string) => {
      if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
    };
    const clearRefraction = () => {
      lens.style.removeProperty("backdrop-filter");
      lens.style.removeProperty("-webkit-backdrop-filter");
    };
    const allowed = () => motion && !reducedMotion.matches && finePointer.matches && visible && !document.hidden;
    const tick = (now: number) => {
      frame = 0;
      if (!allowed()) return;
      const dt = Math.max(0, Math.min((now - previous) / 1000, 0.1));
      previous = now;
      if (pointerDirty) {
        if (boundsDirty) { bounds = surface.getBoundingClientRect(); boundsDirty = false; }
        targetX = clientX - bounds.left;
        targetY = clientY - bounds.top;
        pointerDirty = false;
        if (!placed) {
          x = wakeX = targetX;
          y = wakeY = targetY;
          placed = true;
        }
      }
      const ease = 1 - Math.exp(-dt * 24);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      wakeX += (x - wakeX) * (1 - Math.exp(-dt * 5));
      wakeY += (y - wakeY) * (1 - Math.exp(-dt * 5));
      const speed = Math.min(Math.hypot(targetX - x, targetY - y) / 220, 1);
      setStyle(lens, "transform", `translate3d(${(x - size / 2).toFixed(2)}px,${(y - size / 2).toFixed(2)}px,0) scale(${(1 + speed * 0.24).toFixed(3)},${(1 - speed * 0.13).toFixed(3)})`);
      setStyle(wake, "transform", `translate3d(${(wakeX - size * 0.65).toFixed(2)}px,${(wakeY - size / 2).toFixed(2)}px,0)`);
      setStyle(lens, "opacity", "1");
      setStyle(wake, "opacity", "1");
      if (Math.hypot(targetX - x, targetY - y, x - wakeX, y - wakeY) > 0.1) frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame && allowed()) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const leave = () => {
      placed = false;
      layer.dataset.active = "false";
      clearRefraction();
      lens.style.opacity = "0";
      wake.style.opacity = "0";
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const move = (event: PointerEvent) => {
      if (!allowed() || event.pointerType === "touch") return;
      clientX = event.clientX;
      clientY = event.clientY;
      pointerDirty = true;
      if (layer.dataset.active !== "true") {
        layer.dataset.active = "true";
        if (layer.dataset.refraction === "true" && filterRef.current?.id) {
          const filter = `url("#${filterRef.current.id}") brightness(1.02)`;
          lens.style.setProperty("backdrop-filter", filter);
          lens.style.setProperty("-webkit-backdrop-filter", filter);
        }
      }
      start();
    };
    const reset = () => {
      if (allowed()) return;
      cancelAnimationFrame(frame);
      frame = 0;
      placed = false;
      pointerDirty = false;
      layer.dataset.active = "false";
      clearRefraction();
      lens.style.opacity = "0";
      wake.style.opacity = "0";
    };
    const resize = () => {
      size = Math.round(Math.min(200, surface.clientWidth * 0.58));
      boundsDirty = true;
      layer.style.setProperty("--hero-liquid-size", `${size}px`);
      for (const node of [mapRef.current, filterRef.current]) {
        node?.setAttribute("width", String(size));
        node?.setAttribute("height", String(size));
      }
      if (size !== mapSize && motion && finePointer.matches && !reducedMotion.matches && supportsRefraction()) {
        const map = createDisplacementMap({ width: size, height: size, radius: size / 2, bevel: size * 0.18, magnify: 0.25, rimStrength: 0.065 });
        mapRef.current?.setAttribute("href", map);
        layer.dataset.refraction = String(Boolean(map));
        mapSize = size;
      }
      if (!supportsRefraction()) {
        layer.dataset.refraction = "false";
        clearRefraction();
      }
      reset();
    };
    const scroll = () => { boundsDirty = true; leave(); };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      reset();
    });
    observer.observe(hero);
    const sizes = new ResizeObserver(resize);
    sizes.observe(surface);
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("visibilitychange", reset);
    reducedMotion.addEventListener("change", resize);
    finePointer.addEventListener("change", resize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes.disconnect();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", reset);
      reducedMotion.removeEventListener("change", resize);
      finePointer.removeEventListener("change", resize);
    };
  }, [motion]);

  return { layerRef, mapRef, filterRef, lensRef, wakeRef, filterId: `${uid}-home-liquid` };
};
