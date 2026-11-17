import * as THREE from "three";

import { collectionRows } from "./collection";
import { box, palette } from "./objects";
import type { FigureSpec } from "./type";

const shapes = {
  sphere: () => new THREE.SphereGeometry(1, 12, 8),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cone: () => new THREE.ConeGeometry(1, 1, 8),
  cylinder: () => new THREE.CylinderGeometry(1, 1, 1, 16),
};

type AddPart = (shape: keyof typeof shapes, color: string, at: number[], scale: number[], rotation?: number) => void;

const addHair = (add: AddPart, figure: FigureSpec, accessory: string) => {
  const { hair, hairstyle } = figure;
  if (accessory === "bald" || accessory === "heisenberg" || accessory === "antlers" || accessory === "cape") return;
  const spiky = hairstyle === "spiky" || ["spikes", "armor", "mask"].includes(accessory);
  const fringe = hairstyle === "bangs" || hairstyle === "side-part" || hairstyle === "bob";

  add("sphere", hair, [0, .292, -.014], [.066, .041, .052]);
  for (const side of [-1, 1]) {
    add("sphere", hair, [side * .051, hairstyle === "bob" ? .244 : .266, -.026], [.019, hairstyle === "bob" ? .057 : .032, .041]);
  }
  if (fringe) {
    add("sphere", hair, [-.023, .291, .033], [.036, .017, .023], .36);
    add("sphere", hair, [.029, .281, .039], [.016, hairstyle === "side-part" ? .036 : .019, .021], .38);
  }
  if (spiky) {
    const tall = accessory === "spikes" || accessory === "armor";
    const low = hairstyle === "spiky" && accessory === "swords";
    for (let index = -2; index <= 2; index++) {
      const height = low ? .031 : tall ? .083 : .055;
      const tip = tall ? (2 - Math.abs(index)) * .013 : 0;
      add("cone", hair, [index * .026, .323 + tip, -.012], [.026, height, .028], -index * .29);
    }
  }
  if (hairstyle === "bun" || accessory === "ponytail") add("sphere", hair, [0, .275, -.06], [.035, .042, .027]);
  if (hairstyle === "afro") add("sphere", hair, [0, .284, -.04], [.071, .058, .047]);
  if (accessory === "long-hair" || accessory === "akatsuki") add("sphere", hair, [0, .224, -.044], [.066, .092, .037]);
};

export const addFigureCabinet = (root: THREE.Group) => {
  const cabinet = new THREE.Group();
  cabinet.position.set(-.25, 0, -2.6);
  cabinet.userData.spot = "collection";
  root.add(cabinet);
  // The lighter backing separates dark hair and costumes from the cabinet.
  box(cabinet, [1.95, 3.03, .12], [0, 1.57, -.26], "#5d6870");
  for (const x of [-.99, .99]) box(cabinet, [.07, 3.1, .62], [x, 1.58, -.02], palette.side);
  const shelfPitch = .49;
  const shelfBase = .1;
  const shelfLight = new THREE.MeshBasicMaterial({ color: "#cddfe0", toneMapped: false });
  const strip = new THREE.BoxGeometry(1.84, .008, .018);
  for (let index = 0; index <= collectionRows.length; index++) {
    const level = shelfBase + index * shelfPitch;
    box(cabinet, [2.02, .045, .64], [0, level, -.02], palette.side);
    if (index === 0) continue;
    const light = new THREE.Mesh(strip, shelfLight);
    light.position.set(0, level - .027, .245);
    cabinet.add(light);
  }
  // Instance colors keep the draw count tied to the number of shapes, even with unique costumes.
  const batches: Record<keyof typeof shapes, { matrix: THREE.Matrix4; color: string }[]> = {
    sphere: [], box: [], cone: [], cylinder: [],
  };
  for (const [rowIndex, row] of collectionRows.entries()) {
    for (const [index, figure] of row.figures.entries()) {
      const x = (index - (row.figures.length - 1) / 2) * .185;
      const y = .135 + (collectionRows.length - 1 - rowIndex) * shelfPitch;
      const z = .12;
      const skin = figure.skin ?? "#ecc4a1";
      const accent = figure.accessory ?? "";
      const height = figure.height ?? 1;
      const build = figure.build ?? 1;
      const add: AddPart = (shape, color, at, scale, rotation = 0) => {
        const position = new THREE.Vector3(x + (at[0] - x) * build, y + (at[1] - y) * height, at[2]);
        const angle = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rotation));
        const size = new THREE.Vector3(scale[0] * build, scale[1] * height, scale[2]);
        batches[shape].push({ matrix: new THREE.Matrix4().compose(position, angle, size), color });
      };
      add("cylinder", palette.ink, [x, y + .008, z], [.074, .016, .074]);
      for (const side of [-1, 1]) {
        add("sphere", palette.ink, [x + side * .026, y + .028, z + .009], [.022, .013, .032]);
        add("sphere", figure.pants ?? palette.ink, [x + side * .026, y + .064, z], [.019, .044, .024]);
        add("sphere", skin, [x + side * .067, y + .115, z + .008], [.016, .019, .017]);
        add("sphere", figure.outfit, [x + side * .052, y + .155, z], [.019, .048, .023], side * .29);
      }
      add("sphere", figure.outfit, [x, y + .137, z], [.055, .066, .036]);
      add("cylinder", skin, [x, y + .195, z], [.022, .041, .022]);
      add("sphere", skin, [x, y + .25, z], [.061, .063, .053]);
      addHair((shape, color, at, scale, rotation) => add(shape, color, [x + at[0], y + at[1], z + at[2]], scale, rotation), figure, accent);
      for (const side of [-1, 1]) {
        add("sphere", "#f6eee0", [x + side * .024, y + .249, z + .048], [.013, .007, .005]);
        add("sphere", palette.ink, [x + side * .023, y + .249, z + .052], [.005, .007, .004]);
        add("box", figure.hair, [x + side * .024, y + .263, z + .05], [.022, .005, .004], side * .13);
      }
      add("sphere", skin, [x, y + .236, z + .053], [.009, .009, .009]);
      add("box", "#9c6056", [x, y + .219, z + .047], [.019, .004, .004]);
      if (["cloak", "blades", "cape"].includes(accent)) add("box", accent === "cape" ? palette.cream : "#536b4a", [x, y + .13, z - .038], [.125, .15, .02]);
      if (accent === "scarf") { add("box", "#b84648", [x, y + .19, z + .03], [.1, .025, .035]); add("box", "#b84648", [x + .04, y + .14, z + .04], [.025, .1, .014]); }
      if (["headband", "mask", "akatsuki"].includes(accent)) { add("box", palette.ink, [x, y + .275, z + .052], [.12, .024, .012]); add("box", "#bac6d2", [x, y + .275, z + .061], [.066, .02, .006]); }
      if (accent === "mask") add("box", "#384350", [x, y + .224, z + .055], [.094, .032, .014]);
      if (["glasses", "goggles", "heisenberg"].includes(accent)) for (const side of [-1, 1]) { add("box", palette.ink, [x + side * .026, y + .25, z + .061], [.04, .026, .006]); add("box", "#a6c5d1", [x + side * .026, y + .25, z + .066], [.027, .015, .003]); }
      if (["straw-hat", "cap", "fedora", "heisenberg", "top-hat", "antlers", "beanie"].includes(accent)) {
        const color = accent === "heisenberg" ? "#222832" : accent === "beanie" ? "#7f6556" : accent === "straw-hat" ? "#d6b16a" : accent === "antlers" ? "#e178a4" : accent === "cap" ? "#b3c8cf" : figure.outfit;
        add("cylinder", color, [x, y + .3, z], [.085, .012, .073]);
        add("cylinder", accent === "antlers" ? "#6ea2bb" : color, [x, y + (accent === "top-hat" ? .35 : .325), z], [.059, accent === "top-hat" ? .09 : .04, .052]);
        if (accent === "straw-hat") add("cylinder", "#b74c45", [x, y + .311, z], [.061, .014, .055]);
        if (accent === "antlers") { add("box", palette.cream, [x, y + .325, z + .057], [.035, .009, .008]); add("box", palette.cream, [x, y + .325, z + .057], [.009, .035, .008]); for (const side of [-1, 1]) add("box", "#ac8256", [x + side * .087, y + .335, z], [.018, .08, .018], side * -.45); }
      }
      if (["sword", "swords", "blades", "bat"].includes(accent)) {
        const count = accent === "swords" ? 3 : accent === "blades" ? 2 : 1;
        for (let i = 0; i < count; i++) add("box", accent === "bat" ? "#9f7852" : "#c7d6df", [x + .077 + i * .011, y + .14, z], [.009, .21, .013], -.2);
      }
      if (figure.name === "Luffy") { add("box", skin, [x, y + .145, z + .035], [.035, .085, .008]); add("box", "#e3bc58", [x, y + .081, z + .033], [.1, .02, .01]); }
      if (figure.name === "Nami") add("box", skin, [x, y + .106, z + .033], [.083, .04, .009]);
      if (figure.name === "Usopp") { add("cylinder", "#e4ddc9", [x, y + .304, z], [.083, .013, .075]); add("cylinder", "#e4ddc9", [x, y + .325, z], [.059, .035, .052]); }
      if (figure.name === "Walter White") { add("box", "#67523e", [x, y + .215, z + .056], [.043, .02, .006]); add("box", skin, [x, y + .222, z + .06], [.025, .011, .005]); }
      if (accent === "armor") {
        add("sphere", "#e8d9b1", [x, y + .153, z + .027], [.048, .041, .018]);
        add("box", "#bc9355", [x, y + .124, z + .045], [.074, .023, .006]);
        for (const side of [-1, 1]) add("sphere", "#f4ead3", [x + side * .047, y + .179, z + .008], [.026, .015, .027]);
      }
      if (accent === "suit") {
        add("box", "#f4e5ca", [x, y + .16, z + .035], [.029, .059, .008]);
        add("box", "#bea151", [x, y + .157, z + .041], [.009, .051, .006]);
      }
      if (accent === "cyborg") for (const side of [-1, 1]) add("sphere", "#ca544b", [x + side * .065, y + .17, z], [.037, .039, .037]);
      if (accent === "kimono") add("box", "#d7b66c", [x, y + .14, z + .033], [.016, .12, .008], -.4);
      if (accent === "akatsuki") {
        add("cylinder", figure.outfit, [x, y + .183, z], [.043, .047, .04]);
        for (const dx of [-.016, .003, .018]) add("sphere", "#be4755", [x + dx, y + .14, z + .034], [.014, dx === .003 ? .017 : .01, .009]);
      }
      if (accent === "gourd") add("sphere", "#b99966", [x + .065, y + .12, z - .035], [.046, .078, .04]);
      if (accent === "waffle") add("box", "#d7b66c", [x + .07, y + .14, z + .025], [.04, .04, .01]);
      if (accent === "walkie") add("box", palette.ink, [x + .07, y + .15, z + .025], [.025, .07, .02]);
      if (accent === "skateboard") add("box", "#8ba9bd", [x + .08, y + .12, z], [.035, .2, .012], .2);

      if (rowIndex === 0) {
        add("box", "#e7d8be", [x, y + .16, z + .035], [.023, .064, .008]);
        add("box", "#443631", [x, y + .108, z + .037], [.091, .013, .01]);
        for (const side of [-1, 1]) {
          add("box", "#493a34", [x + side * .022, y + .143, z + .038], [.009, .065, .007], side * .32);
          add("box", "#b1b7ae", [x + side * .049, y + .095, z - .018], [.02, .065, .029]);
        }
      }
      if (figure.name === "Naruto") {
        add("box", "#2d3038", [x, y + .181, z + .022], [.083, .025, .033]);
        for (const side of [-1, 1]) for (const line of [0, 1, 2]) {
          add("box", "#72514e", [x + side * .036, y + .239 - line * .008, z + .048], [.014, .0025, .003], side * .24);
        }
      }
      if (figure.name === "Sasuke") add("sphere", "#8670a2", [x, y + .115, z], [.061, .016, .042]);
      if (figure.name === "Sanji") add("sphere", figure.hair, [x + .031, y + .275, z + .05], [.018, .033, .013], -.3);
      if (figure.name === "Usopp") add("sphere", skin, [x, y + .236, z + .065], [.009, .009, .023]);
      if (figure.name === "Brook") {
        for (const side of [-1, 1]) add("sphere", palette.ink, [x + side * .024, y + .25, z + .05], [.013, .014, .008]);
        add("box", "#df823a", [x, y + .18, z + .033], [.071, .016, .01]);
      }
      if (accent === "spikes" && (figure.name === "Goku" || figure.name === "Goten")) {
        add("box", "#324e83", [x, y + .109, z + .033], [.091, .013, .014]);
        add("sphere", "#324e83", [x, y + .179, z + .025], [.034, .017, .017]);
      }
      if (accent === "cape") {
        add("sphere", "#e8e8da", [x, y + .291, z], [.066, .032, .055]);
        for (const side of [-1, 1]) add("sphere", "#e8e8da", [x + side * .051, y + .177, z - .014], [.031, .014, .04]);
      }
    }
  }
  const vinyl = new THREE.MeshStandardMaterial({ roughness: .59, emissive: "#211d18" });
  const tint = new THREE.Color();
  for (const shape of ["sphere", "box", "cone", "cylinder"] as const) {
    const parts = batches[shape];
    const mesh = new THREE.InstancedMesh(shapes[shape](), vinyl, parts.length);
    parts.forEach(({ matrix, color }, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, tint.set(color));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cabinet.add(mesh);
  }
  // The door is subtle enough to keep the actual 3D figures visible.
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.9, .015), new THREE.MeshPhysicalMaterial({ color: palette.teal, transparent: true, opacity: .045, roughness: .08, depthWrite: false }));
  glass.position.set(0, 1.58, .31); cabinet.add(glass);
  box(cabinet, [.018, .19, .035], [.94, 1.58, .34], palette.cream, .004);
  for (const y of [.6, 2.56]) box(cabinet, [.035, .09, .027], [-.95, y, .323], palette.cream, .004);
};
