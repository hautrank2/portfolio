"""Multi-view photo-realistic MakeHuman UV texture baker, photoreal eyes, lashes & AAA alpha hair card atlas."""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from textures import _harmonic_inpaint, prepare_clean_portrait


def _bilinear_sample(img: np.ndarray, px: np.ndarray, py: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    px = np.clip(px, 0.0, w - 1.001)
    py = np.clip(py, 0.0, h - 1.001)
    x0 = np.floor(px).astype(np.int32)
    y0 = np.floor(py).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (px - x0)[..., None]
    fy = (py - y0)[..., None]
    return (
        (img[y0, x0] * (1.0 - fx) + img[y0, x1] * fx) * (1.0 - fy)
        + (img[y1, x0] * (1.0 - fx) + img[y1, x1] * fx) * fy
    )


def _smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def prepare_clean_side_profile(repo_root: Path, target_cheek_mean: np.ndarray, target_cheek_std: np.ndarray, debug_dir: Path | None = None) -> np.ndarray:
    """Load img-2452.webp 90-degree side profile crop (800x826), remove glasses temple & color-match to studio skin."""
    src = Image.open(repo_root / "public/images/travel/da-lat/img-2452.webp").convert("RGB")
    w, h = src.size
    x0, y0, x1, y1 = int(0.25 * w), int(0.30 * h), int(0.56 * w), int(0.54 * h)
    crop = src.crop((x0, y0, x1, y1))
    nw = 800
    nh = int(round((y1 - y0) * (nw / (x1 - x0))))  # 826
    side_rgb = np.array(crop.resize((nw, nh), Image.Resampling.LANCZOS)).astype(np.float32)

    # Remove thin glasses temple line across side cheek (x=320..548, y=365..385) and front lens rim!
    mask_img = Image.new("L", (nw, nh), 0)
    draw = ImageDraw.Draw(mask_img)
    draw.line([(312, 376), (430, 372), (546, 378)], fill=255, width=14)
    draw.line([(545, 360), (546, 442)], fill=255, width=16)
    cleaned = _harmonic_inpaint(side_rgb, np.array(mask_img) > 128, iters=180, grain_sigma=1.2)

    # Color-match side cheek region (x=370..485, y=425..555) to studio front cheek mean & std!
    cheek_roi = cleaned[425:555, 370:485].reshape(-1, 3)
    src_mean = cheek_roi.mean(axis=0)
    src_std = np.maximum(cheek_roi.std(axis=0), 4.0)
    # Gentle Reinhard color transfer (blend 75% std scale to preserve real ear/shadow contrast!)
    scale = 0.25 + 0.75 * (target_cheek_std / src_std)
    matched = (cleaned - src_mean[None, None, :]) * scale[None, None, :] + target_cheek_mean[None, None, :]
    matched = np.clip(matched, 0.0, 255.0)

    if debug_dir is not None:
        debug_dir.mkdir(parents=True, exist_ok=True)
        Image.fromarray(matched.astype(np.uint8)).save(debug_dir / "side_profile_matched.png")
    return matched


def rasterize_uv_attributes(
    positions: np.ndarray,
    normals: np.ndarray,
    uvs: np.ndarray,
    indices: np.ndarray,
    tex_size: int = 2048,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Rasterize mesh (X,Y,Z) and (NX,NY,NZ) into canonical UV space (tex_size x tex_size) with edge dilation."""
    pos_buf = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    nrm_buf = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    valid = np.zeros((tex_size, tex_size), dtype=bool)

    tris = indices.reshape(-1, 3)
    u = uvs[:, 0] * (tex_size - 1)
    v = uvs[:, 1] * (tex_size - 1)

    i0, i1, i2 = tris[:, 0], tris[:, 1], tris[:, 2]
    u0, v0 = u[i0], v[i0]
    u1, v1 = u[i1], v[i1]
    u2, v2 = u[i2], v[i2]
    area = (u1 - u0) * (v2 - v0) - (v1 - v0) * (u2 - u0)

    # Rasterize all UV triangles cleanly
    for t_i in range(len(tris)):
        a = area[t_i]
        if abs(a) < 1e-4:
            continue
        p0, p1, p2 = int(i0[t_i]), int(i1[t_i]), int(i2[t_i])
        tu0, tv0 = u0[t_i], v0[t_i]
        tu1, tv1 = u1[t_i], v1[t_i]
        tu2, tv2 = u2[t_i], v2[t_i]

        minx = max(0, int(np.floor(min(tu0, tu1, tu2))))
        maxx = min(tex_size - 1, int(np.ceil(max(tu0, tu1, tu2))))
        miny = max(0, int(np.floor(min(tv0, tv1, tv2))))
        maxy = min(tex_size - 1, int(np.ceil(max(tv0, tv1, tv2))))
        if minx > maxx or miny > maxy:
            continue

        xs = np.arange(minx, maxx + 1, dtype=np.float32)
        ys = np.arange(miny, maxy + 1, dtype=np.float32)
        GX, GY = np.meshgrid(xs, ys)
        inv_a = 1.0 / a
        w0 = ((tu1 - GX) * (tv2 - GY) - (tv1 - GY) * (tu2 - GX)) * inv_a
        w1 = ((tu2 - GX) * (tv0 - GY) - (tv2 - GY) * (tu0 - GX)) * inv_a
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-3) & (w1 >= -1e-3) & (w2 >= -1e-3)
        if not np.any(inside):
            continue

        wv0, wv1, wv2 = w0[inside][:, None], w1[inside][:, None], w2[inside][:, None]
        sub_p = pos_buf[miny:maxy + 1, minx:maxx + 1]
        sub_n = nrm_buf[miny:maxy + 1, minx:maxx + 1]
        sub_v = valid[miny:maxy + 1, minx:maxx + 1]
        sub_p[inside] = wv0 * positions[p0] + wv1 * positions[p1] + wv2 * positions[p2]
        sub_n[inside] = wv0 * normals[p0] + wv1 * normals[p1] + wv2 * normals[p2]
        sub_v[inside] = True

    # Normalize rasterized normals
    nlen = np.linalg.norm(nrm_buf, axis=-1, keepdims=True)
    nrm_buf = np.where(valid[..., None], nrm_buf / np.maximum(nlen, 1e-6), 0.0)

    # 4-pass UV island gutter dilation so mipmaps never bleed black seams!
    v_dil = valid.copy()
    for _ in range(5):
        missing = ~v_dil
        if not np.any(missing):
            break
        acc_p = np.zeros_like(pos_buf)
        acc_n = np.zeros_like(nrm_buf)
        cnt = np.zeros((tex_size, tex_size), dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sv = np.roll(np.roll(v_dil, dy, axis=0), dx, axis=1)
            sp = np.roll(np.roll(pos_buf, dy, axis=0), dx, axis=1)
            sn = np.roll(np.roll(nrm_buf, dy, axis=0), dx, axis=1)
            acc_p += sp * sv[..., None]
            acc_n += sn * sv[..., None]
            cnt += sv.astype(np.float32)
        fill = missing & (cnt > 0)
        pos_buf[fill] = acc_p[fill] / cnt[fill, None]
        nrm_buf[fill] = acc_n[fill] / cnt[fill, None]
        v_dil[fill] = True

    return pos_buf, nrm_buf, valid


def bake_multiview_makehuman_skin(
    repo_root: Path,
    mpfb_data_dir: Path,
    positions: np.ndarray,
    normals: np.ndarray,
    uvs: np.ndarray,
    indices: np.ndarray,
    landmarks: dict[str, float],
    tex_size: int = 2048,
    debug_dir: Path | None = None,
) -> tuple[Image.Image, Image.Image, Image.Image, np.ndarray]:
    """Bake 2048x2048 multi-view (Front + 90° Side + Real Ear) PBR skin maps onto MakeHuman canonical UV!"""
    clean_front, base_skin = prepare_clean_portrait(repo_root, debug_dir=debug_dir)

    # Sample cheek mean/std from front portrait for exact side-profile color matching
    front_cheek = clean_front[530:625, 225:295].reshape(-1, 3)
    side_matched = prepare_clean_side_profile(
        repo_root, front_cheek.mean(axis=0), front_cheek.std(axis=0), debug_dir=debug_dir
    )

    pos_map, nrm_map, valid = rasterize_uv_attributes(positions, normals, uvs, indices, tex_size=tex_size)
    X, Y, Z = pos_map[..., 0], pos_map[..., 1], pos_map[..., 2]
    NX, NY, NZ = nrm_map[..., 0], nrm_map[..., 1], nrm_map[..., 2]

    # --- 1. Exact Landmark-Aligned Front Projection (piecewise smooth Y & X mapping!) ---
    # Every vertical anatomical landmark on MakeHuman maps 1:1 to its exact pixel row in front_v4_head.png!
    y_eye = landmarks["y_eye"]
    y_ntip = landmarks["y_nose_tip"]
    y_mouth = landmarks["y_mouth"]
    y_chin = landmarks["y_chin_bot"]
    ipd_half = landmarks["ipd_half"]
    ear_z = landmarks["ear_z"]
    ear_y = landmarks["ear_y"]

    y_3d_knots = np.array([
        y_chin - 0.120,  # lower neck / clavicle
        y_chin - 0.055,  # mid neck
        y_chin,          # chin bottom (776 px)
        y_mouth - 0.014, # lower lip bottom (656 px)
        y_mouth,         # mouth parting line (623 px)
        y_ntip - 0.010,  # subnasale / nostril base (556 px)
        y_ntip,          # nose tip (528 px)
        y_eye,           # eye center (438 px)
        y_eye + 0.022,   # eyebrow arch (378 px)
        y_eye + 0.068,   # mid forehead (245 px)
        y_eye + 0.115,   # crown top (115 px)
    ], dtype=np.float32)
    y_px_knots = np.array([
        940.0, 865.0, 776.0, 656.0, 623.0, 556.0, 528.0, 438.0, 378.0, 245.0, 115.0
    ], dtype=np.float32)

    # Perspective compensation (~1.45m studio lens)
    persp = 1.45 / np.maximum(1.45 - (Z - 0.088), 0.35)
    # Horizontal scale pinned to exact IPD: +-ipd_half meters <-> +-99 px!
    px_per_m_x = 99.0 / max(ipd_half, 0.025)
    px_front = 414.5 + (X * persp) * px_per_m_x
    py_front = np.interp(Y, y_3d_knots, y_px_knots)

    front_rgb = _bilinear_sample(clean_front, px_front, py_front)

    # --- 2. Real 90° Side Profile & Real Ear Projection (from side_2452_head.png!) ---
    # In side_2452_head.png (800x826), character faces right (+X_img = +Z_3d)!
    # Map 3D (Z, Y) -> (px_side, py_side) pinned to ear center (315, 428) and nose tip (578, 462)!
    z_3d_side = np.array([ear_z - 0.045, ear_z, 0.055, landmarks["nose_z"]], dtype=np.float32)
    x_px_side = np.array([235.0, 316.0, 468.0, 578.0], dtype=np.float32)
    y_3d_side = np.array([y_chin - 0.075, y_chin, y_mouth, y_ntip, y_eye, y_eye + 0.045], dtype=np.float32)
    y_px_side = np.array([725.0, 612.0, 526.0, 462.0, 408.0, 332.0], dtype=np.float32)

    px_side = np.interp(Z, z_3d_side, x_px_side)
    py_side = np.interp(Y, y_3d_side, y_px_side)
    side_rgb = _bilinear_sample(side_matched, px_side, py_side)

    # --- 3. Seamless Multi-View Fusion + Full-Body Skin + MakeHuman SSS Warmth! ---
    # Base seamless body/neck/hand skin matched to Hậu's true skin tone
    rng = np.random.default_rng(77)
    macro_var = np.array(
        Image.fromarray(np.clip(128 + rng.normal(0, 10, (tex_size // 8, tex_size // 8)), 0, 255).astype(np.uint8))
        .resize((tex_size, tex_size), Image.Resampling.BILINEAR)
    ).astype(np.float32) - 128.0
    micro_var = rng.normal(0.0, 1.5, size=(tex_size, tex_size)).astype(np.float32)

    body_skin = base_skin[None, None, :].copy()
    # Slight natural tone warmth on hands & neck
    body_skin = np.clip(body_skin + (macro_var * 0.14 + micro_var)[..., None], 0.0, 255.0)

    # Load MakeHuman official CC0 SSS & anatomical shading guides (ears, lips, fingernails!)
    sss_path = mpfb_data_dir / "textures/sss.png"
    sss_map = np.array(
        Image.open(sss_path).convert("L").resize((tex_size, tex_size), Image.Resampling.BILINEAR)
    ).astype(np.float32) / 255.0 if sss_path.exists() else np.zeros((tex_size, tex_size), dtype=np.float32)

    # Subtle pink/peach nail & knuckle tint on MakeHuman hands using mpfb_fingernails.jpg
    nail_path = mpfb_data_dir / "textures/mpfb_fingernails.jpg"
    if nail_path.exists():
        nail_m = np.array(Image.open(nail_path).convert("L").resize((tex_size, tex_size), Image.Resampling.BILINEAR)).astype(np.float32) / 255.0
        nail_col = np.array([232.0, 198.0, 190.0], dtype=np.float32)
        body_skin = body_skin * (1.0 - nail_m[..., None] * 0.55) + nail_col[None, None, :] * (nail_m[..., None] * 0.55)

    # Azimuth around head axis
    theta = np.arctan2(X, np.maximum(Z, -0.5))
    abs_th = np.abs(theta)
    is_head_neck = _smoothstep(y_chin - 0.115, y_chin - 0.050, Y)

    # Front photo weight: 1.0 across entire front face (eyes, brows, nose, cheeks, lips, chin!)
    w_front_ang = 1.0 - _smoothstep(0.68, 1.12, abs_th)
    in_face_core = (np.abs(X) < 0.060) & (Y > y_chin - 0.015) & (Y < y_eye + 0.045) & (Z > 0.025)
    w_front_nz = np.where(in_face_core, 1.0, _smoothstep(0.05, 0.35, NZ))
    w_front_y = _smoothstep(y_chin - 0.075, y_chin - 0.015, Y) * (1.0 - _smoothstep(y_eye + 0.068, y_eye + 0.098, Y))
    w_front_b = (
        _smoothstep(185.0, 225.0, px_front)
        * (1.0 - _smoothstep(575.0, 615.0, px_front))
        * _smoothstep(140.0, 195.0, py_front)
        * (1.0 - _smoothstep(840.0, 885.0, py_front))
    )
    w_front = np.clip(w_front_ang * w_front_nz * w_front_y * w_front_b * is_head_neck, 0.0, 1.0)

    # Use MakeHuman's official CC0 anatomical ear/cheek/eyelid shading maps tinted cleanly to Hậu's exact studio skin tone!
    # (Eliminates outdoor backlit yellow sunlight blowout & hair-shadow blotches from side_2452_head.png!)
    ear_path = mpfb_data_dir / "textures/mpfb_ears.jpg"
    if ear_path.exists():
        ear_m = np.array(Image.open(ear_path).convert("RGB").resize((tex_size, tex_size), Image.Resampling.BILINEAR)).astype(np.float32) / 255.0
        ear_lum = 0.299 * ear_m[..., 0] + 0.587 * ear_m[..., 1] + 0.114 * ear_m[..., 2]
        # Subtle warm rosy ear concha AO & helix shading strictly on ear regions
        is_ear_zone = (np.abs(X) > 0.064) & (Y > ear_y - 0.045) & (Y < ear_y + 0.042) & (Z > ear_z - 0.042) & (Z < ear_z + 0.035)
        ear_shade = np.clip(0.76 + 0.32 * ear_lum, 0.72, 1.04)
        ear_tint = np.array([1.03, 0.96, 0.94], dtype=np.float32)
        ear_skin = np.clip(body_skin * ear_shade[..., None] * ear_tint[None, None, :], 0.0, 255.0)
        body_skin = np.where(is_ear_zone[..., None], ear_skin, body_skin)

    # Blend subtle, cleanly clamped lateral cheek shading from side_matched ONLY inside clean mid-cheek skin (zero hair/sunlight halo!)
    w_side_ang = _smoothstep(0.68, 1.05, abs_th) * (1.0 - _smoothstep(1.38, 1.62, abs_th))
    w_side_nx = _smoothstep(0.25, 0.60, np.abs(NX))
    w_side_y = _smoothstep(y_chin - 0.025, y_chin + 0.015, Y) * (1.0 - _smoothstep(y_eye - 0.018, y_eye + 0.005, Y))
    w_side_b = (
        _smoothstep(380.0, 405.0, px_side)
        * (1.0 - _smoothstep(480.0, 505.0, px_side))
        * _smoothstep(420.0, 445.0, py_side)
        * (1.0 - _smoothstep(555.0, 585.0, py_side))
    )
    # Clamp side_rgb strictly within realistic studio skin range so sunlight never blows out!
    side_clamped = np.clip(side_rgb, base_skin * 0.78, base_skin * 1.08)
    w_side = np.clip(w_side_ang * w_side_nx * w_side_y * w_side_b * 0.45 * is_head_neck, 0.0, 1.0)
    w_side = w_side * (1.0 - w_front)

    # Combine smoothly: body_skin -> + clean side cheek -> + front_portrait!
    base_rgb = body_skin * (1.0 - w_side[..., None]) + side_clamped * w_side[..., None]
    base_rgb = base_rgb * (1.0 - w_front[..., None]) + front_rgb * w_front[..., None]

    # CRITICAL FOR REAL 3D EYEBALLS:
    # MakeHuman's body mesh has OPEN carved eyelid rims & inner eye-socket walls!
    # The front portrait had Hậu's dark eyeball pixels inside the eye opening — make sure the inner eyelid margin
    # (rim right around the 3D eyeball) has clean warm-rosy eyelid-rim skin tone + dark lash line rather than smeared iris!
    for sx in (-1.0, 1.0):
        ex = sx * ipd_half
        # Inner lash line / tear duct margin right where carved lids meet eyeball
        d_eye = np.sqrt(((X - ex) / 0.015) ** 2 + ((Y - y_eye) / 0.0062) ** 2)
        in_socket_wall = (d_eye < 1.15) & (Z < landmarks["eye_z"] + 0.015) & (Z > landmarks["eye_z"] - 0.010)
        # Subtle dark lash-root shadow on upper eyelid edge for natural masculine definition
        upper_lash_margin = (
            np.exp(-(((X - ex) / 0.0135) ** 2 + ((Y - (y_eye + 0.0042)) / 0.0018) ** 2))
            * (Z > landmarks["eye_z"] + 0.010)
        )
        base_rgb = np.where(in_socket_wall[..., None], base_rgb * 0.62 + np.array([85, 56, 52]) * 0.38, base_rgb)
        base_rgb = base_rgb * (1.0 - 0.25 * upper_lash_margin[..., None])

    # Subtle anatomical AO inside deep nostrils & ear concha + warm SSS rose tint on ears/nose/lips!
    sss_tint = np.array([25.0, -4.0, -8.0], dtype=np.float32) * (sss_map[..., None] * 0.28)
    base_rgb = np.clip(base_rgb + sss_tint * is_head_neck[..., None], 0.0, 255.0)

    # Softly shade scalp top under hair roots (gentle gradient, no harsh line!)
    scalp_dark = _smoothstep(y_eye + 0.075, y_eye + 0.115, Y) * (1.0 - _smoothstep(0.04, 0.09, Z) * _smoothstep(0.05, 0.01, np.abs(X)))
    back_scalp = _smoothstep(1.75, 2.35, abs_th) * _smoothstep(y_chin + 0.035, y_chin + 0.085, Y)
    hair_root_ao = np.clip(np.maximum(scalp_dark, back_scalp * 0.55), 0.0, 0.50)
    base_rgb = base_rgb * (1.0 - 0.32 * hair_root_ao[..., None])

    base_img = Image.fromarray(np.clip(base_rgb, 0.0, 255.0).astype(np.uint8), mode="RGB")

    # --- 4. Anatomical Metallic-Roughness Map (G = roughness, B = metallic = 0) ---
    rough = np.full((tex_size, tex_size), 0.60, dtype=np.float32)
    # T-zone subtle satin sheen (nose bridge/tip, forehead center)
    t_nose = np.exp(-((X / 0.020) ** 2 + ((Y - y_ntip) / 0.032) ** 2)) * (Z > 0.06)
    t_fore = np.exp(-((X / 0.045) ** 2 + ((Y - (y_eye + 0.042)) / 0.024) ** 2)) * (Z > 0.05)
    rough -= 0.12 * np.clip(t_nose + 0.65 * t_fore, 0.0, 1.0)
    # Lips satin moisture (~0.32)
    lip_m = np.exp(-((X / 0.024) ** 2 + ((Y - y_mouth) / 0.010) ** 2)) * (Z > 0.06)
    rough = rough * (1.0 - lip_m) + 0.32 * lip_m
    # Eyebrows matte (~0.82)
    brow_m = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        brow_m = np.maximum(brow_m, np.exp(-(((X - sx * (ipd_half + 0.004)) / 0.022) ** 2 + ((Y - (y_eye + 0.020)) / 0.0065) ** 2)) * (Z > 0.05))
    rough = rough * (1.0 - brow_m) + 0.82 * brow_m
    # Slight gloss on wet lower lid tear-line
    for sx in (-1.0, 1.0):
        lid_wet = np.exp(-(((X - sx * ipd_half) / 0.014) ** 2 + ((Y - (y_eye - 0.004)) / 0.0022) ** 2)) * (Z > 0.06)
        rough = rough * (1.0 - lid_wet * 0.7) + 0.18 * (lid_wet * 0.7)

    rough = np.clip(rough + micro_var * 0.005, 0.14, 0.92)
    mr_arr = np.zeros((tex_size, tex_size, 3), dtype=np.uint8)
    mr_arr[..., 0] = 255
    mr_arr[..., 1] = np.clip(rough * 255.0, 0, 255).astype(np.uint8)
    mr_arr[..., 2] = 0
    mr_img = Image.fromarray(mr_arr, mode="RGB")

    # --- 5. High-Frequency Skin Pore + Lip Lines + Eyebrow Hair Tangent Normal Map ---
    rng_n = np.random.default_rng(2026)
    pore_lo = np.array(
        Image.fromarray(rng_n.integers(0, 255, (tex_size // 4, tex_size // 4), dtype=np.uint8))
        .resize((tex_size, tex_size), Image.Resampling.BICUBIC)
    ).astype(np.float32) / 255.0
    pore_hi = np.array(
        Image.fromarray(np.clip(rng_n.normal(128, 36, (tex_size, tex_size)), 0, 255).astype(np.uint8))
        .filter(ImageFilter.GaussianBlur(0.75))
    ).astype(np.float32) / 255.0

    height = (0.52 * pore_lo + 0.48 * pore_hi) * (1.0 - 0.55 * lip_m) * 0.24
    # Fine vertical lip micro-lines on lips!
    lip_lines = np.sin(X * 2600.0 + pore_lo * 2.5) * 0.5 + 0.5
    height += lip_lines * lip_m * 0.28
    # Eyebrow hair texture relief from portrait luminance
    lum_tex = (0.299 * base_rgb[..., 0] + 0.587 * base_rgb[..., 1] + 0.114 * base_rgb[..., 2]) / 255.0
    height += (1.0 - lum_tex) * brow_m * 0.42

    dx = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    dy = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    nx, ny, nz = -dx * 1.8, -dy * 1.8, np.ones_like(height)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([
        (nx * inv_l * 0.5 + 0.5) * 255.0,
        (ny * inv_l * 0.5 + 0.5) * 255.0,
        (nz * inv_l * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")

    if debug_dir is not None:
        base_img.resize((1024, 1024), Image.Resampling.LANCZOS).save(debug_dir / "mh_skin_basecolor.png")

    return base_img, nrm_img, mr_img, base_skin


def make_photoreal_eye_texture(size: int = 1024) -> Image.Image:
    """Generate a photorealistic Vietnamese dark espresso-brown eyeball texture (UV mapped polar around front iris!).

    UV convention on our 3D eyeball: (u=0.5, v=0.5) = front pupil apex; radial r = sqrt((u-0.5)^2 + (v-0.5)^2).
    """
    yy, xx = np.indices((size, size), dtype=np.float32)
    u = xx / (size - 1) - 0.5
    v = yy / (size - 1) - 0.5
    r = np.sqrt(u * u + v * v)
    ang = np.arctan2(v, u)

    # Sclera base: pure photoreal warm natural ivory with soft outer orbital depth
    sclera = np.zeros((size, size, 3), dtype=np.float32)
    sclera[..., 0] = 240.0 - 22.0 * np.clip((r - 0.16) / 0.28, 0.0, 1.0)
    sclera[..., 1] = 235.0 - 32.0 * np.clip((r - 0.16) / 0.28, 0.0, 1.0)
    sclera[..., 2] = 230.0 - 34.0 * np.clip((r - 0.16) / 0.28, 0.0, 1.0)

    # Iris radius ~ 0.145 (corresponds to ~11.8mm real human iris diameter on 24mm eyeball!)
    r_iris = 0.148
    r_pupil = 0.056

    # Radial fibrous iris stroma pattern (rich Vietnamese deep espresso-brown with warm chestnut highlights!)
    fibers = (
        0.45 * np.sin(ang * 64.0 + np.sin(r * 90.0) * 1.2)
        + 0.30 * np.sin(ang * 112.0 - r * 45.0 + 0.8)
        + 0.25 * np.cos(ang * 29.0 + r * 110.0)
    ) * 0.5 + 0.5
    # Inner collarette ring subtle warm amber-chestnut glow
    collarette = np.exp(-((r - 0.090) / 0.026) ** 2)
    # Dark outer limbal ring (gives sharp youthful expressive eyes!)
    limbal = _smoothstep(r_iris - 0.026, r_iris - 0.004, r)

    iris = np.zeros((size, size, 3), dtype=np.float32)
    iris[..., 0] = 34.0 + fibers * 26.0 + collarette * 22.0 - limbal * 24.0
    iris[..., 1] = 22.0 + fibers * 17.0 + collarette * 13.0 - limbal * 16.0
    iris[..., 2] = 17.0 + fibers * 11.0 + collarette * 7.0 - limbal * 12.0

    # Pure deep jet-black pupil with soft edge
    pupil_w = 1.0 - _smoothstep(r_pupil - 0.006, r_pupil + 0.006, r)
    iris = iris * (1.0 - pupil_w[..., None]) + np.array([5.0, 5.0, 6.0]) * pupil_w[..., None]

    # Blend iris smoothly into sclera across soft limbal border
    iris_w = 1.0 - _smoothstep(r_iris - 0.008, r_iris + 0.008, r)
    eye = sclera * (1.0 - iris_w[..., None]) + iris * iris_w[..., None]

    # Soft natural upper-eyelid ambient shadow gradient over top of eyeball (eliminates uncanny staring!)
    top_shadow = _smoothstep(-0.02, -0.15, v) * 0.32
    eye = eye * (1.0 - top_shadow[..., None])

    return Image.fromarray(np.clip(eye, 0.0, 255.0).astype(np.uint8), mode="RGB")


def make_eyelash_texture(size: int = 256) -> Image.Image:
    """Subtle realistic dark male eyelash alpha strip texture (RGBA)."""
    arr = np.zeros((size, size, 4), dtype=np.float32)
    yy, xx = np.indices((size, size), dtype=np.float32)
    u = xx / (size - 1)
    v = yy / (size - 1)  # 0 = lid root, 1 = lash tip

    # Fine clustered curved hair lashes along U
    lash_wave = (
        0.55 * (0.5 + 0.5 * np.sin(u * 2.0 * np.pi * 42.0 + v * 3.5))
        + 0.45 * (0.5 + 0.5 * np.sin(u * 2.0 * np.pi * 73.0 - v * 2.0 + 1.1))
    )
    # Taper cleanly to wispy tips & soft ends at inner/outer eye corners
    end_fade = _smoothstep(0.0, 0.14, u) * _smoothstep(1.0, 0.86, u)
    root_solid = 1.0 - _smoothstep(0.15, 0.88, v)
    tip_sharp = _smoothstep(0.32 + 0.48 * v, 0.55 + 0.42 * v, lash_wave)
    alpha = np.clip((root_solid * 0.85 + tip_sharp * (1.0 - v)) * end_fade, 0.0, 1.0)

    arr[..., 0] = 14.0
    arr[..., 1] = 13.0
    arr[..., 2] = 15.0
    arr[..., 3] = alpha * 255.0
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")


def make_hair_card_atlas(size: int = 1024, n_strips: int = 6) -> tuple[Image.Image, Image.Image]:
    """Generate a AAA game-engine RGBA Hair Strand Card Atlas + matching Tangent Normal Map!

    Each of the 6 vertical columns (u in [k/6, (k+1)/6]) holds 90+ crisp individual tapered black hair fibers
    with root darkening, silky highlight band, strand-to-strand variation, and razor-sharp wispy transparent tips!
    """
    rgba = np.zeros((size, size, 4), dtype=np.float32)
    height_buf = np.zeros((size, size), dtype=np.float32)

    strip_w = size / n_strips
    rng = np.random.default_rng(2026)

    # Render crisp hair strands into high-res canvas using vectorized Gaussian fiber splats!
    yy = np.linspace(0.0, 1.0, size, dtype=np.float32)  # 0 = root, 1 = wispy tip

    for s_idx in range(n_strips):
        x_start = int(round(s_idx * strip_w))
        x_end = int(round((s_idx + 1) * strip_w))
        sw = x_end - x_start
        xx_local = np.linspace(0.0, 1.0, sw, dtype=np.float32)[None, :]  # (1, sw)

        col_alpha = np.zeros((size, sw), dtype=np.float32)
        col_val = np.zeros((size, sw), dtype=np.float32)
        col_w = np.zeros((size, sw), dtype=np.float32)
        col_h = np.zeros((size, sw), dtype=np.float32)

        # Strip types: 0-2 = full hero fringe/crown clumps, 3-4 = medium layered wisps, 5 = fine flyaway strands!
        n_fibers = 95 if s_idx < 3 else (70 if s_idx < 5 else 42)
        spread = 0.36 if s_idx < 3 else (0.38 if s_idx < 5 else 0.42)

        for _ in range(n_fibers):
            # Each fiber starts slightly gathered near center at root & fans/tapers cleanly toward tips!
            u0 = 0.5 + rng.normal(0.0, spread * 0.52)
            u_drift = rng.normal(0.0, 0.08)
            wave_amp = rng.uniform(0.008, 0.032)
            wave_freq = rng.uniform(1.2, 3.0) * np.pi
            wave_phase = rng.uniform(0.0, 2.0 * np.pi)

            # Staggered fiber termination length -> authentic scissor-feathered wispy tips!
            tip_len = rng.uniform(0.62, 0.99) if s_idx < 4 else rng.uniform(0.55, 0.99)
            # Converge tips gently toward pointed clump apex
            taper_pull = (0.5 - u0) * (yy ** 1.7) * (0.45 if s_idx < 4 else 0.25)
            u_center = u0 + u_drift * yy + taper_pull + wave_amp * np.sin(yy * wave_freq + wave_phase) * yy

            # Fiber half-width tapers razor-sharp toward tip!
            base_hw = rng.uniform(0.011, 0.022) if s_idx < 4 else rng.uniform(0.008, 0.016)
            hw = base_hw * (1.0 - 0.65 * np.clip(yy / tip_len, 0.0, 1.0))

            # Longitudinal alpha: soft root fade-in + crisp tapered tip fade-out!
            a_root = _smoothstep(0.0, 0.08, yy)
            a_tip = 1.0 - _smoothstep(tip_len - 0.14, tip_len, yy)
            a_len = a_root * a_tip

            dist = np.abs(xx_local - u_center[:, None]) / np.maximum(hw[:, None], 0.002)
            fiber_prof = np.clip(1.0 - dist * dist, 0.0, 1.0)
            fiber_a = (fiber_prof ** 1.15) * a_len[:, None]

            # Per-strand charcoal-black shade variation (#0c0e12 .. #2a2e36) + silky sheen band
            shade = rng.uniform(12.0, 34.0)
            sheen = np.exp(-((yy - rng.uniform(0.30, 0.52)) / 0.18) ** 2) * rng.uniform(6.0, 14.0)
            root_dk = 0.65 + 0.35 * _smoothstep(0.0, 0.22, yy)
            val = (shade + sheen) * root_dk

            col_val += val[:, None] * fiber_a
            col_w += fiber_a
            col_alpha = 1.0 - (1.0 - col_alpha) * (1.0 - fiber_a * 0.92)
            col_h = np.maximum(col_h, fiber_prof * a_len[:, None])

        # Soft edge guard at column boundaries so adjacent strips never bleed
        edge_guard = _smoothstep(0.0, 0.06, xx_local) * _smoothstep(1.0, 0.94, xx_local)
        col_alpha = np.clip(col_alpha * edge_guard, 0.0, 1.0)
        mean_v = np.where(col_w > 1e-4, col_val / np.maximum(col_w, 1e-4), 16.0)

        # Natural cool-black Vietnamese hair tint
        rgba[:, x_start:x_end, 0] = mean_v * 0.96
        rgba[:, x_start:x_end, 1] = mean_v * 0.98
        rgba[:, x_start:x_end, 2] = mean_v * 1.07
        rgba[:, x_start:x_end, 3] = col_alpha * 255.0
        height_buf[:, x_start:x_end] = col_h * edge_guard

    base_img = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), mode="RGBA")

    # Compute crisp anisotropic hair-fiber tangent normal map!
    dx = np.roll(height_buf, -1, axis=1) - np.roll(height_buf, 1, axis=1)
    dy = np.roll(height_buf, -1, axis=0) - np.roll(height_buf, 1, axis=0)
    nx, ny, nz = -dx * 4.0, -dy * 0.8, np.ones_like(height_buf)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([
        (nx * inv * 0.5 + 0.5) * 255.0,
        (ny * inv * 0.5 + 0.5) * 255.0,
        (nz * inv * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")
    return base_img, nrm_img
