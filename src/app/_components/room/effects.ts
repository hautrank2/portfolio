import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { roomLayers } from "./objects";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// Adds only the halo. The bloom pass keeps its blurred mips in its first horizontal
// target, so the lit objects themselves are not drawn twice.
const bloomShader = /* glsl */ `
  uniform sampler2D tBloom;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    vec3 glow = pow(clamp(texture2D(tBloom, vUv).rgb * strength, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(glow, max(glow.r, max(glow.g, glow.b)));
  }
`;

// The mask holds the hovered object's silhouette in alpha (instance colours would tint rgb).
// A pixel outside the mask that has a masked neighbour is on the outline.
const outlineShader = /* glsl */ `
  uniform sampler2D tMask;
  uniform vec2 texel;
  uniform vec3 color;
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    float inside = texture2D(tMask, vUv).a;
    float near = 0.0;
    for (int i = 0; i < 12; i++) {
      float angle = float(i) * 0.5236;
      near = max(near, texture2D(tMask, vUv + vec2(cos(angle), sin(angle)) * texel * 2.5).a);
    }
    float edge = near * (1.0 - inside);
    float fill = inside * 0.06;
    float alpha = max(edge, fill) * opacity;
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

export const createEffects = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, outlineColor: string) => {
  const size = new THREE.Vector2();
  const bloomTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  // A small radius keeps the glow close to its source instead of hazing the whole frame.
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 1, .4, 0);
  const bloomMaterial = new THREE.ShaderMaterial({
    uniforms: { tBloom: { value: null }, strength: { value: 1 } },
    vertexShader, fragmentShader: bloomShader,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  });
  const bloomQuad = new FullScreenQuad(bloomMaterial);

  const maskTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const maskMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const outlineMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tMask: { value: maskTarget.texture }, texel: { value: new THREE.Vector2() },
      color: { value: new THREE.Color(outlineColor) }, opacity: { value: 0 },
    },
    vertexShader, fragmentShader: outlineShader,
    transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
  });
  const outlineQuad = new FullScreenQuad(outlineMaterial);

  let outlined: THREE.Object3D | null = null;
  let outlineOpacity = 0;

  const overlay = (quad: FullScreenQuad) => {
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    quad.render(renderer);
    renderer.autoClear = autoClear;
  };

  return {
    setSize: () => {
      renderer.getDrawingBufferSize(size);
      maskTarget.setSize(size.x, size.y);
      // Bloom is soft by nature, so half resolution costs a quarter and looks the same.
      const width = Math.max(1, Math.round(size.x / 2)); const height = Math.max(1, Math.round(size.y / 2));
      bloomTarget.setSize(width, height);
      bloomPass.setSize(width, height);
      outlineMaterial.uniforms.texel.value.set(1 / size.x, 1 / size.y);
    },
    /** Outlines `object` (and its children) until called with another object or `null`. */
    setOutline: (object: THREE.Object3D | null) => {
      if (object === outlined) return;
      outlined?.traverse(child => child.layers.disable(roomLayers.outline));
      outlined = object;
      // Sprites (the corgi's sleep marks) cannot take the mesh mask material.
      outlined?.traverse(child => { if (!(child instanceof THREE.Sprite)) child.layers.enable(roomLayers.outline); });
      outlineOpacity = 0;
    },
    /** Draws the scene, then the bloom halo and the outline on top. Returns `true` while the outline fades in. */
    render: (delta: number, bloomStrength: number) => {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      // The extra passes must not re-render the shadow maps.
      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      const layers = camera.layers.mask;

      if (bloomStrength > .01) {
        camera.layers.set(roomLayers.bloom);
        renderer.setRenderTarget(bloomTarget);
        renderer.render(scene, camera);
        camera.layers.mask = layers;
        bloomPass.render(renderer, bloomTarget, bloomTarget, delta, false);
        bloomMaterial.uniforms.tBloom.value = bloomPass.renderTargetsHorizontal[0].texture;
        bloomMaterial.uniforms.strength.value = bloomStrength;
        overlay(bloomQuad);
      }

      if (outlined) {
        outlineOpacity = Math.min(1, outlineOpacity + delta * 6);
        camera.layers.set(roomLayers.outline);
        scene.overrideMaterial = maskMaterial;
        renderer.setRenderTarget(maskTarget);
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        camera.layers.mask = layers;
        outlineMaterial.uniforms.opacity.value = outlineOpacity;
        overlay(outlineQuad);
      }
      renderer.shadowMap.autoUpdate = shadows;
      return outlined !== null && outlineOpacity < 1;
    },
    dispose: () => {
      bloomTarget.dispose(); maskTarget.dispose(); bloomPass.dispose();
      bloomMaterial.dispose(); outlineMaterial.dispose(); maskMaterial.dispose();
      bloomQuad.dispose(); outlineQuad.dispose();
    },
  };
};
