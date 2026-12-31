"""Full-body anatomical sculpting (1.72m) with Studio & Đà Lạt outfit variants, hands & sneakers."""
from __future__ import annotations

import numpy as np
from glb_writer import compute_smooth_normals, merge_meshes
from head_sculpt import _catmull_rom, _sweep_tube


def _smoothstep(e0: float, e1: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _loft_surface(
    stations_y: np.ndarray,
    cx: np.ndarray,
    cz: np.ndarray,
    rx: np.ndarray,
    rz_front: np.ndarray,
    rz_back: np.ndarray,
    super_p: np.ndarray | float = 2.12,
    nu: int = 56,
    cap_top: bool = False,
    cap_bot: bool = False,
    fold_fn=None,
    uv_scale: tuple[float, float] = (2.0, 2.0),
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Loft a smooth anatomical garment/limb surface along vertical Y stations."""
    nv = len(stations_y)
    theta = np.linspace(-np.pi, np.pi, nu)
    TH, VI = np.meshgrid(theta, np.arange(nv))
    ct = np.cos(TH)
    st = np.sin(TH)

    if np.ndim(super_p) == 0:
        p = np.full((nv, nu), float(super_p), dtype=np.float64)
    else:
        p = np.asarray(super_p, dtype=np.float64)[:, None] * np.ones((1, nu))

    denom = (np.abs(st) ** p + np.abs(ct) ** p) ** (1.0 / p)
    denom = np.maximum(denom, 1e-6)

    zr = np.where(ct >= 0.0, rz_front[:, None], rz_back[:, None])
    X = cx[:, None] + rx[:, None] * (st / denom)
    Z = cz[:, None] + zr * (ct / denom)
    Y = stations_y[:, None] * np.ones((1, nu))

    if fold_fn is not None:
        dx, dy, dz = fold_fn(X, Y, Z, TH, VI / max(nv - 1, 1))
        X = X + dx
        Y = Y + dy
        Z = Z + dz

    for arr in (X, Y, Z):
        seam = 0.5 * (arr[:, 0] + arr[:, -1])
        arr[:, 0] = seam
        arr[:, -1] = seam

    pos = np.stack([X, Y, Z], axis=-1).reshape(-1, 3)
    UU, VV = np.meshgrid(
        np.linspace(0.0, uv_scale[0], nu, dtype=np.float32),
        np.linspace(0.0, uv_scale[1], nv, dtype=np.float32),
    )
    uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)

    vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
    if stations_y[-1] < stations_y[0]:
        tris = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1, 3)
    else:
        tris = np.stack([np.stack([i00, i11, i10], axis=-1), np.stack([i00, i01, i11], axis=-1)], axis=-2).reshape(-1, 3)

    extra_tris = []
    if cap_top:
        top_row = 0 if stations_y[0] > stations_y[-1] else nv - 1
        c_idx = len(pos)
        pos = np.vstack([pos, [[cx[top_row], stations_y[top_row], cz[top_row]]]])
        uv = np.vstack([uv, [[0.5, 0.0]]])
        base = top_row * nu
        for u in range(nu - 1):
            extra_tris.append([c_idx, base + u + 1, base + u])
    if cap_bot:
        bot_row = nv - 1 if stations_y[0] > stations_y[-1] else 0
        c_idx = len(pos)
        pos = np.vstack([pos, [[cx[bot_row], stations_y[bot_row], cz[bot_row]]]])
        uv = np.vstack([uv, [[0.5, 1.0]]])
        base = bot_row * nu
        for u in range(nu - 1):
            extra_tris.append([c_idx, base + u, base + u + 1])

    if extra_tris:
        tris = np.vstack([tris, np.array(extra_tris, dtype=np.int64)])

    indices = tris.reshape(-1).astype(np.uint32)
    nrms = compute_smooth_normals(pos, indices)
    return pos.astype(np.float32), nrms, uv.astype(np.float32), indices


def _rounded_box_mesh(
    center: tuple[float, float, float],
    size: tuple[float, float, float],
    bevel: float = 0.010,
    rot_y: float = 0.0,
    rot_z: float = 0.0,
    nu: int = 24,
    nv: int = 16,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Smooth superquadric rounded box."""
    u = np.linspace(-np.pi, np.pi, nu)
    v = np.linspace(-0.5 * np.pi, 0.5 * np.pi, nv)
    U, V = np.meshgrid(u, v)
    e = np.clip(bevel / max(min(size) * 0.5, 1e-4), 0.12, 0.85)

    def spow(x: np.ndarray, p: float) -> np.ndarray:
        return np.sign(x) * (np.abs(x) ** p)

    hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    lx = hx * spow(np.cos(V), e) * spow(np.sin(U), e)
    ly = hy * spow(np.sin(V), e)
    lz = hz * spow(np.cos(V), e) * spow(np.cos(U), e)

    if rot_z != 0.0:
        cz, sz = np.cos(rot_z), np.sin(rot_z)
        lx, ly = lx * cz - ly * sz, lx * sz + ly * cz
    if rot_y != 0.0:
        cy, sy = np.cos(rot_y), np.sin(rot_y)
        lx, lz = lx * cy + lz * sy, -lx * sy + lz * cy

    pos = np.stack([lx + center[0], ly + center[1], lz + center[2]], axis=-1).reshape(-1, 3)
    UU, VV = np.meshgrid(np.linspace(0, 1, nu, dtype=np.float32), np.linspace(0, 1, nv, dtype=np.float32))
    uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu + ug, (vg + 1) * nu + ug, vg * nu + (ug + 1), (vg + 1) * nu + (ug + 1)
    tris = np.stack([np.stack([i00, i11, i10], axis=-1), np.stack([i00, i01, i11], axis=-1)], axis=-2).reshape(-1, 3)
    idx = tris.reshape(-1).astype(np.uint32)
    return pos.astype(np.float32), compute_smooth_normals(pos, idx), uv.astype(np.float32), idx


def _build_sleeve_mesh(side: float, loose: float = 1.0, jacket: bool = False) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sculpt a natural downward-sloping relaxed sleeve in UpperBody_Pivot local space (y=0 at waist 1.030m).

    CRITICAL ANATOMY: Shoulder slopes CLEANLY DOWNWARD from collarbone/trapezius into deltoid cap
    at y=0.315 (never rising above shoulder line!) and hangs naturally in a relaxed ~7° stance!
    """
    # Centerline starts deeply embedded inside upper torso below shoulder line -> smooth deltoid bend -> elbow -> wrist!
    pts = np.array([
        [side * 0.105, 0.305, -0.008],  # deep inside chest/shoulder socket
        [side * 0.168, 0.300, -0.010],  # shoulder acromion joint (top surface ~0.352, smoothly flush with torso!)
        [side * 0.205, 0.252, -0.012],  # outer deltoid curve downward
        [side * 0.220, 0.175, -0.015],  # mid upper arm
        [side * 0.232, 0.075, -0.018],  # slight natural back elbow bend
        [side * 0.244, -0.055, -0.002], # forearm angling subtly forward & out
        [side * 0.252, -0.155, 0.016],  # soft cuff drape above wrist
        [side * 0.254, -0.186, 0.021],  # wrist cuff end
    ], dtype=np.float64)
    curve = _catmull_rom(pts, samples_per_seg=8)
    n = len(curve)
    t = np.linspace(0.0, 1.0, n)

    if jacket:
        t_k = np.array([0.00, 0.14, 0.28, 0.48, 0.72, 0.88, 0.96, 1.00])
        r_k = np.array([0.056, 0.060, 0.058, 0.053, 0.047, 0.046, 0.044, 0.040]) * loose
    else:
        t_k = np.array([0.00, 0.14, 0.28, 0.48, 0.72, 0.88, 0.94, 0.97, 1.00])
        r_k = np.array([0.052, 0.056, 0.054, 0.049, 0.044, 0.045, 0.038, 0.035, 0.032]) * loose

    rad = np.interp(t, t_k, r_k)
    elbow_fold = 0.0024 * np.sin((t - 0.54) * 48.0) * np.exp(-((t - 0.54) / 0.09) ** 2)
    cuff_fold = 0.0026 * np.sin((t - 0.88) * 56.0) * np.exp(-((t - 0.88) / 0.06) ** 2)
    rx = rad + elbow_fold + cuff_fold
    rz = rad * 1.05 + (elbow_fold + cuff_fold) * 0.8
    return _sweep_tube(curve, rx, rz, n_sides=24, closed_loop=False, up_hint=np.array([0.0, 0.0, 1.0]))


def build_studio_top() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Matte black relaxed crewneck long-sleeve sweatshirt (hau-hero-v4.png) in UpperBody_Pivot space."""
    parts = []

    # Smooth natural anatomical trapezius slope from neck (y=0.400, rx=0.064) down to shoulder cap (y=0.338, rx=0.196),
    # tapering cleanly to lean athletic waist (rx=0.150) and draping smoothly over waistband (y=-0.062)!
    y_k = np.array([0.402, 0.390, 0.376, 0.358, 0.334, 0.295, 0.235, 0.155, 0.075, 0.005, -0.038, -0.068])
    rx_k = np.array([0.066, 0.078, 0.118, 0.168, 0.198, 0.192, 0.176, 0.164, 0.158, 0.160, 0.164, 0.158])
    rzf_k = np.array([0.060, 0.069, 0.084, 0.098, 0.110, 0.116, 0.116, 0.110, 0.106, 0.108, 0.112, 0.106])
    rzb_k = np.array([0.068, 0.078, 0.092, 0.104, 0.114, 0.118, 0.116, 0.108, 0.106, 0.108, 0.112, 0.106])
    cz_k = np.array([-0.006, -0.004, -0.002, 0.000, 0.002, 0.004, 0.005, 0.003, 0.002, 0.002, 0.003, 0.002])

    s_dense = np.linspace(0.0, 1.0, 52)
    s_src = np.linspace(0.0, 1.0, len(y_k))
    sy = np.interp(s_dense, s_src, y_k)
    srx = np.interp(s_dense, s_src, rx_k)
    srzf = np.interp(s_dense, s_src, rzf_k)
    srzb = np.interp(s_dense, s_src, rzb_k)
    scz = np.interp(s_dense, s_src, cz_k)
    scx = np.zeros_like(sy)

    def sweater_folds(X, Y, Z, TH, V):
        collar_zone = np.exp(-((Y - 0.394) / 0.020) ** 2)
        dy = -0.022 * collar_zone * np.clip(np.cos(TH), 0.0, 1.0) ** 1.6
        # Natural pectoral & scapula subtle fullness
        chest = 0.0045 * np.exp(-((Y - 0.255) / 0.055) ** 2) * np.clip(np.cos(TH), 0.0, 1.0) ** 1.4
        body_env = _smoothstep(0.22, 0.42, V) * (1.0 - _smoothstep(0.90, 1.0, V))
        fold = (0.0030 * np.sin(TH * 5.0 + V * 4.5) + 0.0018 * np.cos(TH * 9.0 - V * 6.0)) * body_env
        # Gentle natural sweater gather above waistband
        hem_puff = 0.0042 * np.exp(-((V - 0.88) / 0.065) ** 2)
        dx = (fold + hem_puff) * np.sin(TH)
        dz = (fold + hem_puff) * np.cos(TH) + chest
        return dx, dy, dz

    parts.append(_loft_surface(sy, scx, scz, srx, srzf, srzb, super_p=2.16, nu=64, cap_bot=True, fold_fn=sweater_folds, uv_scale=(3.0, 3.0)))

    # Ribbed Crewneck Collar Ring hugging cleanly around neck base
    th_r = np.linspace(0.0, 2.0 * np.pi, 48, endpoint=False)
    collar_pts = np.stack([
        0.070 * np.sin(th_r),
        0.402 - 0.018 * np.clip(np.cos(th_r), 0.0, 1.0) ** 1.5,
        -0.004 + 0.066 * np.cos(th_r),
    ], axis=-1)
    parts.append(_sweep_tube(collar_pts, np.full(len(collar_pts), 0.011), np.full(len(collar_pts), 0.015), n_sides=10, closed_loop=True))

    # Left & Right Sleeves
    parts.append(_build_sleeve_mesh(+1.0, loose=1.0, jacket=False))
    parts.append(_build_sleeve_mesh(-1.0, loose=1.0, jacket=False))

    return merge_meshes(parts)


def build_dalat_top() -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Build Đà Lạt upper outfit (img-1260, img-1283, img-8587) in UpperBody_Pivot space."""
    # --- 1. Inner Off-White Crewneck Tee ---
    y_t = np.linspace(0.402, -0.035, 36)
    t_norm = np.linspace(0.0, 1.0, 36)
    rx_t = np.interp(t_norm, [0.0, 0.14, 0.28, 0.65, 1.0], [0.064, 0.118, 0.166, 0.148, 0.145])
    rzf_t = np.interp(t_norm, [0.0, 0.16, 0.36, 0.72, 1.0], [0.056, 0.088, 0.110, 0.100, 0.098])
    rzb_t = np.interp(t_norm, [0.0, 0.20, 0.50, 1.0], [0.064, 0.092, 0.100, 0.094])

    def tee_neck(X, Y, Z, TH, V):
        dy = -0.022 * np.exp(-((Y - 0.394) / 0.020) ** 2) * np.clip(np.cos(TH), 0.0, 1.0) ** 1.5
        fold = 0.0018 * np.sin(TH * 6.0 + V * 4.0) * _smoothstep(0.2, 0.5, V)
        return fold * np.sin(TH), dy, fold * np.cos(TH)

    inner_tee = _loft_surface(y_t, np.zeros_like(y_t), np.zeros_like(y_t), rx_t, rzf_t, rzb_t, super_p=2.14, nu=52, cap_bot=True, fold_fn=tee_neck, uv_scale=(2.5, 2.5))

    # --- 2. Brown Weathered Suede Moto/Zip Jacket (smoothly sloped shoulders, stand collar, hip-length drape!) ---
    jacket_parts = []
    nu_j, nv_j = 68, 48
    s_j = np.linspace(0.0, 1.0, nv_j)

    # Natural shoulder slope matching human trapezius -> deltoid -> mid-hip jacket hem (y=-0.148 local = 0.882m world!)
    y_jk = np.array([0.415, 0.392, 0.372, 0.348, 0.315, 0.245, 0.145, 0.030, -0.075, -0.148])
    rx_jk = np.array([0.074, 0.086, 0.142, 0.188, 0.208, 0.194, 0.178, 0.172, 0.176, 0.178])
    rzf_jk = np.array([0.068, 0.078, 0.098, 0.114, 0.124, 0.126, 0.120, 0.118, 0.120, 0.118])
    rzb_jk = np.array([0.072, 0.082, 0.102, 0.116, 0.126, 0.124, 0.116, 0.114, 0.116, 0.114])

    s_src = np.linspace(0.0, 1.0, len(y_jk))
    YJ = np.interp(s_j, s_src, y_jk)[:, None] * np.ones((1, nu_j))
    RXJ = np.interp(s_j, s_src, rx_jk)[:, None] * np.ones((1, nu_j))
    RZFJ = np.interp(s_j, s_src, rzf_jk)[:, None] * np.ones((1, nu_j))
    RZBJ = np.interp(s_j, s_src, rzb_jk)[:, None] * np.ones((1, nu_j))

    open_flare = (0.09 + 0.17 * (s_j ** 1.35))[:, None]
    u_frac = np.linspace(0.0, 1.0, nu_j)[None, :]
    TH_open = open_flare + u_frac * (2.0 * np.pi - 2.0 * open_flare)
    ct, st = np.cos(TH_open), np.sin(TH_open)

    p = 2.18
    denom = np.maximum((np.abs(st) ** p + np.abs(ct) ** p) ** (1.0 / p), 1e-6)
    ZR = np.where(ct >= 0.0, RZFJ, RZBJ)
    SS = s_j[:, None] * np.ones((1, nu_j))
    fold = (0.0032 * np.sin(TH_open * 5.0 + SS * 4.0) + 0.0018 * np.cos(TH_open * 8.0 - SS * 5.0)) * _smoothstep(0.18, 0.42, SS)
    XJ = (RXJ + fold) * (st / denom)
    ZJ = (ZR + fold) * (ct / denom)
    collar_dip = -0.012 * np.exp(-((SS - 0.04) / 0.05) ** 2) * np.clip(ct, 0.0, 1.0)
    YJ = YJ + collar_dip

    j_pos = np.stack([XJ, YJ, ZJ], axis=-1).reshape(-1, 3).astype(np.float32)
    UU, VV = np.meshgrid(np.linspace(0, 3.0, nu_j, dtype=np.float32), np.linspace(0, 3.0, nv_j, dtype=np.float32))
    j_uv = np.stack([UU, VV], axis=-1).reshape(-1, 2)
    vg, ug = np.meshgrid(np.arange(nv_j - 1), np.arange(nu_j - 1), indexing="ij")
    i00, i10, i01, i11 = vg * nu_j + ug, (vg + 1) * nu_j + ug, vg * nu_j + (ug + 1), (vg + 1) * nu_j + (ug + 1)
    j_idx = np.stack([np.stack([i00, i10, i11], axis=-1), np.stack([i00, i11, i01], axis=-1)], axis=-2).reshape(-1).astype(np.uint32)
    jacket_parts.append((j_pos, compute_smooth_normals(j_pos, j_idx), j_uv, j_idx))

    # Crisp suede front edge rolls & moto stand collar
    for edge_idx in (0, nu_j - 1):
        edge_pts = np.stack([XJ[:, edge_idx], YJ[:, edge_idx], ZJ[:, edge_idx]], axis=-1)
        jacket_parts.append(_sweep_tube(edge_pts, np.full(len(edge_pts), 0.0075), np.full(len(edge_pts), 0.0058), n_sides=8))
    collar_edge = np.stack([XJ[0], YJ[0], ZJ[0]], axis=-1)
    jacket_parts.append(_sweep_tube(collar_edge, np.full(len(collar_edge), 0.0068), np.full(len(collar_edge), 0.010), n_sides=8))

    # Jacket Sleeves (smooth natural shoulders!)
    jacket_parts.append(_build_sleeve_mesh(+1.0, loose=1.06, jacket=True))
    jacket_parts.append(_build_sleeve_mesh(-1.0, loose=1.06, jacket=True))

    # Dual horizontal chest zip-welt pockets & metallic zipper trim
    metal_parts = []
    for side in (-1.0, 1.0):
        welt = _catmull_rom(np.array([
            [side * 0.052, 0.252, 0.120],
            [side * 0.090, 0.254, 0.114],
            [side * 0.128, 0.249, 0.099],
        ]), samples_per_seg=4)
        jacket_parts.append(_sweep_tube(welt, np.full(len(welt), 0.0040), np.full(len(welt), 0.0058), n_sides=6))
        metal_parts.append(_sweep_tube(welt + np.array([0.0, -0.0025, 0.003]), np.full(len(welt), 0.0016), np.full(len(welt), 0.0016), n_sides=6))

    for edge_idx in (0, nu_j - 1):
        z_pts = np.stack([XJ[3:, edge_idx], YJ[3:, edge_idx], ZJ[3:, edge_idx] + 0.0045], axis=-1)
        metal_parts.append(_sweep_tube(z_pts, np.full(len(z_pts), 0.0022), np.full(len(z_pts), 0.0022), n_sides=6))
    for sy_off in (0.400, 0.386):
        metal_parts.append(_rounded_box_mesh((0.024, sy_off, 0.075), (0.0085, 0.0085, 0.004), bevel=0.0035, nu=12, nv=8))

    # --- 3. Black Crossbody Messenger Bag (closely hugging the refined slimmer torso!) ---
    bag_parts = []
    strap_pts = np.array([
        [0.116, 0.390, 0.076],    # front top over character's left shoulder (+X)
        [0.062, 0.275, 0.138],    # upper chest diagonal
        [-0.014, 0.158, 0.136],   # center sternum
        [-0.092, 0.045, 0.132],   # lower right torso
        [-0.152, -0.055, 0.106],  # front bag anchor (-X hip)
        [-0.196, -0.105, 0.014],  # around bag side
        [-0.166, -0.060, -0.102], # back hip anchor
        [-0.070, 0.075, -0.134],  # diagonal up across back
        [0.042, 0.240, -0.134],   # upper back
        [0.114, 0.388, -0.074],   # back top of left shoulder (+X)
    ], dtype=np.float64)
    strap_loop = np.vstack([strap_pts, strap_pts[0:1]])
    strap_curve = _catmull_rom(strap_loop, samples_per_seg=6)[:-1]
    bag_parts.append(_sweep_tube(
        strap_curve,
        np.full(len(strap_curve), 0.018),
        np.full(len(strap_curve), 0.0035),
        n_sides=10,
        closed_loop=True,
        radial_center=np.array([0.0, 0.14, 0.0]),
    ))

    # Rectangular flap pouch resting neatly at viewer's left hip (-X)
    bag_parts.append(_rounded_box_mesh((-0.178, -0.145, 0.050), (0.068, 0.170, 0.188), bevel=0.014, rot_y=0.40, rot_z=-0.06, nu=22, nv=16))
    bag_parts.append(_rounded_box_mesh((-0.185, -0.122, 0.058), (0.072, 0.112, 0.192), bevel=0.012, rot_y=0.40, rot_z=-0.05, nu=20, nv=14))
    metal_parts.append(_rounded_box_mesh((-0.132, -0.030, 0.112), (0.034, 0.024, 0.007), bevel=0.003, rot_y=-0.45, rot_z=-0.65, nu=14, nv=10))

    return merge_meshes(jacket_parts), inner_tee, merge_meshes(bag_parts), merge_meshes(metal_parts)


def build_hands() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build sculpted anatomical left & right hands aligned cleanly to the refined cuffs."""
    parts = []
    for side in (-1.0, 1.0):
        wx, wy, wz = side * 0.254, -0.182, 0.021

        # Wrist + fuller anatomical palm (slightly angled inward ~16 deg toward hip)
        palm_curve = _catmull_rom(np.array([
            [wx, wy + 0.018, wz - 0.002],
            [wx - side * 0.004, wy - 0.020, wz + 0.004],
            [wx - side * 0.008, wy - 0.062, wz + 0.008],
            [wx - side * 0.012, wy - 0.090, wz + 0.010],
        ]), samples_per_seg=4)
        t = np.linspace(0, 1, len(palm_curve))
        rx_p = np.interp(t, [0.0, 0.25, 0.65, 1.0], [0.024, 0.021, 0.018, 0.015])
        rz_p = np.interp(t, [0.0, 0.25, 0.65, 1.0], [0.028, 0.036, 0.042, 0.039])
        parts.append(_sweep_tube(palm_curve, rx_p, rz_p, n_sides=14, up_hint=np.array([0.0, 0.0, 1.0])))

        finger_specs = [
            (0.026, 0.070, 0.0086, 0.018),
            (0.009, 0.078, 0.0088, 0.021),
            (-0.009, 0.072, 0.0084, 0.023),
            (-0.025, 0.056, 0.0076, 0.024),
        ]
        for z_off, flen, frad, curl in finger_specs:
            f_pts = np.array([
                [wx - side * 0.012, wy - 0.088, wz + 0.010 + z_off],
                [wx - side * (0.017 + curl * 0.38), wy - 0.088 - flen * 0.42, wz + 0.010 + z_off + 0.002],
                [wx - side * (0.024 + curl * 0.82), wy - 0.088 - flen * 0.78, wz + 0.010 + z_off],
                [wx - side * (0.031 + curl * 1.12), wy - 0.088 - flen, wz + 0.010 + z_off - 0.002],
            ], dtype=np.float64)
            fc = _catmull_rom(f_pts, samples_per_seg=4)
            ft = np.linspace(0, 1, len(fc))
            fr = frad * (1.06 - 0.30 * ft)
            parts.append(_sweep_tube(fc, fr, fr * 0.94, n_sides=8))

        th_pts = np.array([
            [wx - side * 0.007, wy - 0.040, wz + 0.032],
            [wx - side * 0.018, wy - 0.066, wz + 0.047],
            [wx - side * 0.028, wy - 0.094, wz + 0.053],
            [wx - side * 0.036, wy - 0.114, wz + 0.051],
        ], dtype=np.float64)
        tc = _catmull_rom(th_pts, samples_per_seg=4)
        tt = np.linspace(0, 1, len(tc))
        tr = 0.0106 * (1.08 - 0.30 * tt)
        parts.append(_sweep_tube(tc, tr, tr * 0.92, n_sides=8))

    return merge_meshes(parts)


def build_trousers(wide_leg: bool = False) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Sculpt smooth, natural tailored trousers (Studio) or wide-leg denim (Đà Lạt) with zero hip-shelf crease!"""
    parts = []

    # 1. Smoothly Contoured Pelvis / Waistband / Hip Block (curved groin arch — ZERO flat horizontal shelf!)
    y_p = np.linspace(1.036, 0.805, 28)
    tn = np.linspace(0.0, 1.0, 28)
    w_boost = 1.05 if wide_leg else 1.00
    rx_p = np.interp(tn, [0.0, 0.16, 0.52, 0.82, 0.95, 1.0], [0.146, 0.150, 0.166, 0.168, 0.152, 0.125]) * w_boost
    rzf_p = np.interp(tn, [0.0, 0.20, 0.55, 0.84, 1.0], [0.096, 0.100, 0.108, 0.106, 0.088]) * w_boost
    rzb_p = np.interp(tn, [0.0, 0.25, 0.65, 0.88, 1.0], [0.096, 0.108, 0.124, 0.116, 0.092]) * w_boost

    def hip_sculpt(X, Y, Z, TH, V):
        # Smooth anatomical hip-to-thigh contour: arch center groin softly up while sides blend seamlessly into thighs!
        crotch_arch = np.exp(-((np.sin(TH)) / 0.35) ** 2) * _smoothstep(0.70, 1.0, V)
        dy = 0.022 * crotch_arch
        # Subtle seat curve on back & twin vertical trouser pleats on Studio front
        dz = np.zeros_like(Z)
        if not wide_leg:
            pleat = np.exp(-((np.abs(TH) - 0.36) / 0.09) ** 2) * 0.0038 * _smoothstep(0.14, 0.32, V) * (Z > 0.05)
            dz = dz + pleat
        # Slight center seam contour on front & back lower pelvis so pelvis flows organically into 2 legs!
        seam_in = -0.008 * np.exp(-((np.sin(TH)) / 0.22) ** 2) * _smoothstep(0.55, 0.95, V) * np.sign(np.cos(TH))
        dz = dz + seam_in
        return np.zeros_like(X), dy, dz

    parts.append(_loft_surface(y_p, np.zeros_like(y_p), np.zeros_like(y_p), rx_p, rzf_p, rzb_p, super_p=2.16, nu=56, cap_top=True, cap_bot=True, fold_fn=hip_sculpt, uv_scale=(2.5, 1.2)))

    # Waistband detail & button (Studio)
    th_w = np.linspace(0.0, 2.0 * np.pi, 48, endpoint=False)
    wb_pts = np.stack([
        0.148 * w_boost * np.sin(th_w),
        np.full_like(th_w, 1.028),
        0.098 * w_boost * np.cos(th_w),
    ], axis=-1)
    parts.append(_sweep_tube(wb_pts, np.full(len(wb_pts), 0.007), np.full(len(wb_pts), 0.016), n_sides=8, closed_loop=True))
    if not wide_leg:
        parts.append(_rounded_box_mesh((0.010, 1.028, 0.105), (0.014, 0.014, 0.005), bevel=0.004, nu=12, nv=8))

    # 2. Left & Right Naturally Draped Trouser Legs (high overlap into hips so transition is seamless!)
    hem_y = 0.048 if wide_leg else 0.064
    for side in (-1.0, 1.0):
        y_l = np.linspace(0.920, hem_y, 48)
        tl = np.linspace(0.0, 1.0, 48)
        # Natural relaxed standing leg line (subtle outward stance from hip +-0.080 -> knee +-0.096 -> ankle +-0.104)
        cx_l = side * np.interp(tl, [0.0, 0.22, 0.55, 1.0], [0.078, 0.088, 0.098, 0.106])
        cz_l = np.interp(tl, [0.0, 0.22, 0.52, 0.84, 1.0], [0.000, 0.004, 0.008, -0.006, 0.002])

        if wide_leg:
            # Relaxed wide-leg dark denim (img-8587.webp): fuller thigh tapering softly & draping cleanly over sneakers!
            rx_l = np.interp(tl, [0.0, 0.18, 0.45, 0.78, 0.94, 1.0], [0.090, 0.096, 0.090, 0.086, 0.091, 0.088])
            rzf_l = np.interp(tl, [0.0, 0.18, 0.45, 0.78, 0.94, 1.0], [0.096, 0.104, 0.095, 0.091, 0.098, 0.094])
            rzb_l = np.interp(tl, [0.0, 0.18, 0.45, 0.78, 0.94, 1.0], [0.102, 0.106, 0.093, 0.089, 0.095, 0.090])
        else:
            # Tailored relaxed-straight charcoal trousers (hau-hero-v4.png): sleek modern drape!
            rx_l = np.interp(tl, [0.0, 0.18, 0.48, 0.78, 0.94, 1.0], [0.086, 0.089, 0.077, 0.068, 0.069, 0.067])
            rzf_l = np.interp(tl, [0.0, 0.18, 0.48, 0.78, 0.94, 1.0], [0.092, 0.096, 0.082, 0.073, 0.075, 0.072])
            rzb_l = np.interp(tl, [0.0, 0.18, 0.48, 0.78, 0.94, 1.0], [0.098, 0.098, 0.080, 0.071, 0.073, 0.070])

        def leg_drape(X, Y, Z, TH, V):
            v_crease = 0.0028 * np.cos(TH * 3.0 + side * 0.5) * _smoothstep(0.18, 0.38, V)
            knee_fold = 0.0026 * np.sin((V - 0.54) * 32.0) * np.exp(-((V - 0.54) / 0.10) ** 2)
            ankle_break = (0.0068 if wide_leg else 0.0036) * np.sin((V - 0.92) * 38.0) * np.exp(-((V - 0.92) / 0.06) ** 2)
            dr = v_crease + knee_fold + ankle_break
            return dr * np.sin(TH), np.zeros_like(Y), dr * np.cos(TH)

        parts.append(_loft_surface(y_l, cx_l, cz_l, rx_l, rzf_l, rzb_l, super_p=2.08, nu=44, cap_bot=True, fold_fn=leg_drape, uv_scale=(2.0, 4.0)))

    return merge_meshes(parts)


def build_sneakers() -> tuple[
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray],
]:
    """Sculpt modern chunky-clean off-white & light-grey sneakers grounded cleanly at Y=0.000m."""
    upper_parts, sole_parts, accent_parts = [], [], []

    for side in (-1.0, 1.0):
        fx = side * 0.108
        yaw = side * np.deg2rad(7.5)
        cy, sy = np.cos(yaw), np.sin(yaw)

        def to_world(lx: np.ndarray, ly: np.ndarray, lz: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
            wx = fx + lx * cy + lz * sy
            wz = 0.042 - lx * sy + lz * cy
            return wx, ly, wz

        def build_shoe_shell(
            y_bot: float,
            y_top: float,
            z_back: float,
            z_front: float,
            w_heel: float,
            w_ball: float,
            arch_profile,
            nu: int = 44,
            nv: int = 20,
        ):
            u = np.linspace(0.0, 1.0, nu)
            v = np.linspace(-np.pi, np.pi, nv)
            U, V = np.meshgrid(u, v)

            w_u = np.interp(U, [0.0, 0.08, 0.25, 0.55, 0.78, 0.93, 1.0], [0.0, w_heel * 0.85, w_heel, w_ball * 0.94, w_ball, w_ball * 0.62, 0.0])
            h_u = arch_profile(U)
            z_u = z_back + (z_front - z_back) * U

            sv = np.sin(V)
            cv = np.cos(V)
            # Use np.maximum(sv, 0.0) so power never warns on negative sv!
            top_y = y_bot + (y_top - y_bot) * 0.35 + h_u * (np.maximum(sv, 0.0) ** 0.78)
            bot_y = y_bot + (y_top - y_bot) * 0.35 * (1.0 + sv * 0.96)
            ly = np.maximum(np.where(sv >= 0.0, top_y, bot_y), y_bot)
            arch_x = side * (-0.004 * np.sin(U * np.pi))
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

        accent_parts.append(build_shoe_shell(
            0.000, 0.009, -0.100, 0.168, 0.044, 0.053,
            lambda u: np.full_like(u, 0.006),
            nu=36, nv=14,
        ))
        sole_parts.append(build_shoe_shell(
            0.006, 0.032, -0.102, 0.170, 0.046, 0.054,
            lambda u: np.interp(u, [0.0, 0.25, 0.70, 1.0], [0.022, 0.024, 0.018, 0.015]),
            nu=40, nv=16,
        ))
        upper_parts.append(build_shoe_shell(
            0.024, 0.068, -0.094, 0.164, 0.043, 0.051,
            lambda u: np.interp(u, [0.0, 0.12, 0.30, 0.55, 0.78, 0.94, 1.0], [0.052, 0.062, 0.056, 0.044, 0.028, 0.014, 0.006]),
            nu=44, nv=20,
        ))
        ankle_pts = np.array([[0.0, 0.065, -0.030], [0.0, 0.115, -0.036]])
        wx_a, wy_a, wz_a = to_world(ankle_pts[:, 0], ankle_pts[:, 1], ankle_pts[:, 2])
        upper_parts.append(_sweep_tube(
            np.stack([wx_a, wy_a, wz_a], axis=-1),
            np.array([0.042, 0.040]),
            np.array([0.050, 0.044]),
            n_sides=18,
            up_hint=np.array([0.0, 0.0, 1.0]),
        ))
        for k in range(4):
            zl = 0.024 + k * 0.023
            yl = 0.072 - k * 0.008
            l_pts = np.array([[-0.023, yl, zl], [0.0, yl + 0.005, zl + 0.006], [0.023, yl, zl]])
            wx_l, wy_l, wz_l = to_world(l_pts[:, 0], l_pts[:, 1], l_pts[:, 2])
            sole_parts.append(_sweep_tube(np.stack([wx_l, wy_l, wz_l], axis=-1), np.full(3, 0.0030), np.full(3, 0.0018), n_sides=6))
        wx_h, wy_h, wz_h = to_world(np.array([0.0]), np.array([0.046]), np.array([-0.086]))
        accent_parts.append(_rounded_box_mesh((float(wx_h[0]), float(wy_h[0]), float(wz_h[0])), (0.068, 0.035, 0.026), bevel=0.010, rot_y=yaw, nu=16, nv=10))

    return merge_meshes(upper_parts), merge_meshes(sole_parts), merge_meshes(accent_parts)
