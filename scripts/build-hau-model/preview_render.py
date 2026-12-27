"""Fast pure-numpy software 3D renderer for visual QA of sculpted meshes & textures."""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image


def render_turntable_view(
    meshes: list[dict],
    cam_pos: tuple[float, float, float],
    target: tuple[float, float, float],
    fov_deg: float = 28.0,
    width: int = 512,
    height: int = 580,
    bg_rgb: tuple[int, int, int] = (24, 27, 34),
    clay_mode: bool = False,
) -> Image.Image:
    """Vectorized scanline/barycentric Z-buffered software renderer with texture & studio 3-point lighting."""
    eye = np.array(cam_pos, dtype=np.float64)
    tgt = np.array(target, dtype=np.float64)
    fwd = tgt - eye
    fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, np.array([0.0, 1.0, 0.0]))
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)

    f = 1.0 / np.tan(np.deg2rad(fov_deg) * 0.5)
    aspect = width / height

    fb = np.zeros((height, width, 3), dtype=np.float32)
    fb[..., 0], fb[..., 1], fb[..., 2] = bg_rgb[0] / 255.0, bg_rgb[1] / 255.0, bg_rgb[2] / 255.0
    zbuf = np.full((height, width), 1e9, dtype=np.float32)

    # Studio 3-point light directions (world space)
    l_key = np.array([0.45, 0.55, 0.70]); l_key /= np.linalg.norm(l_key)
    l_fill = np.array([-0.65, 0.25, 0.55]); l_fill /= np.linalg.norm(l_fill)
    l_rim = np.array([0.15, 0.55, -0.82]); l_rim /= np.linalg.norm(l_rim)

    for m in meshes:
        pos = m["positions"].astype(np.float64)
        nrm = m["normals"].astype(np.float64)
        uv = m["uvs"].astype(np.float64)
        tris = m["indices"].reshape(-1, 3)
        tex = None if clay_mode else m.get("tex_arr")  # float32 [0..1]
        base_col = np.array([0.78, 0.75, 0.72], dtype=np.float32) if clay_mode else np.array(m.get("color", (0.8, 0.8, 0.8)), dtype=np.float32)
        alpha = float(m.get("alpha", 1.0))
        if clay_mode and alpha < 0.9:
            continue
        rough = 0.55 if clay_mode else float(m.get("roughness", 0.6))
        metal = 0.0 if clay_mode else float(m.get("metallic", 0.0))

        # Transform vertices to camera space
        rel = pos - eye[None, :]
        cx = rel @ right
        cy = rel @ up
        cz = rel @ fwd  # > 0 in front of camera

        # Project to screen
        inv_z = 1.0 / np.maximum(cz, 0.02)
        sx = ((cx * f / aspect) * inv_z * 0.5 + 0.5) * width
        sy = (0.5 - (cy * f) * inv_z * 0.5) * height

        # Triangle vertices
        i0, i1, i2 = tris[:, 0], tris[:, 1], tris[:, 2]
        # Backface cull (skip for double-sided transparent lenses)
        x0, y0, z0 = sx[i0], sy[i0], cz[i0]
        x1, y1, z1 = sx[i1], sy[i1], cz[i1]
        x2, y2, z2 = sx[i2], sy[i2], cz[i2]
        area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)

        keep = (z0 > 0.04) & (z1 > 0.04) & (z2 > 0.04)
        if m.get("double_sided", False):
            keep &= np.abs(area) > 0.05
        else:
            # In screen coords (Y down), CCW front-facing triangles have negative signed area
            keep &= area < -0.05

        idx_keep = np.where(keep)[0]
        if len(idx_keep) == 0:
            continue

        # Sort back-to-front if transparent
        if alpha < 0.99:
            tri_z = (z0[idx_keep] + z1[idx_keep] + z2[idx_keep]) / 3.0
            idx_keep = idx_keep[np.argsort(-tri_z)]

        # Precompute per-vertex view dir for specular
        vdir = eye[None, :] - pos
        vdir /= np.maximum(np.linalg.norm(vdir, axis=1, keepdims=True), 1e-8)

        # Compute per-vertex shading factors (fast Gouraud + textured albedo!)
        nd_k = np.maximum(nrm @ l_key, 0.0)
        nd_f = np.maximum(nrm @ l_fill, 0.0)
        nd_r = np.maximum(nrm @ l_rim, 0.0)
        hemi = 0.28 + 0.14 * np.clip(nrm[:, 1], -1.0, 1.0)
        diff = hemi + 0.62 * nd_k + 0.24 * nd_f + 0.22 * nd_r

        h_k = l_key[None, :] + vdir
        h_k /= np.maximum(np.linalg.norm(h_k, axis=1, keepdims=True), 1e-8)
        shininess = max(4.0, 2.0 / max(rough ** 2, 0.02) - 2.0)
        spec = (np.maximum((nrm * h_k).sum(axis=1), 0.0) ** min(shininess, 128.0)) * (0.14 + 0.65 * metal) * (1.0 - 0.6 * rough)

        tex_h, tex_w = (tex.shape[0], tex.shape[1]) if tex is not None else (0, 0)

        for t_i in idx_keep:
            a0, a1, a2 = int(i0[t_i]), int(i1[t_i]), int(i2[t_i])
            px0, py0, pz0 = x0[t_i], y0[t_i], z0[t_i]
            px1, py1, pz1 = x1[t_i], y1[t_i], z1[t_i]
            px2, py2, pz2 = x2[t_i], y2[t_i], z2[t_i]

            minx = max(0, int(np.floor(min(px0, px1, px2))))
            maxx = min(width - 1, int(np.ceil(max(px0, px1, px2))))
            miny = max(0, int(np.floor(min(py0, py1, py2))))
            maxy = min(height - 1, int(np.ceil(max(py0, py1, py2))))
            if minx > maxx or miny > maxy:
                continue

            xs = np.arange(minx, maxx + 1, dtype=np.float64) + 0.5
            ys = np.arange(miny, maxy + 1, dtype=np.float64) + 0.5
            GX, GY = np.meshgrid(xs, ys)

            inv_a = 1.0 / area[t_i]
            w0 = ((px1 - GX) * (py2 - GY) - (py1 - GY) * (px2 - GX)) * inv_a
            w1 = ((px2 - GX) * (py0 - GY) - (py2 - GY) * (px0 - GX)) * inv_a
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not np.any(inside):
                continue

            iz = w0 * pz0 + w1 * pz1 + w2 * pz2
            sub_z = zbuf[miny:maxy + 1, minx:maxx + 1]
            vis = inside & (iz < sub_z)
            if not np.any(vis):
                continue

            if alpha >= 0.99:
                sub_z[vis] = iz[vis]

            wv0, wv1, wv2 = w0[vis], w1[vis], w2[vis]
            d_val = (wv0 * diff[a0] + wv1 * diff[a1] + wv2 * diff[a2]).astype(np.float32)
            s_val = (wv0 * spec[a0] + wv1 * spec[a1] + wv2 * spec[a2]).astype(np.float32)

            if tex is not None:
                tu = (wv0 * uv[a0, 0] + wv1 * uv[a1, 0] + wv2 * uv[a2, 0]) % 1.0
                tv = (wv0 * uv[a0, 1] + wv1 * uv[a1, 1] + wv2 * uv[a2, 1]) % 1.0
                tx = np.clip((tu * (tex_w - 1)).astype(np.int32), 0, tex_w - 1)
                ty = np.clip((tv * (tex_h - 1)).astype(np.int32), 0, tex_h - 1)
                albedo = tex[ty, tx]
            else:
                albedo = base_col[None, :]

            lit = albedo * d_val[:, None] + s_val[:, None] * (albedo if metal > 0.5 else 1.0)
            # Soft ACES-ish tone curve
            lit = lit / (lit + 0.42) * 1.38
            lit = np.clip(lit, 0.0, 1.0)

            sub_fb = fb[miny:maxy + 1, minx:maxx + 1]
            if alpha >= 0.99:
                sub_fb[vis] = lit
            else:
                sub_fb[vis] = sub_fb[vis] * (1.0 - alpha) + lit * alpha

    return Image.fromarray(np.clip(fb * 255.0, 0, 255).astype(np.uint8), mode="RGB")
