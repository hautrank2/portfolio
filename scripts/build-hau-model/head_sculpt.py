"""High-resolution anatomical 3D head, neck, ears, hair, beanie & wire glasses sculpted to Hậu's photos."""
from __future__ import annotations

import numpy as np
from glb_writer import compute_smooth_normals, merge_meshes


# Calibrated exact anatomical measurements (meters, Head_Pivot origin at Y_world = 1.430m)
HEAD_METRICS = {
    "y_crown": 0.290,
    "y_brow": 0.198,
    "y_eye": 0.178,
    "y_nose_tip": 0.147,
    "y_subnasale": 0.136,
    "y_mouth": 0.114,
    "y_chin_apex": 0.079,
    "y_chin_bot": 0.062,
    "ipd_half": 0.0342,     # 6.84 cm IPD matching front_v4_head.png
    "m_per_px": 0.000345,   # 800x953 grid scale
    "x_mid_px": 414.5,
    "y_eye_px": 438.0,
    "cam_distance": 1.45,
    "z_ref": 0.094,
}


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _gauss(dx: np.ndarray, dy: np.ndarray, sx: float, sy: float) -> np.ndarray:
    return np.exp(-0.5 * ((dx / sx) ** 2 + (dy / sy) ** 2))


def _catmull_rom(pts: np.ndarray, samples_per_seg: int = 8) -> np.ndarray:
    """Interpolate 3D control points with smooth Catmull-Rom spline."""
    pts = np.asarray(pts, dtype=np.float64)
    n = len(pts)
    if n < 2:
        return pts
    p = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    ts = np.linspace(0.0, 1.0, samples_per_seg, endpoint=False)
    for i in range(n - 1):
        p0, p1, p2, p3 = p[i], p[i + 1], p[i + 2], p[i + 3]
        t = ts[:, None]
        t2 = t * t
        t3 = t2 * t
        seg = 0.5 * (
            (2.0 * p1)
            + (-p0 + p2) * t
            + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
            + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
        )
        out.append(seg)
    out.append(pts[-1:])
    return np.vstack(out)


def _sweep_tube(
    curve: np.ndarray,
    radii_x: np.ndarray,
    radii_y: np.ndarray,
    n_sides: int = 10,
    closed_loop: bool = False,
    crescent: float = 0.0,
    up_hint: np.ndarray | None = None,
    radial_center: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sweep an elliptical/crescent ribbon cross-section along a 3D curve.

    If `radial_center` is given, the ribbon normal points outward from `radial_center`
    so sculpted hair locks ALWAYS lie flat and sleek against the skull!
    """
    pts = np.asarray(curve, dtype=np.float64)
    n = len(pts)
    if up_hint is None:
        up_hint = np.array([0.0, 1.0, 0.0])

    tangents = np.zeros_like(pts)
    if closed_loop:
        tangents = np.roll(pts, -1, axis=0) - np.roll(pts, 1, axis=0)
    else:
        tangents[1:-1] = pts[2:] - pts[:-2]
        tangents[0] = pts[1] - pts[0]
        tangents[-1] = pts[-1] - pts[-2]
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1, keepdims=True), 1e-9)

    normals = np.zeros_like(pts)
    binormals = np.zeros_like(pts)

    if radial_center is not None:
        for i in range(n):
            ti = tangents[i]
            out_v = pts[i] - radial_center
            ni = out_v - np.dot(out_v, ti) * ti
            ln = np.linalg.norm(ni)
            if ln < 1e-6:
                ref = up_hint if abs(np.dot(ti, up_hint)) < 0.92 else np.array([1.0, 0.0, 0.0])
                bi = np.cross(ti, ref)
                bi /= max(np.linalg.norm(bi), 1e-9)
                ni = np.cross(bi, ti)
            else:
                ni /= ln
                bi = np.cross(ti, ni)
            normals[i], binormals[i] = ni, bi
    else:
        t0 = tangents[0]
        ref = up_hint if abs(np.dot(t0, up_hint)) < 0.92 else np.array([1.0, 0.0, 0.0])
        b0 = np.cross(t0, ref)
        b0 /= max(np.linalg.norm(b0), 1e-9)
        n0 = np.cross(b0, t0)
        normals[0], binormals[0] = n0, b0

        for i in range(1, n):
            ti = tangents[i]
            ni = normals[i - 1] - np.dot(normals[i - 1], ti) * ti
            ln = np.linalg.norm(ni)
            if ln < 1e-6:
                ref = up_hint if abs(np.dot(ti, up_hint)) < 0.92 else np.array([1.0, 0.0, 0.0])
                bi = np.cross(ti, ref)
                bi /= max(np.linalg.norm(bi), 1e-9)
                ni = np.cross(bi, ti)
            else:
                ni /= ln
                bi = np.cross(ti, ni)
            normals[i], binormals[i] = ni, bi

    angles = np.linspace(0.0, 2.0 * np.pi, n_sides, endpoint=False)
    ca = np.cos(angles)
    sa = np.sin(angles)
    sa_mod = sa + crescent * (ca ** 2 - 0.5)

    n_rings = n + 1 if closed_loop else n
    ring_idx = np.arange(n_rings) % n
    pos = np.zeros((n_rings, n_sides + 1, 3), dtype=np.float64)
    uv = np.zeros((n_rings, n_sides + 1, 2), dtype=np.float64)

    for r_i, p_i in enumerate(ring_idx):
        rx = radii_x[p_i]
        ry = radii_y[p_i]
        v_coord = r_i / max(n_rings - 1, 1)
        for s_i in range(n_sides + 1):
            a_i = s_i % n_sides
            offset = (ca[a_i] * rx) * binormals[p_i] + (sa_mod[a_i] * ry) * normals[p_i]
            pos[r_i, s_i] = pts[p_i] + offset
            uv[r_i, s_i] = (s_i / n_sides, v_coord)

    pos_flat = pos.reshape(-1, 3)
    uv_flat = uv.reshape(-1, 2)

    stride = n_sides + 1
    r_grid, s_grid = np.meshgrid(np.arange(n_rings - 1), np.arange(n_sides), indexing="ij")
    i00 = r_grid * stride + s_grid
    i10 = (r_grid + 1) * stride + s_grid
    i01 = r_grid * stride + (s_grid + 1)
    i11 = (r_grid + 1) * stride + (s_grid + 1)
    tris = np.stack([
        np.stack([i00, i10, i11], axis=-1),
        np.stack([i00, i11, i01], axis=-1),
    ], axis=-2).reshape(-1, 3)

    if not closed_loop:
        cap_tris = []
        c0 = len(pos_flat)
        pos_flat = np.vstack([pos_flat, pts[0:1]])
        uv_flat = np.vstack([uv_flat, np.array([[0.5, 0.0]])])
        for s_i in range(n_sides):
            cap_tris.append([c0, s_i + 1, s_i])
        c1 = len(pos_flat)
        pos_flat = np.vstack([pos_flat, pts[-1:]])
        uv_flat = np.vstack([uv_flat, np.array([[0.5, 1.0]])])
        base = (n_rings - 1) * stride
        for s_i in range(n_sides):
            cap_tris.append([c1, base + s_i, base + s_i + 1])
        tris = np.vstack([tris, np.array(cap_tris, dtype=np.int64)])

    indices = tris.reshape(-1).astype(np.uint32)
    nrms = compute_smooth_normals(pos_flat, indices)
    return pos_flat.astype(np.float32), nrms, uv_flat.astype(np.float32), indices


def build_head_and_neck(nu: int = 160, nv: int = 144) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build high-res anatomically sculpted head + neck mesh calibrated to front & side photos."""
    s = np.linspace(0.0, 1.0, nv, dtype=np.float64)
    theta = np.linspace(-np.pi, np.pi, nu, dtype=np.float64)
    TH, SS = np.meshgrid(theta, s)
    abs_th = np.abs(TH)

    s_knots = np.array([
        0.000,  # Crown pole
        0.045,  # Upper crown
        0.105,  # Upper forehead / parietal
        0.175,  # Mid forehead
        0.245,  # Brow / glabella
        0.315,  # Upper eyelid / eye socket
        0.355,  # Eye center (y=0.178)
        0.415,  # Upper cheek / nasal bridge
        0.465,  # Nose tip height (y=0.147) / cheekbone peak
        0.505,  # Subnasale (y=0.136)
        0.545,  # Upper lip (y=0.120)
        0.570,  # Mouth line (y=0.114)
        0.595,  # Lower lip (y=0.107)
        0.625,  # Mentolabial dip (y=0.096)
        0.665,  # Chin apex (y=0.079)
        0.702,  # Chin bottom (y=0.062)
        0.745,  # Under-chin submental mid
        0.790,  # Throat / neck top junction
        0.865,  # Mid neck
        0.935,  # Lower neck / collarbone
        1.000,  # Upper chest tuck under collar
    ])

    y_front_k = np.array([
        0.290, 0.286, 0.270, 0.242, 0.205, 0.188, 0.178,
        0.161, 0.147, 0.136, 0.121, 0.114, 0.106, 0.095,
        0.078, 0.062, 0.056, 0.048, 0.024, -0.003, -0.035,
    ])
    y_back_k = np.array([
        0.290, 0.285, 0.268, 0.240, 0.208, 0.188, 0.176,
        0.158, 0.142, 0.129, 0.116, 0.109, 0.101, 0.092,
        0.080, 0.068, 0.058, 0.048, 0.024, -0.003, -0.035,
    ])
    # FIX from v1: Side half-width W(s) transitions MONOTONICALLY & smoothly from cheek -> jaw -> neck
    # (never pinching narrower than the neck at s=0.70 — zero artificial under-chin collar step!)
    w_k = np.array([
        0.000, 0.036, 0.060, 0.0725, 0.0748, 0.0752, 0.0758,
        0.0766, 0.0768, 0.0750, 0.0725, 0.0705, 0.0682, 0.0645,
        0.0598, 0.0562, 0.0548, 0.0545, 0.0558, 0.0645, 0.0880,
    ])
    # Front base Z(s) calibrated closely to side_2452_head.png
    zf_k = np.array([
        0.000, 0.044, 0.077, 0.0975, 0.1035, 0.1005, 0.0990,
        0.1010, 0.1030, 0.1040, 0.1042, 0.1030, 0.1032, 0.1010,
        0.1040, 0.0885, 0.0620, 0.0470, 0.0450, 0.0520, 0.0720,
    ])
    zb_k = np.array([
        0.000, 0.046, 0.078, 0.094, 0.099, 0.099, 0.098,
        0.096, 0.093, 0.088, 0.082, 0.078, 0.074, 0.071,
        0.068, 0.066, 0.065, 0.065, 0.066, 0.072, 0.082,
    ])

    yf = np.interp(SS, s_knots, y_front_k)
    yb = np.interp(SS, s_knots, y_back_k)
    W = np.interp(SS, s_knots, w_k)
    ZF = np.interp(SS, s_knots, zf_k)
    ZB = np.interp(SS, s_knots, zb_k)

    back_w = _smoothstep(0.45 * np.pi, 0.85 * np.pi, abs_th)
    Y = yf * (1.0 - back_w) + yb * back_w

    # Smooth anatomical jaw taper on the front chin arc while keeping sides full into the neck!
    # At s=0.63..0.72, chin narrows gracefully in front (|theta| < 50 deg), creating a clean rounded V-U chin
    # that transitions smoothly into the gonial jaw at |theta| ~ 65..85 deg and straight down into the neck!
    jaw_zone = _smoothstep(0.42, 0.56, SS) * (1.0 - _smoothstep(0.67, 0.76, SS))
    p_front = 2.04 + 0.22 * jaw_zone
    c_th = np.cos(TH)
    s_th = np.sin(TH)

    Z_rad = np.where(c_th >= 0.0, ZF, ZB)
    p_eff = np.where(c_th >= 0.0, p_front, 2.04)
    denom = (np.abs(s_th) ** p_eff + np.abs(c_th) ** p_eff) ** (1.0 / p_eff)
    denom = np.maximum(denom, 1e-6)

    X = W * (s_th / denom)
    Z = Z_rad * (c_th / denom)

    # Smooth chin taper from lower cheek (s=0.64) down to under-chin (s=0.73) — narrows front chin width cleanly
    # while leaving the neck column below (s > 0.76) smooth and un-pinched!
    chin_taper = np.exp(-((SS - 0.685) / 0.048) ** 2) * np.exp(-((abs_th - 0.52) / 0.42) ** 2)
    X -= np.sign(TH) * 0.0085 * chin_taper

    # Lift the jawline edge slightly at the sides (gonial angle sits higher at y~0.095 while chin sits at y=0.062!)
    # Matches side_2452_head.png jawline slope from chin (y=0.062) diagonally up to gonial angle (y=0.096)!
    jaw_slope_lift = _smoothstep(0.35, 1.25, abs_th) * (1.0 - _smoothstep(1.85, 2.50, abs_th))
    submental_band = np.exp(-((SS - 0.71) / 0.065) ** 2)
    Y += 0.014 * jaw_slope_lift * submental_band

    # Gentle mandibular side fullness (soft-square youthful jaw in front_v4_head.png!)
    jaw_side_mask = (
        np.exp(-((abs_th - 1.08) / 0.38) ** 2)
        * np.exp(-((SS - 0.60) / 0.065) ** 2)
    )
    X += np.sign(TH) * 0.0038 * jaw_side_mask

    # Gentle temple plane flatness above outer brow
    temple_flat = (
        np.exp(-((abs_th - 1.02) / 0.30) ** 2)
        * np.exp(-((Y - 0.215) / 0.028) ** 2)
    )
    X -= np.sign(TH) * 0.0024 * temple_flat

    # --- 2. High-Detail Sculpted 3D Facial Anatomy ---
    front_mask = _smoothstep(0.02, 0.055, Z) * (1.0 - _smoothstep(1.25, 1.65, abs_th))

    y_eye = HEAD_METRICS["y_eye"]          # 0.178
    ipd_h = HEAD_METRICS["ipd_half"]       # 0.0342
    y_ntip = HEAD_METRICS["y_nose_tip"]    # 0.147
    y_mouth = HEAD_METRICS["y_mouth"]      # 0.114
    y_chin = HEAD_METRICS["y_chin_apex"]   # 0.079

    dZ = np.zeros_like(Z)
    dY = np.zeros_like(Y)
    dX = np.zeros_like(X)

    # (a) Brow ridge & glabella
    for sx in (-1.0, 1.0):
        brow_x = X - sx * 0.030
        brow_y = Y - (y_eye + 0.022) - 0.0035 * np.cos((X - sx * 0.032) / 0.026)
        dZ += 0.0034 * _gauss(brow_x, brow_y, 0.024, 0.0085)
    dZ += 0.0020 * _gauss(X, Y - (y_eye + 0.019), 0.012, 0.009)

    # (b) Eye sockets + subtle corneal bulge + natural East Asian eyelids
    for sx in (-1.0, 1.0):
        ex = X - sx * ipd_h
        ey = Y - y_eye
        socket = _gauss(ex + sx * 0.003, ey - 0.001, 0.022, 0.014)
        dZ -= 0.0082 * socket
        inner_hollow = _gauss(X - sx * 0.0175, ey + 0.001, 0.0075, 0.0085)
        dZ -= 0.0044 * inner_hollow

        eyeball = _gauss(ex, ey, 0.0118, 0.0076)
        dZ += 0.0054 * eyeball

        lid_arch_y = 0.0050 - 0.0030 * np.clip((ex / 0.016) ** 2, 0.0, 1.4)
        upper_lid = _gauss(ex, ey - lid_arch_y, 0.0145, 0.0034)
        dZ += 0.0032 * upper_lid
        upper_crease = _gauss(ex, ey - (lid_arch_y + 0.0036), 0.0135, 0.0018)
        dZ -= 0.0012 * upper_crease

        low_arch_y = -0.0046 + 0.0018 * np.clip((ex / 0.016) ** 2, 0.0, 1.4)
        lower_lid = _gauss(ex, ey - low_arch_y, 0.0138, 0.0028)
        dZ += 0.0022 * lower_lid

    # (c) Refined Sculpted 3D Nose — SOFTER, ROUNDER tip matching side_2452_head.png & avt.jpg!
    nose_t = np.clip((0.184 - Y) / (0.184 - y_ntip), 0.0, 1.0)
    dorsum_w = 0.0080 + 0.0054 * (nose_t ** 1.15)
    dorsum_env = _smoothstep(0.188, 0.174, Y) * (1.0 - _smoothstep(0.149, 0.133, Y))
    # Smoothly curved dorsal slope peaking softly at rounded tip (exact side_2452_head.png curve!)
    dorsum_h = 0.0028 + 0.0132 * (nose_t ** 1.00)
    dorsum_profile = np.exp(-0.5 * (X / dorsum_w) ** 2)
    dZ += dorsum_h * dorsum_env * dorsum_profile

    # Soft, fuller rounded nasal tip lobe matching side_2452_head.png!
    tip_lobe = _gauss(X, Y - (y_ntip + 0.0005), 0.0124, 0.0102)
    dZ += 0.0064 * tip_lobe
    # Gentle rounded under-tip curve back into subnasale
    dY -= 0.0010 * _gauss(X, Y - (y_ntip - 0.0045), 0.010, 0.005)

    # Distinct soft alar wings matching front_v4_head.png nose width
    for sx in (-1.0, 1.0):
        ala = _gauss(X - sx * 0.0142, Y - (y_ntip - 0.0052), 0.0074, 0.0062)
        dZ += 0.0078 * ala
        dX += sx * 0.0022 * ala
        alar_groove = _gauss(X - sx * 0.0212, Y - (y_ntip - 0.0045), 0.0032, 0.0068)
        dZ -= 0.0018 * alar_groove
        nostril_hole = _gauss(X - sx * 0.0098, Y - (y_ntip - 0.0092), 0.0038, 0.0026)
        dZ -= 0.0038 * nostril_hole
        dY += 0.0018 * nostril_hole

    columella = _gauss(X, Y - (y_ntip - 0.0085), 0.0040, 0.0048)
    dZ += 0.0044 * columella

    sidewall = (
        np.exp(-0.5 * ((np.abs(X) - 0.0115) / 0.0088) ** 2)
        * _smoothstep(0.182, 0.165, Y)
        * (1.0 - _smoothstep(0.145, 0.133, Y))
    )
    dZ += 0.0040 * sidewall

    # (d) Philtrum & Refined Natural Sculpted Lips (softer, warmer, exact width match to front_v4_head.png!)
    philtrum_dip = _gauss(X, Y - 0.128, 0.0044, 0.0060)
    dZ -= 0.0015 * philtrum_dip
    for sx in (-1.0, 1.0):
        dZ += 0.0009 * _gauss(X - sx * 0.0065, Y - 0.127, 0.0030, 0.0055)

    mouth_half_w = 0.0285
    x_m_norm = np.clip(X / mouth_half_w, -1.5, 1.5)
    y_smile = y_mouth + 0.0020 * (x_m_norm ** 2)
    mouth_span = np.exp(-0.5 * (X / (mouth_half_w * 0.84)) ** 4)

    muzzle = _gauss(X, Y - (y_mouth + 0.002), 0.036, 0.024)
    dZ += 0.0042 * muzzle

    cupid_y = y_smile + 0.0048 + 0.0012 * np.cos(np.clip(X / 0.0090, -np.pi, np.pi)) - 0.0012 * (x_m_norm ** 2)
    upper_lip = np.exp(-0.5 * ((Y - cupid_y) / 0.0042) ** 2) * mouth_span
    dZ += 0.0056 * upper_lip
    dZ += 0.0014 * _gauss(X, Y - (y_mouth + 0.0036), 0.0062, 0.0032)

    # Gentle realistic closed-lip line (not overly deep groove)
    mouth_cleft = np.exp(-0.5 * ((Y - y_smile) / 0.0018) ** 2) * np.exp(-0.5 * (X / (mouth_half_w * 0.90)) ** 4)
    dZ -= 0.0030 * mouth_cleft

    for sx in (-1.0, 1.0):
        corner_dip = _gauss(X - sx * mouth_half_w, Y - (y_mouth + 0.0018), 0.0042, 0.0036)
        dZ -= 0.0018 * corner_dip
        modiolus = _gauss(X - sx * (mouth_half_w + 0.0072), Y - (y_mouth + 0.001), 0.0085, 0.0085)
        dZ += 0.0016 * modiolus

    lower_lip_y = y_smile - 0.0060 + 0.0018 * (x_m_norm ** 2)
    lower_lip = np.exp(-0.5 * ((Y - lower_lip_y) / 0.0052) ** 2) * np.exp(-0.5 * (X / (mouth_half_w * 0.76)) ** 4)
    dZ += 0.0060 * lower_lip

    mentolabial = _gauss(X, Y - (y_mouth - 0.0172), 0.019, 0.0048)
    dZ -= 0.0030 * mentolabial

    chin_pad = _gauss(X, Y - y_chin, 0.022, 0.0130)
    dZ += 0.0042 * chin_pad

    # (e) Cheekbones (zygoma / malar fullness) & healthy youthful cheeks
    for sx in (-1.0, 1.0):
        malar = _gauss(X - sx * 0.044, Y - 0.148, 0.024, 0.020)
        dZ += 0.0048 * malar
        dX += sx * 0.0020 * malar
        lower_cheek = _gauss(X - sx * 0.048, Y - 0.112, 0.022, 0.022)
        dZ += 0.0022 * lower_cheek

    X += dX * front_mask
    Y += dY * front_mask
    Z += dZ * front_mask

    # --- 3. Neck Anatomy ---
    neck_zone = _smoothstep(0.76, 0.83, SS) * (1.0 - _smoothstep(0.95, 1.0, SS))
    adams_apple = _gauss(X, Y - 0.032, 0.009, 0.010) * (Z > 0.02)
    Z += 0.0020 * adams_apple * neck_zone
    for sx in (-1.0, 1.0):
        t_neck = np.clip((0.06 - Y) / 0.07, 0.0, 1.0)
        x_scm = sx * (0.045 * (1.0 - t_neck) + 0.014 * t_neck)
        scm = np.exp(-0.5 * ((X - x_scm) / 0.010) ** 2) * (Z > 0.0) * neck_zone
        Z += 0.0022 * scm
    notch = _gauss(X, Y + 0.006, 0.012, 0.010) * (Z > 0.02)
    Z -= 0.0036 * notch
    for sx in (-1.0, 1.0):
        clav_y = -0.008 + 0.005 * np.clip((np.abs(X) - 0.018) / 0.06, 0.0, 1.0)
        clav = np.exp(-0.5 * ((Y - clav_y) / 0.0065) ** 2) * _smoothstep(0.014, 0.025, np.abs(X)) * (Z > 0.02)
        Z += 0.0030 * clav

    X[0, :] = 0.0
    Z[0, :] = 0.0
    Y[0, :] = HEAD_METRICS["y_crown"]

    for arr in (X, Y, Z):
        seam = 0.5 * (arr[:, 0] + arr[:, -1])
        arr[:, 0] = seam
        arr[:, -1] = seam

    grid_pos = np.stack([X, Y, Z], axis=-1)

    # Selective Laplacian smoothing pass (extra smooth on jaw-to-neck transition, crisp on eyes/lips/nose!)
    for _ in range(3):
        nbr = 0.25 * (
            np.roll(grid_pos, 1, axis=1)
            + np.roll(grid_pos, -1, axis=1)
            + np.vstack([grid_pos[0:1], grid_pos[:-1]])
            + np.vstack([grid_pos[1:], grid_pos[-1:]])
        )
        feature_protect = (
            _gauss(X, Y - y_mouth, 0.034, 0.013)
            + _gauss(X, Y - (y_ntip - 0.004), 0.024, 0.012)
            + _gauss(np.abs(X) - ipd_h, Y - y_eye, 0.018, 0.010)
        ) * (Z > 0.05)
        alpha_sm = np.clip(0.32 * (1.0 - 0.80 * np.clip(feature_protect, 0.0, 1.0)), 0.05, 0.32)
        alpha_sm[0, :] = 0.0
        alpha_sm[-1, :] = 0.0
        grid_pos = grid_pos * (1.0 - alpha_sm[..., None]) + nbr * alpha_sm[..., None]
        seam = 0.5 * (grid_pos[:, 0] + grid_pos[:, -1])
        grid_pos[:, 0] = seam
        grid_pos[:, -1] = seam

    u_coords = np.linspace(0.0, 1.0, nu, dtype=np.float32)
    v_coords = np.linspace(0.0, 1.0, nv, dtype=np.float32)
    UU, VV = np.meshgrid(u_coords, v_coords)
    uvs = np.stack([UU, VV], axis=-1).reshape(-1, 2)

    positions = grid_pos.reshape(-1, 3).astype(np.float32)
    v_grid, u_grid = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
    i00 = v_grid * nu + u_grid
    i10 = (v_grid + 1) * nu + u_grid
    i01 = v_grid * nu + (u_grid + 1)
    i11 = (v_grid + 1) * nu + (u_grid + 1)
    tris = np.stack([
        np.stack([i00, i10, i11], axis=-1),
        np.stack([i00, i11, i01], axis=-1),
    ], axis=-2).reshape(-1, 3)
    indices = tris.reshape(-1).astype(np.uint32)

    normals = compute_smooth_normals(positions, indices)
    grid_nrm = normals.reshape(nv, nu, 3).copy()
    seam_n = grid_nrm[:, 0] + grid_nrm[:, -1]
    seam_n /= np.maximum(np.linalg.norm(seam_n, axis=-1, keepdims=True), 1e-8)
    grid_nrm[:, 0] = seam_n
    grid_nrm[:, -1] = seam_n
    normals = grid_nrm.reshape(-1, 3).astype(np.float32)

    return positions, normals, uvs, indices, grid_pos, grid_nrm


def build_sculpted_ear(side: float) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sculpt a realistic 3D anatomical outer ear (helix, antihelix, concha bowl, tragus, lobe)."""
    nu_e, nv_e = 44, 24
    phi = np.linspace(0.0, 2.0 * np.pi, nu_e, endpoint=True)
    alpha = np.linspace(0.0, np.pi, nv_e)
    PHI, ALP = np.meshgrid(phi, alpha)
    rad = np.sin(ALP)
    front_sign = np.cos(ALP)

    v_shape = np.sin(PHI)
    u_shape = np.cos(PHI)
    width_mod = 1.0 + 0.22 * np.clip(v_shape, 0, 1) - 0.26 * np.clip(-v_shape, 0, 1)
    ear_h = 0.0320
    ear_w = 0.0170

    ez = rad * ear_w * u_shape * width_mod - 0.004 * rad * v_shape
    ey = rad * ear_h * v_shape

    thickness = 0.0040 * np.abs(front_sign) ** 0.7 + 0.0015
    ex = front_sign * thickness

    is_front = _smoothstep(-0.05, 0.25, front_sign)
    helix_ang = _smoothstep(-0.7, 0.3, -u_shape + 0.65 * v_shape)
    helix = np.exp(-0.5 * ((rad - 0.86) / 0.13) ** 2) * helix_ang * is_front
    ex += 0.0046 * helix

    antihelix = np.exp(-0.5 * ((rad - 0.56) / 0.11) ** 2) * _smoothstep(-0.55, 0.25, -u_shape + 0.25 * v_shape) * is_front
    ex += 0.0028 * antihelix

    concha = np.exp(-0.5 * (((ez - 0.003) / 0.0085) ** 2 + ((ey + 0.002) / 0.0115) ** 2)) * is_front
    ex -= 0.0066 * concha

    tragus = np.exp(-0.5 * (((ez - 0.0115) / 0.0042) ** 2 + ((ey + 0.004) / 0.0055) ** 2)) * is_front
    ex += 0.0044 * tragus

    lobe = np.exp(-0.5 * (((ez + 0.001) / 0.009) ** 2 + ((ey + 0.023) / 0.0085) ** 2))
    ex += 0.0022 * lobe * front_sign

    # Slightly sleeker natural ear flare (~18 deg) matching front_v4_head & side_2452
    flare = -0.26 * ez + 0.0022 * (1.0 - np.clip((ez + 0.015) / 0.032, 0.0, 1.0))
    ex += flare

    tilt = np.deg2rad(-11.0)
    ez_rot = ez * np.cos(tilt) - ey * np.sin(tilt)
    ey_rot = ez * np.sin(tilt) + ey * np.cos(tilt)

    X = side * (0.0720 + ex)
    Y = 0.152 + ey_rot
    Z = -0.0145 + ez_rot

    grid = np.stack([X, Y, Z], axis=-1)
    pos = grid.reshape(-1, 3).astype(np.float32)

    u_c = np.linspace(0.0, 1.0, nu_e, dtype=np.float32)
    v_c = np.linspace(0.0, 1.0, nv_e, dtype=np.float32)
    UU, VV = np.meshgrid(u_c, v_c)
    uvs = np.stack([UU, VV], axis=-1).reshape(-1, 2)

    vg, ug = np.meshgrid(np.arange(nv_e - 1), np.arange(nu_e - 1), indexing="ij")
    i00 = vg * nu_e + ug
    i10 = (vg + 1) * nu_e + ug
    i01 = vg * nu_e + (ug + 1)
    i11 = (vg + 1) * nu_e + (ug + 1)
    if side > 0:
        tris = np.stack([np.stack([i00, i01, i11], axis=-1), np.stack([i00, i11, i10], axis=-1)], axis=-2).reshape(-1, 3)
    else:
        tris = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1, 3)
    indices = tris.reshape(-1).astype(np.uint32)
    normals = compute_smooth_normals(pos, indices)
    return pos, normals, uvs, indices


def _head_surface_point(theta: float, y: float, lift: float = 0.008) -> np.ndarray:
    """Analytical skull outer surface point for sleek conforming hair ribbons."""
    y_k = np.array([0.050, 0.090, 0.130, 0.175, 0.215, 0.252, 0.278, 0.290])
    w_k = np.array([0.055, 0.065, 0.074, 0.076, 0.075, 0.067, 0.048, 0.004])
    zf_k = np.array([0.052, 0.095, 0.104, 0.101, 0.103, 0.092, 0.066, 0.004])
    zb_k = np.array([0.065, 0.072, 0.088, 0.098, 0.099, 0.090, 0.066, 0.004])

    yc = float(np.clip(y, 0.050, 0.290))
    w = float(np.interp(yc, y_k, w_k)) + lift
    zf = float(np.interp(yc, y_k, zf_k)) + lift
    zb = float(np.interp(yc, y_k, zb_k)) + lift

    ct = np.cos(theta)
    st = np.sin(theta)
    zr = zf if ct >= 0 else zb
    return np.array([w * st, yc, zr * ct], dtype=np.float64)


def build_studio_hair() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sleek, high-craft sculpted 3D Korean 7/3 side-swept hair matching hau-hero-v4.png & avt.jpg!

    Architecture (v2 — completely solves v1's bumpy crown & bulky side blobs!):
    1. High-resolution sculpted continuous hair volume shell (140 x 96 grid!) with smooth rounded
       dome crown, exact 7/3 side-part furrow at viewer's right, exact sweeping bangs contour,
       clean two-block tapered sides hugging above the ears, and smooth layered diagonal strand
       grooves sculpted directly across the volume!
    2. ~36 sleek, flat crescent ribbon locks conforming tightly to the outer hair surface (via
       radial_center orientation!) along ONLY the hero bangs fringe, right curtain sweep, and
       tapered temple/nape feathering — giving crisp 3D depth & layered tips with ZERO chunky blobs!
    """
    parts: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]] = []
    skull_center = np.array([0.0, 0.185, 0.0], dtype=np.float64)

    # --- 1. High-Resolution Sculpted Continuous Hair Volume Shell (140 x 96) ---
    nu_c, nv_c = 140, 96
    th_c = np.linspace(-np.pi, np.pi, nu_c)
    s_c = np.linspace(0.0, 1.0, nv_c)
    TH, SS = np.meshgrid(th_c, s_c)
    abs_th = np.abs(TH)

    # Exact hairline & bangs hem contour y_edge(theta) calibrated directly to front_v4_head.png!
    # Look at front_v4_head.png:
    # - Viewer's left (-X, theta < 0): bangs dip cleanly across forehead at y=0.194..0.200 above left brow,
    #   curve nicely around left temple at y=0.178 (above ear), drop neatly to sideburn at y=0.152 in front of ear!
    # - Viewer's right (+X, theta > 0): bangs sweep UP diagonally toward the part at theta=+0.34 (y=0.252!),
    #   exposing Hậu's clean forehead & right brow, then curtain down along right temple (y=0.215 -> 0.162)!
    # - Back (|theta| > 1.75): clean rounded two-block back curving smoothly down into a neat nape at y=0.088!
    ang_knots = np.array([
        -np.pi, -2.40, -1.85, -1.58, -1.36, -1.08, -0.78, -0.45,
        -0.12,   0.14,  0.34,  0.52,  0.80,  1.12,  1.38,  1.60,  1.88,  2.40,  np.pi,
    ])
    y_edge_k = np.array([
        0.088,  0.102,  0.158,  0.176,  0.152,  0.188,  0.193,  0.197,
        0.204,  0.222,  0.252,  0.238,  0.218,  0.188,  0.154,  0.176,  0.158,  0.102,  0.088,
    ])
    y_edge = np.interp(TH, ang_knots, y_edge_k)

    # Smooth rounded dome crown (broad, natural rounded arc matching avt.jpg & front_v4_head.png!)
    y_top = 0.303
    phi_v = SS * (0.5 * np.pi)
    Y = y_edge + (y_top - y_edge) * (np.cos(phi_v) ** 0.86)

    # Base skull hull at each Y
    y_k = np.array([0.060, 0.095, 0.135, 0.175, 0.215, 0.248, 0.272, 0.288, 0.300, 0.312])
    w_k = np.array([0.056, 0.065, 0.074, 0.076, 0.075, 0.069, 0.055, 0.036, 0.018, 0.000])
    zf_k = np.array([0.055, 0.095, 0.104, 0.101, 0.103, 0.095, 0.076, 0.050, 0.025, 0.000])
    zb_k = np.array([0.065, 0.074, 0.088, 0.098, 0.099, 0.093, 0.076, 0.050, 0.025, 0.000])

    # Carefully sculpted realistic hair thickness:
    # - Rounded full crown (~1.9 cm lift above skull)
    # - Softly full upper sides (~1.8 cm at y=0.22..0.25, matching front_v4_head.png outer width ~18.6cm!)
    # - Neatly tapered two-block lower sides above ears & tapered back nape (~0.5..0.9 cm!)
    edge_taper = _smoothstep(1.0, 0.78, SS)
    side_round = np.exp(-((Y - 0.228) / 0.044) ** 2) * np.exp(-((abs_th - 1.25) / 0.80) ** 2)
    bang_loft = np.exp(-((Y - 0.220) / 0.038) ** 2) * _smoothstep(1.2, 0.3, abs_th) * _smoothstep(0.65, 0.15, TH)
    back_taper = 1.0 - 0.52 * _smoothstep(1.65, 2.65, abs_th) * _smoothstep(0.55, 0.95, SS)
    loft = ((0.0155 + 0.0065 * side_round + 0.0045 * bang_loft) * back_taper) * edge_taper + 0.0030

    # Natural 7/3 side-part furrow on viewer's right (theta ~ +0.38 rad)!
    part_dip = np.exp(-((TH - 0.38) / 0.14) ** 2) * _smoothstep(0.08, 0.28, SS) * (1.0 - _smoothstep(0.75, 0.96, SS))
    loft -= 0.0062 * part_dip

    # Sculpted flowing hair-strand ridges directly onto the continuous shell (gives sleek layered texture!)
    # Diagonal flow direction: sweeping from part (+0.38) diagonally down-left across front, and gently downward on sides/back!
    flow_phase = np.where(
        (TH > -1.35) & (TH < 0.38),
        (TH - 0.38) * 16.0 - SS * 9.5,   # diagonal swept bangs flow!
        np.where(
            (TH >= 0.38) & (TH < 1.55),
            (TH - 0.38) * 16.0 + SS * 5.0,  # right curtain flow!
            TH * 22.0 + np.sin(SS * 3.0) * 1.2,  # clean vertical layered back/sides!
        ),
    )
    ridge_env = _smoothstep(0.08, 0.22, SS) * _smoothstep(1.0, 0.85, SS)
    strand_ridges = (
        0.0018 * np.sin(flow_phase)
        + 0.0011 * np.sin(flow_phase * 2.1 + 1.3)
        + 0.0006 * np.cos(flow_phase * 3.7 - 0.6)
    ) * ridge_env

    # Subtle scissor-layered fringe scallop along the bangs edge (not a rigid straight line!)
    fringe_mask = (TH > -1.25) & (TH < 0.75)
    scallop = np.where(fringe_mask, 0.0038 * np.sin(TH * 24.0) * _smoothstep(0.72, 1.0, SS), 0.0)
    Y -= scallop

    r_scale = np.sin(phi_v) ** 0.22
    W = np.interp(Y, y_k, w_k) + (loft + strand_ridges) * r_scale
    ZF = np.interp(Y, y_k, zf_k) + (loft + strand_ridges) * r_scale
    ZB = np.interp(Y, y_k, zb_k) + (loft + strand_ridges) * r_scale

    c_th = np.cos(TH)
    s_th = np.sin(TH)
    ZR = np.where(c_th >= 0.0, ZF, ZB)

    # Clean inward tuck at very edge (except bangs tips which float naturally 5mm above forehead!)
    front_bang_lift = np.where((TH > -1.15) & (TH < 0.35), 1.0, 0.0)
    front_bang_lift = np.clip(1.0 - _smoothstep(0.25, 0.45, TH), 0.0, 1.0) * np.clip(_smoothstep(-1.35, -0.95, TH), 0.0, 1.0)
    in_tuck = _smoothstep(0.88, 1.0, SS) * (0.0055 * (1.0 - 0.75 * front_bang_lift))
    X = np.maximum(W - in_tuck, 0.0) * s_th
    Z = np.maximum(ZR - in_tuck, 0.0) * c_th

    # Smooth rounded dome cap at top pole
    X[0, :] = 0.0
    Z[0, :] = 0.0
    Y[0, :] = y_top

    for arr in (X, Y, Z):
        seam = 0.5 * (arr[:, 0] + arr[:, -1])
        arr[:, 0] = seam
        arr[:, -1] = seam

    cap_grid = np.stack([X, Y, Z], axis=-1)
    # 1 light smoothing pass on top dome to guarantee silky rounded top silhouette
    for _ in range(2):
        nbr = 0.25 * (
            np.roll(cap_grid, 1, axis=1)
            + np.roll(cap_grid, -1, axis=1)
            + np.vstack([cap_grid[0:1], cap_grid[:-1]])
            + np.vstack([cap_grid[1:], cap_grid[-1:]])
        )
        sm = np.clip(0.35 * (1.0 - _smoothstep(0.18, 0.45, SS)), 0.08, 0.35)
        sm[0, :] = 0.0
        sm[-1, :] = 0.0
        cap_grid = cap_grid * (1.0 - sm[..., None]) + nbr * sm[..., None]
        seam = 0.5 * (cap_grid[:, 0] + cap_grid[:, -1])
        cap_grid[:, 0] = seam
        cap_grid[:, -1] = seam

    cap_pos = cap_grid.reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0, 6.0, nu_c, dtype=np.float32), np.linspace(0, 2.5, nv_c, dtype=np.float32))
    cap_uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_c - 1), np.arange(nu_c - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_c + ug, (vg + 1) * nu_c + ug, vg * nu_c + (ug + 1), (vg + 1) * nu_c + (ug + 1)
    cap_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    cap_nrm = compute_smooth_normals(cap_pos, cap_idx)
    parts.append((cap_pos, cap_nrm, cap_uv, cap_idx))

    # --- 2. Sleek Flat Tapered Hero Fringe & Curtain Locks (hugging smoothly over the shell!) ---
    def add_sleek_lock(knots_tyl: list[tuple[float, float, float]], w_max: float, h_max: float, segs: int = 6) -> None:
        pts = np.array([_head_surface_point(th, y, lift) for th, y, lift in knots_tyl], dtype=np.float64)
        curve = _catmull_rom(pts, samples_per_seg=segs)
        t = np.linspace(0.0, 1.0, len(curve))
        # Taper softly at root into shell and fine scissor-cut tip at bottom!
        profile = np.sin(np.clip(t, 0.0, 1.0) * np.pi) ** 0.65
        rx = w_max * np.maximum(profile, 0.05)
        ry = h_max * np.maximum(profile, 0.05)
        parts.append(_sweep_tube(curve, rx, ry, n_sides=8, closed_loop=False, crescent=-0.18, radial_center=skull_center))

    rng = np.random.default_rng(707)

    # 16 sleek curved bangs locks sweeping from the part (+0.34) across forehead to left temple (-1.10)
    for i in range(16):
        f = i / 15.0
        th0 = 0.24 + 0.14 * f
        th1 = -0.58 * (1.0 - f) + 0.26 * f + rng.uniform(-0.025, 0.025)
        th2 = -1.12 * (1.0 - f) + 0.19 * f + rng.uniform(-0.025, 0.025)

        y0 = 0.282 - 0.008 * abs(f - 0.5)
        y1 = 0.236 + 0.015 * f
        # Natural textured comma fringe bottom edge right above brows & glasses!
        y2 = 0.189 + 0.010 * f + 0.032 * (f ** 2.8) + rng.uniform(-0.0025, 0.0025)

        lift_mid = 0.0175 + 0.0032 * (i % 3) / 2.0
        knots = [
            (th0, y0, 0.0125),
            (0.55 * th0 + 0.45 * th1, 0.5 * (y0 + y1), lift_mid),
            (th1, y1, lift_mid + 0.0015),
            (0.30 * th1 + 0.70 * th2, 0.35 * y1 + 0.65 * y2, lift_mid * 0.84),
            (th2, y2, 0.0075 + 0.0020 * (i % 2)),
        ]
        add_sleek_lock(knots, w_max=0.0115 + rng.uniform(-0.0015, 0.0020), h_max=0.0042, segs=6)

    # 8 right-side curtain locks framing viewer's right temple cleanly
    for i in range(8):
        f = i / 7.0
        th0 = 0.40 + 0.15 * f
        th1 = 0.68 + 0.52 * f
        th2 = 0.92 + 0.46 * f
        y0 = 0.278 - 0.010 * f
        y1 = 0.238 - 0.020 * f
        y2 = 0.205 - 0.035 * f
        knots = [
            (th0, y0, 0.0120),
            (th1, y1, 0.0170 + 0.002 * (i % 2)),
            (th2, y2, 0.0110),
            (th2 + 0.05, y2 - 0.012, 0.0055),
        ]
        add_sleek_lock(knots, w_max=0.0110, h_max=0.0040, segs=5)

    # 8 sleek upper-side feathered layers on viewer's left above the ear (hugging tightly!)
    for i in range(8):
        f = i / 7.0
        th0 = -0.65 - 0.55 * f
        th1 = -1.05 - 0.48 * f
        y0 = 0.268 - 0.012 * f
        y1 = 0.220 - 0.018 * f
        y2 = 0.175 - 0.010 * f
        knots = [
            (th0, y0, 0.0130),
            (0.5 * (th0 + th1), y1, 0.0170),
            (th1, y2, 0.0090),
        ]
        add_sleek_lock(knots, w_max=0.0110, h_max=0.0038, segs=5)

    # Clean short tapered sideburns hugging right in front of both ears
    for sx in (-1.0, 1.0):
        th_sb = sx * 1.40
        knots = [
            (th_sb, 0.192, 0.0065),
            (th_sb - sx * 0.02, 0.170, 0.0045),
            (th_sb - sx * 0.03, 0.148, 0.0018),
        ]
        add_sleek_lock(knots, w_max=0.0065, h_max=0.0028, segs=4)

    return merge_meshes(parts)


def build_dalat_beanie_and_underhair() -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build Hậu's iconic orange ribbed knit Đà Lạt beanie + sleek under-hair from side_2452 & img-1260."""
    nu_b, nv_b = 92, 60
    th_b = np.linspace(-np.pi, np.pi, nu_b)
    s_b = np.linspace(0.0, 1.0, nv_b)
    TH, SS = np.meshgrid(th_b, s_b)

    tilt = np.deg2rad(-15.5)
    # Refined crown silhouette with signature relaxed pinched peak matching img-1260.webp & side_2452_head.png!
    s_k = np.array([0.00, 0.05, 0.15, 0.28, 0.44, 0.56, 0.59, 0.62, 0.78, 0.93, 0.98, 1.00])
    h_k = np.array([0.150, 0.140, 0.115, 0.085, 0.054, 0.030, 0.035, 0.028, -0.006, -0.034, -0.036, -0.026])
    rx_k = np.array([0.000, 0.024, 0.048, 0.070, 0.081, 0.084, 0.089, 0.092, 0.092, 0.090, 0.085, 0.076])
    rz_k = np.array([0.000, 0.032, 0.062, 0.088, 0.103, 0.107, 0.113, 0.116, 0.117, 0.115, 0.108, 0.097])

    hb = np.interp(SS, s_k, h_k)
    rxb = np.interp(SS, s_k, rx_k)
    rzb = np.interp(SS, s_k, rz_k)

    rib_wave = 0.0014 * np.cos(TH * 46.0) * _smoothstep(0.06, 0.20, SS) * (1.0 - _smoothstep(0.95, 1.0, SS))
    # Authentic top gather fold seen in img-1260.webp & three_quarter_1283_head.png
    slouch_crease = (
        0.0075 * np.sin(TH * 2.0 + 0.6) * np.exp(-((SS - 0.14) / 0.10) ** 2)
        - 0.0045 * np.cos(TH * 3.0 - 0.7) * np.exp(-((SS - 0.23) / 0.11) ** 2)
    )
    tip_shift_z = -0.026 * np.exp(-((SS - 0.05) / 0.17) ** 2)

    lx = (rxb + rib_wave + slouch_crease) * np.sin(TH)
    lz = (rzb + rib_wave + slouch_crease) * np.cos(TH) + tip_shift_z
    ly = hb

    Y = 0.207 + ly * np.cos(tilt) - lz * np.sin(tilt)
    Z = -0.004 + ly * np.sin(tilt) + lz * np.cos(tilt)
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
    b_nrm = compute_smooth_normals(b_pos, b_idx)

    # Sleek continuous short dark nape & sideburn hair cap peeking neatly below beanie cuff (NO stray sticks!)
    nu_u, nv_u = 64, 24
    th_u = np.linspace(-np.pi, np.pi, nu_u)
    s_u = np.linspace(0.0, 1.0, nv_u)
    THU, SSU = np.meshgrid(th_u, s_u)

    # Top of under-hair hidden cleanly inside beanie; bottom hugs neatly at nape & short sideburns!
    ang_u = np.array([-np.pi, -2.20, -1.65, -1.36, -1.12, 0.0, 1.12, 1.36, 1.65, 2.20, np.pi])
    y_bot_u = np.array([0.088, 0.104, 0.168, 0.150, 0.195, 0.215, 0.195, 0.150, 0.168, 0.104, 0.088])
    y_top_u = np.array([0.195, 0.205, 0.220, 0.220, 0.222, 0.225, 0.222, 0.220, 0.220, 0.205, 0.195])
    yb_u = np.interp(THU, ang_u, y_bot_u)
    yt_u = np.interp(THU, ang_u, y_top_u)
    YU = yt_u + (yb_u - yt_u) * SSU

    y_k = np.array([0.060, 0.095, 0.135, 0.175, 0.215, 0.248])
    w_k = np.array([0.056, 0.065, 0.074, 0.076, 0.075, 0.069])
    zf_k = np.array([0.055, 0.095, 0.104, 0.101, 0.103, 0.095])
    zb_k = np.array([0.065, 0.074, 0.088, 0.098, 0.099, 0.093])
    # Hide front forehead section completely inside skull so ONLY sides & back nape show!
    show_back = _smoothstep(1.18, 1.36, np.abs(THU))
    lift_u = (0.0048 * _smoothstep(1.0, 0.65, SSU) + 0.0012) * show_back - 0.005 * (1.0 - show_back)
    WU = np.interp(YU, y_k, w_k) + lift_u
    ZFU = np.interp(YU, y_k, zf_k) + lift_u
    ZBU = np.interp(YU, y_k, zb_k) + lift_u
    ctu, stu = np.cos(THU), np.sin(THU)
    XU = WU * stu
    ZU = np.where(ctu >= 0, ZFU, ZBU) * ctu
    for arr in (XU, YU, ZU):
        seam = 0.5 * (arr[:, 0] + arr[:, -1])
        arr[:, 0] = seam
        arr[:, -1] = seam
    u_pos = np.stack([XU, YU, ZU], axis=-1).reshape(-1, 3).astype(np.float32)
    UUu, VVu = np.meshgrid(np.linspace(0, 4.0, nu_u, dtype=np.float32), np.linspace(0, 1.0, nv_u, dtype=np.float32))
    u_uv = np.stack([UUu, VVu], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_u - 1), np.arange(nu_u - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_u + ug, (vg + 1) * nu_u + ug, vg * nu_u + (ug + 1), (vg + 1) * nu_u + (ug + 1)
    u_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    u_nrm = compute_smooth_normals(u_pos, u_idx)

    return (b_pos, b_nrm, b_uv, b_idx), (u_pos, u_nrm, u_uv, u_idx)


def build_wire_glasses() -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build Hậu's exact thin metallic wire-frame glasses closely fitted to face & ears."""
    m_px = HEAD_METRICS["m_per_px"]
    x_mid = HEAD_METRICS["x_mid_px"]
    y_eye_px = HEAD_METRICS["y_eye_px"]
    y_eye_m = HEAD_METRICS["y_eye"]

    lens_2d_px = np.array([
        [442, 434], [448, 410], [468, 394], [514, 391], [562, 395],
        [585, 408], [592, 434], [589, 472], [577, 504], [554, 521],
        [514, 527], [474, 521], [453, 502], [443, 470],
    ], dtype=np.float64)

    scale = m_px * 0.968
    lx = (lens_2d_px[:, 0] - x_mid) * scale
    ly = y_eye_m - (lens_2d_px[:, 1] - y_eye_px) * scale
    # Refined snug Z offset matching side_2452_head.png (sits ~1.5cm in front of eye cornea!)
    lz = 0.1152 - 0.0060 * ((lx - 0.033) / 0.032) ** 2 - 0.0028 * ((ly - y_eye_m) / 0.025)

    frame_parts, lens_parts, tip_parts = [], [], []
    wire_r = 0.00095

    for side in (-1.0, 1.0):
        pts = np.stack([side * lx, ly, lz], axis=-1)
        if side < 0:
            pts = pts[::-1]
        loop_pts = np.vstack([pts, pts[0:1]])
        curve = _catmull_rom(loop_pts, samples_per_seg=4)[:-1]
        r_arr = np.full(len(curve), wire_r)
        frame_parts.append(_sweep_tube(curve, r_arr, r_arr, n_sides=10, closed_loop=True))

        c_center = pts.mean(axis=0)
        c_center[2] += 0.0016
        n_rim = len(curve)
        l_pos = np.vstack([c_center[None, :], curve]).astype(np.float32)
        l_uv = np.zeros((n_rim + 1, 2), dtype=np.float32)
        l_uv[0] = (0.5, 0.5)
        l_uv[1:, 0] = (curve[:, 0] - c_center[0]) / 0.06 + 0.5
        l_uv[1:, 1] = (curve[:, 1] - c_center[1]) / 0.06 + 0.5
        tris = [[0, 1 + (k + 1) % n_rim, 1 + k] if side > 0 else [0, 1 + k, 1 + (k + 1) % n_rim] for k in range(n_rim)]
        l_idx = np.array(tris, dtype=np.uint32).reshape(-1)
        lens_parts.append((l_pos, compute_smooth_normals(l_pos, l_idx), l_uv, l_idx))

        # Nose pad arm & silicone pad resting against nasal bridge
        pad_arm = _catmull_rom(np.array([
            [side * 0.0100, y_eye_m - 0.0025, 0.1135],
            [side * 0.0110, y_eye_m - 0.0072, 0.1095],
            [side * 0.0102, y_eye_m - 0.0100, 0.1060],
        ]), samples_per_seg=4)
        frame_parts.append(_sweep_tube(pad_arm, np.full(len(pad_arm), 0.00050), np.full(len(pad_arm), 0.00050), n_sides=6))
        pad_pts = np.array([
            [side * 0.0102, y_eye_m - 0.0066, 0.1065],
            [side * 0.0108, y_eye_m - 0.0104, 0.1055],
            [side * 0.0102, y_eye_m - 0.0140, 0.1050],
        ])
        pc = _catmull_rom(pad_pts, 4)
        pt = np.linspace(0, 1, len(pc))
        pr = np.sin(pt * np.pi) ** 0.55
        lens_parts.append(_sweep_tube(pc, 0.0022 * np.maximum(pr, 0.15), 0.0011 * np.maximum(pr, 0.15), n_sides=8))

        # Endpiece & straight slim temple arm hugging smoothly back to ear top!
        y_hinge = y_eye_m + 0.0044
        x_outer = side * 0.0598
        temple_metal = _catmull_rom(np.array([
            [x_outer, y_hinge, 0.1095],
            [side * 0.0665, y_hinge + 0.0008, 0.1065],
            [side * 0.0752, y_hinge + 0.0014, 0.0650],
            [side * 0.0772, y_hinge + 0.0012, 0.0220],
            [side * 0.0755, y_hinge - 0.0002, -0.0100],
        ]), samples_per_seg=5)
        t_m = np.linspace(0, 1, len(temple_metal))
        frame_parts.append(_sweep_tube(
            temple_metal,
            np.full(len(temple_metal), 0.00095) * (1.15 - 0.25 * t_m),
            np.full(len(temple_metal), 0.00145) * (1.10 - 0.25 * t_m),
            n_sides=8,
        ))

        tip_curve = _catmull_rom(np.array([
            [side * 0.0755, y_hinge - 0.0010, -0.0100],
            [side * 0.0740, y_hinge - 0.0045, -0.0240],
            [side * 0.0715, y_hinge - 0.0155, -0.0340],
            [side * 0.0695, y_hinge - 0.0300, -0.0375],
        ]), samples_per_seg=5)
        tip_parts.append(_sweep_tube(
            tip_curve,
            np.full(len(tip_curve), 0.00130),
            np.full(len(tip_curve), 0.00190),
            n_sides=8,
        ))

    bridge_curve = _catmull_rom(np.array([
        [-0.0094, y_eye_m + 0.0040, 0.1140],
        [-0.0045, y_eye_m + 0.0054, 0.1155],
        [0.0000, y_eye_m + 0.0058, 0.1160],
        [0.0045, y_eye_m + 0.0054, 0.1155],
        [0.0094, y_eye_m + 0.0040, 0.1140],
    ]), samples_per_seg=5)
    frame_parts.append(_sweep_tube(bridge_curve, np.full(len(bridge_curve), 0.00098), np.full(len(bridge_curve), 0.00098), n_sides=8))

    return merge_meshes(frame_parts), merge_meshes(lens_parts), merge_meshes(tip_parts)
