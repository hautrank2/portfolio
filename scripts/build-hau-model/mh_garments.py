"""Tailored Studio & Đà Lạt garments draped directly onto MakeHuman's posed body topology + detailed sneakers."""
from __future__ import annotations

import numpy as np
from body_sculpt import _rounded_box_mesh
from glb_writer import compute_smooth_normals, merge_meshes
from head_sculpt import _catmull_rom, _sweep_tube
from mh_loader import MakeHumanRiggedMesh, catmull_clark_subdivide, quads_to_gl_mesh


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _compute_quad_normals(verts: np.ndarray, faces: list[list[int]]) -> np.ndarray:
    tris = []
    for f in faces:
        for k in range(1, len(f) - 1):
            tris.append([f[0], f[k], f[k + 1]])
    return compute_smooth_normals(verts, np.array(tris, dtype=np.uint32).reshape(-1)).astype(np.float64)


def _laplacian_smooth_verts(
    verts: np.ndarray,
    faces: list[list[int]],
    iters: int = 3,
    strength: float = 0.45,
    pin_mask: np.ndarray | None = None,
) -> np.ndarray:
    """Smooth mesh positions along quad adjacency to turn tight body-conforming skin into realistic draped fabric!"""
    n = len(verts)
    nbrs: list[set[int]] = [set() for _ in range(n)]
    for f in faces:
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            nbrs[a].add(b)
            nbrs[b].add(a)

    # Identify boundary edges so sleeve cuffs / hems / jacket front opening stay crisp!
    edge_cnt: dict[tuple[int, int], int] = {}
    for f in faces:
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            e = (a, b) if a < b else (b, a)
            edge_cnt[e] = edge_cnt.get(e, 0) + 1
    boundary = np.zeros(n, dtype=bool)
    for (a, b), c in edge_cnt.items():
        if c == 1:
            boundary[a] = True
            boundary[b] = True

    out = verts.copy()
    for _ in range(iters):
        nxt = out.copy()
        for i in range(n):
            if not nbrs[i] or (pin_mask is not None and pin_mask[i]):
                continue
            avg = out[list(nbrs[i])].mean(axis=0)
            w = strength * (0.25 if boundary[i] else 1.0)
            nxt[i] = out[i] * (1.0 - w) + avg * w
        out = nxt
    return out


def _add_shell_thickness(
    pos: np.ndarray,
    nrm: np.ndarray,
    uv: np.ndarray,
    idx: np.ndarray,
    thickness: float = 0.0045,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Add crisp inner lining + stitched rim border along open boundaries (jacket lapels, hems, cuffs)."""
    n_v = len(pos)
    tris = idx.reshape(-1, 3)

    # Find directed boundary half-edges (appear once)
    edge_map: dict[tuple[int, int], int] = {}
    for t in tris:
        for a, b in ((int(t[0]), int(t[1])), (int(t[1]), int(t[2])), (int(t[2]), int(t[0]))):
            edge_map[(a, b)] = edge_map.get((a, b), 0) + 1
    b_edges = [(a, b) for (a, b) in edge_map if (b, a) not in edge_map]

    inner_pos = pos - nrm * thickness
    inner_tris = tris[:, [0, 2, 1]] + n_v

    rim_tris = []
    for a, b in b_edges:
        ia, ib = a + n_v, b + n_v
        rim_tris.append([a, ib, b])
        rim_tris.append([a, ia, ib])

    all_pos = np.vstack([pos, inner_pos]).astype(np.float32)
    all_uv = np.vstack([uv, uv]).astype(np.float32)
    parts_idx = [tris, inner_tris]
    if rim_tris:
        parts_idx.append(np.array(rim_tris, dtype=np.uint32))
    all_idx = np.vstack(parts_idx).reshape(-1).astype(np.uint32)
    return all_pos, compute_smooth_normals(all_pos, all_idx), all_uv, all_idx


def _planar_fabric_uvs(verts: np.ndarray, scale: float = 2.6) -> np.ndarray:
    """Clean cylindrical/box fabric UV mapping so cotton/suede/denim weaves never stretch!"""
    th = np.arctan2(verts[:, 0], verts[:, 2])
    u = (th / (2.0 * np.pi) + 0.5) * scale
    v = verts[:, 1] * scale
    return np.stack([u, v], axis=-1).astype(np.float32)


def _extract_tights_region(
    mh: MakeHumanRiggedMesh,
    face_filter,
) -> tuple[np.ndarray, list[list[int]], list[list[np.ndarray]]]:
    """Extract a clean compact quad submesh from MakeHuman's rigged helper-tights."""
    raw_faces = mh.groups_faces["helper-tights"]
    kept = []
    for f in raw_faces:
        pts = mh.verts[[vi for vi, _ in f]]
        if face_filter(pts):
            kept.append(f)
    used = sorted({vi for f in kept for vi, _ in f})
    vmap = {old: new for new, old in enumerate(used)}
    verts = mh.verts[used].copy()
    faces = [[vmap[vi] for vi, _ in f] for f in kept]
    fuvs = [[mh.uvs_raw[ti] for _, ti in f] for f in kept]
    return verts, faces, fuvs


def _relax_garment_drape(
    verts: np.ndarray,
    faces: list[list[int]],
    is_jacket: bool = False,
) -> np.ndarray:
    """Transform body-hugging tights into relaxed, naturally draped streetwear outerwear/sweater!"""
    nrm = _compute_quad_normals(verts, faces)
    v = verts.copy()

    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    # Base fabric offset: relaxed cotton sweatshirt (~1.2-1.8cm) or structured suede jacket (~1.7-2.4cm)!
    base_off = 0.0175 if is_jacket else 0.0125
    # Extra relaxed ease on mid-torso/waist (bridging concave waist & lower ribs so it drapes straight like real clothing!)
    is_torso = np.abs(x) < 0.20
    waist_ease = (0.015 if is_jacket else 0.012) * np.exp(-((y - 1.12) / 0.14) ** 2) * is_torso
    chest_ease = (0.008 if is_jacket else 0.005) * np.exp(-((y - 1.32) / 0.10) ** 2) * is_torso
    # Taper offset cleanly near neckline so collar sits snug against the MakeHuman neck!
    neck_taper = _smoothstep(1.445, 1.365, y)
    # Taper gently right at wrists so ribbed cuffs frame the MakeHuman hands cleanly!
    is_arm = np.abs(x) >= 0.19
    wrist_taper = np.where(is_arm, _smoothstep(0.82, 0.90, y) * 0.45 + 0.55, 1.0)

    off = (base_off + waist_ease + chest_ease) * neck_taper * wrist_taper
    v += nrm * off[:, None]

    # Smooth heavily across torso/waist to erase skin-tight pec/navel indentations -> true hung cloth!
    v = _laplacian_smooth_verts(v, faces, iters=6 if is_jacket else 5, strength=0.52)

    # Sculpt realistic subtle gravity cloth creases (elbow bends, armpit tension, waist hem gather!)
    nrm2 = _compute_quad_normals(v, faces)
    x2, y2, z2 = v[:, 0], v[:, 1], v[:, 2]
    th = np.arctan2(x2, z2)

    # Subtle diagonal drape folds across front/back torso
    torso_env = _smoothstep(0.22, 0.14, np.abs(x2)) * _smoothstep(1.38, 1.24, y2) * _smoothstep(0.90, 1.00, y2)
    torso_folds = (
        0.0032 * np.sin(th * 6.0 + y2 * 18.0)
        + 0.0018 * np.cos(th * 11.0 - y2 * 24.0)
    ) * torso_env

    # Subtle realistic sleeve creases near inner elbow (y ~ 1.08) and stacked drape above wrist cuff (y ~ 0.89)!
    arm_env = _smoothstep(0.18, 0.24, np.abs(x2))
    elbow_folds = 0.0028 * np.sin((y2 - 1.09) * 95.0) * np.exp(-((y2 - 1.09) / 0.045) ** 2) * arm_env
    cuff_stack = 0.0034 * np.sin((y2 - 0.89) * 110.0) * np.exp(-((y2 - 0.89) / 0.032) ** 2) * arm_env

    # Slight relaxed blouson gather above waistband on Studio sweatshirt (matching hau-hero-v4.png!)
    hem_gather = (0.0055 if not is_jacket else 0.0015) * np.exp(-((y2 - 1.01) / 0.035) ** 2) * torso_env

    v += nrm2 * (torso_folds + elbow_folds + cuff_stack + hem_gather)[:, None]
    return v


def build_mh_studio_top(mh: MakeHumanRiggedMesh) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build relaxed matte black crewneck sweatshirt directly from posed MakeHuman torso & sleeves!"""
    # Keep upper body from neck collar (y <= 1.445) down to sweater hem (y >= 0.965) and arms down to wrists (y >= 0.855)!
    def top_filter(pts: np.ndarray) -> bool:
        cy = float(pts[:, 1].mean())
        cx = float(np.abs(pts[:, 0]).mean())
        if cy > 1.448:
            return False
        if cx > 0.19:
            return cy >= 0.855  # long sleeves stopping cleanly right at the MakeHuman wrists!
        return cy >= 0.968      # torso hem draping cleanly over trouser waistband!

    verts, faces, fuvs = _extract_tights_region(mh, top_filter)
    # Catmull-Clark subdivide for silky high-res cloth creases!
    verts, faces, fuvs = catmull_clark_subdivide(verts, faces, fuvs)
    verts = _relax_garment_drape(verts, faces, is_jacket=False)

    pos, nrm, _, idx = quads_to_gl_mesh(verts, faces, fuvs)
    uv = _planar_fabric_uvs(pos, scale=2.8)
    # Give crisp 4.5mm fabric thickness at neckline, hem & cuffs!
    shell = _add_shell_thickness(pos, nrm, uv, idx, thickness=0.0045)

    parts = [shell]

    # Add sculpted thick ribbed crewneck collar ring hugging cleanly around the MakeHuman neck!
    neck_c = mh.group_center("joint-neck")
    th_r = np.linspace(0.0, 2.0 * np.pi, 56, endpoint=False)
    # Collar dips slightly lower in front (classic crewneck!) and hugs snugly against the neck
    collar_pts = np.stack([
        0.070 * np.sin(th_r),
        1.434 - 0.024 * np.clip(np.cos(th_r), 0.0, 1.0) ** 1.5,
        neck_c[2] + 0.018 + 0.064 * np.cos(th_r),
    ], axis=-1)
    parts.append(_sweep_tube(collar_pts, np.full(len(collar_pts), 0.0095), np.full(len(collar_pts), 0.0135), n_sides=12, closed_loop=True))

    return merge_meshes(parts)


def build_mh_dalat_top(mh: MakeHumanRiggedMesh) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build Đà Lạt brown suede moto jacket + inner white tee + black crossbody bag directly on MakeHuman!"""
    # --- 1. Inner Off-White Crewneck Tee (visible at neck & down open jacket front!) ---
    def tee_filter(pts: np.ndarray) -> bool:
        cy = float(pts[:, 1].mean())
        cx = float(np.abs(pts[:, 0]).mean())
        return (cy <= 1.445) and (cy >= 0.975) and (cx < 0.21)

    tv, tf, tuv = _extract_tights_region(mh, tee_filter)
    tv, tf, tuv = catmull_clark_subdivide(tv, tf, tuv)
    tnrm = _compute_quad_normals(tv, tf)
    tv = tv + tnrm * 0.0075
    tv = _laplacian_smooth_verts(tv, tf, iters=3, strength=0.45)
    tpos, tnrm_g, _, tidx = quads_to_gl_mesh(tv, tf, tuv)
    inner_tee = (tpos, tnrm_g, _planar_fabric_uvs(tpos, 2.4), tidx)

    # --- 2. Open-Front Brown Weathered Suede Moto Jacket (draped directly over posed MakeHuman upper body!) ---
    def jacket_filter(pts: np.ndarray) -> bool:
        cy = float(pts[:, 1].mean())
        cx = float(pts[:, 0].mean())
        cz = float(pts[:, 2].mean())
        if cy > 1.456:
            return False
        if abs(cx) > 0.19:
            return cy >= 0.858  # jacket sleeves down to MakeHuman wrists!
        if cy < 0.895:          # jacket hem falls naturally to mid-hip (matching img-8587.webp!)
            return False
        # Clean stylish open front center gap (reveals white tee down front sternum!)
        open_half = 0.018 + 0.022 * np.clip((1.42 - cy) / 0.52, 0.0, 1.0)
        if cz > 0.04 and abs(cx) < open_half:
            return False
        return True

    jv, jf, juv = _extract_tights_region(mh, jacket_filter)
    jv, jf, juv = catmull_clark_subdivide(jv, jf, juv)
    jv = _relax_garment_drape(jv, jf, is_jacket=True)
    jpos, jnrm, _, jidx = quads_to_gl_mesh(jv, jf, juv)
    juv_flat = _planar_fabric_uvs(jpos, scale=2.5)
    jacket_shell = _add_shell_thickness(jpos, jnrm, juv_flat, jidx, thickness=0.0065)

    jacket_parts = [jacket_shell]
    metal_parts = []

    # Stand moto collar hugging cleanly around back & sides of MakeHuman neck (open slightly at front!)
    neck_c = mh.group_center("joint-neck")
    th_col = np.linspace(0.24, 2.0 * np.pi - 0.24, 44)
    col_pts = np.stack([
        0.078 * np.sin(th_col),
        1.454 - 0.014 * np.clip(np.cos(th_col), 0.0, 1.0),
        neck_c[2] + 0.020 + 0.072 * np.cos(th_col),
    ], axis=-1)
    jacket_parts.append(_sweep_tube(col_pts, np.full(len(col_pts), 0.0085), np.full(len(col_pts), 0.022), n_sides=10))
    # Two metallic moto collar snap buttons
    for sy_s in (1.452, 1.438):
        metal_parts.append(_rounded_box_mesh((0.025, sy_s, neck_c[2] + 0.092), (0.009, 0.009, 0.004), bevel=0.0035, nu=12, nv=8))

    # Measure front chest surface Z directly on the jacket mesh so pockets, zippers & crossbody strap NEVER clip!
    chest_pts = jpos[(jpos[:, 1] > 1.24) & (jpos[:, 1] < 1.32) & (jpos[:, 2] > 0.05)]
    z_chest = float(np.percentile(chest_pts[:, 2], 92)) if len(chest_pts) else 0.128

    # Dual horizontal chest zip-welt pockets (iconic detail from img-1260.webp & img-1283.webp!)
    for side in (-1.0, 1.0):
        welt = _catmull_rom(np.array([
            [side * 0.055, 1.295, z_chest + 0.004],
            [side * 0.092, 1.298, z_chest - 0.002],
            [side * 0.130, 1.292, z_chest - 0.016],
        ]), samples_per_seg=4)
        jacket_parts.append(_sweep_tube(welt, np.full(len(welt), 0.0045), np.full(len(welt), 0.0065), n_sides=8))
        metal_parts.append(_sweep_tube(welt + np.array([0.0, -0.003, 0.003]), np.full(len(welt), 0.0018), np.full(len(welt), 0.0018), n_sides=6))
        # Tiny metal zipper pull tab on inner end of each chest pocket
        metal_parts.append(_rounded_box_mesh((side * 0.056, 1.287, z_chest + 0.007), (0.005, 0.014, 0.003), bevel=0.0015, nu=10, nv=8))

    # Center metal zipper tracks along both front opening edges
    for side in (-1.0, 1.0):
        ys = np.linspace(1.425, 0.910, 14)
        z_curve = []
        x_curve = []
        for yv in ys:
            band = jpos[(np.abs(jpos[:, 1] - yv) < 0.025) & (jpos[:, 2] > 0.04) & (jpos[:, 0] * side > 0.010)]
            if len(band):
                # Closest edge vertex to center opening
                e_pt = band[np.argmin(np.abs(band[:, 0]))]
                x_curve.append(float(e_pt[0]))
                z_curve.append(float(e_pt[2]) + 0.004)
            else:
                x_curve.append(side * 0.026)
                z_curve.append(z_chest)
        z_line = _catmull_rom(np.stack([x_curve, ys, z_curve], axis=-1), samples_per_seg=3)
        metal_parts.append(_sweep_tube(z_line, np.full(len(z_line), 0.0024), np.full(len(z_line), 0.0024), n_sides=6))

    # --- 3. Iconic Black Crossbody Messenger Bag (surface-fitted to actual jacket mesh so ZERO clipping!) ---
    bag_parts = []
    # Sample exact jacket surface radius along the diagonal crossbody path!
    back_pts = jpos[(jpos[:, 1] > 1.10) & (jpos[:, 1] < 1.32) & (jpos[:, 2] < -0.04)]
    z_back = float(np.percentile(back_pts[:, 2], 8)) if len(back_pts) else -0.120

    strap_pts = np.array([
        [0.118, 1.426, 0.050],          # top over character's left shoulder (+X)
        [0.068, 1.310, z_chest + 0.012],# upper chest diagonal
        [-0.014, 1.190, z_chest + 0.012],# center sternum
        [-0.095, 1.070, z_chest + 0.008],# lower right ribcage
        [-0.162, 0.965, 0.098],         # front bag anchor (-X hip)
        [-0.205, 0.915, 0.008],         # around bag side
        [-0.175, 0.960, -0.095],        # back hip anchor
        [-0.075, 1.100, z_back - 0.014],# diagonal up across back
        [0.045, 1.275, z_back - 0.014], # upper back
        [0.114, 1.424, -0.056],         # back top of left shoulder
    ], dtype=np.float64)
    strap_curve = _catmull_rom(np.vstack([strap_pts, strap_pts[0:1]]), samples_per_seg=6)[:-1]
    bag_parts.append(_sweep_tube(
        strap_curve,
        np.full(len(strap_curve), 0.0185),
        np.full(len(strap_curve), 0.0038),
        n_sides=10,
        closed_loop=True,
        radial_center=np.array([0.0, 1.18, 0.0]),
    ))
    # Rectangular flap messenger bag resting snugly at viewer's left hip (-X)
    bag_parts.append(_rounded_box_mesh((-0.188, 0.875, 0.042), (0.070, 0.175, 0.192), bevel=0.015, rot_y=0.38, rot_z=-0.06, nu=22, nv=16))
    bag_parts.append(_rounded_box_mesh((-0.195, 0.898, 0.050), (0.074, 0.115, 0.196), bevel=0.012, rot_y=0.38, rot_z=-0.05, nu=20, nv=14))
    metal_parts.append(_rounded_box_mesh((-0.145, 0.992, 0.108), (0.036, 0.025, 0.008), bevel=0.003, rot_y=-0.45, rot_z=-0.65, nu=14, nv=10))

    return merge_meshes(jacket_parts), inner_tee, merge_meshes(bag_parts), merge_meshes(metal_parts)


def build_mh_trousers(mh: MakeHumanRiggedMesh, wide_leg: bool = False) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build tailored charcoal pleated trousers (Studio) or wide-leg dark denim (Đà Lạt) directly on MakeHuman legs!"""
    hem_y = 0.052 if wide_leg else 0.066

    def pants_filter(pts: np.ndarray) -> bool:
        cy = float(pts[:, 1].mean())
        cx = float(np.abs(pts[:, 0]).mean())
        # Exclude hands/arms hanging beside hips! (Arms are at |X| > 0.22 around hip/thigh height)
        if cx > 0.22 and cy > 0.62:
            return False
        return (cy <= 1.032) and (cy >= hem_y)

    pv, pf, puv = _extract_tights_region(mh, pants_filter)
    pv, pf, puv = catmull_clark_subdivide(pv, pf, puv)
    nrm = _compute_quad_normals(pv, pf)

    # Relax MakeHuman tight leg topology into real draped tailored trousers / wide-leg denim!
    # Key: trousers drape fuller & straighter from hip/thigh down to ankle instead of shrinking tightly at knees/calves!
    y = pv[:, 1]
    t_leg = np.clip((0.90 - y) / (0.90 - hem_y), 0.0, 1.0)
    if wide_leg:
        # Wide-leg streetwear denim (img-8587.webp): substantial outward drape all the way down to shoe break!
        off = 0.014 + 0.032 * (t_leg ** 0.72) + 0.010 * np.exp(-((y - 0.12) / 0.08) ** 2)
    else:
        # Tailored modern relaxed-straight charcoal trousers (hau-hero-v4.png)!
        off = 0.011 + 0.018 * (t_leg ** 0.80) + 0.005 * np.exp(-((y - 0.12) / 0.07) ** 2)

    # Keep waistband snug at top (y > 0.99)
    waist_snug = _smoothstep(1.035, 0.960, y) * 0.65 + 0.35
    pv = pv + nrm * (off * waist_snug)[:, None]

    # Generous Laplacian cloth smoothing erases calf/knee muscle contours -> crisp straight hung trouser drape!
    pv = _laplacian_smooth_verts(pv, pf, iters=9 if wide_leg else 7, strength=0.55)

    # Sculpt subtle twin front trouser pleats (Studio) & natural knee/ankle drape folds!
    nrm2 = _compute_quad_normals(pv, pf)
    x2, y2, z2 = pv[:, 0], pv[:, 1], pv[:, 2]
    fold = np.zeros_like(y2)
    if not wide_leg:
        # Crisp front vertical dress-trouser crease along center of each leg!
        leg_cx = np.sign(x2) * np.interp(y2, [0.06, 0.90], [0.102, 0.088])
        crease = np.exp(-((x2 - leg_cx) / 0.016) ** 2) * (z2 > 0.02) * _smoothstep(1.00, 0.86, y2) * _smoothstep(0.07, 0.18, y2)
        fold += 0.0045 * crease
    # Soft knee-back creases & hem break stacking over sneakers!
    knee_back = 0.0026 * np.sin((y2 - 0.48) * 75.0) * np.exp(-((y2 - 0.48) / 0.045) ** 2) * (z2 < 0.0)
    ankle_break = (0.0065 if wide_leg else 0.0038) * np.sin((y2 - 0.11) * 85.0) * np.exp(-((y2 - 0.11) / 0.040) ** 2)
    pv = pv + nrm2 * (fold + knee_back + ankle_break)[:, None]

    pos, nrm_g, _, idx = quads_to_gl_mesh(pv, pf, puv)
    uv = _planar_fabric_uvs(pos, scale=2.6)
    shell = _add_shell_thickness(pos, nrm_g, uv, idx, thickness=0.004)
    parts = [shell]

    # Add sculpted waistband & front button (Studio)
    top_ring = pos[pos[:, 1] > 1.010]
    if len(top_ring) and not wide_leg:
        z_front = float(np.percentile(top_ring[:, 2], 95))
        parts.append(_rounded_box_mesh((0.010, 1.018, z_front + 0.003), (0.014, 0.014, 0.005), bevel=0.004, nu=12, nv=8))

    return merge_meshes(parts)


def build_mh_sneakers(mh: MakeHumanRiggedMesh) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build detailed multi-part modern off-white/light-grey sneakers ergonomically fitted to MakeHuman feet!"""
    upper_parts, sole_parts, accent_parts = [], [], []

    for side, j_ankle, j_ball in ((1.0, "joint-l-ankle", "joint-l-foot-1"), (-1.0, "joint-r-ankle", "joint-r-foot-1")):
        p_ank = mh.group_center(j_ankle)
        p_ball = mh.group_center(j_ball)
        fx = float(0.5 * (p_ank[0] + p_ball[0]))
        fz_mid = float(0.5 * (p_ank[2] + p_ball[2]))
        yaw = float(np.arctan2(p_ball[0] - p_ank[0], max(p_ball[2] - p_ank[2], 0.05)))
        cy, sy = np.cos(yaw), np.sin(yaw)

        def to_world(lx: np.ndarray, ly: np.ndarray, lz: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
            return fx + lx * cy + lz * sy, ly, fz_mid - lx * sy + lz * cy

        def shoe_volume(
            y_bot: float,
            y_top: float,
            z_back: float,
            z_front: float,
            w_heel: float,
            w_ball: float,
            h_fn,
            nu: int = 48,
            nv: int = 22,
        ):
            u = np.linspace(0.0, 1.0, nu)
            v = np.linspace(-np.pi, np.pi, nv)
            U, V = np.meshgrid(u, v)
            w_u = np.interp(U, [0.0, 0.08, 0.24, 0.54, 0.78, 0.93, 1.0], [0.0, w_heel * 0.85, w_heel, w_ball * 0.94, w_ball, w_ball * 0.62, 0.0])
            h_u = h_fn(U)
            z_u = z_back + (z_front - z_back) * U
            sv, cv = np.sin(V), np.cos(V)
            top_y = y_bot + (y_top - y_bot) * 0.34 + h_u * (np.maximum(sv, 0.0) ** 0.76)
            bot_y = y_bot + (y_top - y_bot) * 0.34 * (1.0 + sv * 0.96)
            ly = np.maximum(np.where(sv >= 0.0, top_y, bot_y), y_bot)
            # Anatomical medial arch contour
            arch_x = side * (-0.0045 * np.sin(U * np.pi))
            lx = arch_x + w_u * cv * (1.0 - 0.14 * np.clip(sv, 0.0, 1.0))

            wx, wy, wz = to_world(lx, ly, z_u)
            pos = np.stack([wx, wy, wz], axis=-1).reshape(-1, 3).astype(np.float32)
            UU, VV = np.meshgrid(np.linspace(0, 2, nu, dtype=np.float32), np.linspace(0, 1, nv, dtype=np.float32))
            uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
            vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
            i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
            tris = np.stack([np.stack([i00, i11, i10], axis=-1), np.stack([i00, i01, i11], axis=-1)], axis=-2).reshape(-1, 3)
            idx = tris.reshape(-1).astype(np.uint32)
            return pos, compute_smooth_normals(pos, idx), uv, idx

        # 1. Dark rubber treaded outsole (Y = 0.000 .. 0.009)
        accent_parts.append(shoe_volume(0.000, 0.009, -0.106, 0.168, 0.044, 0.053, lambda u: np.full_like(u, 0.006), 38, 14))
        # 2. Sculpted layered off-white foam midsole with subtle heel wedge (Y = 0.006 .. 0.035)
        sole_parts.append(shoe_volume(
            0.006, 0.035, -0.110, 0.172, 0.047, 0.055,
            lambda u: np.interp(u, [0.0, 0.22, 0.65, 1.0], [0.025, 0.026, 0.019, 0.014]),
            44, 18,
        ))
        # 3. Clean leather/mesh upper body (Y = 0.026 .. 0.095)
        upper_parts.append(shoe_volume(
            0.026, 0.068, -0.098, 0.164, 0.043, 0.051,
            lambda u: np.interp(u, [0.0, 0.12, 0.30, 0.55, 0.78, 0.94, 1.0], [0.054, 0.064, 0.057, 0.044, 0.027, 0.014, 0.006]),
            48, 22,
        ))
        # 4. Suede mudguard overlay wrapping around toe box & side panels!
        accent_parts.append(shoe_volume(
            0.028, 0.048, 0.040, 0.167, 0.050, 0.0525,
            lambda u: np.interp(u, [0.0, 0.40, 0.85, 1.0], [0.024, 0.022, 0.014, 0.006]),
            36, 14,
        ))
        # 5. Padded collar + raised sneaker tongue
        ankle_pts = np.array([[0.0, 0.065, -0.034], [0.0, 0.106, -0.040]])
        wx_a, wy_a, wz_a = to_world(ankle_pts[:, 0], ankle_pts[:, 1], ankle_pts[:, 2])
        upper_parts.append(_sweep_tube(np.stack([wx_a, wy_a, wz_a], axis=-1), np.array([0.043, 0.040]), np.array([0.050, 0.044]), n_sides=20, up_hint=np.array([0.0, 0.0, 1.0])))

        # 6. Criss-cross flat 3D shoelaces across vamp + heel tab!
        for k in range(5):
            zl = 0.015 + k * 0.021
            yl = 0.078 - k * 0.0075
            l1 = np.array([[-0.022, yl, zl], [0.0, yl + 0.005, zl + 0.008], [0.022, yl - 0.002, zl + 0.014]])
            l2 = np.array([[0.022, yl, zl], [0.0, yl + 0.005, zl + 0.008], [-0.022, yl - 0.002, zl + 0.014]])
            for l_pts in (l1, l2):
                wx_l, wy_l, wz_l = to_world(l_pts[:, 0], l_pts[:, 1], l_pts[:, 2])
                sole_parts.append(_sweep_tube(np.stack([wx_l, wy_l, wz_l], axis=-1), np.full(3, 0.0030), np.full(3, 0.0016), n_sides=6))

        wx_h, wy_h, wz_h = to_world(np.array([0.0]), np.array([0.050]), np.array([-0.090]))
        accent_parts.append(_rounded_box_mesh((float(wx_h[0]), float(wy_h[0]), float(wz_h[0])), (0.068, 0.038, 0.028), bevel=0.011, rot_y=yaw, nu=16, nv=10))

    return merge_meshes(upper_parts), merge_meshes(sole_parts), merge_meshes(accent_parts)
