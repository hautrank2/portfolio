"""AAA layered alpha-tested 3D hair cards, realistic 3D eyeballs, 3D eyelashes, beanie & wire glasses fitted to MakeHuman."""
from __future__ import annotations

import numpy as np
from glb_writer import compute_smooth_normals, merge_meshes
from head_sculpt import _catmull_rom, _sweep_tube
from mh_loader import MakeHumanRiggedMesh


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_realistic_eyeballs(mh: MakeHumanRiggedMesh) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build two high-resolution 3D anatomical eyeballs seated precisely inside MakeHuman's carved eyelids!"""
    parts = []
    for gname in ("helper-l-eye", "helper-r-eye"):
        vis = sorted({vi for f in mh.groups_faces[gname] for vi, _ in f})
        pts = mh.verts[vis]
        center = pts.mean(axis=0)
        # Anatomical eyeball radius (~1.24cm) tightly seated right behind MakeHuman eyelids!
        ext = 0.5 * (pts.max(axis=0) - pts.min(axis=0))
        rad = float(np.mean(ext)) * 0.94

        nu, nv = 40, 28
        # Polar grid centered on front +Z apex (phi = 0 at pupil front, phi = pi at back of eyeball!)
        phi = np.linspace(0.0, np.pi, nv)
        ang = np.linspace(0.0, 2.0 * np.pi, nu)
        ANG, PHI = np.meshgrid(ang, phi)

        # Realistic subtle anterior corneal dome bulge at front (phi < 0.42 rad)
        cornea = 0.0008 * np.exp(-((PHI / 0.34) ** 2))
        r_eff = rad + cornea

        lx = r_eff * np.sin(PHI) * np.cos(ANG)
        ly = r_eff * np.sin(PHI) * np.sin(ANG)
        lz = r_eff * np.cos(PHI)

        pos = np.stack([center[0] + lx, center[1] + ly, center[2] + lz], axis=-1).reshape(-1, 3)

        # Azimuthal equidistant front UV mapping: r_uv = (phi / pi) * 0.50 (matches make_photoreal_eye_texture!)
        r_uv = (PHI / np.pi) * 0.49
        u_uv = 0.5 + r_uv * np.cos(ANG)
        v_uv = 0.5 - r_uv * np.sin(ANG)
        uv = np.stack([u_uv, v_uv], axis=-1).reshape(-1, 2)

        vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
        i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
        tris = np.stack([
            np.stack([i00, i10, i11], axis=-1),
            np.stack([i00, i11, i01], axis=-1),
        ], axis=-2).reshape(-1, 3)
        idx = tris.reshape(-1).astype(np.uint32)
        parts.append((pos.astype(np.float32), compute_smooth_normals(pos, idx), uv.astype(np.float32), idx))

    return merge_meshes(parts)


def build_3d_eyelashes(mh: MakeHumanRiggedMesh) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Extract MakeHuman's sculpted 3D eyelash ribbons (helper-l/r-eyelashes-1) with clean root-to-tip UVs."""
    parts = []
    for gname in ("helper-l-eyelashes-1", "helper-r-eyelashes-1"):
        raw_faces = mh.groups_faces.get(gname, [])
        if not raw_faces:
            continue
        vis = sorted({vi for f in raw_faces for vi, _ in f})
        vmap = {old: new for new, old in enumerate(vis)}
        pos = mh.verts[vis].copy()
        # Slightly trim outward projection so male lashes look crisp, subtle & natural (not long mascara!)
        c_eye = mh.group_center("helper-l-eye" if "-l-" in gname else "helper-r-eye")
        # Push slightly closer to eyelid margin
        z_min = pos[:, 2].min()
        pos[:, 2] = z_min + (pos[:, 2] - z_min) * 0.55

        x_min, x_max = pos[:, 0].min(), pos[:, 0].max()
        z_min2, z_max2 = pos[:, 2].min(), pos[:, 2].max()
        u = (pos[:, 0] - x_min) / max(x_max - x_min, 1e-5)
        v = (pos[:, 2] - z_min2) / max(z_max2 - z_min2, 1e-5)
        uv = np.stack([u, v], axis=-1)

        tris = []
        for f in raw_faces:
            ids = [vmap[vi] for vi, _ in f]
            for k in range(1, len(ids) - 1):
                tris.append([ids[0], ids[k], ids[k + 1]])
        idx = np.array(tris, dtype=np.uint32).reshape(-1)
        parts.append((pos.astype(np.float32), compute_smooth_normals(pos, idx), uv.astype(np.float32), idx))

    return merge_meshes(parts)


class SkullSurfaceSampler:
    """Fast radial surface lookup directly on the real morphed MakeHuman head vertices!"""

    def __init__(self, mh: MakeHumanRiggedMesh, head_origin: np.ndarray) -> None:
        self.origin = head_origin.copy()  # around ear/skull center
        body_vis = sorted({vi for f in mh.groups_faces["body"] for vi, _ in f})
        pts = mh.verts[body_vis]
        # Keep only cranial/head/upper-neck vertices (exclude outer ears so hair glides cleanly over ears!)
        head_pts = pts[(pts[:, 1] > head_origin[1] - 0.14) & (pts[:, 1] < head_origin[1] + 0.22)]
        # Exclude ear flaps (|X| > 0.077 around ear height)
        not_ear = ~((np.abs(head_pts[:, 0]) > 0.075) & (head_pts[:, 1] > head_origin[1] - 0.04) & (head_pts[:, 1] < head_origin[1] + 0.045))
        head_pts = head_pts[not_ear]

        rel = head_pts - self.origin[None, :]
        r = np.linalg.norm(rel, axis=1)
        th = np.arctan2(rel[:, 0], rel[:, 2])           # azimuth [-pi, pi], 0 = front +Z
        el = np.arcsin(np.clip(rel[:, 1] / np.maximum(r, 1e-6), -1.0, 1.0))  # elevation [-pi/2, pi/2]

        # Build fast 2D binned radial heightfield R(el, th) -> super fast & silky smooth!
        self.n_th, self.n_el = 72, 48
        th_bins = np.linspace(-np.pi, np.pi, self.n_th)
        el_bins = np.linspace(-0.75, 0.5 * np.pi, self.n_el)
        self.th_bins = th_bins
        self.el_bins = el_bins
        grid_r = np.zeros((self.n_el, self.n_th), dtype=np.float64)

        for i_e, ev in enumerate(el_bins):
            for i_t, tv in enumerate(th_bins):
                d_th = np.abs(np.arctan2(np.sin(th - tv), np.cos(th - tv)))
                d_el = np.abs(el - ev)
                w = np.exp(-0.5 * ((d_th / 0.18) ** 2 + (d_el / 0.14) ** 2))
                ws = w.sum()
                grid_r[i_e, i_t] = (w * r).sum() / ws if ws > 1e-6 else 0.095
        # Close top crown pole smoothly
        grid_r[-1, :] = grid_r[-2, :].mean()
        self.grid_r = grid_r

    def sample(self, theta: float, elev: float, lift: float = 0.008) -> np.ndarray:
        """Return 3D world point on MakeHuman skull at (azimuth theta, elevation elev) + outward lift."""
        th_w = float(np.arctan2(np.sin(theta), np.cos(theta)))
        el_c = float(np.clip(elev, self.el_bins[0], self.el_bins[-1]))
        ft = (th_w + np.pi) / (2.0 * np.pi) * (self.n_th - 1)
        fe = (el_c - self.el_bins[0]) / (self.el_bins[-1] - self.el_bins[0]) * (self.n_el - 1)
        it0 = int(np.floor(ft)) % self.n_th
        it1 = (it0 + 1) % self.n_th
        ie0 = min(int(np.floor(fe)), self.n_el - 2)
        ie1 = ie0 + 1
        at, ae = ft - np.floor(ft), fe - ie0
        r = (
            (self.grid_r[ie0, it0] * (1 - at) + self.grid_r[ie0, it1] * at) * (1 - ae)
            + (self.grid_r[ie1, it0] * (1 - at) + self.grid_r[ie1, it1] * at) * ae
        ) + lift
        ce = np.cos(el_c)
        return self.origin + np.array([r * ce * np.sin(th_w), r * np.sin(el_c), r * ce * np.cos(th_w)], dtype=np.float64)


def _build_curved_hair_card(
    curve: np.ndarray,
    widths: np.ndarray,
    skull_center: np.ndarray,
    strip_index: int,
    n_strips: int = 6,
    cross_arch: float = 0.0022,
    twist_rad: float = 0.0,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build a smoothly arched 3-column curved hair-card ribbon mapped to strip_index of the RGBA hair atlas!

    Arching the cross-section across 4 vertices (left -> mid-left -> mid-right -> right) prevents flat-paper look
    and catches silky directional studio rim light from ALL angles!
    """
    pts = np.asarray(curve, dtype=np.float64)
    n = len(pts)

    tangents = np.zeros_like(pts)
    tangents[1:-1] = pts[2:] - pts[:-2]
    tangents[0] = pts[1] - pts[0]
    tangents[-1] = pts[-1] - pts[-2]
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1, keepdims=True), 1e-9)

    n_cols = 4  # 3 quad segments across width -> sleek arched lock profile!
    s_u = np.linspace(-1.0, 1.0, n_cols)
    u0 = strip_index / n_strips
    u1 = (strip_index + 1) / n_strips

    pos = np.zeros((n, n_cols, 3), dtype=np.float64)
    uv = np.zeros((n, n_cols, 2), dtype=np.float64)

    for i in range(n):
        ti = tangents[i]
        out_v = pts[i] - skull_center
        ni = out_v - np.dot(out_v, ti) * ti
        ln = np.linalg.norm(ni)
        if ln < 1e-6:
            ni = np.array([0.0, 1.0, 0.0])
        else:
            ni /= ln
        bi = np.cross(ti, ni)
        # Optional subtle roll/twist for natural dynamic bangs separation
        if abs(twist_rad) > 1e-5:
            ang = twist_rad * (i / max(n - 1, 1))
            ca, sa = np.cos(ang), np.sin(ang)
            bi, ni = bi * ca + ni * sa, -bi * sa + ni * ca

        w_half = widths[i] * 0.5
        v_coord = i / max(n - 1, 1)
        for c_i, su in enumerate(s_u):
            # Subtle dome arch in center, edges curve cleanly down toward skull!
            arch = cross_arch * (1.0 - su * su)
            pos[i, c_i] = pts[i] + (su * w_half) * bi + arch * ni
            uv[i, c_i] = (u0 + (u1 - u0) * (c_i / (n_cols - 1)), v_coord)

    pos_f = pos.reshape(-1, 3)
    uv_f = uv.reshape(-1, 2)
    r_g, c_g = np.meshgrid(np.arange(n - 1), np.arange(n_cols - 1), indexing="ij")
    i00, i10, i01, i11 = r_g * n_cols + c_g, (r_g + 1) * n_cols + c_g, r_g * n_cols + (c_g + 1), (r_g + 1) * n_cols + (c_g + 1)
    tris = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1, 3)
    idx = tris.reshape(-1).astype(np.uint32)
    return pos_f.astype(np.float32), compute_smooth_normals(pos_f, idx), uv_f.astype(np.float32), idx


def build_aaa_hair_cards(
    mh: MakeHumanRiggedMesh,
    landmarks: dict[str, float],
) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build 3-tier AAA Alpha-Tested 3D Hair Cards + subtle dark root under-cap matching Hậu's exact 7/3 hairstyle!

    Returns: (scalp_under_cap_opaque, layered_alpha_hair_cards)
    """
    head_center = np.array([0.0, landmarks["y_eye"] - 0.008, -0.006], dtype=np.float64)
    sampler = SkullSurfaceSampler(mh, head_center)

    # --- Tier 0: Subtle Tight Root Under-Cap (dark shadow base tucked smoothly UNDER the alpha hair cards!) ---
    nu_c, nv_c = 68, 36
    th_c = np.linspace(-np.pi, np.pi, nu_c)
    s_c = np.linspace(0.0, 1.0, nv_c)
    TH, SS = np.meshgrid(th_c, s_c)

    # Under-cap sits WELL ABOVE the bangs fringe on the forehead (so ONLY wispy alpha cards cross the forehead!)
    # and tapers cleanly at temples & back nape so zero scalp skin leaks!
    ang_k = np.array([-np.pi, -2.35, -1.78, -1.52, -1.25, -0.60, 0.00, 0.36, 0.72, 1.25, 1.52, 1.78, 2.35, np.pi])
    el_bot_k = np.array([-0.55, -0.44, 0.02, 0.14, 0.34, 0.50, 0.54, 0.62, 0.56, 0.36, 0.14, 0.02, -0.44, -0.55])
    el_bot = np.interp(TH, ang_k, el_bot_k)
    el_top = 0.5 * np.pi
    EL = el_top + (el_bot - el_top) * (SS ** 0.92)

    cap_pts = np.zeros((nv_c, nu_c, 3), dtype=np.float64)
    for iv in range(nv_c):
        for iu in range(nu_c):
            lift = 0.0075 * _smoothstep(1.0, 0.70, s_c[iv]) + 0.0018
            cap_pts[iv, iu] = sampler.sample(th_c[iu], EL[iv, iu], lift=lift)
    # Close pole & seam cleanly
    cap_pts[0, :, :] = cap_pts[0].mean(axis=0)
    seam = 0.5 * (cap_pts[:, 0] + cap_pts[:, -1])
    cap_pts[:, 0] = seam
    cap_pts[:, -1] = seam

    cap_pos = cap_pts.reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0, 4.0, nu_c, dtype=np.float32), np.linspace(0, 2.0, nv_c, dtype=np.float32))
    cap_uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_c - 1), np.arange(nu_c - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_c + ug, (vg + 1) * nu_c + ug, vg * nu_c + (ug + 1), (vg + 1) * nu_c + (ug + 1)
    cap_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    scalp_cap = (cap_pos, compute_smooth_normals(cap_pos, cap_idx), cap_uv, cap_idx)

    # --- Tiers 1, 2, 3: ~310 Overlapping Sculpted Curved Alpha-Tested Hair Cards! ---
    cards = []
    rng = np.random.default_rng(2026)

    def add_card(
        knots_tel: list[tuple[float, float, float]],
        w_root: float,
        w_mid: float,
        w_tip: float,
        strip_idx: int,
        arch: float = 0.0024,
        twist: float = 0.0,
        segs: int = 5,
    ) -> None:
        pts = np.array([sampler.sample(th, el, lift) for th, el, lift in knots_tel], dtype=np.float64)
        curve = _catmull_rom(pts, samples_per_seg=segs)
        t = np.linspace(0.0, 1.0, len(curve))
        widths = np.interp(t, [0.0, 0.35, 0.78, 1.0], [w_root, w_mid, w_mid * 0.88, w_tip])
        cards.append(_build_curved_hair_card(curve, widths, head_center, strip_idx, n_strips=6, cross_arch=arch, twist_rad=twist))

    # 1. FULL CROWN & TOP VOLUME LAYER (flows radially from 7/3 part at theta=+0.38, el=1.22 -> rounded dome!)
    for tier, (lift_base, w_scale, n_cards) in enumerate([(0.011, 1.15, 42), (0.016, 0.95, 46), (0.020, 0.75, 32)]):
        for i in range(n_cards):
            ang = -np.pi + (2.0 * np.pi * i) / n_cards + rng.uniform(-0.06, 0.06)
            # Determine target end elevation around skull (shorter tapered back nape, medium above ears, longer front!)
            if -1.15 < ang < 0.35:
                # Front/left crown flows diagonally toward left forehead bangs!
                th_mid = ang - 0.18
                th_end = ang - 0.34
                el_end = 0.24 + 0.16 * max(0.0, (ang + 0.2) / 0.6)
            elif 0.35 <= ang < 1.45:
                # Right of part flows gracefully over right temple!
                th_mid = ang + 0.16
                th_end = ang + 0.26
                el_end = 0.30 - 0.14 * ((ang - 0.35) / 1.1)
            else:
                # Back & lower sides flow cleanly downward!
                th_mid = ang + rng.uniform(-0.05, 0.05)
                th_end = ang + rng.uniform(-0.08, 0.08)
                el_end = -0.25 if abs(ang) > 2.1 else 0.04

            el_start = 1.46 - 0.14 * tier + rng.uniform(-0.06, 0.06)
            el_m1 = 0.65 * el_start + 0.35 * el_end
            el_m2 = 0.28 * el_start + 0.72 * el_end
            lf = lift_base + rng.uniform(-0.0018, 0.0022)
            knots = [
                (ang, el_start, lf * 0.75),
                (0.5 * (ang + th_mid), el_m1, lf * 1.18),
                (th_mid, el_m2, lf * 1.10),
                (th_end, el_end, lf * 0.80),
            ]
            s_idx = int(rng.integers(0, 3 if tier == 0 else (5 if tier == 1 else 6)))
            add_card(
                knots,
                w_root=0.024 * w_scale,
                w_mid=0.030 * w_scale,
                w_tip=0.018 * w_scale,
                strip_idx=s_idx,
                arch=0.0028 if tier < 2 else 0.0018,
                twist=rng.uniform(-0.18, 0.18),
                segs=4,
            )

    # 2. HERO LAYERED 7/3 KOREAN COMMA BANGS (3 depth tiers across forehead — iconic silhouette of hau-hero-v4.png!)
    # Part opens near theta=+0.36 showing right forehead peek; sweeping layered locks cascade diagonally left across brow!
    for tier, (lift_b, n_b, w_s, strips) in enumerate([
        (0.012, 22, 1.05, (0, 1, 2)),
        (0.017, 26, 0.82, (2, 3, 4)),
        (0.021, 18, 0.56, (4, 5)),     # delicate wispy outer flyaway bangs!
    ]):
        for i in range(n_b):
            f = i / max(n_b - 1, 1)  # 0 = far left temple, 1 = comma peak right beside the part!
            th0 = 0.22 + 0.18 * f + rng.uniform(-0.04, 0.04)
            th1 = -0.60 * (1.0 - f) + 0.24 * f + rng.uniform(-0.04, 0.04)
            th2 = -1.16 * (1.0 - f) + 0.18 * f + rng.uniform(-0.035, 0.035)

            el0 = 1.24 - 0.16 * abs(f - 0.5) + rng.uniform(-0.05, 0.05)
            el1 = 0.62 + 0.14 * f + rng.uniform(-0.04, 0.04)
            # Lower bangs hem curves smoothly right above brows & glasses (el ~ 0.12..0.20 on left, rising to 0.44 near part!)
            el2 = 0.11 + 0.07 * f + 0.28 * (f ** 2.9) + rng.uniform(-0.03, 0.03)

            lf = lift_b + rng.uniform(-0.0015, 0.0020)
            knots = [
                (th0, el0, lf * 0.72),
                (0.55 * th0 + 0.45 * th1, 0.55 * el0 + 0.45 * el1, lf * 1.15),
                (th1, el1, lf * 1.22),
                (0.32 * th1 + 0.68 * th2, 0.35 * el1 + 0.65 * el2, lf * 0.96),
                (th2, el2, 0.0085 + 0.0035 * tier),
            ]
            s_idx = int(strips[i % len(strips)])
            add_card(
                knots,
                w_root=0.022 * w_s,
                w_mid=0.026 * w_s,
                w_tip=0.015 * w_s,
                strip_idx=s_idx,
                arch=0.0025 if tier < 2 else 0.0015,
                twist=rng.uniform(-0.22, 0.22),
                segs=5,
            )

    # 3. RIGHT-SIDE CURTAIN LOCKS (viewer's right, framing right temple cleanly above ear!)
    for tier, (lf_b, n_r, w_s) in enumerate([(0.012, 14, 1.0), (0.017, 14, 0.72)]):
        for i in range(n_r):
            f = i / max(n_r - 1, 1)
            th0 = 0.38 + 0.20 * f + rng.uniform(-0.03, 0.03)
            th1 = 0.70 + 0.55 * f + rng.uniform(-0.03, 0.03)
            th2 = 0.96 + 0.48 * f + rng.uniform(-0.03, 0.03)
            el0 = 1.18 - 0.14 * f
            el1 = 0.60 - 0.18 * f
            el2 = 0.24 - 0.22 * f + (0.08 if f > 0.72 else 0.0)
            knots = [
                (th0, el0, lf_b * 0.78),
                (th1, el1, lf_b * 1.16),
                (th2, el2, lf_b * 0.84),
                (th2 + 0.05, el2 - 0.08, 0.0065),
            ]
            add_card(knots, 0.020 * w_s, 0.024 * w_s, 0.013 * w_s, strip_idx=(i + tier * 2) % 5 + 1, arch=0.0022, segs=4)

    # 4. TWO-BLOCK TAPERED SIDES, FINE SIDEBURNS & BACK NAPE FEATHERING!
    # Lower back layered taper (clean masculine undercut/two-block back!)
    for tier, (lf_b, n_bk, w_s) in enumerate([(0.011, 24, 1.05), (0.015, 22, 0.80)]):
        for i in range(n_bk):
            th = -3.05 + (6.10 * i) / max(n_bk - 1, 1) + rng.uniform(-0.04, 0.04)
            if abs(th) < 1.48:
                continue
            # Taper neatly over ears (|th| ~ 1.5..1.8) and drop gracefully into nape (|th| ~ 2.4..pi)
            el_start = 0.62 if tier == 0 else 0.42
            el_end = -0.10 if abs(th) < 1.92 else (-0.54 + 0.18 * (1.0 - abs(th) / np.pi))
            knots = [
                (th, el_start, lf_b * 1.15),
                (th + rng.uniform(-0.03, 0.03), 0.5 * (el_start + el_end), lf_b * 1.05),
                (th + rng.uniform(-0.04, 0.04), el_end, 0.0055),
            ]
            add_card(knots, 0.024 * w_s, 0.026 * w_s, 0.015 * w_s, strip_idx=(i + tier) % 5, arch=0.0020, segs=4)

    # Fine tapered sideburns & temple wisps hugging right in front of both MakeHuman sculpted ears!
    for sx in (-1.0, 1.0):
        for k in range(5):
            th_sb = sx * (1.28 + 0.06 * k)
            knots = [
                (th_sb, 0.36 - 0.04 * k, 0.009),
                (th_sb - sx * 0.02, 0.14 - 0.03 * k, 0.0055),
                (th_sb - sx * 0.03, -0.10 + 0.04 * abs(k - 2), 0.0028),
            ]
            add_card(knots, 0.014, 0.015, 0.008, strip_idx=4 + (k % 2), arch=0.0012, segs=4)

    return scalp_cap, merge_meshes(cards)


def build_mh_beanie_and_underhair(
    mh: MakeHumanRiggedMesh,
    landmarks: dict[str, float],
) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Sculpted ochre ribbed knit Đà Lạt beanie + wispy dark nape/sideburn hair fitted to MakeHuman skull."""
    head_c = np.array([0.0, landmarks["y_eye"] + 0.026, -0.006], dtype=np.float64)
    nu_b, nv_b = 96, 64
    th_b = np.linspace(-np.pi, np.pi, nu_b)
    s_b = np.linspace(0.0, 1.0, nv_b)
    TH, SS = np.meshgrid(th_b, s_b)

    tilt = np.deg2rad(-16.0)
    s_k = np.array([0.00, 0.05, 0.15, 0.28, 0.44, 0.56, 0.59, 0.62, 0.78, 0.93, 0.98, 1.00])
    h_k = np.array([0.152, 0.142, 0.116, 0.086, 0.054, 0.030, 0.036, 0.028, -0.008, -0.036, -0.038, -0.026])
    rx_k = np.array([0.000, 0.024, 0.049, 0.072, 0.084, 0.088, 0.093, 0.096, 0.096, 0.094, 0.089, 0.080])
    rz_k = np.array([0.000, 0.033, 0.064, 0.091, 0.107, 0.111, 0.117, 0.120, 0.121, 0.119, 0.112, 0.101])

    hb = np.interp(SS, s_k, h_k)
    rxb = np.interp(SS, s_k, rx_k)
    rzb = np.interp(SS, s_k, rz_k)

    rib_wave = 0.0016 * np.cos(TH * 48.0) * _smoothstep(0.06, 0.20, SS) * (1.0 - _smoothstep(0.95, 1.0, SS))
    slouch_crease = (
        0.0080 * np.sin(TH * 2.0 + 0.6) * np.exp(-((SS - 0.14) / 0.10) ** 2)
        - 0.0048 * np.cos(TH * 3.0 - 0.7) * np.exp(-((SS - 0.23) / 0.11) ** 2)
    )
    tip_shift_z = -0.028 * np.exp(-((SS - 0.05) / 0.17) ** 2)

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

    # Short wispy nape & sideburn hair cards peeking cleanly under beanie cuff!
    skull_c = np.array([0.0, landmarks["y_eye"] - 0.008, -0.006], dtype=np.float64)
    sampler = SkullSurfaceSampler(mh, skull_c)
    uh_cards = []
    for i in range(22):
        th = -3.0 + (6.0 * i) / 21.0
        if abs(th) < 1.32:
            continue
        el_s = 0.25 if abs(th) < 1.65 else 0.08
        el_e = -0.10 if abs(th) < 1.75 else -0.52
        pts = np.array([
            sampler.sample(th, el_s, 0.008),
            sampler.sample(th, 0.5 * (el_s + el_e), 0.006),
            sampler.sample(th, el_e, 0.003),
        ])
        c = _catmull_rom(pts, 4)
        w = np.linspace(0.022, 0.012, len(c))
        uh_cards.append(_build_curved_hair_card(c, w, skull_c, strip_index=i % 5, n_strips=6, cross_arch=0.0014))

    return beanie_mesh, merge_meshes(uh_cards)


def build_mh_wire_glasses(landmarks: dict[str, float]) -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build precision 3D champagne-gold wire-frame glasses fitted directly to MakeHuman eyes, nose & ears!"""
    y_eye = landmarks["y_eye"]
    ipd_h = landmarks["ipd_half"]
    eye_z = landmarks["eye_z"]
    ear_x = landmarks["ear_x"]
    ear_z = landmarks["ear_z"]
    ear_top_y = landmarks["ear_y"] + 0.023

    # Exact softly-rounded square polygon from front_v4_head.png scaled cleanly to MakeHuman IPD!
    lens_2d_px = np.array([
        [442, 434], [448, 410], [468, 394], [514, 391], [562, 395],
        [585, 408], [592, 434], [589, 472], [577, 504], [554, 521],
        [514, 527], [474, 521], [453, 502], [443, 470],
    ], dtype=np.float64)

    m_per_px = ipd_h / 99.0 * 0.985
    lx = (lens_2d_px[:, 0] - 414.5) * m_per_px
    ly = y_eye - (lens_2d_px[:, 1] - 438.0) * m_per_px
    # Snug natural forward distance (~2.9cm in front of eyeball center = ~1.5cm in front of cornea!)
    z_front = eye_z + 0.0345
    lz = z_front - 0.0055 * ((lx - ipd_h) / 0.030) ** 2 - 0.0025 * ((ly - y_eye) / 0.024)

    frame_parts, lens_parts, tip_parts = [], [], []
    wire_r = 0.00095

    for side in (-1.0, 1.0):
        pts = np.stack([side * lx, ly, lz], axis=-1)
        if side < 0:
            pts = pts[::-1]
        curve = _catmull_rom(np.vstack([pts, pts[0:1]]), samples_per_seg=4)[:-1]
        frame_parts.append(_sweep_tube(curve, np.full(len(curve), wire_r), np.full(len(curve), wire_r), n_sides=10, closed_loop=True))

        c_center = pts.mean(axis=0)
        c_center[2] += 0.0018
        n_rim = len(curve)
        l_pos = np.vstack([c_center[None, :], curve]).astype(np.float32)
        l_uv = np.zeros((n_rim + 1, 2), dtype=np.float32)
        l_uv[0] = (0.5, 0.5)
        l_uv[1:, 0] = (curve[:, 0] - c_center[0]) / 0.06 + 0.5
        l_uv[1:, 1] = (curve[:, 1] - c_center[1]) / 0.06 + 0.5
        tris = [[0, 1 + (k + 1) % n_rim, 1 + k] if side > 0 else [0, 1 + k, 1 + (k + 1) % n_rim] for k in range(n_rim)]
        l_idx = np.array(tris, dtype=np.uint32).reshape(-1)
        lens_parts.append((l_pos, compute_smooth_normals(l_pos, l_idx), l_uv, l_idx))

        # Delicate nose-pad arm & translucent silicone nose pad resting cleanly against MakeHuman nasal bridge!
        pad_arm = _catmull_rom(np.array([
            [side * 0.0092, y_eye - 0.0020, z_front - 0.002],
            [side * 0.0102, y_eye - 0.0068, z_front - 0.006],
            [side * 0.0095, y_eye - 0.0098, z_front - 0.0095],
        ]), samples_per_seg=4)
        frame_parts.append(_sweep_tube(pad_arm, np.full(len(pad_arm), 0.00048), np.full(len(pad_arm), 0.00048), n_sides=6))
        pc = _catmull_rom(np.array([
            [side * 0.0095, y_eye - 0.0064, z_front - 0.0090],
            [side * 0.0100, y_eye - 0.0102, z_front - 0.0100],
            [side * 0.0095, y_eye - 0.0138, z_front - 0.0105],
        ]), 4)
        pr = np.sin(np.linspace(0, 1, len(pc)) * np.pi) ** 0.55
        lens_parts.append(_sweep_tube(pc, 0.0022 * np.maximum(pr, 0.15), 0.0010 * np.maximum(pr, 0.15), n_sides=8))

        # Endpiece lug + straight slim temple resting cleanly over MakeHuman ear helix top!
        y_hinge = y_eye + 0.0036
        x_outer = side * float(lx.max())
        x_temple = side * (ear_x + 0.004)
        temple = _catmull_rom(np.array([
            [x_outer, y_hinge, z_front - 0.006],
            [x_outer + side * 0.006, y_hinge + 0.0006, z_front - 0.009],
            [x_temple, 0.65 * y_hinge + 0.35 * ear_top_y, 0.055],
            [x_temple + side * 0.001, 0.25 * y_hinge + 0.75 * ear_top_y, 0.018],
            [x_temple - side * 0.001, ear_top_y, ear_z - 0.003],
        ]), samples_per_seg=5)
        tm = np.linspace(0, 1, len(temple))
        frame_parts.append(_sweep_tube(temple, np.full(len(temple), 0.00095) * (1.15 - 0.22 * tm), np.full(len(temple), 0.00145) * (1.1 - 0.22 * tm), n_sides=8))

        tip = _catmull_rom(np.array([
            [x_temple - side * 0.001, ear_top_y, ear_z - 0.003],
            [x_temple - side * 0.003, ear_top_y - 0.004, ear_z - 0.017],
            [x_temple - side * 0.005, ear_top_y - 0.016, ear_z - 0.026],
            [x_temple - side * 0.007, ear_top_y - 0.030, ear_z - 0.029],
        ]), samples_per_seg=5)
        tip_parts.append(_sweep_tube(tip, np.full(len(tip), 0.00130), np.full(len(tip), 0.00190), n_sides=8))

    # Sleek center bridge
    bx = float(lx.min())
    bridge = _catmull_rom(np.array([
        [-bx, y_eye + 0.0040, z_front - 0.0015],
        [-bx * 0.48, y_eye + 0.0054, z_front],
        [0.0, y_eye + 0.0058, z_front + 0.0005],
        [bx * 0.48, y_eye + 0.0054, z_front],
        [bx, y_eye + 0.0040, z_front - 0.0015],
    ]), samples_per_seg=5)
    frame_parts.append(_sweep_tube(bridge, np.full(len(bridge), 0.00098), np.full(len(bridge), 0.00098), n_sides=8))

    return merge_meshes(frame_parts), merge_meshes(lens_parts), merge_meshes(tip_parts)
