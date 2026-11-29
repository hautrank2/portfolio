import * as THREE from "three";

import { addConsole, addController } from "./console";
import { createCorgi } from "./corgi";
import { addFigureCabinet } from "./figures";
import { addBed, addBookshelf, addDeskDetails, addNightstandDetails } from "./furniture";
import { addKeepsakes } from "./keepsakes";
import { art, box, canvasTexture, cylinder, label, palette, roomLayers, sphere } from "./objects";
import { pottedPlant } from "./plants";
import { roomTechnologies } from "./tech";
import type { RoomBuild } from "./type";

export const buildRoom = (): RoomBuild => {
  const root = new THREE.Group();
  // The open front and right side keep every area readable from the default camera.
  box(root, [8.4, .28, 6.4], [0, -.14, 0], palette.darkWood, .07);
  for (let x = 0; x < 18; x++) for (let z = 0; z < 4; z++) {
    box(root, [.45, .055, 1.54], [-3.83 + x * .45, .015, -2.34 + z * 1.56], new THREE.Color(palette.side).multiplyScalar(1 + (x + z * 3) % 4 * .12).getStyle(), .005);
  }
  const backWall = box(root, [8.25, 3.8, .16], [0, 1.9, -3.1], palette.wall);
  // A real opening in the left wall, rather than a window pasted onto a solid wall.
  const sideWalls = [
    box(root, [.16, 3.8, 1.15], [-4.08, 1.9, -2.58], palette.side),
    box(root, [.16, 3.8, 1.7], [-4.08, 1.9, 2.3], palette.side),
    box(root, [.16, 1.04, 3.35], [-4.08, .52, -.35], palette.side),
    box(root, [.16, .55, 3.35], [-4.08, 3.525, -.35], palette.side),
  ];
  box(root, [8.1, .14, .09], [0, .12, -2.99], palette.cream);
  box(root, [.09, .14, 6.15], [-3.97, .12, 0], palette.cream);

  const sky = canvasTexture(512, 512, () => undefined);
  const setLighting = (dark: boolean) => {
    backWall.material.color.set(dark ? palette.wall : palette.dayWall);
    for (const wall of sideWalls) wall.material.color.set(dark ? palette.side : palette.daySide);

    const city = sky.canvas.getContext("2d");
    if (!city) return;
    const horizon = city.createLinearGradient(0, 0, 0, 512);
    horizon.addColorStop(0, dark ? palette.ink : palette.daySide);
    horizon.addColorStop(1, dark ? palette.side : palette.daylight);
    city.fillStyle = horizon;
    city.fillRect(0, 0, 512, 512);
    city.fillStyle = palette.cream;
    city.beginPath();
    city.arc(345, 150, 29, 0, Math.PI * 2);
    city.fill();
    if (dark) {
      city.fillStyle = palette.ink;
      city.beginPath();
      city.arc(356, 141, 26, 0, Math.PI * 2);
      city.fill();
      for (let i = 0; i < 42; i++) {
        city.fillStyle = i % 3 ? palette.cream : palette.teal;
        city.fillRect((i * 137) % 512, (i * 73) % 270, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
      }
    }
    for (let i = 0; i < 19; i++) {
      const top = 310 + (i * 73) % 110;
      city.fillStyle = i % 2 ? palette.wall : palette.side;
      city.fillRect(i * 31, top, 28, 240);
      city.fillStyle = dark ? palette.teal : palette.daySide;
      for (let j = 0; j < 4; j++) city.fillRect(i * 31 + 7, top + 14 + j * 22, 3, 5);
    }
    const steps = [260, 230, 194, 166, 137, 108, 83, 108, 150, 190, 225];
    for (const [index, top] of steps.entries()) {
      const x = 180 + index * 11;
      const gradient = city.createLinearGradient(x, 0, x + 10, 0); gradient.addColorStop(0, palette.wall); gradient.addColorStop(.65, palette.side); gradient.addColorStop(1, palette.teal);
      city.fillStyle = gradient; city.fillRect(x, top, 10, 512 - top);
      city.fillStyle = palette.teal; city.globalAlpha = .7;
      for (let y = top + 5; y < 512; y += 7) city.fillRect(x + 2, y, 6, 1);
      city.globalAlpha = 1;
    }
    city.fillStyle = palette.cream; city.fillRect(249, 40, 2, 48); city.fillStyle = palette.teal; city.fillRect(246, 83, 8, 10);
    sky.texture.needsUpdate = true;
  };
  art(root, 3.27, 2.16, [-4.1, 2.14, -.35], sky.texture, true, false);
  for (const z of [-2.04, 1.34]) box(root, [.2, 2.32, .09], [-4, 2.14, z], palette.cream);
  for (const y of [1, 3.28]) box(root, [.2, .1, 3.48], [-4, y, -.35], palette.cream);
  box(root, [.14, 2.2, .055], [-3.96, 2.14, -.35], palette.cream);
  box(root, [.14, .055, 3.3], [-3.96, 2.22, -.35], palette.cream);
  box(root, [.43, .1, 3.7], [-3.92, 1.02, -.35], palette.cream);
  for (const z of [-2.08, 1.42]) {
    for (let i = 0; i < 5; i++) cylinder(root, .065, 2.6, [-3.76 + (i % 2) * .05, 2.03, z + i * .085], palette.wall);
  }

  // Developer desk faces the window. Screens face into the room.
  const desk = new THREE.Group(); desk.position.set(-3.15, 0, -.3); desk.rotation.y = Math.PI / 2; desk.userData.spot = "desk"; root.add(desk);
  box(desk, [2.7, .12, 1.15], [0, 1.16, 0], palette.wood);
  box(desk, [.26, .04, .19], [.36, 1.255, -.29], palette.ink);
  box(desk, [.055, .38, .07], [.36, 1.43, -.29], palette.ink);
  box(desk, [1.17, .69, .06], [.36, 1.86, -.28], palette.ink);
  const code = canvasTexture(768, 448, ctx => {
    ctx.fillStyle = palette.ink; ctx.fillRect(0, 0, 768, 448); ctx.fillStyle = palette.side; ctx.fillRect(0, 0, 768, 45);
    ctx.font = "19px monospace"; ctx.fillStyle = palette.cream; ctx.fillText("~/hautrank2  •  room.tsx", 26, 29);
    ["const developer = {", "  name: 'Hau Tran',", "  role: 'Frontend developer',", "  stack: ['React', 'Next.js'],", "  loves: ['code', 'football'],", "  always: 'learning'", "};", "", "// make yourself at home."].forEach((line, i) => { ctx.fillStyle = [palette.teal, palette.cream, palette.teal][i % 3]; ctx.fillText(line, 42, 91 + i * 35); });
  });
  const projectScreen = art(desk, 1.09, .61, [.36, 1.86, -.242], code.texture, false, false);
  const laptop = new THREE.Group(); laptop.position.set(-.91, 1.24, .09); laptop.rotation.y = .12; desk.add(laptop);
  box(laptop, [.62, .035, .45], [0, .01, 0], palette.side);
  box(laptop, [.63, .43, .025], [0, .235, -.2], palette.side);
  const laptopScreen = art(laptop, .56, .36, [0, .235, -.183], code.texture, false, false);
  // The intro fades both screens in. They stay out of the bloom pass: only the bedside lamp glows.
  const screens = [projectScreen, laptopScreen].flatMap(screen =>
    screen.children.flatMap(child => child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial ? [child.material] : []));
  for (let row = 0; row < 4; row++) for (let col = 0; col < 9; col++) box(laptop, [.041, .005, .035], [-.245 + col * .06, .03, -.12 + row * .05], palette.ink, .002);
  cylinder(desk, .08, .15, [1.05, 1.3, .27], palette.cream);
  addDeskDetails(desk);
  pottedPlant(desk, [1.05, 1.235, -.29], .6, "pothos");
  cylinder(root, .39, .12, [-1.98, .67, -.25], palette.side);
  box(root, [.12, .62, .12], [-1.98, .33, -.25], palette.ink);
  const chairBack = box(root, [.12, .7, .72], [-1.63, 1.05, -.25], palette.side, .08); chairBack.rotation.z = -.1;
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; const leg = box(root, [.47, .05, .05], [-1.98 + Math.cos(a) * .18, .08, -.25 + Math.sin(a) * .18], palette.ink); leg.rotation.y = -a; }

  const bed = new THREE.Group(); bed.userData.spot = "keepsakes"; root.add(bed);
  addBed(bed);
  box(root, [.7, .67, .65], [1.12, .37, -2.43], palette.wood);
  box(root, [.56, .22, .035], [1.12, .44, -2.09], palette.darkWood);
  addNightstandDetails(root);
  // The bedside lamp is its own switch: clicking any part of it turns it on or off.
  const lamp = new THREE.Group(); lamp.userData.toggle = "lamp"; root.add(lamp);
  cylinder(lamp, .12, .04, [1.12, .75, -2.43], palette.brass);
  cylinder(lamp, .024, .35, [1.12, .94, -2.43], palette.brass);
  const shadeMaterial = new THREE.MeshStandardMaterial({ color: palette.cream, emissive: palette.teal, emissiveIntensity: .7 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.16, .25, .28, 24), shadeMaterial); shade.position.set(1.12, 1.16, -2.43); lamp.add(shade);
  // Up close the whole shade fills much of the frame, and its bloom washed over the cabinet glass.
  // The bloom pass sees a smaller, dimmer copy instead, so the glow stays around the lamp.
  const shadeGlow = new THREE.MeshBasicMaterial({ color: palette.teal, toneMapped: false });
  const glowCore = new THREE.Mesh(shade.geometry, shadeGlow); glowCore.position.copy(shade.position); glowCore.scale.setScalar(.7); glowCore.layers.set(roomLayers.bloom); lamp.add(glowCore);

  // A compact media cabinet leaves a clear path across the front of the room.
  const tv = new THREE.Group(); tv.position.set(2.4, 0, 1.1); tv.rotation.y = Math.PI; tv.userData.spot = "keepsakes"; root.add(tv);
  // Wide enough for the PS5 to stand on the top beside the TV.
  box(tv, [2.9, .48, .67], [0, .36, 0], palette.wood, .04);
  for (const x of [-1.2, 1.2]) for (const z of [-.22, .22]) box(tv, [.09, .16, .09], [x, .08, z], palette.darkWood);
  for (const x of [-.95, 0, .95]) box(tv, [.88, .29, .04], [x, .37, .345], palette.darkWood);
  for (const x of [-.7, .7]) { const foot = box(tv, [.08, .25, .25], [x, .7, 0], palette.ink); foot.rotation.z = x > 0 ? -.2 : .2; }
  box(tv, [1.95, 1.12, .085], [0, 1.28, -.04], palette.ink, .035);
  const screen = canvasTexture(960, 540, () => undefined);
  art(tv, 1.83, 1.005, [0, 1.28, .008], screen.texture, false, false);
  const logos = roomTechnologies.map(technology => {
    const image = new Image(); image.src = `/img/room/tech/${technology.file}.svg`;
    return { ...technology, image };
  });
  let lastTvFrame = -1;
  const animate = (time: number, playing: boolean, reduced: boolean) => {
    const tick = Math.floor(time / 300); if (tick === lastTvFrame) return; lastTvFrame = tick;
    const ctx = screen.canvas.getContext("2d"); if (!ctx) return;
    ctx.fillStyle = palette.ink; ctx.fillRect(0, 0, 960, 540);
    if (playing) {
      ctx.fillStyle = palette.cream; ctx.font = "bold 30px sans-serif"; ctx.fillText("HAU TRAN / TOOLKIT", 35, 48);
      ctx.fillStyle = palette.teal; ctx.fillRect(35, 66, 890, 2);
      for (const [index, technology] of logos.entries()) {
        const x = 42 + index % 5 * 182; const y = 98 + Math.floor(index / 5) * 143;
        ctx.globalAlpha = reduced ? 1 : .78 + Math.sin(time * .001 + index) * .2;
        if (technology.image.complete && technology.image.naturalWidth) ctx.drawImage(technology.image, x + 45, y, 72, 72);
        ctx.globalAlpha = 1; ctx.fillStyle = palette.cream; ctx.font = "24px sans-serif"; ctx.textAlign = "center"; ctx.fillText(technology.name, x + 81, y + 105); ctx.textAlign = "left";
      }
    }
    screen.texture.needsUpdate = true;
  };
  addConsole(tv, [1.22, .6, -.02]);
  addController(tv, [-.55, .6, .2], .35);

  const textures = new THREE.TextureLoader();
  textures.load("/img/room/posters.webp", atlas => {
    atlas.colorSpace = THREE.SRGBColorSpace;
    for (const [index, x] of [-2.81, -2.03].entries()) {
      const map = atlas.clone();
      map.repeat.set(.25, .5);
      map.offset.set(index * .25, .5);
      art(root, .59, .79, [x, 2.94, -2.99], map).userData.spot = "keepsakes";
    }
    atlas.dispose();
  });
  textures.load("/img/room/luffy-gear-five.webp", source => {
    source.colorSpace = THREE.SRGBColorSpace;
    source.anisotropy = 8;
    // Give the face a wider center panel so the frame doesn't cut through it.
    const panels = [[.17, .64], [.20, .88], [.26, 1], [.20, .88], [.17, .64]];
    let offset = 0;
    for (const [index, [width, height]] of panels.entries()) {
      const texture = source.clone();
      texture.repeat.set(width, height);
      texture.offset.set(offset, (1 - height) / 2);
      const center = 1.56 + (offset + width / 2) * 1.95 + index * .1;
      art(root, width * 1.95, height * 1.30, [center, 2.68, -2.99], texture).userData.spot = "keepsakes";
      offset += width;
    }
    source.dispose();
  });
  label(root, "MAKE. LEARN. REPEAT.", 1.65, .3, [-1.94, 1.84, -2.99]);
  box(root, [1.65, .38, .29], [-.1, 3.43, -2.84], palette.cream, .07);
  box(root, [1.4, .035, .16], [-.1, 3.27, -2.7], palette.side, .005);
  sphere(root, [.018, .018, .008], [.56, 3.42, -2.687], palette.teal);
  addBookshelf(root);
  pottedPlant(root, [-3.38, .04, 2.35], 1.5, "monstera");
  pottedPlant(root, [3.8, .04, -.1], 1.2, "snake");

  // Light switch on the left wall, in the back corner past the curtains, where neither the desk nor a plant hides it.
  // Its small LED glows while the lights are off, so it can be found in the dark.
  const lightSwitch = new THREE.Group(); lightSwitch.position.set(-3.985, 1.32, -2.55); lightSwitch.userData.toggle = "lights"; root.add(lightSwitch);
  box(lightSwitch, [.03, .25, .16], [0, 0, 0], palette.cream, .012);
  const rocker = box(lightSwitch, [.03, .115, .08], [.022, .01, 0], palette.cream, .01);
  const switchLed = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: 0 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(.01, 10, 8), switchLed); led.position.set(.018, -.09, 0); lightSwitch.add(led);
  const setSwitch = (on: boolean) => { rocker.rotation.z = on ? -.22 : .22; switchLed.emissiveIntensity = on ? 0 : 1.2; };
  setSwitch(true);

  const rug = cylinder(root, .82, .035, [1.42, .09, 2.19], palette.side); rug.scale.z = .77;
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6 + i * .08, .009, 5, 64), new THREE.MeshStandardMaterial({ color: palette.teal })); ring.rotation.x = Math.PI / 2; ring.scale.y = .77; ring.position.set(1.42, .113, 2.19); root.add(ring);
  }
  // Tone-mapped like the rest of the room, so the cabinet strips read as soft LEDs rather than pure white.
  const shelfLight = new THREE.MeshBasicMaterial({ color: "#cddfe0" });
  const cabinet = addFigureCabinet(root, shelfLight);
  addKeepsakes(root);
  const corgi = createCorgi(root);
  // Coffee, a football and a little stack of games make the room feel lived in.
  // A football in the front corner: twelve black pentagons at the corners of an icosahedron.
  const football = sphere(root, [.23, .23, .23], [3.72, .272, 2.85], palette.cream);
  football.userData.label = "Football";
  const patch = new THREE.CircleGeometry(.36, 5);
  const patchMaterial = new THREE.MeshStandardMaterial({ color: palette.ink, roughness: .6 });
  const icosahedron = new THREE.IcosahedronGeometry(1, 0);
  const corners = icosahedron.attributes.position;
  const facing = new THREE.Vector3(0, 0, 1);
  const seen: THREE.Vector3[] = [];
  for (let i = 0; i < corners.count; i++) {
    const corner = new THREE.Vector3().fromBufferAttribute(corners, i).normalize();
    if (seen.some(other => other.distanceTo(corner) < .01)) continue;
    seen.push(corner);
    const pentagon = new THREE.Mesh(patch, patchMaterial);
    pentagon.position.copy(corner).multiplyScalar(1.004);
    pentagon.quaternion.setFromUnitVectors(facing, corner);
    football.add(pentagon);
  }
  icosahedron.dispose();
  for (let i = 0; i < 3; i++) box(root, [.37, .045, .3], [-1.8, .08 + i * .05, 2.24], [palette.teal, palette.cream, palette.side][i]);

  return { root, cabinet, corgi, screens, shade: shadeMaterial, shadeGlow, shelfLight, setSwitch, animate, setLighting };
};
