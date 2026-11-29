import * as THREE from "three";

import { art, box, canvasTexture, cylinder, palette } from "./objects";

// Costume colours describe Goku's and Luffy's outfits, not UI tokens.
const giOrange = "#ed8239";
const giCrease = "#cf6a2a";
const giBlue = "#31588a";
const giNavy = "#243f66";

const cloth = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .93 });

const shadowed = <T extends THREE.Mesh>(mesh: T) => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** A softly bevelled slab cut from a 2D outline, centred on z = 0. */
const slab = (shape: THREE.Shape, depth: number, bevel: number) => {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
};

const tube = (points: number[][], radius: number, color: string) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 6), cloth(color)));
};

const hanger = (parent: THREE.Group, at: number[]) => {
  const points = [new THREE.Vector3(-.33, -.12, 0), new THREE.Vector3(0, .11, 0), new THREE.Vector3(.33, -.12, 0), new THREE.Vector3(-.33, -.12, 0)];
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, .018, 5, false), new THREE.MeshStandardMaterial({ color: palette.cream }));
  mesh.position.set(at[0], at[1], at[2]); parent.add(mesh);
};

/**
 * Goku's gi on a hanger: the orange top wraps left over right in a V that shows
 * the blue undershirt, short blue sleeves, a knotted obi, and baggy trousers.
 */
const addGi = (rack: THREE.Group) => {
  const gi = new THREE.Group();
  // The shoulders slope with the hanger's arms, so the top really hangs from it.
  gi.position.set(-.08, 1.99, .015);
  gi.userData.label = "Goku’s gi";
  rack.add(gi);

  const top = new THREE.Shape();
  top.moveTo(-.265, -.3);
  top.lineTo(.265, -.3);
  top.lineTo(.255, .1);
  top.lineTo(.27, .22);
  top.lineTo(.075, .36);
  top.lineTo(0, .05);
  top.lineTo(-.075, .36);
  top.lineTo(-.27, .22);
  top.lineTo(-.255, .1);
  top.closePath();
  gi.add(shadowed(new THREE.Mesh(slab(top, .07, .014), cloth(giOrange))));

  const vee = new THREE.Shape();
  vee.moveTo(-.09, .36); vee.lineTo(.09, .36); vee.lineTo(0, .02); vee.closePath();
  const undershirt = shadowed(new THREE.Mesh(slab(vee, .04, .01), cloth(giBlue)));
  undershirt.position.z = -.008;
  gi.add(undershirt);

  // Lapels: the left panel crosses over and runs down to the right hip.
  const front = .05;
  gi.add(tube([[-.075, .36, front], [-.035, .2, front], [0, .05, front + .004], [.08, -.07, front], [.15, -.2, front - .004]], .011, giCrease));
  gi.add(tube([[.075, .36, front], [.035, .2, front], [.005, .07, front]], .009, giCrease));
  // Soft creases where the cloth falls from the belt.
  for (const x of [-.17, -.04, .19]) gi.add(tube([[x, -.21, front - .006], [x + .012, -.25, front - .004], [x - .008, -.29, front - .006]], .005, giCrease));

  for (const side of [-1, 1]) {
    const sleeve = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.07, .086, .19, 20, 1, true), cloth(giBlue)));
    sleeve.material.side = THREE.DoubleSide;
    sleeve.position.set(side * .32, .085, 0);
    sleeve.rotation.z = side * .62;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.086, .009, 6, 28), cloth(giNavy));
    cuff.position.y = -.095;
    cuff.rotation.x = Math.PI / 2;
    sleeve.add(cuff);
    gi.add(sleeve);
  }

  // Obi: a band around the waist, a knot at the front and two loose tails.
  box(gi, [.57, .075, .11], [0, -.17, 0], giBlue, .025);
  box(gi, [.075, .068, .034], [-.06, -.17, .066], giNavy, .016);
  const tails = [[-.085, -.285, .074, .16], [-.04, -.29, .078, -.09]];
  tails.forEach(([x, y, z, turn], index) => {
    const tail = box(gi, [.042, .17, .014], [x, y, z], index ? giBlue : giNavy, .006);
    tail.rotation.z = turn;
  });

  const badge = canvasTexture(128, 128, ctx => {
    ctx.fillStyle = "#eee9d9"; ctx.beginPath(); ctx.arc(64, 64, 57, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = palette.ink; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = palette.ink; ctx.font = "bold 76px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("悟", 64, 65);
  });
  art(gi, .12, .12, [.15, .16, .052], badge.texture, false, false);

  // Baggy trousers: each leg is turned from a profile that balloons out and gathers at the ankle.
  const leg = new THREE.LatheGeometry([[0, -.5], [.05, -.5], [.068, -.47], [.1, -.36], [.114, -.22], [.106, -.1], [.096, 0], [0, 0]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 28);
  for (const side of [-1, 1]) {
    const mesh = shadowed(new THREE.Mesh(leg, cloth("#e27833")));
    mesh.position.set(side * .1, -.2, 0);
    mesh.rotation.z = side * .04;
    gi.add(mesh);
  }
};

/** Goku's boots, standing on the floor under the rack. */
const addBoots = (rack: THREE.Group) => {
  const boots = new THREE.Group();
  boots.userData.label = "Goku’s boots";
  rack.add(boots);
  for (const side of [-1, 1]) {
    const boot = new THREE.Group();
    boot.position.set(side * .14, 0, .1);
    boot.rotation.y = side * .18;
    boots.add(boot);
    box(boot, [.1, .03, .22], [0, .015, .035], "#24252b", .012);
    box(boot, [.094, .085, .2], [0, .07, .035], giNavy, .035);
    const shaft = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.06, .057, .22, 20), cloth(giNavy)));
    shaft.position.y = .21;
    boot.add(shaft);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(.061, .013, 8, 28), cloth("#c0413a"));
    trim.rotation.x = Math.PI / 2; trim.position.y = .32;
    boot.add(trim);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(.061, .007, 6, 28), cloth("#d8b066"));
    strap.rotation.x = Math.PI / 2; strap.position.y = .13;
    boot.add(strap);
  }
};

/** Woven straw: rings of alternating fibre with a staggered weave between them. */
const strawTexture = () => {
  const straw = canvasTexture(512, 256, ctx => {
    ctx.fillStyle = "#d8b46a"; ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = (y / 8) % 2 ? "#e8cb88" : "#c49a52"; ctx.fillRect(0, y, 512, 3);
      ctx.fillStyle = "#b28945";
      for (let x = ((y / 8) % 2) * 6; x < 512; x += 12) ctx.fillRect(x, y + 3, 2, 5);
    }
  });
  straw.texture.wrapS = THREE.RepeatWrapping;
  straw.texture.repeat.set(4, 1);
  return straw.texture;
};

/** Luffy's straw hat, turned from a profile and hung from the rack post by its strap. */
const addStrawHat = (rack: THREE.Group) => {
  const hat = new THREE.Group();
  hat.position.set(.55, 2.06, .15);
  hat.rotation.set(1.28, 0, -.16);
  hat.scale.setScalar(.82);
  hat.userData.label = "Luffy’s straw hat";
  rack.add(hat);

  const profile = [[.001, .19], [.07, .188], [.12, .176], [.152, .15], [.164, .11], [.168, .06], [.172, .035], [.2, .026], [.26, .018], [.31, .006], [.342, -.006], [.35, -.014]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  hat.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 64), new THREE.MeshStandardMaterial({ map: strawTexture(), roughness: .9, side: THREE.DoubleSide }))));
  const band = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.175, .177, .036, 64, 1, true), new THREE.MeshStandardMaterial({ color: "#b8382f", roughness: .7, side: THREE.DoubleSide })));
  band.position.y = .052;
  hat.add(band);

  // Loose straw fibres along the brim edge.
  const fibres = new THREE.InstancedMesh(new THREE.BoxGeometry(.004, .002, .03), new THREE.MeshStandardMaterial({ color: "#c9a35c", roughness: 1 }), 72);
  const fibre = new THREE.Object3D();
  for (let i = 0; i < 72; i++) {
    const angle = i / 72 * Math.PI * 2 + Math.sin(i * 7.3) * .02;
    fibre.position.set(Math.cos(angle) * .356, -.016, Math.sin(angle) * .356);
    fibre.rotation.set(.25, -angle + Math.PI / 2, 0);
    fibre.scale.set(1, 1, .6 + Math.abs(Math.sin(i * 3.7)) * .8);
    fibre.updateMatrix();
    fibres.setMatrixAt(i, fibre.matrix);
  }
  hat.add(fibres);

  // The strap runs from both sides of the crown up over the post.
  hat.updateMatrix();
  const anchor = (x: number) => new THREE.Vector3(x, .03, 0).applyMatrix4(hat.matrix);
  const left = anchor(-.165); const right = anchor(.165);
  const hook = new THREE.Vector3(.55, 2.468, .01);
  const strap = new THREE.CatmullRomCurve3([left, new THREE.Vector3(.5, 2.3, .06), hook, new THREE.Vector3(.6, 2.3, .06), right]);
  rack.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(strap, 40, .005, 5), new THREE.MeshStandardMaterial({ color: "#6f5034", roughness: .9 }))));
};

export const addKeepsakes = (root: THREE.Group) => {
  const eren = new THREE.TextureLoader().load("/img/room/eren-yeager.webp");
  eren.colorSpace = THREE.SRGBColorSpace;
  eren.anisotropy = 8;
  art(root, .83, 1.11, [-3.96, 2.43, 2.3], eren, true).userData.spot = "keepsakes";

  const rack = new THREE.Group(); rack.position.set(3.46, 0, 2.15); rack.rotation.y = -.35; rack.userData.spot = "keepsakes"; root.add(rack);
  for (const x of [-.55, .55]) { cylinder(rack, .024, 2.35, [x, 1.23, 0], palette.cream); box(rack, [.1, .06, .56], [x, .1, 0], palette.side); }
  // A finial on each post keeps the hat strap from sliding off.
  for (const x of [-.55, .55]) { const knob = new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 12), new THREE.MeshStandardMaterial({ color: palette.cream })); knob.position.set(x, 2.43, 0); rack.add(knob); }
  const rail = cylinder(rack, .025, 1.16, [0, 2.4, 0], palette.cream); rail.rotation.z = Math.PI / 2;
  hanger(rack, [-.08, 2.29, 0]);
  addGi(rack);
  addBoots(rack);
  addStrawHat(rack);

  const band = new THREE.Group(); band.position.set(1.34, .74, -2.22); band.rotation.set(-Math.PI / 2, 0, -.2); band.userData.spot = "keepsakes"; band.userData.label = "Leaf village headband"; root.add(band);
  box(band, [.42, .13, .014], [0, 0, 0], "#293d61", .025);
  box(band, [.23, .115, .018], [0, 0, .016], "#aebdc7", .022);
  const leaf = canvasTexture(256, 128, ctx => {
    ctx.fillStyle = "#aebdc7"; ctx.fillRect(0, 0, 256, 128); ctx.strokeStyle = "#354351"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(133, 64, 24, -.5, Math.PI * 1.65); ctx.bezierCurveTo(87, 34, 79, 76, 101, 95); ctx.lineTo(70, 90); ctx.lineTo(87, 73); ctx.moveTo(145, 43); ctx.lineTo(161, 23); ctx.moveTo(104, 80); ctx.lineTo(99, 108); ctx.stroke();
    for (const x of [18, 238]) for (const y of [26, 102]) { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = "#687985"; ctx.fill(); }
  });
  art(band, .225, .11, [0, 0, .027], leaf.texture, false, false);
};
