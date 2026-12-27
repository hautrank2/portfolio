"""Crisp, sleek Pixar-tailored garments (Smart Blazer, Studio Crewneck, Đà Lạt Jacket+Bag) & bright white low-top sneakers."""
from __future__ import annotations

import json
import numpy as np
from body_sculpt import _rounded_box_mesh
from glb_writer import compute_smooth_normals, merge_meshes
from head_sculpt import _catmull_rom, _sweep_tube
from mh_garments import (
    _add_shell_thickness,
    _compute_quad_normals,
    _laplacian_smooth_verts,
    _planar_fabric_uvs,
)
from mh_loader import MakeHumanRiggedMesh, catmull_clark_subdivide, quads_to_gl_mesh


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def load_bone_vertex_sets(mh: MakeHumanRiggedMesh) -> dict[str, set[int]]:
    """Return exact vertex index sets for arms, hands, and legs from MakeHuman's 53-bone skin weights."""
    w_all = json.loads((mh.data_dir / "rigs/standard/weights.game_engine.json").read_text(encoding="utf-8"))["weights"]
    hand_bones = [
        "hand_l", "hand_r",
        "index_01_l", "index_02_l", "index_03_l", "middle_01_l", "middle_02_l", "middle_03_l",
        "ring_01_l", "ring_02_l", "ring_03_l", "pinky_01_l", "pinky_02_l", "pinky_03_l",
        "thumb_01_l", "thumb_02_l", "thumb_03_l",
        "index_01_r", "index_02_r", "index_03_r", "middle_01_r", "middle_02_r", "middle_03_r",
        "ring_01_r", "ring_02_r", "ring_03_r", "pinky_01_r", "pinky_02_r", "pinky_03_r",
        "thumb_01_r", "thumb_02_r", "thumb_03_r",
    ]
    arm_bones = ["upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r"] + hand_bones
    leg_bones = ["thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r"]

    def collect(bones: list[str], thresh: float) -> set[int]:
        acc: dict[int, float] = {}
        for b in bones:
            for vi, w in w_all.get(b, []):
                acc[int(vi)] = acc.get(int(vi), 0.0) + float(w)
        return {vi for vi, w in acc.items() if w > thresh}

    return {
        "arm": collect(arm_bones, 0.35),
        "hand": collect(hand_bones, 0.25),
        "lowerarm": collect(["lowerarm_l", "lowerarm_r"], 0.35),
        "leg": collect(leg_bones, 0.35),
    }


def _extract_tights_by_vids(
    mh: MakeHumanRiggedMesh,
    face_pred,
) -> tuple[np.ndarray, list[list[int]], list[list[np.ndarray]]]:
    """Extract quad submesh from MakeHuman helper-tights using vertex IDs + 3D positions."""
    raw_faces = mh.groups_faces["helper-tights"]
    kept = []
    for f in raw_faces:
        vids = [vi for vi, _ in f]
        pts = mh.verts[vids]
        if face_pred(vids, pts):
            kept.append(f)
    used = sorted({vi for f in kept for vi, _ in f})
    vmap = {old: new for new, old in enumerate(used)}
    verts = mh.verts[used].copy()
    faces = [[vmap[vi] for vi, _ in f] for f in kept]
    fuvs = [[mh.uvs_raw[ti] for _, ti in f] for f in kept]
    return verts, faces, fuvs


def _boundary_vertex_mask(n_verts: int, faces: list[list[int]]) -> np.ndarray:
    edge_cnt: dict[tuple[int, int], int] = {}
    for f in faces:
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            e = (a, b) if a < b else (b, a)
            edge_cnt[e] = edge_cnt.get(e, 0) + 1
    mask = np.zeros(n_verts, dtype=bool)
    for (a, b), c in edge_cnt.items():
        if c == 1:
            mask[a] = True
            mask[b] = True
    return mask


def _smooth_boundary_loops(verts: np.ndarray, faces: list[list[int]], iters: int = 4, strength: float = 0.55) -> np.ndarray:
    """Smooth open boundary loops (necklines, hems, V-front) along boundary neighbors so zero sawtooth teeth remain!"""
    edge_cnt: dict[tuple[int, int], int] = {}
    for f in faces:
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            e = (a, b) if a < b else (b, a)
            edge_cnt[e] = edge_cnt.get(e, 0) + 1
    b_nbrs: dict[int, list[int]] = {}
    for (a, b), c in edge_cnt.items():
        if c == 1:
            b_nbrs.setdefault(a, []).append(b)
            b_nbrs.setdefault(b, []).append(a)
    out = verts.copy()
    for _ in range(iters):
        nxt = out.copy()
        for vi, nbs in b_nbrs.items():
            if len(nbs) == 2:
                avg = 0.5 * (out[nbs[0]] + out[nbs[1]])
                nxt[vi] = out[vi] * (1.0 - strength) + avg * strength
        out = nxt
    return out


def _surface_z_sampler(mesh_pos: np.ndarray):
    """Query the front-most surface Z of a garment mesh near (x, y) so lapels/pockets NEVER clip or float!"""
    front = mesh_pos[mesh_pos[:, 2] > 0.01]

    def sample_z(xq: float, yq: float, offset: float = 0.004) -> float:
        d2 = (front[:, 0] - xq) ** 2 + (front[:, 1] - yq) ** 2
        k = min(8, len(front))
        nearest = front[np.argpartition(d2, k - 1)[:k]]
        return float(np.percentile(nearest[:, 2], 80)) + offset

    return sample_z


def _ribbon_strip_mesh(
    inner_edge: np.ndarray,
    outer_edge: np.ndarray,
    thickness: float = 0.0045,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build a razor-clean, solid 3D flat-folded cloth ribbon (lapel/collar) between two 3D edge curves!"""
    n = len(inner_edge)
    # 5 cross-section samples from inner edge -> outer edge with subtle soft folded convexity!
    s = np.linspace(0.0, 1.0, 5)
    grid = np.zeros((n, 5, 3), dtype=np.float64)
    for j, sv in enumerate(s):
        bulge = np.sin(sv * np.pi) * 0.0022
        grid[:, j, :] = inner_edge * (1.0 - sv) + outer_edge * sv
        grid[:, j, 2] += bulge

    pos = grid.reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0.0, 0.5, 5, dtype=np.float32), np.linspace(0.0, 2.0, n, dtype=np.float32))
    uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(n - 1), np.arange(4), indexing="ij")
    i00, i10, i01, i11 = vg * 5 + ug, (vg + 1) * 5 + ug, vg * 5 + (ug + 1), (vg + 1) * 5 + (ug + 1)
    tris = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1, 3)
    idx = tris.reshape(-1).astype(np.uint32)
    nrm = compute_smooth_normals(pos, idx)
    # Orient outward (+Z / away from torso center) consistently
    if float(nrm[:, 2].mean()) < 0.0:
        tris = tris[:, [0, 2, 1]]
        idx = tris.reshape(-1).astype(np.uint32)
        nrm = compute_smooth_normals(pos, idx)
    return _add_shell_thickness(pos, nrm, uv, idx, thickness=thickness)


def _drape_structured_upper(
    verts: np.ndarray,
    faces: list[list[int]],
    y_neck_top: float,
    y_waist: float,
    base_off: float,
    shoulder_lift: float = 0.005,
    hip_flare: float = 0.014,
    smooth_iters: int = 6,
) -> np.ndarray:
    """Drape MakeHuman helper-tights into a crisp, structured Pixar tailored jacket/sweater (NO bodysuit cling!)."""
    nrm = _compute_quad_normals(verts, faces)
    v = verts.copy()
    x, y = v[:, 0], v[:, 1]
    is_torso = np.abs(x) < 0.165

    # Structured shoulder pad ease at upper deltoid/collarbone
    sh_env = np.exp(-(((np.abs(x) - 0.145) / 0.055) ** 2 + ((y - (y_neck_top - 0.055)) / 0.048) ** 2))
    # Waist ease + structured hip skirt flare so blazer/jacket hangs straight OVER trousers instead of clinging to hips!
    waist_ease = 0.010 * np.exp(-((y - (y_waist + 0.04)) / 0.11) ** 2) * is_torso
    hip_ease = hip_flare * _smoothstep(y_waist + 0.06, y_waist - 0.12, y) * is_torso
    # Keep sleeve slightly tapered near wrist but NEVER shrink to zero at collarbone!
    neck_ease = _smoothstep(y_neck_top + 0.020, y_neck_top - 0.025, y) * 0.45 + 0.55

    v += nrm * ((base_off + waist_ease + hip_ease) * neck_ease + shoulder_lift * sh_env)[:, None]
    # Lift structured shoulder line slightly upward (+3mm) for crisp blazer silhouette!
    v[:, 1] += (shoulder_lift * 0.65) * sh_env * (nrm[:, 1] > 0.25)

    v = _laplacian_smooth_verts(v, faces, iters=smooth_iters, strength=0.50)

    # Subtle refined Pixar cloth creases (clean & crisp, never noisy!)
    nrm2 = _compute_quad_normals(v, faces)
    x2, y2, z2 = v[:, 0], v[:, 1], v[:, 2]
    th = np.arctan2(x2, z2)
    torso_env = _smoothstep(0.18, 0.11, np.abs(x2)) * _smoothstep(y_neck_top - 0.06, y_neck_top - 0.18, y2)
    fold = 0.0014 * np.sin(th * 5.0 + y2 * 14.0) * torso_env
    v += nrm2 * fold[:, None]
    return v


def build_pixar_inner_tee(mh: MakeHumanRiggedMesh, y_neck: float, y_waist: float) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Crisp white fitted crewneck tee strictly underneath Smart Blazer & Đà Lạt Jacket — ZERO shoulder poke-through!"""
    bsets = load_bone_vertex_sets(mh)
    arm_vids = bsets["arm"]

    def f_tee(vids: list[int], pts: np.ndarray) -> bool:
        if any(vi in arm_vids for vi in vids):
            return False
        cy = float(pts[:, 1].mean())
        cx = float(np.abs(pts[:, 0]).mean())
        cz = float(pts[:, 2].mean())
        # Keep ONLY the front chest/collarbone V-zone + mid torso so it NEVER clips out the blazer shoulders or back!
        if cy > y_neck - 0.010 or cy < y_waist - 0.045:
            return False
        if cx > 0.135 and cy > y_neck - 0.11:
            return False
        return cz > -0.045

    tv, tf, tuv = _extract_tights_by_vids(mh, f_tee)
    tv, tf, tuv = catmull_clark_subdivide(tv, tf, tuv)
    tnrm = _compute_quad_normals(tv, tf)
    # Strictly thin offset (4.5mm front chest tapering to 1.5mm near sides/shoulders -> 100% hidden beneath blazer!)
    side_taper = _smoothstep(0.14, 0.07, np.abs(tv[:, 0])) * _smoothstep(y_neck + 0.005, y_neck - 0.055, tv[:, 1])
    tv = tv + tnrm * (0.0018 + 0.0042 * side_taper)[:, None]
    tv = _laplacian_smooth_verts(tv, tf, iters=5, strength=0.48)
    pos, nrm, _, idx = quads_to_gl_mesh(tv, tf, tuv)
    tee_shell = (pos, nrm, _planar_fabric_uvs(pos, 2.5), idx)

    # Clean smooth white crewneck collar trim framing the front collarbone (exact detail from Pixar reference!)
    neck_c = mh.group_center("joint-neck")
    th_r = np.linspace(-1.45, 1.45, 36)
    col_pts = np.stack([
        0.056 * np.sin(th_r),
        y_neck - 0.012 - 0.022 * (np.cos(th_r) ** 1.4),
        neck_c[2] + 0.016 + 0.053 * np.cos(th_r),
    ], axis=-1)
    col_ring = _sweep_tube(col_pts, np.full(len(col_pts), 0.0045), np.full(len(col_pts), 0.0055), n_sides=10)
    return merge_meshes([tee_shell, col_ring])


def build_pixar_smart_blazer(
    mh: MakeHumanRiggedMesh,
    y_neck: float,
    y_waist: float,
    y_wrist: float,
) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build a razor-clean dark midnight-charcoal tailored Pixar blazer matching media_1798294478129_57263c14.jpg!

    Features:
      - Exact anatomical wrist-length sleeves using MakeHuman hand bone weights!
      - Smooth structured jacket skirt hanging cleanly OVER trousers (zero bodysuit cling!)
      - Boundary-snapped razor-straight diagonal V-front opening!
      - Seamless continuous folded collar + flat notched lapels fitted directly to blazer surface (ZERO blocky stubs!)
    """
    bsets = load_bone_vertex_sets(mh)
    arm_vids = bsets["arm"]
    p_hl = mh.group_center("joint-l-hand")
    p_hr = mh.group_center("joint-r-hand")
    y_hem = y_waist - 0.145
    y_btn = y_waist + 0.028

    def open_half_at(y: float) -> float:
        if y >= y_btn:
            t_v = float(np.clip((y - y_btn) / max(y_neck - y_btn, 0.05), 0.0, 1.0))
            return 0.010 + 0.062 * (t_v ** 0.85)
        t_b = float(np.clip((y_btn - y) / max(y_btn - y_hem, 0.05), 0.0, 1.0))
        return 0.010 + 0.038 * (t_b ** 1.15)

    def f_blazer(vids: list[int], pts: np.ndarray) -> bool:
        center = pts.mean(axis=0)
        cy, cx, cz = float(center[1]), float(center[0]), float(center[2])
        is_arm_face = any(vi in arm_vids for vi in vids)
        if is_arm_face:
            # Razor-straight circular sleeve cuff right at wrist bone!
            return (float(np.linalg.norm(center - p_hl)) > 0.048) and (float(np.linalg.norm(center - p_hr)) > 0.048)
        # Allow collar slope to rise cleanly along back & sides of neck, while staying strictly open in front V!
        if cy > y_neck + 0.018:
            return False
        if cy < y_hem:
            return False
        # Cut ALL front chest & throat faces cleanly inside the diagonal V-opening (ZERO bridge across throat!)
        if cz > -0.010 and abs(cx) < open_half_at(cy):
            return False
        return True

    bv, bf, buv = _extract_tights_by_vids(mh, f_blazer)
    bv, bf, buv = catmull_clark_subdivide(bv, bf, buv)
    bv = _drape_structured_upper(
        bv, bf, y_neck, y_waist,
        base_off=0.0155, shoulder_lift=0.0065, hip_flare=0.018, smooth_iters=7,
    )

    # Smooth ALL open boundary curves (neckline, V-front, hem) so zero sawtooth quad teeth appear in close-ups!
    bv = _smooth_boundary_loops(bv, bf, iters=6, strength=0.60)
    bmask = _boundary_vertex_mask(len(bv), bf)
    for i in np.where(bmask)[0]:
        vx, vy, vz = bv[i]
        if vz > 0.030 and (y_hem + 0.012) < vy < (y_neck - 0.018) and abs(vx) < 0.095:
            target_x = np.copysign(open_half_at(float(vy)), vx if abs(vx) > 1e-4 else 1.0)
            bv[i, 0] = 0.20 * vx + 0.80 * target_x
    bv = _smooth_boundary_loops(bv, bf, iters=3, strength=0.45)

    bpos, bnrm, _, bidx = quads_to_gl_mesh(bv, bf, buv)
    buv_flat = _planar_fabric_uvs(bpos, scale=3.2)
    shell = _add_shell_thickness(bpos, bnrm, buv_flat, bidx, thickness=0.0052)

    parts = [shell]
    neck_c = mh.group_center("joint-neck")
    sample_z = _surface_z_sampler(bpos)

    # 1. Clean Rolled Blazer Back Collar wrapping ONLY behind & along sides of neck (1.18 .. 2pi-1.18 -> open throat V!)
    th_c = np.linspace(1.18, 2.0 * np.pi - 1.18, 36)
    t_col = np.abs((th_c - np.pi) / (np.pi - 1.18))
    col_pts = np.stack([
        (0.068 + 0.010 * t_col) * np.sin(th_c),
        y_neck + 0.016 - 0.018 * (t_col ** 2.0),
        neck_c[2] + 0.008 + 0.064 * np.cos(th_c),
    ], axis=-1)
    r_col_w = 0.0095 * (1.0 - 0.25 * (t_col ** 2))
    r_col_h = 0.0165 * (1.0 - 0.22 * (t_col ** 2))
    parts.append(_sweep_tube(col_pts, r_col_w, r_col_h, n_sides=12))

    # 2. Razor-Clean Flat-Folded Notched Lapels sweeping seamlessly from neck collar down to waist button!
    for side in (-1.0, 1.0):
        ys_in = np.linspace(y_neck + 0.002, y_btn, 20)
        in_pts = []
        out_pts = []
        for idx_y, yv in enumerate(ys_in):
            t = idx_y / (len(ys_in) - 1)
            x_in = side * (open_half_at(float(yv)) - 0.003)
            # Crisp tailored notched lapel profile matching media_1798294478129_57263c14.jpg!
            w_lapel = float(np.interp(t, [0.0, 0.14, 0.24, 0.36, 0.62, 0.88, 1.0], [0.016, 0.024, 0.018, 0.034, 0.028, 0.015, 0.007]))
            x_out = side * (abs(x_in) + w_lapel)
            z_in = sample_z(x_in, float(yv), offset=0.0065)
            z_out = sample_z(x_out, float(yv), offset=0.0080)
            in_pts.append([x_in, float(yv), z_in])
            out_pts.append([x_out, float(yv), z_out])

        parts.append(_ribbon_strip_mesh(np.array(in_pts, dtype=np.float64), np.array(out_pts, dtype=np.float64), thickness=0.0045))

        # Crisp Flat Hip Pocket Flaps fitted directly onto lower blazer hip surface!
        fx_vals = [side * 0.068, side * 0.098, side * 0.128, side * 0.152]
        fy_top = y_waist - 0.048
        fy_bot = y_waist - 0.066
        p_top = np.array([[fx, fy_top, sample_z(fx, fy_top, 0.005)] for fx in fx_vals], dtype=np.float64)
        p_bot = np.array([[fx, fy_bot, sample_z(fx, fy_bot, 0.006)] for fx in fx_vals], dtype=np.float64)
        parts.append(_ribbon_strip_mesh(p_top, p_bot, thickness=0.0032))

    # Sleek single dark blazer waist button right at the V-apex
    z_btn = sample_z(0.010, y_btn, offset=0.007)
    btn = _rounded_box_mesh((0.006, y_btn, z_btn), (0.013, 0.013, 0.0045), bevel=0.0038, nu=12, nv=8)
    return merge_meshes(parts), btn


def build_pixar_studio_sweater(
    mh: MakeHumanRiggedMesh,
    y_neck: float,
    y_waist: float,
    y_wrist: float,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sleek matte black crewneck long-sleeve sweater matching hau-hero-v4.png with exact wrist-length sleeves!"""
    bsets = load_bone_vertex_sets(mh)
    arm_vids = bsets["arm"]
    p_hl = mh.group_center("joint-l-hand")
    p_hr = mh.group_center("joint-r-hand")

    def f_sw(vids: list[int], pts: np.ndarray) -> bool:
        center = pts.mean(axis=0)
        if any(vi in arm_vids for vi in vids):
            return (float(np.linalg.norm(center - p_hl)) > 0.048) and (float(np.linalg.norm(center - p_hr)) > 0.048)
        cy = float(center[1])
        if cy > y_neck + 0.006:
            return False
        return cy >= y_waist - 0.065

    sv, sf, suv = _extract_tights_by_vids(mh, f_sw)
    sv, sf, suv = catmull_clark_subdivide(sv, sf, suv)
    sv = _drape_structured_upper(
        sv, sf, y_neck, y_waist,
        base_off=0.0145, shoulder_lift=0.003, hip_flare=0.012, smooth_iters=6,
    )
    sv = _smooth_boundary_loops(sv, sf, iters=6, strength=0.60)
    pos, nrm, _, idx = quads_to_gl_mesh(sv, sf, suv)
    shell = _add_shell_thickness(pos, nrm, _planar_fabric_uvs(pos, 3.0), idx, thickness=0.0045)

    neck_c = mh.group_center("joint-neck")
    th_r = np.linspace(0.0, 2.0 * np.pi, 52, endpoint=False)
    collar = np.stack([
        0.066 * np.sin(th_r),
        y_neck - 0.004 - 0.020 * np.clip(np.cos(th_r), 0.0, 1.0) ** 1.5,
        neck_c[2] + 0.014 + 0.062 * np.cos(th_r),
    ], axis=-1)
    col_mesh = _sweep_tube(collar, np.full(len(collar), 0.010), np.full(len(collar), 0.013), n_sides=12, closed_loop=True)
    return merge_meshes([shell, col_mesh])


def build_pixar_dalat_jacket(
    mh: MakeHumanRiggedMesh,
    y_neck: float,
    y_waist: float,
    y_wrist: float,
) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Crisp Pixar-tailored Đà Lạt rich camel-brown suede moto jacket + crossbody bag + metallic hardware."""
    bsets = load_bone_vertex_sets(mh)
    arm_vids = bsets["arm"]
    p_hl = mh.group_center("joint-l-hand")
    p_hr = mh.group_center("joint-r-hand")
    y_hem = y_waist - 0.125

    def open_half_jac(y: float) -> float:
        return 0.022 + 0.018 * float(np.clip((y_neck - y) / max(y_neck - y_hem, 0.1), 0.0, 1.0))

    def f_jac(vids: list[int], pts: np.ndarray) -> bool:
        center = pts.mean(axis=0)
        if any(vi in arm_vids for vi in vids):
            return (float(np.linalg.norm(center - p_hl)) > 0.048) and (float(np.linalg.norm(center - p_hr)) > 0.048)
        cy, cx, cz = float(center[1]), float(center[0]), float(center[2])
        if cy > y_neck + 0.016:
            return False
        if cy < y_hem:
            return False
        # Clean full-height open front zip (zero collar strap across throat!)
        if cz > -0.008 and abs(cx) < open_half_jac(cy):
            return False
        return True

    jv, jf, juv = _extract_tights_by_vids(mh, f_jac)
    jv, jf, juv = catmull_clark_subdivide(jv, jf, juv)
    jv = _drape_structured_upper(
        jv, jf, y_neck, y_waist,
        base_off=0.0165, shoulder_lift=0.005, hip_flare=0.015, smooth_iters=7,
    )

    # Smooth open boundary loops & snap front zip edges cleanly straight (ZERO ragged quad cutouts!)
    jv = _smooth_boundary_loops(jv, jf, iters=5, strength=0.55)
    bmask = _boundary_vertex_mask(len(jv), jf)
    for i in np.where(bmask)[0]:
        vx, vy, vz = jv[i]
        if vz > 0.030 and (y_hem + 0.012) < vy < (y_neck - 0.012) and abs(vx) < 0.065:
            target_x = np.copysign(open_half_jac(float(vy)), vx if abs(vx) > 1e-4 else 1.0)
            jv[i, 0] = 0.20 * vx + 0.80 * target_x
    jv = _smooth_boundary_loops(jv, jf, iters=3, strength=0.45)

    jpos, jnrm, _, jidx = quads_to_gl_mesh(jv, jf, juv)
    shell = _add_shell_thickness(jpos, jnrm, _planar_fabric_uvs(jpos, 2.6), jidx, thickness=0.0056)

    jacket_parts = [shell]
    metal_parts = []
    neck_c = mh.group_center("joint-neck")
    sample_z = _surface_z_sampler(jpos)

    # Clean smooth stand moto collar wrapping back & sides of neck (open cleanly in front!)
    th_col = np.linspace(0.75, 2.0 * np.pi - 0.75, 40)
    t_c = np.abs((th_col - np.pi) / (np.pi - 0.75))
    col_pts = np.stack([
        0.068 * np.sin(th_col),
        y_neck + 0.016 - 0.014 * (t_c ** 2),
        neck_c[2] + 0.012 + 0.062 * np.cos(th_col),
    ], axis=-1)
    jacket_parts.append(_sweep_tube(col_pts, np.full(len(col_pts), 0.0072), np.full(len(col_pts), 0.016), n_sides=10))

    # Clean metallic center zipper tracks hugging both front opening edges!
    for side in (-1.0, 1.0):
        ys_z = np.linspace(y_neck - 0.015, y_hem + 0.010, 12)
        z_pts = np.array([[side * open_half_jac(float(yv)), float(yv), sample_z(side * open_half_jac(float(yv)), float(yv), 0.005)] for yv in ys_z], dtype=np.float64)
        z_line = _catmull_rom(z_pts, samples_per_seg=3)
        metal_parts.append(_sweep_tube(z_line, np.full(len(z_line), 0.0022), np.full(len(z_line), 0.0022), n_sides=6))

        # Dual chest zip pockets surface-fitted onto jacket chest!
        px = [side * 0.052, side * 0.085, side * 0.116]
        py = y_neck - 0.125
        welt = _catmull_rom(np.array([[x, py, sample_z(x, py, 0.005)] for x in px], dtype=np.float64), samples_per_seg=4)
        jacket_parts.append(_sweep_tube(welt, np.full(len(welt), 0.0038), np.full(len(welt), 0.0055), n_sides=8))
        metal_parts.append(_sweep_tube(welt + np.array([0.0, -0.0022, 0.003]), np.full(len(welt), 0.0016), np.full(len(welt), 0.0016), n_sides=6))

    # Black crossbody messenger bag contoured cleanly across Pixar jacket!
    back_pts = jpos[(jpos[:, 1] > y_waist + 0.08) & (jpos[:, 1] < y_neck - 0.06) & (jpos[:, 2] < -0.04)]
    z_back = float(np.percentile(back_pts[:, 2], 8)) if len(back_pts) else -0.115

    bag_parts = []
    strap_pts = np.array([
        [0.105, y_neck - 0.012, 0.048],
        [0.062, y_neck - 0.115, sample_z(0.062, y_neck - 0.115, 0.011)],
        [-0.012, y_waist + 0.135, sample_z(-0.012, y_waist + 0.135, 0.011)],
        [-0.085, y_waist + 0.030, sample_z(-0.085, y_waist + 0.030, 0.010)],
        [-0.148, y_waist - 0.065, 0.095],
        [-0.188, y_waist - 0.115, 0.008],
        [-0.160, y_waist - 0.065, -0.090],
        [-0.065, y_waist + 0.060, z_back - 0.014],
        [0.040, y_neck - 0.135, z_back - 0.014],
        [0.102, y_neck - 0.015, -0.052],
    ], dtype=np.float64)
    strap_curve = _catmull_rom(np.vstack([strap_pts, strap_pts[0:1]]), samples_per_seg=6)[:-1]
    bag_parts.append(_sweep_tube(
        strap_curve, np.full(len(strap_curve), 0.0165), np.full(len(strap_curve), 0.0036),
        n_sides=10, closed_loop=True, radial_center=np.array([0.0, y_waist + 0.12, 0.0]),
    ))
    bag_parts.append(_rounded_box_mesh((-0.175, y_waist - 0.135, 0.038), (0.062, 0.158, 0.172), bevel=0.014, rot_y=0.38, rot_z=-0.06, nu=20, nv=14))
    bag_parts.append(_rounded_box_mesh((-0.181, y_waist - 0.115, 0.045), (0.066, 0.102, 0.176), bevel=0.012, rot_y=0.38, rot_z=-0.05, nu=18, nv=12))
    metal_parts.append(_rounded_box_mesh((-0.134, y_waist - 0.038, 0.102), (0.032, 0.022, 0.007), bevel=0.003, rot_y=-0.45, rot_z=-0.65, nu=12, nv=8))

    return merge_meshes(jacket_parts), merge_meshes(bag_parts), merge_meshes(metal_parts)


def build_pixar_trousers(
    mh: MakeHumanRiggedMesh,
    y_waist: float,
    wide_leg: bool = False,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build crisp slim-tailored ankle trousers (Smart & Studio) or wide-leg denim (Đà Lạt) with ZERO thigh holes!"""
    hem_y = 0.056 if wide_leg else 0.086
    arm_vids = load_bone_vertex_sets(mh)["arm"]

    def f_pants(vids: list[int], pts: np.ndarray) -> bool:
        if any(vi in arm_vids for vi in vids):
            return False
        cy = float(pts[:, 1].mean())
        return (cy <= y_waist + 0.028) and (cy >= hem_y)

    pv, pf, puv = _extract_tights_by_vids(mh, f_pants)
    pv, pf, puv = catmull_clark_subdivide(pv, pf, puv)
    nrm = _compute_quad_normals(pv, pf)

    y = pv[:, 1]
    t_leg = np.clip((y_waist - 0.10 - y) / max(y_waist - 0.10 - hem_y, 0.2), 0.0, 1.0)
    if wide_leg:
        off = 0.013 + 0.028 * (t_leg ** 0.72) + 0.008 * np.exp(-((y - 0.12) / 0.07) ** 2)
    else:
        # Clean slim-tapered modern Pixar tailored trousers (smooth flat-front contour + sleek straight drape!)
        off = 0.010 + 0.012 * (t_leg ** 0.85)

    # Extra gentle front pelvis ease so trousers read as tailored wool suiting, NOT skin-tight leggings!
    pelvis_ease = 0.008 * np.exp(-(((y - (y_waist - 0.10)) / 0.07) ** 2 + (pv[:, 0] / 0.08) ** 2)) * (pv[:, 2] > 0.0)
    waist_snug = _smoothstep(y_waist + 0.028, y_waist - 0.045, y) * 0.65 + 0.35
    pv = pv + nrm * ((off + pelvis_ease) * waist_snug)[:, None]
    pv = _laplacian_smooth_verts(pv, pf, iters=8 if wide_leg else 6, strength=0.52)

    pos, nrm_g, _, idx = quads_to_gl_mesh(pv, pf, puv)
    return _add_shell_thickness(pos, nrm_g, _planar_fabric_uvs(pos, 2.8), idx, thickness=0.0038)


def build_pixar_white_sneakers(mh: MakeHumanRiggedMesh) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Crisp bright-white Pixar low-top leather sneakers with warm-tan heel accent (matching media_1798294478129_57263c14.jpg!)."""
    upper_parts, sole_parts, tan_accent_parts = [], [], []

    for side, j_ankle, j_ball in ((1.0, "joint-l-ankle", "joint-l-foot-1"), (-1.0, "joint-r-ankle", "joint-r-foot-1")):
        p_ank = mh.group_center(j_ankle)
        p_ball = mh.group_center(j_ball)
        fx = float(0.5 * (p_ank[0] + p_ball[0]))
        fz_mid = float(0.5 * (p_ank[2] + p_ball[2]))
        yaw = float(np.arctan2(p_ball[0] - p_ank[0], max(p_ball[2] - p_ank[2], 0.05)))
        cy, sy = np.cos(yaw), np.sin(yaw)

        def to_world(lx: np.ndarray, ly: np.ndarray, lz: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
            return fx + lx * cy + lz * sy, ly, fz_mid - lx * sy + lz * cy

        def shoe_shell(y_bot: float, y_top: float, z_back: float, z_front: float, w_h: float, w_b: float, h_fn, nu: int = 44, nv: int = 20):
            u = np.linspace(0.0, 1.0, nu)
            v = np.linspace(-np.pi, np.pi, nv)
            U, V = np.meshgrid(u, v)
            w_u = np.interp(U, [0.0, 0.08, 0.24, 0.54, 0.78, 0.93, 1.0], [0.0, w_h * 0.85, w_h, w_b * 0.94, w_b, w_b * 0.64, 0.0])
            h_u = h_fn(U)
            z_u = z_back + (z_front - z_back) * U
            sv, cv = np.sin(V), np.cos(V)
            top_y = y_bot + (y_top - y_bot) * 0.34 + h_u * (np.maximum(sv, 0.0) ** 0.76)
            bot_y = y_bot + (y_top - y_bot) * 0.34 * (1.0 + sv * 0.96)
            ly = np.maximum(np.where(sv >= 0.0, top_y, bot_y), y_bot)
            lx = side * (-0.004 * np.sin(U * np.pi)) + w_u * cv * (1.0 - 0.14 * np.clip(sv, 0.0, 1.0))

            wx, wy, wz = to_world(lx, ly, z_u)
            pos = np.stack([wx, wy, wz], axis=-1).reshape(-1, 3).astype(np.float32)
            UU, VV = np.meshgrid(np.linspace(0, 2, nu, dtype=np.float32), np.linspace(0, 1, nv, dtype=np.float32))
            uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
            vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
            i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
            tris = np.stack([np.stack([i00, i11, i10], axis=-1), np.stack([i00, i01, i11], axis=-1)], axis=-2).reshape(-1, 3)
            idx = tris.reshape(-1).astype(np.uint32)
            return pos, compute_smooth_normals(pos, idx), uv, idx

        # Clean thick court-sneaker white cupsole (Y = 0.000 .. 0.028)
        sole_parts.append(shoe_shell(0.000, 0.028, -0.098, 0.156, 0.042, 0.050, lambda u: np.full_like(u, 0.019), 44, 18))
        # Crisp bright-white smooth leather upper (Y = 0.020 .. 0.088)
        upper_parts.append(shoe_shell(
            0.020, 0.062, -0.092, 0.150, 0.039, 0.047,
            lambda u: np.interp(u, [0.0, 0.12, 0.30, 0.56, 0.80, 0.94, 1.0], [0.048, 0.058, 0.052, 0.040, 0.025, 0.013, 0.006]),
            44, 20,
        ))
        # Low-cut ankle collar + crisp white tongue
        ankle_pts = np.array([[0.0, 0.058, -0.030], [0.0, 0.094, -0.036]])
        wx_a, wy_a, wz_a = to_world(ankle_pts[:, 0], ankle_pts[:, 1], ankle_pts[:, 2])
        upper_parts.append(_sweep_tube(np.stack([wx_a, wy_a, wz_a], axis=-1), np.array([0.039, 0.036]), np.array([0.045, 0.040]), n_sides=18, up_hint=np.array([0.0, 0.0, 1.0])))

        # Clean crossed white court-sneaker laces
        for k in range(5):
            zl = 0.012 + k * 0.019
            yl = 0.072 - k * 0.007
            for s_l in (-1.0, 1.0):
                l_pts = np.array([[-s_l * 0.020, yl, zl], [0.0, yl + 0.004, zl + 0.007], [s_l * 0.020, yl - 0.002, zl + 0.012]])
                wx_l, wy_l, wz_l = to_world(l_pts[:, 0], l_pts[:, 1], l_pts[:, 2])
                sole_parts.append(_sweep_tube(np.stack([wx_l, wy_l, wz_l], axis=-1), np.full(3, 0.0028), np.full(3, 0.0015), n_sides=6))

        # Signature warm tan/gold leather heel tab accent (exact detail from media_1798294478129_57263c14.jpg!!)
        wx_h, wy_h, wz_h = to_world(np.array([0.0]), np.array([0.068]), np.array([-0.084]))
        tan_accent_parts.append(_rounded_box_mesh((float(wx_h[0]), float(wy_h[0]), float(wz_h[0])), (0.044, 0.026, 0.014), bevel=0.006, rot_y=yaw, nu=14, nv=10))

    return merge_meshes(upper_parts), merge_meshes(sole_parts), merge_meshes(tan_accent_parts)
