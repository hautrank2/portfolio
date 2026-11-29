import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { box, canvasTexture, cylinder, palette } from "./objects";
import { pottedPlant } from "./plants";

const shadowed = <T extends THREE.Mesh>(mesh: T) => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

const metal = (mesh: THREE.Mesh) => {
  if (mesh.material instanceof THREE.MeshStandardMaterial) { mesh.material.metalness = .55; mesh.material.roughness = .42; }
  return mesh;
};

/** A sphere pushed toward a rounded box: the shape of a stuffed pillow or cushion. */
const cushionGeometry = () => {
  const geometry = new THREE.SphereGeometry(1, 28, 18);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i); const z = position.getZ(i);
    position.setX(i, Math.sign(x) * Math.abs(x) ** .55);
    position.setZ(i, Math.sign(z) * Math.abs(z) ** .55);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * A duvet laid over a mattress: flat with soft wrinkles on top, then folding
 * straight down over both sides and the foot end. Origin is the centre of the
 * covered area at mattress height; the head end is at -z.
 */
const duvetGeometry = (width: number, length: number, drop: number) => {
  const half = width / 2;
  const geometry = new THREE.PlaneGeometry(width + drop * 2, length + drop, 64, 60);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, drop / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i); let z = position.getZ(i);
    const side = Math.abs(x) - half;
    const foot = z - length / 2;
    const hang = Math.max(side, foot, 0);
    let y = -hang;
    // Past an edge the cloth hangs straight down, rippling a little as it falls.
    if (side > 0) x = Math.sign(x) * (half + .035 + .022 * Math.sin(z * 13) * Math.min(1, side / drop));
    if (foot > 0) z = length / 2 + .035 + .022 * Math.sin(x * 13) * Math.min(1, foot / drop);
    if (hang === 0) {
      const across = x / half;
      y += .03 * (1 - across * across) + Math.sin(x * 6 + z * 2.5) * .012 + Math.sin(z * 9 - x * 3) * .007;
    }
    position.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** Quilting stitched in a diamond grid; the material colour tints it. */
const quiltTexture = () => {
  const quilt = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#cfd6da"; ctx.lineWidth = 3;
    for (let i = -256; i < 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 256, 0); ctx.lineTo(i, 256); ctx.stroke();
    }
  });
  quilt.texture.wrapS = quilt.texture.wrapT = THREE.RepeatWrapping;
  quilt.texture.repeat.set(5, 5);
  return quilt.texture;
};

const stripeTexture = () => canvasTexture(256, 64, ctx => {
  ctx.fillStyle = palette.cream; ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = palette.side;
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 14, 64);
  ctx.fillStyle = palette.teal;
  for (let x = 20; x < 256; x += 64) ctx.fillRect(x, 0, 4, 64);
}).texture;

/** The bed, in room coordinates: a slatted wooden frame, a made-up mattress, pillows and a throw. */
export const addBed = (bed: THREE.Group) => {
  const cx = 2.6;
  // Frame: side and foot rails on posts, a slatted platform under the mattress.
  for (const side of [-1, 1]) box(bed, [.07, .2, 2.95], [cx + side * 1.02, .3, -1.18], palette.wood, .02);
  box(bed, [2.1, .2, .07], [cx, .3, .3], palette.wood, .02);
  for (const side of [-1, 1]) box(bed, [.1, .46, .1], [cx + side * 1.06, .23, .3], palette.darkWood, .02);
  box(bed, [1.95, .04, 2.85], [cx, .38, -1.18], palette.darkWood, .01);

  // Headboard: two posts, a cap and nine slats.
  for (const side of [-1, 1]) box(bed, [.1, 1.25, .14], [cx + side * 1.06, .625, -2.66], palette.darkWood, .03);
  box(bed, [2.26, .07, .17], [cx, 1.27, -2.66], palette.darkWood, .025);
  box(bed, [2.02, .3, .08], [cx, .5, -2.66], palette.darkWood, .02);
  for (let i = 0; i < 9; i++) box(bed, [.12, .55, .05], [cx - .88 + i * .22, .95, -2.66], palette.wood, .015);

  // Mattress under a fitted sheet.
  box(bed, [1.96, .24, 2.78], [cx, .5, -1.17], palette.cream, .08);

  const duvet = shadowed(new THREE.Mesh(duvetGeometry(1.96, 1.97, .22), new THREE.MeshStandardMaterial({ color: palette.teal, map: quiltTexture(), roughness: .95, side: THREE.DoubleSide })));
  duvet.position.set(cx, .632, -.765);
  bed.add(duvet);
  // The top of the duvet is turned back, showing its lighter underside.
  const fold = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(.045, 1.96, 6, 16), new THREE.MeshStandardMaterial({ color: new THREE.Color(palette.teal).lerp(new THREE.Color("#ffffff"), .35), roughness: .95 })));
  fold.rotation.z = Math.PI / 2;
  fold.position.set(cx, .672, -1.74);
  bed.add(fold);

  const pillow = cushionGeometry();
  const pillowCase = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: .95 });
  for (const side of [-1, 1]) {
    const mesh = shadowed(new THREE.Mesh(pillow, pillowCase));
    mesh.scale.set(.42, .1, .27);
    mesh.position.set(cx + side * .48, .74, -2.24);
    mesh.rotation.set(-.32, side * .04, 0);
    bed.add(mesh);
  }
  const cushion = shadowed(new THREE.Mesh(pillow, new THREE.MeshStandardMaterial({ color: palette.side, roughness: .9 })));
  cushion.scale.set(.2, .075, .2);
  cushion.position.set(cx + .3, .77, -1.98);
  cushion.rotation.set(-.5, .4, .1);
  bed.add(cushion);

  // A striped throw folded across the foot of the bed.
  const throwBlanket = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.5, .05, .38, 3, .02), new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: .95 })));
  throwBlanket.position.set(cx, .69, -.08);
  bed.add(throwBlanket);
};

/** A second drawer, brass knobs and a phone on the nightstand. */
export const addNightstandDetails = (root: THREE.Group) => {
  box(root, [.56, .1, .035], [1.12, .625, -2.09], palette.darkWood);
  const brass = new THREE.MeshStandardMaterial({ color: palette.brass, metalness: .7, roughness: .3 });
  for (const y of [.44, .625]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.02, 14, 10), brass);
    knob.position.set(1.12, y, -2.065);
    root.add(knob);
  }
  const phone = box(root, [.085, .01, .17], [.92, .71, -2.36], "#16181d", .006);
  phone.rotation.y = .4;
};

/** A glass-sided PC tower under the desk. */
const addTower = (desk: THREE.Group) => {
  const tower = new THREE.Group();
  tower.position.set(.85, 0, 0);
  tower.userData.label = "Gaming PC";
  desk.add(tower);
  const width = .36; const height = .86; const depth = .8;
  const shell = "#14171d";
  metal(box(tower, [width, .03, depth], [0, height - .015, 0], shell, .01));
  metal(box(tower, [width, .04, depth], [0, .07, 0], shell, .01));
  metal(box(tower, [.02, height - .08, depth], [width / 2 - .01, height / 2 + .02, 0], shell, .006));
  metal(box(tower, [width, height - .08, .03], [0, height / 2 + .02, depth / 2 - .015], shell, .01));
  metal(box(tower, [width, height - .08, .03], [0, height / 2 + .02, -depth / 2 + .015], shell, .01));
  for (const x of [-1, 1]) for (const z of [-1, 1]) cylinder(tower, .025, .05, [x * .13, .025, z * .33], "#0b0c0f");

  // Inside, seen through the glass: motherboard, PSU shroud, graphics card and RAM.
  box(tower, [.01, .6, .58], [width / 2 - .03, .52, -.03], "#1b2621", .004);
  box(tower, [width - .04, .14, depth - .06], [0, .16, 0], "#1a1d23", .01);
  box(tower, [.22, .07, .5], [.03, .4, .0], "#262a33", .012);
  for (let i = 0; i < 4; i++) box(tower, [.05, .13, .008], [.12, .66, .12 + i * .022], "#2a2e37", .002);

  // Accent lights on the fans, the GPU and the RAM: the site teal, steady and dim, so the PC
  // sits quietly under the desk instead of competing with the bedside lamp.
  const accent = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: .55, roughness: .4 });
  const ring = (radius: number, at: number[], turn: number) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, .008, 8, 40), accent);
    mesh.position.set(at[0], at[1], at[2]);
    mesh.rotation.y = turn;
    tower.add(mesh);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * .3, radius * .3, .01, 16), new THREE.MeshStandardMaterial({ color: "#1d2027" }));
    hub.position.copy(mesh.position);
    hub.rotation.set(Math.PI / 2, 0, turn);
    tower.add(hub);
  };
  for (const y of [.24, .45, .66]) ring(.085, [0, y, depth / 2 + .002], 0);
  ring(.06, [.1, .63, -.1], Math.PI / 2);
  ring(.055, [.03, .66, -depth / 2 + .04], 0);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(.004, .012, .42), accent);
  strip.position.set(-.082, .41, 0);
  tower.add(strip);
  for (let i = 0; i < 4; i++) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(.006, .13, .01), accent);
    top.position.set(.093, .66, .12 + i * .022);
    tower.add(top);
  }

  // Tempered glass on the side that faces the room.
  const glass = new THREE.Mesh(new THREE.BoxGeometry(.008, height - .1, depth - .06), new THREE.MeshStandardMaterial({ color: "#8aa0b2", transparent: true, opacity: .16, roughness: .1, depthWrite: false }));
  glass.position.set(-width / 2 + .004, height / 2 + .02, 0);
  tower.add(glass);
};

/**
 * The desk, in the desk group's coordinates (x along the desk, +z toward the room):
 * a metal frame, a mechanical keyboard, a mouse, a coffee mug, a monitor light bar,
 * cables and a glass-sided PC under the desk.
 */
export const addDeskDetails = (desk: THREE.Group) => {
  for (const x of [-1.2, 1.2]) {
    for (const z of [-.45, .45]) metal(box(desk, [.06, 1.04, .06], [x, .58, z], palette.ink, .01));
    metal(box(desk, [.06, .06, .96], [x, 1.07, 0], palette.ink, .01));
    metal(box(desk, [.07, .04, 1.05], [x, .02, 0], palette.ink, .01));
  }
  metal(box(desk, [2.34, .05, .05], [0, .9, -.45], palette.ink, .01));

  box(desk, [1.35, .006, .46], [.08, 1.223, .19], "#1a2230", .003);

  // Keyboard: one instanced draw for all 64 keys; Esc and Enter get the accent colour.
  box(desk, [.8, .028, .27], [-.12, 1.24, .17], "#1c2129", .012);
  const keys: { x: number; z: number; width: number; color: string }[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 14; col++) {
      if (row === 4 && col > 2 && col < 10) continue;
      const accent = (row === 0 && col === 0) || (row === 2 && col === 13);
      keys.push({ x: -.12 + (col - 6.5) * .053, z: .17 + (row - 2) * .05, width: 1, color: accent ? palette.teal : row === 4 ? "#a7adb5" : "#e8e2d4" });
    }
  }
  keys.push({ x: -.12 + (6 - 6.5) * .053, z: .17 + 2 * .05, width: 8.2, color: "#e8e2d4" });
  const keycaps = new THREE.InstancedMesh(new RoundedBoxGeometry(.044, .02, .044, 2, .006), new THREE.MeshStandardMaterial({ roughness: .55 }), keys.length);
  const key = new THREE.Object3D();
  const tint = new THREE.Color();
  keys.forEach((entry, index) => {
    key.position.set(entry.x, 1.262, entry.z);
    key.scale.set(entry.width, 1, 1);
    key.updateMatrix();
    keycaps.setMatrixAt(index, key.matrix);
    keycaps.setColorAt(index, tint.set(entry.color));
  });
  keycaps.castShadow = true;
  desk.add(keycaps);

  const mouse = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: "#e8e2d4", roughness: .45 })));
  mouse.scale.set(.034, .02, .058);
  mouse.position.set(.6, 1.232, .2);
  desk.add(mouse);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .01, 12), new THREE.MeshStandardMaterial({ color: "#2b2e35" }));
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(.6, 1.252, .172);
  desk.add(wheel);

  // Handle and coffee for the mug the room already has.
  const handle = shadowed(new THREE.Mesh(new THREE.TorusGeometry(.04, .012, 8, 20), new THREE.MeshStandardMaterial({ color: palette.cream, roughness: .5 })));
  handle.position.set(1.135, 1.3, .27);
  desk.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(.068, 24), new THREE.MeshStandardMaterial({ color: "#4a2e1f", roughness: .25 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(1.05, 1.36, .27);
  desk.add(coffee);

  // A light bar clipped to the top of the monitor.
  box(desk, [.55, .025, .045], [.36, 2.225, -.26], "#1c2129", .01);
  const barGlow = new THREE.Mesh(new THREE.BoxGeometry(.5, .004, .012), new THREE.MeshStandardMaterial({ color: palette.cream, emissive: palette.cream, emissiveIntensity: .45 }));
  barGlow.position.set(.36, 2.211, -.243);
  desk.add(barGlow);

  const cable = new THREE.MeshStandardMaterial({ color: "#121419", roughness: .6 });
  const cablePath = [[.36, 1.3, -.33], [.4, 1.18, -.56], [.62, .85, -.6], [.78, .5, -.44], [.85, .42, -.4]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  desk.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePath), 32, .008, 6), cable)));

  addTower(desk);
};

const books = [
  { title: "THREE.JS", color: "#1f5f6b", width: .065, height: .3 },
  { title: "KUBERNETES", color: "#2c3f73", width: .07, height: .32 },
  { title: "DOCKER", color: "#2f78a8", width: .05, height: .27 },
  { title: "TYPESCRIPT", color: "#26507f", width: .058, height: .29 },
  { title: "REACT", color: "#1d2733", width: .048, height: .26 },
  { title: "NEXT.JS", color: "#e8e2d4", width: .05, height: .28 },
  { title: "CLEAN CODE", color: "#7a3b2e", width: .062, height: .31 },
  { title: "ALGORITHMS", color: "#5b4a6e", width: .072, height: .3 },
  { title: "ONE PIECE", color: "#c0413a", width: .045, height: .24 },
  { title: "ONE PIECE", color: "#d98a2b", width: .045, height: .24 },
  { title: "NARUTO", color: "#e07a2f", width: .045, height: .24 },
  { title: "DESIGN", color: "#c9a95b", width: .055, height: .27 },
  { title: "SQL", color: "#3d6b4f", width: .05, height: .25 },
];

/** Spine labels for every book, drawn once into a shared atlas. */
const spineAtlas = () => {
  const slot = 64;
  const atlas = canvasTexture(1024, 512, ctx => {
    books.forEach((book, index) => {
      const x = index * slot;
      ctx.fillStyle = book.color; ctx.fillRect(x, 0, slot, 512);
      const light = book.color === "#e8e2d4" || book.color === "#c9a95b";
      ctx.fillStyle = light ? "#1d2733" : "#f1ead8";
      ctx.fillRect(x, 40, slot, 6); ctx.fillRect(x, 466, slot, 6);
      ctx.save();
      ctx.translate(x + slot / 2, 256);
      ctx.rotate(-Math.PI / 2);
      ctx.font = "bold 30px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(book.title, 0, 2);
      ctx.restore();
    });
  });
  return { texture: atlas.texture, slots: 1024 / slot };
};

/** Two floating shelves on the back wall: upright books, a leaning one, a stack lying flat and a small plant. */
export const addBookshelf = (root: THREE.Group) => {
  const shelf = new THREE.Group();
  shelf.userData.label = "Bookshelf";
  root.add(shelf);
  const wallZ = -2.86;
  const left = -3.9;
  for (const y of [1.45, 2.02]) {
    box(shelf, [1.05, .045, .28], [left + .525, y, wallZ], palette.wood, .012);
    for (const x of [left + .15, left + .9]) {
      metal(box(shelf, [.025, .16, .025], [x, y - .1, -2.99], palette.ink, .004));
      metal(box(shelf, [.025, .025, .2], [x, y - .035, wallZ - .02], palette.ink, .004));
    }
  }

  const { texture, slots } = spineAtlas();
  const placeBook = (index: number, at: THREE.Vector3, lying: boolean, lean = 0) => {
    const book = books[index];
    const group = new THREE.Group();
    group.position.copy(at);
    group.rotation.z = lying ? Math.PI / 2 : lean;
    shelf.add(group);
    box(group, [book.width, book.height, .2], [0, 0, 0], book.color, .006);
    const spine = texture.clone();
    spine.offset.set(index / slots, 0);
    spine.repeat.set(1 / slots, 1);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(book.width * .96, book.height * .96), new THREE.MeshStandardMaterial({ map: spine, roughness: .7 }));
    plane.position.z = .101;
    group.add(plane);
  };

  // Lower shelf: eight upright books and one leaning against them.
  const lowerTop = 1.45 + .0225;
  let x = left + .04;
  for (let i = 0; i < 8; i++) {
    const book = books[i];
    placeBook(i, new THREE.Vector3(x + book.width / 2, lowerTop + book.height / 2, wallZ), false);
    x += book.width + .006;
  }
  const leaning = books[8];
  // Tipped toward the upright books, so its top rests against the last one.
  const lean = .3;
  placeBook(8, new THREE.Vector3(x + leaning.width / 2 + Math.sin(lean) * leaning.height / 2, lowerTop + Math.cos(lean) * leaning.height / 2, wallZ), false, lean);

  // Upper shelf: a flat stack, a small trailing plant, then two upright books.
  const upperTop = 2.02 + .0225;
  let stack = upperTop;
  for (const i of [11, 12]) {
    const book = books[i];
    placeBook(i, new THREE.Vector3(left + .05 + book.height / 2, stack + book.width / 2, wallZ), true);
    stack += book.width + .002;
  }
  pottedPlant(shelf, [left + .52, upperTop, wallZ], .38, "pothos");
  x = left + .72;
  for (const i of [9, 10]) {
    const book = books[i];
    placeBook(i, new THREE.Vector3(x + book.width / 2, upperTop + book.height / 2, wallZ), false);
    x += book.width + .006;
  }
};
