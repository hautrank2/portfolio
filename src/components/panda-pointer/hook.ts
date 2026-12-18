"use client";

import { useEffect, useRef } from "react";
import { createPawRig } from "./rig";
import type { PandaExpression, PandaPointerRefs, PawRig } from "./type";

export const usePandaPointer = (motion: boolean): PandaPointerRefs => {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!image || !canvas || !wrapper) return;

    const hero = wrapper.closest<HTMLElement>("[data-panda-hero]");
    const stage = wrapper.closest<HTMLElement>("[data-panda-stage]");
    const visual = wrapper.closest<HTMLElement>("[data-panda-visual]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let rig: PawRig | null = null;
    let frame = 0;
    let visible = false;
    let lost = false;
    let previous = 0;
    let time = 0;
    let nextBlink = 1.8 + Math.random() * 2;
    let blinkStarted = -1;
    let hoverTarget = 0;
    let pointerX = 0.5;
    let pointerY = 0.4;
    let lensX = 50;
    let lensY = 40;
    let targetX = 0;
    let targetY = 0;
    let gazeX = 0;
    let gazeY = 0;
    let pendingPointer: PointerEvent | null = null;
    const expression: PandaExpression = {
      gazeX: 0, gazeY: 0, tilt: 0, yaw: 0, pitch: 0, blink: 0,
      hover: 0, pointerX, pointerY, time: 0,
    };

    const setStyle = (element: HTMLElement | null, property: string, value: string) => {
      if (element && element.style.getPropertyValue(property) !== value) {
        element.style.setProperty(property, value);
      }
    };
    const playing = () => motion && !reducedMotion.matches && visible && !document.hidden && !lost && Boolean(rig);
    const setPandaHover = (active: boolean) => {
      hoverTarget = active ? 1 : 0;
      if (active) visual?.setAttribute("data-liquid-hover", "true");
      else visual?.removeAttribute("data-liquid-hover");
    };
    const releasePointer = () => {
      targetX = 0;
      targetY = 0;
      pendingPointer = null;
      hero?.removeAttribute("data-liquid-hover");
      setPandaHover(false);
    };
    const followPointer = (event: PointerEvent) => {
      if (!playing() || !finePointer.matches || event.pointerType === "touch") return;
      pendingPointer = event;
    };
    const updatePointer = () => {
      const event = pendingPointer;
      pendingPointer = null;
      if (!event) return;
      const bounds = wrapper.getBoundingClientRect();
      const scale = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
      if (!Number.isFinite(scale) || scale <= 0) return;
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      const x = (event.clientX - bounds.left - (bounds.width - width) / 2) / width;
      const y = (event.clientY - bounds.top - (bounds.height - height) / 2) / height;
      targetX = Math.tanh((x - 0.53) * 4);
      targetY = Math.tanh((y - 0.40) * 4);
      pointerX = Math.max(0, Math.min(1, x));
      pointerY = Math.max(0, Math.min(1, y));
      lensX = Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100));
      lensY = Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100));
      setPandaHover(visual?.contains(event.target as Node) ?? false);
      if (hero && hero.dataset.liquidHover !== "true") hero.dataset.liquidHover = "true";
    };
    const tick = (now: number) => {
      if (!playing()) return;
      if (now - previous >= 1000 / 24) {
        const dt = Math.min((now - previous) / 1000, 0.08);
        time += dt;
        previous = now;
        updatePointer();
        const ease = 1 - Math.exp(-dt * 9);
        const eyeEase = 1 - Math.exp(-dt * 18);
        gazeX += (targetX - gazeX) * eyeEase;
        gazeY += (targetY - gazeY) * eyeEase;
        expression.gazeX = gazeX;
        expression.gazeY = gazeY;
        const faceEase = 1 - Math.exp(-dt * 6);
        expression.yaw += (targetX * 0.20 - expression.yaw) * faceEase;
        expression.pitch += (targetY * 0.13 - expression.pitch) * faceEase;
        expression.tilt += (targetX * 0.026 - expression.tilt) * faceEase;
        expression.hover += (hoverTarget - expression.hover) * ease;
        expression.pointerX += (pointerX - expression.pointerX) * ease;
        expression.pointerY += (pointerY - expression.pointerY) * ease;
        expression.time = time;

        if (time >= nextBlink && blinkStarted < 0) blinkStarted = time;
        const blinkTime = time - blinkStarted;
        expression.blink = blinkStarted < 0 ? 0 : blinkTime < 0.075
          ? Math.sin(blinkTime / 0.075 * Math.PI / 2)
          : blinkTime < 0.11 ? 1 : Math.max(0, Math.cos((blinkTime - 0.11) / 0.15 * Math.PI / 2));
        if (blinkStarted >= 0 && blinkTime >= 0.26) {
          blinkStarted = -1;
          expression.blink = 0;
          nextBlink = time + (Math.random() < 0.16 ? 0.3 : 2.8 + Math.random() * 3.6);
        }
        setStyle(visual, "--panda-hover", expression.hover.toFixed(2));
        setStyle(visual, "--panda-lens-x", `${lensX.toFixed(1)}%`);
        setStyle(visual, "--panda-lens-y", `${lensY.toFixed(1)}%`);
        canvas.dataset.eyes = expression.blink > 0.85 ? "closed" : "open";
        rig?.draw(0, 0, expression);
      }
      frame = requestAnimationFrame(tick);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      if (!playing()) {
        releasePointer();
        gazeX = 0;
        gazeY = 0;
        setStyle(stage, "--liquid-dx", "0px");
        setStyle(stage, "--liquid-dy", "0px");
        Object.assign(expression, { gazeX: 0, gazeY: 0, tilt: 0, yaw: 0, pitch: 0, blink: 0, hover: 0 });
        visual?.style.setProperty("--panda-hover", "0");
      }
      if (hero) hero.dataset.sceneActive = String(playing());
      if (!lost) rig?.draw(0, 0, expression);
      canvas.dataset.motion = playing() ? "tracking" : "still";
      if (playing()) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const resize = () => { rig?.resize(); restart(); };
    const load = () => {
      if (rig || !image.naturalWidth) return;
      rig = createPawRig(canvas, image);
      if (!rig) return;
      resize();
      wrapper.dataset.rigReady = "true";
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      restart();
    });
    observer.observe(wrapper);
    const sizes = new ResizeObserver(resize);
    sizes.observe(wrapper);
    const contextLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      restart();
      delete wrapper.dataset.rigReady;
    };
    canvas.addEventListener("webglcontextlost", contextLost);
    hero?.addEventListener("pointermove", followPointer, { passive: true });
    hero?.addEventListener("pointerleave", releasePointer);
    window.addEventListener("blur", releasePointer);
    finePointer.addEventListener("change", releasePointer);
    reducedMotion.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    image.addEventListener("load", load);
    if (image.complete) load();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes.disconnect();
      image.removeEventListener("load", load);
      canvas.removeEventListener("webglcontextlost", contextLost);
      hero?.removeEventListener("pointermove", followPointer);
      hero?.removeEventListener("pointerleave", releasePointer);
      window.removeEventListener("blur", releasePointer);
      finePointer.removeEventListener("change", releasePointer);
      reducedMotion.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
      rig?.dispose();
      delete wrapper.dataset.rigReady;
      hero?.removeAttribute("data-scene-active");
      ["--panda-hover", "--panda-lens-x", "--panda-lens-y"].forEach((property) => visual?.style.removeProperty(property));
      releasePointer();
      ["--liquid-dx", "--liquid-dy"].forEach((property) => stage?.style.removeProperty(property));
    };
  }, [motion]);

  return { imageRef, canvasRef, wrapperRef };
};
