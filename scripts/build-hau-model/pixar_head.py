"""Pixar-proportioned head stylizer, giant glossy eyes, sculpted 3D brows & lash rim, silky Pixar 7/3 hair & glasses."""
from __future__ import annotations

import numpy as np
from glb_writer import compute_smooth_normals, merge_meshes
from head_sculpt import _catmull_rom, _sweep_tube
from mh_hair_cards import SkullSurfaceSampler
from mh_loader import MakeHumanRiggedMesh


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def apply_pixar_proportions(mh: MakeHumanRiggedMesh, head_scale: float = 1.38) -> None:
    """Deform the posed MakeHuman mesh in-place into charming ~5.35-head Pixar character proportions!

    1. Smoothly enlarges head, ears, eyeballs, and eyelids by `head_scale` (~1.38x) above lower neck!
    2. Gently opens & enlarges the carved MakeHuman eyelid sockets around both eyes for big expressive Pixar eyes!
    3. Keeps feet grounded at Y=0 and total crown height cleanly at 1.66m (exact Pixar silhouette!).
    """
    neck_c = mh.group_center("joint-neck")
    y_neck_base = float(neck_c[1]) - 0.045  # around collarbone/lower neck
    pivot = np.array([0.0, y_neck_base, float(neck_c[2]) + 0.015], dtype=np.float64)

    # 1. Smoothly enlarge head & upper neck above collarbones (C2 ramp so neck transitions like a real Pixar bust!)
    w_head = _smoothstep(y_neck_base - 0.015, y_neck_base + 0.095, mh.verts[:, 1])
    # Slightly slenderize the neck band right under the enlarged head (classic appealing Pixar neck!)
    neck_slim = np.exp(-((mh.verts[:, 1] - (y_neck_base + 0.032)) / 0.035) ** 2)
    sx = 1.0 + (head_scale - 1.0) * w_head - 0.14 * neck_slim
    sy = 1.0 + (head_scale * 0.96 - 1.0) * w_head
    sz = 1.0 + (head_scale * 0.96 - 1.0) * w_head

    rel = mh.verts - pivot[None, :]
    mh.verts[:, 0] = pivot[0] + rel[:, 0] * sx
    mh.verts[:, 1] = pivot[1] + rel[:, 1] * sy
    mh.verts[:, 2] = pivot[2] + rel[:, 2] * sz

    # 2. Enlarge & open the sculpted eyelid sockets smoothly around BOTH eyes (Pixar expressive eye appeal!)
    for g_eye in ("helper-l-eye", "helper-r-eye"):
        ec = mh.group_center(g_eye)
        # Only deform body/eye vertices within ~3.8 cm of this eyeball center!
        d = mh.verts - ec[None, :]
        dist = np.linalg.norm(d, axis=1)
        # Smooth Gaussian influence centered on eye opening (peaks at r=1.4cm eyelid rim, decays cleanly to 0 by r=4.2cm!)
        env = np.exp(-0.5 * (dist / 0.028) ** 2) * _smoothstep(-0.005, 0.014, d[:, 2])
        # Bright, warm, friendly Pixar almond eye opening (alert arch, clear sclera, ZERO sleepy squint!)
        dy_open = (np.abs(d[:, 1]) ** 0.85) * np.where(d[:, 1] >= 0.0, 0.088, -0.025) * env
        dx_wide = d[:, 0] * 0.13 * env
        mh.verts[:, 1] += dy_open
        mh.verts[:, 0] += dx_wide

    # 3. Gently soften ears slightly (balanced masculine ears matching avt.jpg!)
    l_eye = mh.group_center("helper-l-eye")
    y_e = float(l_eye[1])
    for sx_e in (-1.0, 1.0):
        ear_env = np.exp(-0.5 * (
            ((mh.verts[:, 0] - sx_e * 0.112) / 0.022) ** 2
            + ((mh.verts[:, 1] - (y_e - 0.022)) / 0.042) ** 2
            + ((mh.verts[:, 2] + 0.005) / 0.036) ** 2
        ))
        mh.verts[:, 0] += sx_e * 0.0030 * ear_env

    # 4. Re-normalize total character height cleanly to 1.660m grounded solidly at Y=0.000m!
    body_vids = sorted({vi for f in mh.groups_faces["body"] for vi, _ in f})
    bv = mh.verts[body_vids]
    y_min = float(bv[:, 1].min())
    y_max = float(bv[:, 1].max())
    sc = 1.660 / (y_max - y_min)
    mh.verts[:, 0] *= sc
    mh.verts[:, 1] = (mh.verts[:, 1] - y_min) * sc
    mh.verts[:, 2] *= sc


def build_pixar_eyeballs(mh: MakeHumanRiggedMesh) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build large, glossy, expressive Pixar 3D eyeballs tightly seated inside MakeHuman's opened Pixar eyelids!"""
    parts = []
    for gname in ("helper-l-eye", "helper-r-eye"):
        vis = sorted({vi for f in mh.groups_faces[gname] for vi, _ in f})
        pts = mh.verts[vis]
        center = pts.mean(axis=0)
        ext = 0.5 * (pts.max(axis=0) - pts.min(axis=0))
        rad = float(np.mean(ext)) * 0.965
        # Seat smoothly so upper lid gently kisses top ~16% of luminous chestnut iris!
        center[1] += 0.0014
        center[2] += 0.0016

        nu, nv = 48, 32
        phi = np.linspace(0.0, np.pi, nv)
        ang = np.linspace(0.0, 2.0 * np.pi, nu)
        ANG, PHI = np.meshgrid(ang, phi)

        cornea = 0.0010 * np.exp(-((PHI / 0.36) ** 2))
        r_eff = rad + cornea

        lx = r_eff * np.sin(PHI) * np.cos(ANG)
        ly = r_eff * np.sin(PHI) * np.sin(ANG)
        lz = r_eff * np.cos(PHI)

        pos = np.stack([center[0] + lx, center[1] + ly, center[2] + lz], axis=-1).reshape(-1, 3)

        r_uv = (PHI / np.pi) * 0.49
        u_uv = 0.5 + r_uv * np.cos(ANG)
        v_uv = 0.5 - r_uv * np.sin(ANG)
        uv = np.stack([u_uv, v_uv], axis=-1).reshape(-1, 2)

        vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
        i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
        tris = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1, 3)
        idx = tris.reshape(-1).astype(np.uint32)
        parts.append((pos.astype(np.float32), compute_smooth_normals(pos, idx), uv.astype(np.float32), idx))

    return merge_meshes(parts)


def build_pixar_brows_and_lash_rim(mh: MakeHumanRiggedMesh, lm: dict[str, float]) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sculpt crisp, expressive 3D Pixar male eyebrows (matching Hậu's thick brows!) & sleek dark upper lash rims!"""
    parts = []
    y_eye = lm["y_eye"]
    ipd_h = lm["ipd_half"]
    eye_z = lm["eye_z"]

    # Sample actual forehead brow-ridge surface Z directly on MakeHuman head vertices!
    body_v = mh.verts[sorted({vi for f in mh.groups_faces["body"] for vi, _ in f})]
    face_v = body_v[(body_v[:, 1] > y_eye - 0.02) & (body_v[:, 1] < y_eye + 0.065) & (body_v[:, 2] > 0.05)]

    def surface_z_at(xq: float, yq: float, offset: float = 0.0022) -> float:
        d2 = (face_v[:, 0] - xq) ** 2 + (face_v[:, 1] - yq) ** 2
        nearest = face_v[np.argsort(d2)[:6]]
        return float(nearest[:, 2].mean()) + offset

    for side in (-1.0, 1.0):
        # 1. Warm, Friendly, Relaxed Feathered 3D Masculine Eyebrows (soft open inner head -> gentle arch -> ZERO furrowed frown!)
        brow_spine = [
            (side * (ipd_h * 0.36), y_eye + 0.0318),   # lifted relaxed inner brow head (friendly, open!)
            (side * (ipd_h * 0.86), y_eye + 0.0352),   # smooth friendly gentle arch
            (side * (ipd_h * 1.38), y_eye + 0.0354),   # soft natural outer peak
            (side * (ipd_h * 1.80), y_eye + 0.0312),   # clean tapered outer tail
        ]
        sp_pts = np.array([[x, y, surface_z_at(x, y, 0.0010)] for x, y in brow_spine], dtype=np.float64)
        sp_curve = _catmull_rom(sp_pts, samples_per_seg=8)
        n_sp = len(sp_curve)
        tb = np.linspace(0.0, 1.0, n_sp)
        rx_core = np.interp(tb, [0.0, 0.16, 0.58, 0.86, 1.0], [0.0020, 0.0040, 0.0038, 0.0026, 0.0008])
        ry_core = np.interp(tb, [0.0, 0.16, 0.58, 0.86, 1.0], [0.0011, 0.0016, 0.0016, 0.0012, 0.0005])
        parts.append(_sweep_tube(sp_curve, rx_core, ry_core, n_sides=8, up_hint=np.array([0.0, 0.0, 1.0])))

        for k in range(8):
            f0 = 0.04 + 0.78 * (k / 7.0)
            f1 = min(0.98, f0 + 0.24)
            i0 = int(f0 * (n_sp - 1))
            im = int(0.5 * (f0 + f1) * (n_sp - 1))
            i1 = int(f1 * (n_sp - 1))
            dy_off = (0.0020 if k % 2 == 0 else -0.0016) * (1.0 - 0.45 * f0)
            p0 = sp_curve[i0] + np.array([0.0, -0.0014 + 0.3 * dy_off, 0.0004])
            pm = sp_curve[im] + np.array([0.0, 0.0006 + dy_off, 0.0007])
            p1 = sp_curve[i1] + np.array([side * 0.0022, 0.0012 + 0.5 * dy_off, 0.0002])
            w_curve = _catmull_rom(np.array([p0, pm, p1], dtype=np.float64), samples_per_seg=4)
            tw = np.linspace(0.0, 1.0, len(w_curve))
            rw = 0.0018 * np.sin(tw * np.pi) ** 0.65
            rh = 0.0009 * np.sin(tw * np.pi) ** 0.65
            parts.append(_sweep_tube(w_curve, np.maximum(rw, 0.0004), np.maximum(rh, 0.0003), n_sides=6, up_hint=np.array([0.0, 0.0, 1.0])))

        # 2. Razor-Thin Flush Dark Upper Lash Rim hugging tightly along the curved upper eyelid!
        lash_xy = [
            (side * (ipd_h * 0.52), y_eye + 0.0004),
            (side * (ipd_h * 0.84), y_eye + 0.0094),
            (side * (ipd_h * 1.16), y_eye + 0.0098),
            (side * (ipd_h * 1.46), y_eye + 0.0046),
            (side * (ipd_h * 1.56), y_eye + 0.0008),
        ]
        l_pts = np.array([[x, y, surface_z_at(x, y, 0.0012)] for x, y in lash_xy], dtype=np.float64)
        l_curve = _catmull_rom(l_pts, samples_per_seg=5)
        tl = np.linspace(0.0, 1.0, len(l_curve))
        rl_x = np.interp(tl, [0.0, 0.25, 0.65, 0.90, 1.0], [0.0007, 0.0017, 0.0019, 0.0016, 0.0006])
        rl_y = np.interp(tl, [0.0, 0.25, 0.65, 0.90, 1.0], [0.0006, 0.0013, 0.0014, 0.0011, 0.0005])
        parts.append(_sweep_tube(l_curve, rl_x, rl_y, n_sides=8, up_hint=np.array([0.0, 0.0, 1.0])))

    return merge_meshes(parts)


def build_pixar_sculpted_hair(mh: MakeHumanRiggedMesh, lm: dict[str, float]) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build SILKY, CLEAN, SCULPTED PIXAR SOLID HAIR matching Hậu's exact 7/3 Korean side-swept hairstyle!

    Modeled directly after Pixar character grooming (smooth silky sculpted dome + 68 sleek pointed
    sculpted comma-ribbon locks with radial skull alignment and anisotropic specular sheen — ZERO messy cards!).
    """
    head_center = np.array([0.0, lm["y_eye"] - 0.010, -0.008], dtype=np.float64)
    sampler = SkullSurfaceSampler(mh, head_center)
    parts: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]] = []

    # --- 1. Smooth Silky Sculpted Hair Dome Volume (128 x 72) ---
    nu_c, nv_c = 128, 72
    th_c = np.linspace(-np.pi, np.pi, nu_c)
    s_c = np.linspace(0.0, 1.0, nv_c)
    TH, SS = np.meshgrid(th_c, s_c)
    abs_th = np.abs(TH)

    # Exact Korean 7/3 haircut hem elevation matching avt.jpg & hau-hero-v4.png:
    # Lush bangs sweeping across left brow, soft compact diagonal comma opening on right forehead (NO huge bald triangle!),
    # sleek closely-tapered Korean two-block above ears, full silky rounded nape in back!
    ang_k = np.array([
        -np.pi, -2.35, -1.82, -1.52, -1.30, -1.00, -0.60,
        -0.15,   0.18,  0.42,  0.64,  0.94,  1.26,  1.52,  1.82,  2.35,  np.pi,
    ])
    el_bot_k = np.array([
        -0.78,  -0.66, -0.14,  0.10, -0.02,  0.14,  0.14,
         0.18,   0.30,  0.42,  0.34,  0.22,  0.06,  0.10, -0.14, -0.66, -0.78,
    ])
    el_bot = np.interp(TH, ang_k, el_bot_k)
    el_top = 0.5 * np.pi
    EL = el_top + (el_bot - el_top) * (SS ** 0.88)

    cap_pts = np.zeros((nv_c, nu_c, 3), dtype=np.float64)
    for iv in range(nv_c):
        sv = float(s_c[iv])
        edge_taper = float(_smoothstep(1.0, 0.68, sv))
        for iu in range(nu_c):
            th = float(th_c[iu])
            el = float(EL[iv, iu])
            ath = abs(th)
            # Plush cohesive Pixar Korean two-block dome (~2.5cm crown, smoothly hugging ~0.9cm down into nape!)
            back_taper = 1.0 - 0.56 * float(_smoothstep(1.58, 2.40, ath)) * float(_smoothstep(0.45, 0.94, sv))
            side_plush = np.exp(-((el - 0.45) / 0.44) ** 2) * np.exp(-((ath - 1.05) / 0.80) ** 2)
            # Clean 7/3 natural part groove on viewer's right (+0.40 rad)
            part_dip = np.exp(-((th - 0.40) / 0.14) ** 2) * float(_smoothstep(0.08, 0.28, sv)) * (1.0 - float(_smoothstep(0.75, 0.96, sv)))
            # Smooth silky Pixar hair-flow waves carved directly into the cohesive dome!
            if -1.3 < th < 0.40:
                f_phase = (th - 0.40) * 15.0 - sv * 7.5
            elif 0.40 <= th < 1.55:
                f_phase = (th - 0.40) * 15.0 + sv * 4.5
            else:
                f_phase = th * 20.0
            silk_ridge = 0.0020 * np.sin(f_phase) * float(_smoothstep(0.10, 0.26, sv)) * edge_taper
            lift = ((0.023 + 0.008 * side_plush) * back_taper - 0.007 * part_dip) * edge_taper + 0.0055 + silk_ridge
            cap_pts[iv, iu] = sampler.sample(th, el, lift=lift)

    cap_pts[0, :, :] = cap_pts[0].mean(axis=0)
    seam = 0.5 * (cap_pts[:, 0] + cap_pts[:, -1])
    cap_pts[:, 0] = seam
    cap_pts[:, -1] = seam

    cap_pos = cap_pts.reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0, 5.0, nu_c, dtype=np.float32), np.linspace(0, 2.0, nv_c, dtype=np.float32))
    cap_uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_c - 1), np.arange(nu_c - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_c + ug, (vg + 1) * nu_c + ug, vg * nu_c + (ug + 1), (vg + 1) * nu_c + (ug + 1)
    cap_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    parts.append((cap_pos, compute_smooth_normals(cap_pos, cap_idx), cap_uv, cap_idx))

    # --- 2. 64 Silky Sculpted Pixar Tapered Comma-Locks (sharp pointed tips, almond cross-section!) ---
    def add_pixar_lock(knots_tel: list[tuple[float, float, float]], w_max: float, h_max: float, segs: int = 7) -> None:
        pts = np.array([sampler.sample(th, el, lift) for th, el, lift in knots_tel], dtype=np.float64)
        curve = _catmull_rom(pts, samples_per_seg=segs)
        t = np.linspace(0.0, 1.0, len(curve))
        # Classic Pixar lock taper: tucked root -> plush glossy body -> crisp sleek pointed tip!
        prof = np.sin(np.clip(t, 0.0, 1.0) * np.pi) ** 0.62 * (1.0 - 0.15 * t)
        rx = w_max * np.maximum(prof, 0.03)
        ry = h_max * np.maximum(prof, 0.03)
        parts.append(_sweep_tube(curve, rx, ry, n_sides=12, closed_loop=False, crescent=-0.28, radial_center=head_center))

    rng = np.random.default_rng(108)

    # (a) 26 Plush Hero Sculpted Korean Comma Bangs sweeping smoothly from viewer's right part (+0.42) across forehead!
    for i in range(26):
        f = i / 25.0
        th0 = 0.24 + 0.20 * f + rng.uniform(-0.015, 0.015)
        th1 = -0.60 * (1.0 - f) + 0.30 * f + rng.uniform(-0.02, 0.02)
        th2 = -1.16 * (1.0 - f) + 0.26 * f + rng.uniform(-0.02, 0.02)

        el0 = 1.24 - 0.10 * abs(f - 0.5)
        el1 = 0.60 + 0.10 * f
        # Lush bangs kissing top of left brow & framing clean soft 7/3 comma opening above inner right brow (avt.jpg!)
        el2 = 0.09 + 0.08 * f + 0.24 * (f ** 2.6) + rng.uniform(-0.015, 0.015)
        lf = 0.022 + 0.003 * (i % 3) / 2.0
        knots = [
            (th0, el0, lf * 0.72),
            (0.55 * th0 + 0.45 * th1, 0.55 * el0 + 0.45 * el1, lf * 1.08),
            (th1, el1, lf * 1.12),
            (0.32 * th1 + 0.68 * th2, 0.35 * el1 + 0.65 * el2, lf * 0.85),
            (th2, el2, 0.010 + 0.002 * (i % 2)),
        ]
        add_pixar_lock(knots, w_max=0.0155 + rng.uniform(-0.0015, 0.0020), h_max=0.0056, segs=6)

    # (b) 16 Sleek Flush Right-Side Curtain Locks blended seamlessly into crown & temple (ZERO horizontal seam in 3/4 view!)
    for i in range(16):
        f = i / 15.0
        th0 = 0.44 + 0.16 * f
        th1 = 0.72 + 0.46 * f
        th2 = 0.96 + 0.44 * f
        el0 = 1.20 - 0.12 * f
        el1 = 0.64 - 0.14 * f
        el2 = 0.22 - 0.14 * f + (0.05 if f > 0.75 else 0.0)
        lf = 0.0175 + 0.0015 * (i % 2)
        knots = [
            (th0, el0, lf * 0.95),
            (th1, el1, lf * 1.08),
            (th2, el2, lf * 0.80),
            (th2 + 0.03, el2 - 0.06, 0.006),
        ]
        add_pixar_lock(knots, w_max=0.016, h_max=0.0046, segs=5)

    # (c) 14 Left-Side Tapered Layered Locks hugging neatly above viewer's left ear!
    for i in range(14):
        f = i / 13.0
        th0 = -0.60 - 0.58 * f
        th1 = -1.04 - 0.46 * f
        el0 = 1.05 - 0.14 * f
        el1 = 0.48 - 0.14 * f
        el2 = 0.12 - 0.08 * f
        knots = [
            (th0, el0, 0.019),
            (0.5 * (th0 + th1), el1, 0.023),
            (th1, el2, 0.010),
        ]
        add_pixar_lock(knots, w_max=0.015, h_max=0.0052, segs=5)

    # (d) 36 Tightly-Shingled Smooth Back-of-Head Locks hugging flush along the dome (ZERO separated spiky ribs!)
    for i in range(36):
        th = -3.05 + (6.10 * i) / 35.0
        if abs(th) < 1.52:
            continue
        el_end = -0.14 if abs(th) < 1.88 else -0.72
        knots = [
            (th, 0.92, 0.019),
            (th, 0.34, 0.019),
            (th, -0.10 if el_end < -0.2 else 0.08, 0.012),
            (th, el_end, 0.006),
        ]
        add_pixar_lock(knots, w_max=0.022, h_max=0.0042, segs=5)

    # (e) Clean tapered sideburns hugging right in front of both cute Pixar ears!
    for sx in (-1.0, 1.0):
        th_sb = sx * 1.32
        knots = [(th_sb, 0.30, 0.010), (th_sb - sx * 0.02, 0.10, 0.007), (th_sb - sx * 0.03, -0.10, 0.003)]
        add_pixar_lock(knots, w_max=0.0085, h_max=0.0040, segs=4)

    return merge_meshes(parts)


def build_pixar_glasses(lm: dict[str, float]) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build Hậu's exact thin champagne-gold wire-frame glasses scaled cleanly to his expressive Pixar eyes!"""
    y_eye = lm["y_eye"]
    ipd_h = lm["ipd_half"]
    eye_z = lm["eye_z"]
    ear_x = lm["ear_x"]
    ear_z = lm["ear_z"]
    # Rest temple arms cleanly OVER the top of the ear-head notch (never cutting mid-ear!)
    ear_top_y = lm["ear_y"] + 0.040

    lens_2d_px = np.array([
        [442, 434], [448, 410], [468, 394], [514, 391], [562, 395],
        [585, 408], [592, 434], [589, 472], [577, 504], [554, 521],
        [514, 527], [474, 521], [453, 502], [443, 470],
    ], dtype=np.float64)

    # Wide, sleek slightly oversized rounded-square metal frames sitting cleanly below eyebrows (exact match to avt.jpg!)
    m_per_px = ipd_h / 99.0 * 1.15
    lx = (lens_2d_px[:, 0] - 414.5) * m_per_px
    ly = (y_eye - 0.0025) - (lens_2d_px[:, 1] - 438.0) * m_per_px
    z_front = eye_z + 0.045
    lz = z_front - 0.0075 * ((lx - ipd_h) / 0.046) ** 2 - 0.0032 * ((ly - y_eye) / 0.034)

    frame_parts, lens_parts, tip_parts = [], [], []
    wire_r = 0.00112  # delicate authentic thin metallic wire matching avt.jpg & hau-hero-v4.png!

    for side in (-1.0, 1.0):
        pts = np.stack([side * lx, ly, lz], axis=-1)
        if side < 0:
            pts = pts[::-1]
        curve = _catmull_rom(np.vstack([pts, pts[0:1]]), samples_per_seg=4)[:-1]
        frame_parts.append(_sweep_tube(curve, np.full(len(curve), wire_r), np.full(len(curve), wire_r), n_sides=10, closed_loop=True))

        c_center = pts.mean(axis=0)
        c_center[2] += 0.0022
        n_rim = len(curve)
        l_pos = np.vstack([c_center[None, :], curve]).astype(np.float32)
        l_uv = np.zeros((n_rim + 1, 2), dtype=np.float32)
        l_uv[0] = (0.5, 0.5)
        l_uv[1:, 0] = (curve[:, 0] - c_center[0]) / 0.08 + 0.5
        l_uv[1:, 1] = (curve[:, 1] - c_center[1]) / 0.08 + 0.5
        tris = [[0, 1 + (k + 1) % n_rim, 1 + k] if side > 0 else [0, 1 + k, 1 + (k + 1) % n_rim] for k in range(n_rim)]
        l_idx = np.array(tris, dtype=np.uint32).reshape(-1)
        lens_parts.append((l_pos, compute_smooth_normals(l_pos, l_idx), l_uv, l_idx))

        # Nose pads & delicate arms
        pad_arm = _catmull_rom(np.array([
            [side * (ipd_h * 0.30), y_eye - 0.003, z_front - 0.003],
            [side * (ipd_h * 0.33), y_eye - 0.010, z_front - 0.009],
            [side * (ipd_h * 0.31), y_eye - 0.014, z_front - 0.014],
        ]), samples_per_seg=4)
        frame_parts.append(_sweep_tube(pad_arm, np.full(len(pad_arm), 0.00070), np.full(len(pad_arm), 0.00070), n_sides=6))
        pc = _catmull_rom(np.array([
            [side * (ipd_h * 0.31), y_eye - 0.009, z_front - 0.0135],
            [side * (ipd_h * 0.32), y_eye - 0.014, z_front - 0.0145],
            [side * (ipd_h * 0.31), y_eye - 0.019, z_front - 0.0150],
        ]), 4)
        pr = np.sin(np.linspace(0, 1, len(pc)) * np.pi) ** 0.55
        lens_parts.append(_sweep_tube(pc, 0.0030 * np.maximum(pr, 0.15), 0.0014 * np.maximum(pr, 0.15), n_sides=8))

        # Temple arms reaching cleanly over the Pixar ears!
        y_hinge = y_eye + 0.0055
        x_outer = side * float(lx.max())
        x_temple = side * (ear_x + 0.004)
        temple = _catmull_rom(np.array([
            [x_outer, y_hinge, z_front - 0.008],
            [x_outer + side * 0.008, y_hinge + 0.001, z_front - 0.012],
            [x_temple, 0.65 * y_hinge + 0.35 * ear_top_y, 0.072],
            [x_temple + side * 0.002, 0.25 * y_hinge + 0.75 * ear_top_y, 0.025],
            [x_temple - side * 0.002, ear_top_y, ear_z - 0.004],
        ]), samples_per_seg=5)
        tm = np.linspace(0, 1, len(temple))
        frame_parts.append(_sweep_tube(temple, np.full(len(temple), 0.00135) * (1.15 - 0.20 * tm), np.full(len(temple), 0.0020) * (1.1 - 0.20 * tm), n_sides=8))

        tip = _catmull_rom(np.array([
            [x_temple - side * 0.002, ear_top_y, ear_z - 0.004],
            [x_temple - side * 0.004, ear_top_y - 0.006, ear_z - 0.022],
            [x_temple - side * 0.007, ear_top_y - 0.022, ear_z - 0.034],
            [x_temple - side * 0.009, ear_top_y - 0.040, ear_z - 0.038],
        ]), samples_per_seg=5)
        tip_parts.append(_sweep_tube(tip, np.full(len(tip), 0.0018), np.full(len(tip), 0.0026), n_sides=8))

    bx = float(lx.min())
    bridge = _catmull_rom(np.array([
        [-bx, y_eye + 0.0055, z_front - 0.002],
        [-bx * 0.48, y_eye + 0.0078, z_front],
        [0.0, y_eye + 0.0082, z_front + 0.0008],
        [bx * 0.48, y_eye + 0.0078, z_front],
        [bx, y_eye + 0.0055, z_front - 0.002],
    ]), samples_per_seg=5)
    frame_parts.append(_sweep_tube(bridge, np.full(len(bridge), 0.00145), np.full(len(bridge), 0.00145), n_sides=8))

    return merge_meshes(frame_parts), merge_meshes(lens_parts), merge_meshes(tip_parts)


def build_pixar_beanie(mh: MakeHumanRiggedMesh, lm: dict[str, float]) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Sculpted ochre ribbed knit Đà Lạt beanie + sleek dark sideburn/nape locks scaled to Pixar head!"""
    head_c = np.array([0.0, lm["y_eye"] + 0.026, -0.008], dtype=np.float64)
    sc = 1.28  # sits snug and cozy over our 1.38x Pixar head!
    nu_b, nv_b = 96, 64
    th_b = np.linspace(-np.pi, np.pi, nu_b)
    s_b = np.linspace(0.0, 1.0, nv_b)
    TH, SS = np.meshgrid(th_b, s_b)

    tilt = np.deg2rad(-16.0)
    s_k = np.array([0.00, 0.05, 0.15, 0.28, 0.44, 0.56, 0.59, 0.62, 0.78, 0.93, 0.98, 1.00])
    h_k = np.array([0.148, 0.138, 0.114, 0.084, 0.052, 0.028, 0.034, 0.026, -0.008, -0.036, -0.038, -0.026]) * sc
    rx_k = np.array([0.000, 0.024, 0.050, 0.074, 0.086, 0.090, 0.096, 0.099, 0.099, 0.097, 0.091, 0.082]) * sc
    rz_k = np.array([0.000, 0.033, 0.065, 0.092, 0.108, 0.113, 0.119, 0.123, 0.124, 0.122, 0.115, 0.104]) * sc

    hb = np.interp(SS, s_k, h_k)
    rxb = np.interp(SS, s_k, rx_k)
    rzb = np.interp(SS, s_k, rz_k)

    rib_wave = 0.0022 * np.cos(TH * 48.0) * _smoothstep(0.06, 0.20, SS) * (1.0 - _smoothstep(0.95, 1.0, SS))
    slouch_crease = (
        0.010 * np.sin(TH * 2.0 + 0.6) * np.exp(-((SS - 0.14) / 0.10) ** 2)
        - 0.006 * np.cos(TH * 3.0 - 0.7) * np.exp(-((SS - 0.23) / 0.11) ** 2)
    )
    tip_shift_z = -0.034 * np.exp(-((SS - 0.05) / 0.17) ** 2)

    lx = (rxb + rib_wave + slouch_crease) * np.sin(TH)
    lz = (rzb + rib_wave + slouch_crease) * np.cos(TH) + tip_shift_z
    ly = hb

    Y = head_c[1] + ly * np.cos(tilt) - lz * np.sin(tilt)
    Z = head_c[2] + ly * np.sin(tilt) + lz * np.cos(tilt)
    X = lx
    X[0, :] = 0.0
    for arr in (X, Y, Z):
        seam = 0.5 * (arr[:, 0] + arr[:, -1])
        arr[:, 0] = seam
        arr[:, -1] = seam

    b_pos = np.stack([X, Y, Z], axis=-1).reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0, 2.0, nu_b, dtype=np.float32), np.linspace(0, 1.5, nv_b, dtype=np.float32))
    b_uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_b - 1), np.arange(nu_b - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_b + ug, (vg + 1) * nu_b + ug, vg * nu_b + (ug + 1), (vg + 1) * nu_b + (ug + 1)
    b_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    beanie_mesh = (b_pos, compute_smooth_normals(b_pos, b_idx), b_uv, b_idx)

    # Sleek sculpted dark under-beanie nape & sideburn hair
    skull_c = np.array([0.0, lm["y_eye"] - 0.010, -0.008], dtype=np.float64)
    sampler = SkullSurfaceSampler(mh, skull_c)
    uh_parts = []
    for i in range(20):
        th = -3.0 + (6.0 * i) / 19.0
        if abs(th) < 1.32:
            continue
        el_s = 0.20 if abs(th) < 1.65 else 0.02
        el_e = -0.12 if abs(th) < 1.75 else -0.66
        pts = np.array([sampler.sample(th, el_s, 0.010), sampler.sample(th, 0.5 * (el_s + el_e), 0.008), sampler.sample(th, el_e, 0.004)])
        c = _catmull_rom(pts, 4)
        t = np.linspace(0, 1, len(c))
        uh_parts.append(_sweep_tube(c, 0.017 * (1.0 - 0.45 * t), 0.0055 * (1.0 - 0.4 * t), n_sides=8, radial_center=skull_c))

    return beanie_mesh, merge_meshes(uh_parts)
