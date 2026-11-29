import * as THREE from "three";

import { makeCanvas, puff } from "./textures";
import type { BookFonts, BookPalette } from "./type";

/*
 * What else is on the desk: a coffee cup that still steams, a fountain pen and
 * a sticky note. Kept to the edges so they frame the book rather than compete.
 */

const lathe = (points: [number, number][], material: THREE.Material) => {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 48), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

const cup = (palette: BookPalette) => {
  const group = new THREE.Group();
  const glaze = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.28, metalness: 0 });
  const porcelain = new THREE.MeshStandardMaterial({ color: palette.paper, roughness: 0.32 });
  group.add(lathe([[0.001, 0], [0.21, 0], [0.24, 0.016], [0.245, 0.026], [0.225, 0.024], [0.19, 0.012], [0.001, 0.012]], porcelain));
  const body = lathe([[0.001, 0.012], [0.09, 0.012], [0.11, 0.024], [0.122, 0.07], [0.13, 0.215], [0.133, 0.245], [0.124, 0.245], [0.121, 0.22], [0.113, 0.07], [0.098, 0.045], [0.001, 0.045]], glaze);
  group.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 12, 28, Math.PI * 1.15), glaze);
  handle.rotation.z = -Math.PI * 0.57;
  handle.position.set(0.128, 0.14, 0);
  handle.castShadow = true;
  group.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.119, 40), new THREE.MeshStandardMaterial({ color: "rgb(52, 30, 18)", roughness: 0.12 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.205;
  group.add(coffee);
  // A ring of crema.
  const crema = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.119, 40), new THREE.MeshStandardMaterial({ color: "rgb(150, 98, 58)", roughness: 0.4 }));
  crema.rotation.x = -Math.PI / 2;
  crema.position.y = 0.2055;
  group.add(crema);
  return group;
};

const pen = (palette: BookPalette) => {
  const group = new THREE.Group();
  const lacquer = new THREE.MeshStandardMaterial({ color: palette.leatherDark, roughness: 0.18, metalness: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: palette.gold, roughness: 0.25, metalness: 1 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.0155, 0.013, 0.3, 24), lacquer, -0.06);
  add(new THREE.CylinderGeometry(0.0175, 0.0175, 0.19, 24), lacquer, 0.18);
  add(new THREE.CylinderGeometry(0.0182, 0.0182, 0.014, 24), gold, 0.09);
  add(new THREE.SphereGeometry(0.0175, 20, 10), lacquer, 0.275);
  add(new THREE.CylinderGeometry(0.009, 0.012, 0.03, 20), lacquer, -0.225);
  add(new THREE.ConeGeometry(0.0085, 0.05, 20), gold, -0.264).rotation.z = Math.PI / 2;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.004, 0.007), gold);
  clip.position.set(0.19, 0.019, 0);
  clip.castShadow = true;
  group.add(clip);
  group.position.y = 0.0175;
  return group;
};

const note = (palette: BookPalette, fonts: BookFonts, color: string) => {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  const glue = ctx.createLinearGradient(0, 0, 0, 60);
  glue.addColorStop(0, "rgba(0, 0, 0, 0.08)");
  glue.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glue;
  ctx.fillRect(0, 0, 256, 60);
  ctx.fillStyle = palette.ink;
  ctx.font = `40px ${fonts.hand}`;
  ctx.textAlign = "center";
  ctx.fillText("thanks for", 128, 112);
  ctx.fillText("reading!", 128, 156);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(70, 186); ctx.quadraticCurveTo(128, 204, 186, 182);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.002, 0.34), [
    new THREE.MeshStandardMaterial({ color }),
    new THREE.MeshStandardMaterial({ color }),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color }),
    new THREE.MeshStandardMaterial({ color }),
    new THREE.MeshStandardMaterial({ color }),
  ]);
  mesh.position.y = 0.0012;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

export const createDeskProps = (palette: BookPalette, fonts: BookFonts) => {
  const group = new THREE.Group();
  const coffee = cup(palette);
  coffee.position.set(1.66, 0, -0.5);
  coffee.rotation.y = -0.6;
  group.add(coffee);
  const fountain = pen(palette);
  fountain.position.set(-1.55, fountain.position.y, 0.35);
  fountain.rotation.y = 0.55;
  group.add(fountain);
  const sticky = note(palette, fonts, palette.note);
  sticky.position.set(1.6, sticky.position.y, 0.42);
  sticky.rotation.y = -0.2;
  group.add(sticky);

  const steamTexture = new THREE.CanvasTexture(puff());
  const steam = Array.from({ length: 7 }, (_, index) => {
    const material = new THREE.SpriteMaterial({ map: steamTexture, transparent: true, depthWrite: false, opacity: 0 });
    const sprite = new THREE.Sprite(material);
    sprite.userData.phase = index / 7;
    group.add(sprite);
    return sprite;
  });
  let strength = 0.16;

  return {
    group,
    setSteam: (value: number) => { strength = value; },
    update: (time: number, reduced: boolean) => {
      for (const sprite of steam) {
        const phase: number = sprite.userData.phase;
        const life = reduced ? phase : (time * 0.00011 + phase) % 1;
        const rise = life * 0.5;
        sprite.position.set(1.66 + Math.sin(life * 6 + phase * 9) * 0.03 * life, 0.24 + rise, -0.5 + Math.cos(life * 5 + phase * 4) * 0.02);
        const size = 0.06 + life * 0.2;
        sprite.scale.set(size, size, size);
        sprite.material.opacity = strength * Math.sin(Math.PI * life) ** 1.5;
      }
    },
  };
};
