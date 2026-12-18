"""Generate a real, static GLB locally with the official TripoSR checkpoint.

The source portrait never leaves this process. Dependencies, weights and intermediate
files live in .cache/local-3d. On Windows, CPU marching cubes avoids a CUDA compiler;
the reconstruction and texture queries still use the NVIDIA GPU.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import types

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache/local-3d"
UPSTREAM = CACHE / "TripoSR"
os.environ.setdefault("HF_HOME", str(CACHE / "huggingface"))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
sys.path.insert(0, str(UPSTREAM))

import numpy as np
from PIL import Image
import torch
import trimesh
from huggingface_hub import hf_hub_download
from omegaconf import OmegaConf
from skimage.measure import marching_cubes


def cpu_marching_cubes(level, threshold):
    vertices, faces, _, _ = marching_cubes(
        level.detach().cpu().numpy(), level=threshold, allow_degenerate=False
    )
    # torchmcubes reports reversed axes; TSR reverses them back in its helper.
    return (
        torch.from_numpy(vertices[:, [2, 1, 0]].copy()),
        torch.from_numpy(faces.astype(np.int64)),
    )


shim = types.ModuleType("torchmcubes")
shim.marching_cubes = cpu_marching_cubes
sys.modules["torchmcubes"] = shim

from tsr.system import TSR
from tsr.utils import resize_foreground, to_gradio_3d_orientation


def log(message):
    print(message, flush=True)


def texture_mesh(mesh, model, scene_code, resolution, portrait_path=None):
    from tsr.bake_texture import make_atlas, rasterize_position_atlas

    padding = round(max(2, resolution / 256))
    log(f"Unwrapping UV atlas ({resolution}px)...")
    atlas = make_atlas(mesh, resolution, padding)
    positions = rasterize_position_atlas(
        mesh, atlas["vmapping"], atlas["indices"], atlas["uvs"], resolution, padding
    ).reshape(-1, 4)
    valid = positions[:, 3] > 0
    rgba = np.zeros((resolution * resolution, 4), dtype=np.uint8)
    log(f"Baking {int(valid.sum())} texture pixels on GPU...")
    with torch.inference_mode():
        colors = model.renderer.query_triplane(
            model.decoder,
            torch.as_tensor(positions[valid, :3].copy(), device=scene_code.device),
            scene_code,
        )["color"].cpu().numpy()
    if portrait_path is not None:
        from scipy.ndimage import map_coordinates

        log("Projecting the approved portrait onto the front of the head...")
        source = np.array(Image.open(portrait_path).convert("RGBA")).astype(np.float32) / 255
        opaque_y, opaque_x = np.where(source[..., 3] > 0.5)
        bounds = mesh.bounds
        xyz = positions[valid, :3]
        u = (xyz[:, 1] - bounds[0, 1]) / mesh.extents[1]
        v = (bounds[1, 2] - xyz[:, 2]) / mesh.extents[2]
        px = opaque_x.min() + u * (opaque_x.max() - opaque_x.min())
        py = opaque_y.min() + v * (opaque_y.max() - opaque_y.min())
        photo = np.stack([
            map_coordinates(source[..., channel], [py, px], order=1, mode="constant", cval=0)
            for channel in range(4)
        ], axis=-1)
        smooth = lambda value: (value := np.clip(value, 0, 1)) ** 2 * (3 - 2 * value)
        # Depth avoids switching back to the blurry inferred texture in eye sockets
        # whose surface normals point sideways. Blend out around the sides/back.
        facing = smooth((xyz[:, 0] + 0.02) / 0.08)
        head = smooth(((1 - v) - 0.69) / 0.06)
        blend = (facing * head * photo[:, 3])[:, None]
        colors = colors * (1 - blend) + photo[:, :3] * blend
    rgba[valid, :3] = np.clip(colors * 255, 0, 255).astype(np.uint8)
    rgba[valid, 3] = 255
    texture = Image.fromarray(rgba.reshape(resolution, resolution, 4)).transpose(
        Image.Transpose.FLIP_TOP_BOTTOM
    )
    material = trimesh.visual.material.PBRMaterial(
        name="Hau portrait",
        baseColorTexture=texture,
        metallicFactor=0.0,
        roughnessFactor=0.85,
        alphaMode="OPAQUE",
    )
    return trimesh.Trimesh(
        vertices=mesh.vertices[atlas["vmapping"]],
        faces=atlas["indices"],
        vertex_normals=mesh.vertex_normals[atlas["vmapping"]],
        visual=trimesh.visual.TextureVisuals(uv=atlas["uvs"], material=material),
        process=False,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "public/img/root-test/hau-hero-v4.png")
    parser.add_argument("--output", type=Path, default=ROOT / "public/models/hau-portrait-local-v1.glb")
    parser.add_argument("--resolution", type=int, default=256)
    parser.add_argument("--texture-resolution", type=int, default=2048)
    parser.add_argument("--skip-bake", action="store_true")
    parser.add_argument("--project-face", action="store_true", help="Blend the original portrait into the front-facing head texture.")
    args = parser.parse_args()
    args.input = args.input.resolve()
    args.output = args.output.resolve()
    started = time.monotonic()
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU unavailable; this runner requires the local NVIDIA GPU.")
    log(f"GPU: {torch.cuda.get_device_name(0)}")
    source_hash = hashlib.sha256(args.input.read_bytes()).hexdigest()
    work = CACHE / "outputs" / source_hash[:12]
    work.mkdir(parents=True, exist_ok=True)
    log("Loading official stabilityai/TripoSR weights (cached after first run)...")
    config_path = hf_hub_download("stabilityai/TripoSR", "config.yaml")
    weight_path = hf_hub_download("stabilityai/TripoSR", "model.ckpt")
    cfg = OmegaConf.load(config_path)
    OmegaConf.resolve(cfg)
    model = TSR(cfg)
    # Restricted unpickler: do not execute arbitrary code from a checkpoint.
    weights = torch.load(weight_path, map_location="cpu", weights_only=True)
    model.load_state_dict(weights)
    del weights
    model = model.eval().to("cuda")
    model.renderer.set_chunk_size(8192)
    codes_path = work / "scene-codes.pt"
    with torch.inference_mode():
        if codes_path.exists():
            log("Reusing cached scene reconstruction...")
            codes = torch.load(codes_path, map_location="cuda", weights_only=True)
        else:
            portrait = Image.open(args.input).convert("RGBA")
            portrait = resize_foreground(portrait, 0.85)
            pixels = np.array(portrait).astype(np.float32) / 255
            rgb = pixels[..., :3] * pixels[..., 3:4] + (1 - pixels[..., 3:4]) * 0.5
            model_input = Image.fromarray((rgb * 255).astype(np.uint8))
            log("Reconstructing geometry from the portrait...")
            codes = model([model_input], device="cuda")
            torch.save(codes.cpu(), codes_path)
        log(f"Extracting mesh at {args.resolution}³ resolution...")
        mesh = model.extract_mesh(codes, has_vertex_color=True, resolution=args.resolution)[0]
        mesh.fix_normals()
        mesh.export(work / "mesh-canonical.ply")
        texture_baked = False
        if not args.skip_bake:
            mesh = texture_mesh(mesh, model, codes[0], args.texture_resolution, args.input if args.project_face else None)
            texture_baked = True
    # Official viewer orientation is Y up, front toward -Z; turn to +Z for Three.js.
    # Keep the crop from the
    # supplied portrait; this is an upper-body model, not invented full legs.
    to_gradio_3d_orientation(mesh)
    mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi, [0, 1, 0]))
    mesh.apply_scale(1.2 / mesh.extents[1])
    bounds = mesh.bounds
    mesh.apply_translation([-bounds[:, 0].mean(), -bounds[0, 1], -bounds[:, 2].mean()])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    def baked_materials(tree):
        # NeRF color already contains lighting. Extra PBR lighting accentuates
        # reconstruction noise; glTF's standard unlit material retains that color.
        if args.project_face:
            tree.setdefault("extensionsUsed", []).append("KHR_materials_unlit")
            for material in tree.get("materials", []):
                material.setdefault("extensions", {})["KHR_materials_unlit"] = {}

    mesh.export(args.output, file_type="glb", tree_postprocessor=baked_materials)
    report = {
        "generator": "TripoSR (local, static mesh)",
        "upstream_commit": subprocess.check_output(["git", "-C", str(UPSTREAM), "rev-parse", "HEAD"], text=True).strip(),
        "input": str(args.input.relative_to(ROOT)),
        "input_sha256": source_hash,
        "output": str(args.output.relative_to(ROOT)),
        "vertices": len(mesh.vertices),
        "triangles": len(mesh.faces),
        "texture_resolution": args.texture_resolution if texture_baked else None,
        "front_face_texture_projected": args.project_face and texture_baked,
        "baked_unlit_material": args.project_face,
        "bytes": args.output.stat().st_size,
        "height": float(mesh.extents[1]),
        "seconds": round(time.monotonic() - started, 1),
        "limitations": "Single-image reconstruction; unseen surfaces inferred; no rig or body animation; face likeness needs visual review.",
    }
    (work / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    log(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
