"use client";

import {
  Camera,
  Download,
  Eye,
  Glasses,
  Grid3X3,
  Images,
  Layers,
  Pause,
  RotateCw,
  Shirt,
  Sparkles,
} from "lucide-react";
import Image from "next/image";

import { ThemeToggle } from "~/components/layouts/theme-toggle";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { cn } from "~/lib/utils";

import { useAvatarStudio } from "./hook";
import type {
  AvatarCameraPreset,
  AvatarMotionMode,
  AvatarOutfit,
  AvatarShadingMode,
  AvatarStudioProps,
  ReferencePhoto,
} from "./type";

const CAMERA_OPTIONS: { id: AvatarCameraPreset; label: string }[] = [
  { id: "full", label: "Toàn thân" },
  { id: "face", label: "Cận mặt" },
  { id: "three-quarter", label: "Góc 3/4" },
  { id: "profile", label: "Nghiêng 90°" },
  { id: "back-head", label: "Sau đầu" },
  { id: "bust", label: "Bán thân" },
];

const OUTFIT_OPTIONS: { id: AvatarOutfit; label: string; sub: string }[] = [
  { id: "smart", label: "Smart Blazer", sub: "Blazer tối · Áo trắng · Sneaker" },
  { id: "studio", label: "Studio", sub: "Áo thun đen · Quần tây slim" },
  { id: "dalat", label: "Đà Lạt", sub: "Beanie · Jacket da lộn · Túi chéo" },
];

const SHADING_OPTIONS: { id: AvatarShadingMode; label: string }[] = [
  { id: "pbr", label: "Pixar PBR" },
  { id: "clay", label: "Đất sét" },
  { id: "wireframe", label: "Lưới mesh" },
];

const MOTION_OPTIONS: { id: AvatarMotionMode; label: string }[] = [
  { id: "alive", label: "Sống động" },
  { id: "turntable", label: "Xoay 360°" },
  { id: "still", label: "Đứng yên" },
];

const REFERENCE_PHOTOS: ReferencePhoto[] = [
  {
    src: "/img/root-test/hau-hero-v4.png",
    label: "Chính diện & tóc 7/3",
    angle: "Front Studio",
    preset: "face",
  },
  {
    src: "/img/avt.jpg",
    label: "Khuôn mặt & kính",
    angle: "Portrait",
    preset: "face",
  },
  {
    src: "/images/travel/da-lat/img-2452.webp",
    label: "Góc nghiêng 90°",
    angle: "Side Profile",
    preset: "profile",
  },
  {
    src: "/images/travel/da-lat/img-1283.webp",
    label: "Góc 3/4 & beanie",
    angle: "3/4 View",
    preset: "three-quarter",
  },
  {
    src: "/images/travel/da-lat/img-8587.webp",
    label: "Toàn thân Đà Lạt",
    angle: "Full Body",
    preset: "full",
  },
];

export const AvatarStudio = (props: AvatarStudioProps) => {
  const {
    stageRef,
    status,
    outfit,
    cameraPreset,
    shading,
    motion,
    showGlasses,
    showRefs,
    setOutfit,
    setCameraPreset,
    setShading,
    setMotion,
    toggleGlasses,
    toggleRefs,
  } = useAvatarStudio(props);

  const ready = status === "ready";

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground lg:flex-row">
      {/* Main Interactive 3D Stage */}
      <section
        aria-label="Không gian xem mô hình 3D"
        className="relative flex min-h-[64svh] flex-1 flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_42%,color-mix(in_oklch,var(--color-amber-500)_11%,var(--background)),var(--background)_72%)] lg:min-h-dvh"
      >
        {/* Minimal floating top bar (no navigation links — strictly hidden standalone studio) */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 p-4 sm:p-6">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/80 px-3.5 py-2 backdrop-blur-md">
            <span className="inline-block size-2 rounded-full bg-amber-400" aria-hidden="true" />
            <div className="leading-tight">
              <h1 className="text-sm font-semibold tracking-tight">Hậu Trần · Stylized 3D Avatar</h1>
              <p className="text-[11px] text-muted-foreground">
                Pixar 5.4-head · Sculpted Head + 3 Outfits GLB
              </p>
            </div>
            <Badge variant="secondary" className="ml-1 hidden text-[10px] sm:inline-flex">
              Unlisted
            </Badge>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="bg-card/80 backdrop-blur-md"
            >
              <a href={props.modelUrl} download="hau-avatar-v1.glb">
                <Download className="size-3.5" />
                <span className="hidden sm:inline">Tải GLB</span>
              </a>
            </Button>
            <ThemeToggle className="bg-card/80 backdrop-blur-md" />
          </div>
        </header>

        {/* Three.js Canvas Mount */}
        <div
          ref={stageRef}
          className="h-full min-h-[64svh] w-full flex-1 cursor-grab touch-none active:cursor-grabbing lg:min-h-dvh"
        />

        {/* Loading / Error State */}
        {status !== "ready" && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/40 backdrop-blur-xs"
          >
            {status === "loading" ? (
              <>
                <Spinner className="size-6 text-primary" />
                <p className="text-sm text-muted-foreground">Đang dựng mô hình 3D…</p>
              </>
            ) : (
              <p className="rounded-lg border border-destructive/40 bg-card px-4 py-2 text-sm text-destructive">
                Không tải được file GLB.
              </p>
            )}
          </div>
        )}

        {/* Floating Bottom Camera Presets */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 p-4 sm:p-5">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border/70 bg-card/85 p-1.5 shadow-sm backdrop-blur-md">
            <span className="hidden items-center gap-1 px-2 text-xs text-muted-foreground sm:inline-flex">
              <Camera className="size-3.5" />
              Góc nhìn
            </span>
            {CAMERA_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                variant={cameraPreset === opt.id ? "default" : "ghost"}
                size="sm"
                className="h-7 rounded-xl px-2.5 text-xs"
                onClick={() => setCameraPreset(opt.id)}
                disabled={!ready}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Kéo để xoay 360° · Cuộn để phóng to · Chuột phải để dịch góc
          </p>
        </div>
      </section>

      {/* Studio Inspector Sidebar */}
      <aside
        aria-label="Bảng điều khiển mô hình"
        className="flex w-full shrink-0 flex-col gap-5 border-t border-border/70 bg-card/65 p-5 backdrop-blur-md lg:w-84 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-6"
      >
        <div>
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Cấu hình nhân vật
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Tỉ lệ Pixar 5.4 đầu dựa trên đường nét khuôn mặt, tóc rẽ ngôi 7/3 và kính gọng mảnh của Hậu.
          </p>
        </div>

        {/* Outfit Selector (3 stylized looks) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Shirt className="size-3.5 text-muted-foreground" />
            Trang phục &amp; tóc
          </div>
          <div className="flex flex-col gap-2">
            {OUTFIT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!ready}
                onClick={() => setOutfit(opt.id)}
                className={cn(
                  "flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-50",
                  outfit === opt.id
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border/70 bg-background/50 text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                )}
              >
                <span className="text-xs font-semibold text-foreground">{opt.label}</span>
                <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {opt.sub}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Glasses Toggle */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Glasses className="size-3.5 text-muted-foreground" />
            Phụ kiện khuôn mặt
          </div>
          <Button
            type="button"
            variant={showGlasses ? "secondary" : "outline"}
            size="sm"
            aria-pressed={showGlasses}
            disabled={!ready}
            onClick={toggleGlasses}
            className="w-full justify-between"
          >
            <span>Kính gọng kim loại 3D</span>
            <Badge variant={showGlasses ? "default" : "outline"} className="text-[10px]">
              {showGlasses ? "Đang đeo" : "Đã tháo"}
            </Badge>
          </Button>
        </div>

        {/* Shading Mode */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Layers className="size-3.5 text-muted-foreground" />
            Chế độ hiển thị
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SHADING_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant={shading === opt.id ? "default" : "outline"}
                size="sm"
                className="h-8 px-2 text-xs"
                disabled={!ready}
                onClick={() => setShading(opt.id)}
              >
                {opt.id === "pbr" && <Eye className="size-3" />}
                {opt.id === "clay" && <Sparkles className="size-3" />}
                {opt.id === "wireframe" && <Grid3X3 className="size-3" />}
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Motion Mode */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <RotateCw className="size-3.5 text-muted-foreground" />
            Chuyển động
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MOTION_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant={motion === opt.id ? "secondary" : "outline"}
                size="sm"
                className="h-8 px-2 text-xs"
                disabled={!ready}
                onClick={() => setMotion(opt.id)}
              >
                {opt.id === "still" && <Pause className="size-3" />}
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Collapsible Reference Photos Strip from Repo */}
        <div className="space-y-2.5 border-t border-border/60 pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleRefs}
            aria-expanded={showRefs}
            className="w-full justify-between px-1 text-xs font-medium"
          >
            <span className="flex items-center gap-1.5">
              <Images className="size-3.5 text-muted-foreground" />
              Ảnh gốc tham chiếu ({REFERENCE_PHOTOS.length})
            </span>
            <span className="text-[11px] text-muted-foreground">{showRefs ? "Ẩn" : "Xem"}</span>
          </Button>

          {showRefs && (
            <div className="grid grid-cols-2 gap-2">
              {REFERENCE_PHOTOS.map((ref) => (
                <button
                  key={ref.src}
                  type="button"
                  onClick={() => setCameraPreset(ref.preset)}
                  className="group overflow-hidden rounded-lg border border-border/70 bg-background/70 text-left transition-colors hover:border-primary/60"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted/40">
                    <Image
                      src={ref.src}
                      alt={ref.label}
                      fill
                      sizes="140px"
                      className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-1.5">
                    <p className="truncate text-[11px] font-medium text-foreground">{ref.label}</p>
                    <p className="text-[10px] text-muted-foreground">{ref.angle}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
