import * as THREE from "three";

import { box, palette } from "./objects";

const white = new THREE.Color("#f1f1ee");
const black = "#16181d";

const extrude = (shape: THREE.Shape, depth: number, bevel: number) => {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 18 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
};

const shadowed = (mesh: THREE.Mesh) => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/**
 * A PS5 standing upright on its round base: a gloss-black core between two
 * white side panels whose front edge pinches in at the waist, with the blue
 * light strip glowing in the gap. Origin is the bottom centre; the front faces +z.
 */
export const addConsole = (parent: THREE.Object3D, at: number[]) => {
  const group = new THREE.Group();
  group.position.set(at[0], at[1], at[2]);
  group.userData.label = "PlayStation 5";
  parent.add(group);

  const core = box(group, [.085, .56, .34], [0, .33, -.01], black, .02);
  if (core.material instanceof THREE.MeshStandardMaterial) core.material.roughness = .25;

  // Side panel silhouette, drawn in (depth, height): flat back, flared top and bottom at the front.
  const wing = new THREE.Shape();
  wing.moveTo(-.19, .06);
  wing.lineTo(-.19, .6);
  wing.quadraticCurveTo(0, .62, .23, .65);
  wing.quadraticCurveTo(.14, .34, .21, .05);
  wing.quadraticCurveTo(0, .04, -.19, .06);
  const wingGeometry = extrude(wing, .012, .006);
  wingGeometry.rotateY(-Math.PI / 2);
  const wingMaterial = new THREE.MeshStandardMaterial({ color: white, roughness: .32 });
  for (const side of [-1, 1]) {
    const panel = shadowed(new THREE.Mesh(wingGeometry, wingMaterial));
    panel.position.x = side * .056;
    // The real panels bow outward a little.
    panel.rotation.z = side * -.025;
    group.add(panel);
  }

  // The light strip runs in the gap between the core and each panel.
  // Dim and in the site teal, so the console reads as switched on without glaring.
  const led = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: .7 });
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.006, .01, .33), led);
    strip.position.set(side * .038, .614, -.01);
    group.add(strip);
  }
  // Front details: disc slot, power and eject buttons, two USB ports.
  box(group, [.004, .3, .006], [.025, .3, .162], "#2a2d33", .002);
  for (const y of [.5, .44]) box(group, [.03, .012, .006], [0, y, .162], "#2a2d33", .003);
  for (const y of [.2, .17]) box(group, [.022, .008, .006], [0, y, .162], "#0b0c0f", .002);

  // Round stand under the console.
  const stand = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.1, .105, .03, 32), new THREE.MeshStandardMaterial({ color: black, roughness: .4 })));
  stand.position.y = .015;
  group.add(stand);
  return group;
};

/**
 * A DualSense controller lying flat: a white two-grip shell, a black face
 * with the touchpad, two sticks, and the light bar around the touchpad.
 */
export const addController = (parent: THREE.Object3D, at: number[], turn: number) => {
  const group = new THREE.Group();
  group.position.set(at[0], at[1], at[2]);
  group.rotation.y = turn;
  group.userData.label = "DualSense controller";
  parent.add(group);

  const outline = new THREE.Shape();
  outline.moveTo(-.115, .045);
  outline.quadraticCurveTo(-.115, .075, -.08, .075);
  outline.lineTo(.08, .075);
  outline.quadraticCurveTo(.115, .075, .115, .045);
  outline.lineTo(.13, -.065);
  outline.quadraticCurveTo(.132, -.105, .1, -.105);
  outline.quadraticCurveTo(.07, -.105, .06, -.065);
  outline.quadraticCurveTo(0, -.035, -.06, -.065);
  outline.quadraticCurveTo(-.07, -.105, -.1, -.105);
  outline.quadraticCurveTo(-.132, -.105, -.13, -.065);
  outline.lineTo(-.115, .045);
  const shell = shadowed(new THREE.Mesh(extrude(outline, .022, .01), new THREE.MeshStandardMaterial({ color: white, roughness: .4 })));
  shell.rotation.x = -Math.PI / 2;
  shell.position.y = .022;
  group.add(shell);

  const face = new THREE.Shape();
  face.moveTo(-.075, .03);
  face.lineTo(.075, .03);
  face.quadraticCurveTo(.06, -.04, 0, -.03);
  face.quadraticCurveTo(-.06, -.04, -.075, .03);
  const plate = new THREE.Mesh(extrude(face, .004, .002), new THREE.MeshStandardMaterial({ color: black, roughness: .5 }));
  plate.rotation.x = -Math.PI / 2;
  plate.position.set(0, .046, -.005);
  group.add(plate);

  box(group, [.075, .006, .045], [0, .05, -.04], "#2b2e35", .004);
  const bar = new THREE.MeshStandardMaterial({ color: palette.teal, emissive: palette.teal, emissiveIntensity: .6 });
  for (const side of [-1, 1]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(.004, .004, .045), bar);
    light.position.set(side * .04, .051, -.04);
    group.add(light);
  }
  const stick = new THREE.MeshStandardMaterial({ color: black, roughness: .6 });
  for (const side of [-1, 1]) {
    const knob = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.013, .011, .016, 18), stick));
    knob.position.set(side * .035, .056, .012);
    group.add(knob);
  }
  // Face buttons on the right, d-pad on the left.
  const buttons = new THREE.MeshStandardMaterial({ color: "#d9dbe0", roughness: .5 });
  for (const [x, z] of [[.085, -.012], [.085, .016], [.071, .002], [.099, .002]]) {
    const button = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .006, 12), buttons);
    button.position.set(x, .047, z);
    group.add(button);
  }
  for (const turnPad of [0, Math.PI / 2]) {
    const pad = box(group, [.032, .005, .01], [-.085, .047, .002], "#d9dbe0", .002);
    pad.rotation.y = turnPad;
  }
  return group;
};
