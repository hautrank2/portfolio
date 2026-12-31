"""Photo-baked PBR head textures & tactile fabric/hair/suede/knit PBR textures."""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def _harmonic_inpaint(img_rgb: np.ndarray, mask_bool: np.ndarray, iters: int = 260, grain_sigma: float = 1.5) -> np.ndarray:
    """Fast multi-scale harmonic SOR inpainting in pure numpy."""
    out = img_rgb.copy().astype(np.float32)
    valid = (~mask_bool).astype(np.float32)

    init = np.zeros_like(out)
    for sigma in (16.0, 6.0):
        w_blur = np.array(
            Image.fromarray((valid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))
        ).astype(np.float32) / 255.0
        w_blur = np.maximum(w_blur, 1e-5)
        for c in range(3):
            ch = out[..., c] * valid
            ch_blur = np.array(
                Image.fromarray(np.clip(ch, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))
            ).astype(np.float32)
            est = ch_blur / w_blur
            if sigma == 16.0:
                init[..., c] = est
            else:
                alpha = np.clip(w_blur * 2.5, 0.0, 1.0)
                init[..., c] = init[..., c] * (1.0 - alpha) + est * alpha

    out[mask_bool] = init[mask_bool]

    ys, xs = np.where(mask_bool)
    if len(ys) == 0:
        return out
    y_min, y_max = max(1, int(ys.min()) - 1), min(out.shape[0] - 1, int(ys.max()) + 2)
    x_min, x_max = max(1, int(xs.min()) - 1), min(out.shape[1] - 1, int(xs.max()) + 2)
    sub_mask = mask_bool[y_min:y_max, x_min:x_max]
    sub = out[y_min - 1:y_max + 1, x_min - 1:x_max + 1].copy()

    yy, xx = np.indices(sub_mask.shape)
    red = sub_mask & (((yy + xx) & 1) == 0)
    black = sub_mask & (((yy + xx) & 1) == 1)
    omega = 1.68

    for _ in range(iters):
        for parity in (red, black):
            avg = 0.25 * (
                sub[:-2, 1:-1] + sub[2:, 1:-1] + sub[1:-1, :-2] + sub[1:-1, 2:]
            )
            center = sub[1:-1, 1:-1]
            center[parity] = (1.0 - omega) * center[parity] + omega * avg[parity]

    out[y_min:y_max, x_min:x_max] = sub[1:-1, 1:-1]

    rng = np.random.default_rng(42)
    grain = rng.normal(0.0, grain_sigma, size=out.shape).astype(np.float32)
    soft_mask = np.array(
        Image.fromarray((mask_bool.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(1.8))
    ).astype(np.float32) / 255.0
    return img_rgb * (1.0 - soft_mask[..., None]) + np.clip(out + grain, 0.0, 255.0) * soft_mask[..., None]


def prepare_clean_portrait(repo_root: Path, debug_dir: Path | None = None) -> tuple[np.ndarray, np.ndarray]:
    """Load hau-hero-v4.png head crop (800x953), surgically remove glasses & bangs over forehead.

    Returns (clean_face_rgb_800x953, skin_color_reference_rgb).
    """
    src_full = Image.open(repo_root / "public/img/root-test/hau-hero-v4.png").convert("RGBA")
    w, h = src_full.size
    x0, y0, x1, y1 = int(0.28 * w), int(0.01 * h), int(0.72 * w), int(0.36 * h)
    crop = src_full.crop((x0, y0, x1, y1))
    nw = 800
    nh = int(round((y1 - y0) * (nw / (x1 - x0))))  # 953
    head_rgba = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    arr = np.array(head_rgba).astype(np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3] / 255.0

    # Sample reference clean skin tones directly from outer cheeks, forehead & neck
    # (matches lateral cheek tone seamlessly!)
    forehead_skin = np.median(rgb[265:335, 518:568].reshape(-1, 3), axis=0)
    left_cheek_skin = np.median(rgb[535:640, 215:285].reshape(-1, 3), axis=0)
    right_cheek_skin = np.median(rgb[535:640, 535:598].reshape(-1, 3), axis=0)
    neck_skin = np.median(rgb[805:860, 345:475].reshape(-1, 3), axis=0)
    cheek_avg = 0.5 * (left_cheek_skin + right_cheek_skin)
    base_skin = 0.68 * cheek_avg + 0.17 * forehead_skin + 0.15 * neck_skin

    # Replace transparent / fringe background pixels with matched cheek skin
    rgb = np.where(alpha[..., None] > 0.96, rgb, base_skin[None, None, :])

    # Step 1: Ultra-clean glasses-wire + inner nose-rim + cheek-shadow mask in 800x953 grid
    mask_img = Image.new("L", (nw, nh), 0)
    draw = ImageDraw.Draw(mask_img)

    left_rim = [
        (252, 392), (288, 388), (332, 389), (363, 395), (382, 410),
        (389, 435), (386, 468), (376, 498), (359, 519), (332, 527),
        (294, 528), (262, 521), (244, 504), (236, 476), (233, 444),
        (235, 414), (243, 399), (252, 392),
    ]
    right_rim = [
        (472, 399), (508, 397), (546, 399), (576, 406), (589, 421),
        (593, 448), (589, 480), (579, 510), (560, 528), (532, 534),
        (494, 533), (465, 524), (449, 504), (441, 476), (440, 444),
        (447, 416), (457, 404), (472, 399),
    ]
    bridge = [(384, 425), (414, 422), (445, 426)]
    left_temple = [(155, 412), (205, 422), (236, 426)]
    right_temple = [(591, 434), (620, 433), (642, 424)]

    draw.line(left_rim, fill=255, width=21, joint="curve")
    draw.line(right_rim, fill=255, width=21, joint="curve")
    draw.line(bridge, fill=255, width=17, joint="curve")
    draw.line(left_temple, fill=255, width=20, joint="curve")
    draw.line(right_temple, fill=255, width=20, joint="curve")

    # Inner nasal rim sliver & nose pads (covers those tiny 2px lines seen in v1!)
    draw.line([(388, 438), (383, 475), (370, 506)], fill=255, width=24, joint="curve")
    draw.line([(441, 440), (445, 478), (458, 510)], fill=255, width=24, joint="curve")
    draw.ellipse((362, 438, 396, 492), fill=255)
    draw.ellipse((434, 440, 468, 496), fill=255)

    # Lower cheek rim shadow strips
    draw.line([(255, 525), (294, 533), (334, 532), (366, 523)], fill=255, width=16, joint="curve")
    draw.line([(462, 528), (496, 538), (534, 539), (566, 531)], fill=255, width=16, joint="curve")
    draw.ellipse((586, 422, 624, 450), fill=255)

    # Strictly protect eye openings & eyebrows!
    draw.ellipse((266, 416, 364, 458), fill=0)
    draw.ellipse((464, 418, 564, 460), fill=0)
    draw.polygon([(466, 358), (574, 354), (588, 391), (462, 393)], fill=0)

    glasses_mask = np.array(mask_img) > 128
    cleaned = _harmonic_inpaint(rgb, glasses_mask, iters=280, grain_sigma=1.4)

    # Step 2: Seamless forehead & cheek skin extension (NO rectangular boundaries!)
    yy, xx = np.indices((nh, nw), dtype=np.float32)

    # Bangs lower boundary curve y_bangs(x) — lifted slightly cleanly above brows
    bangs_xs = np.array([0, 180, 230, 300, 365, 420, 468, 498, 515, 555, 595, 620, 800], dtype=np.float32)
    bangs_ys = np.array([428, 415, 386, 378, 372, 356, 320, 258, 226, 232, 294, 395, 428], dtype=np.float32)
    y_bangs_line = np.interp(xx[0], bangs_xs, bangs_ys)

    lum = 0.299 * cleaned[..., 0] + 0.587 * cleaned[..., 1] + 0.114 * cleaned[..., 2]

    # Smoothly copy clean mirrored right eyebrow onto bangs-covered left outer brow so
    # both brows look crisp & symmetrical even where bangs overhang!
    x_mid = 414.5
    left_bang_brow = (
        np.exp(-(((xx - 298.0) / 56.0) ** 2 + ((yy - 378.0) / 14.0) ** 2))
        * np.clip((105.0 - lum) / 40.0, 0.0, 1.0)
    )
    skin_canvas = cleaned.copy()
    mx_grid = np.clip(np.round(2 * x_mid - xx).astype(np.int32), 0, nw - 1)
    mirrored_brow = cleaned[yy.astype(np.int32), mx_grid]
    skin_canvas = skin_canvas * (1.0 - left_bang_brow[..., None] * 0.85) + mirrored_brow * (left_bang_brow[..., None] * 0.85)

    # Smooth face-valid alpha mask using smooth distance to cheek silhouette + bangs line (ZERO box corners!)
    y_samples = np.array([220, 360, 435, 510, 580, 650, 710, 755, 780, 825, 865, 953], dtype=np.float32)
    x_left_lim = np.array([245, 206, 198, 194, 204, 218, 246, 282, 268, 265, 268, 280], dtype=np.float32)
    x_right_lim = np.array([580, 608, 608, 612, 602, 588, 560, 524, 546, 555, 560, 545], dtype=np.float32)
    xl = np.interp(yy[:, 0], y_samples, x_left_lim)[:, None]
    xr = np.interp(yy[:, 0], y_samples, x_right_lim)[:, None]

    # Smooth signed margin inside valid skin polygon
    d_left = np.clip((xx - xl) / 28.0, 0.0, 1.0)
    d_right = np.clip((xr - xx) / 28.0, 0.0, 1.0)
    d_top = np.clip((yy - (y_bangs_line[None, :] + 4.0)) / 30.0, 0.0, 1.0)
    d_bot = np.clip((880.0 - yy) / 36.0, 0.0, 1.0)
    # Keep eyebrows protected inside valid region!
    brow_keep = (
        np.exp(-(((xx - 522.0) / 58.0) ** 2 + ((yy - 380.0) / 17.0) ** 2))
        + np.exp(-(((xx - 306.0) / 56.0) ** 2 + ((yy - 382.0) / 16.0) ** 2))
    )
    d_top = np.maximum(d_top, np.clip(brow_keep * 1.4, 0.0, 1.0))

    # Also smoothly fade out dark hair tufts along side temples
    temple_hair = ((yy < 455) & ((xx < 228) | (xx > 595)) & (lum < 105.0)).astype(np.float32)
    temple_hair_soft = np.array(
        Image.fromarray((temple_hair * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(8.0))
    ).astype(np.float32) / 255.0

    valid_w = (d_left * d_right * d_top * d_bot) * (1.0 - temple_hair_soft)
    # Smooth C1 ramp
    valid_w = valid_w * valid_w * (3.0 - 2.0 * valid_w)

    # Synthesized seamless skin background matched smoothly from forehead -> cheeks -> neck
    v_grad = np.clip((yy - 240.0) / 620.0, 0.0, 1.0)[..., None]
    synth_skin = (
        forehead_skin[None, None, :] * (1.0 - v_grad) * 0.45
        + cheek_avg[None, None, :] * 0.40
        + neck_skin[None, None, :] * (0.15 + 0.45 * v_grad)
    )
    rng = np.random.default_rng(101)
    fine_noise = rng.normal(0.0, 1.8, size=(nh, nw, 3)).astype(np.float32)
    synth_skin = np.clip(synth_skin + fine_noise, 0.0, 255.0)

    final_portrait = synth_skin * (1.0 - valid_w[..., None]) + skin_canvas * valid_w[..., None]

    if debug_dir is not None:
        debug_dir.mkdir(parents=True, exist_ok=True)
        Image.fromarray(np.clip(cleaned, 0, 255).astype(np.uint8)).save(debug_dir / "02b_glasses_removed_v2.png")
        Image.fromarray(np.clip(final_portrait, 0, 255).astype(np.uint8)).save(debug_dir / "03_clean_skin_portrait.png")

    return final_portrait, base_skin


def _bilinear_sample(img: np.ndarray, px: np.ndarray, py: np.ndarray) -> np.ndarray:
    """Vectorized bilinear interpolation on HxWxC float32 array."""
    h, w, _ = img.shape
    px = np.clip(px, 0.0, w - 1.001)
    py = np.clip(py, 0.0, h - 1.001)
    x0 = np.floor(px).astype(np.int32)
    y0 = np.floor(py).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (px - x0)[..., None]
    fy = (py - y0)[..., None]
    v00 = img[y0, x0]
    v10 = img[y0, x1]
    v01 = img[y1, x0]
    v11 = img[y1, x1]
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy


def bake_head_pbr_textures(
    clean_portrait: np.ndarray,
    base_skin: np.ndarray,
    grid_pos: np.ndarray,
    grid_nrm: np.ndarray,
    proj_params: dict,
    tex_size: int = 2048,
    debug_dir: Path | None = None,
) -> tuple[Image.Image, Image.Image, Image.Image]:
    """Bake 2048x2048 baseColor, normalMap, and metallicRoughnessMap for the sculpted head mesh."""
    nv, nu, _ = grid_pos.shape
    v_idx = np.linspace(0.0, nv - 1.0, tex_size, dtype=np.float32)
    u_idx = np.linspace(0.0, nu - 1.0, tex_size, dtype=np.float32)
    uu, vv = np.meshgrid(u_idx, v_idx)

    pos_map = _bilinear_sample(grid_pos.astype(np.float32), uu, vv)
    nrm_map = _bilinear_sample(grid_nrm.astype(np.float32), uu, vv)
    nrm_map = nrm_map / np.maximum(np.linalg.norm(nrm_map, axis=-1, keepdims=True), 1e-6)

    X, Y, Z = pos_map[..., 0], pos_map[..., 1], pos_map[..., 2]
    NZ = nrm_map[..., 2]

    cam_d = proj_params["cam_distance"]
    z_ref = proj_params["z_ref"]
    persp = cam_d / np.maximum(cam_d - (Z - z_ref), 0.3)

    px = proj_params["x_mid_px"] + (X * persp) / proj_params["m_per_px"]
    py = proj_params["y_eye_px"] - ((Y - proj_params["y_eye_m"]) * persp) / proj_params["m_per_px"]

    photo_rgb = _bilinear_sample(clean_portrait, px, py)

    theta = np.arctan2(X, np.maximum(Z, -0.5))
    abs_theta = np.abs(theta)

    # Seamless 360-deg skin tone matched to outer cheeks & neck
    neck_factor = np.clip((proj_params["y_chin_m"] - Y) / 0.085, 0.0, 1.0)
    side_skin = base_skin[None, None, :].copy()
    side_skin = side_skin * (1.0 - 0.045 * neck_factor[..., None])
    back_factor = np.clip((abs_theta - 1.75) / 1.0, 0.0, 1.0)
    side_skin = side_skin * (1.0 - 0.04 * back_factor[..., None])

    rng = np.random.default_rng(77)
    macro_var = np.array(
        Image.fromarray(
            np.clip(128 + rng.normal(0, 11, (tex_size // 8, tex_size // 8)), 0, 255).astype(np.uint8)
        ).resize((tex_size, tex_size), Image.Resampling.BILINEAR)
    ).astype(np.float32) - 128.0
    micro_var = rng.normal(0.0, 1.6, size=(tex_size, tex_size)).astype(np.float32)
    side_skin = np.clip(side_skin + (macro_var * 0.12 + micro_var)[..., None], 0.0, 255.0)

    def smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
        t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    w_angle = 1.0 - smoothstep(0.72, 1.18, abs_theta)
    in_nose_eye_box = (
        (np.abs(X) < 0.052)
        & (Y > proj_params["y_mouth_m"] - 0.015)
        & (Y < proj_params["y_eye_m"] + 0.032)
        & (Z > 0.03)
    )
    w_nz = np.where(in_nose_eye_box, 1.0, smoothstep(0.06, 0.38, NZ))
    w_y_top = 1.0 - smoothstep(proj_params["y_eye_m"] + 0.070, proj_params["y_eye_m"] + 0.105, Y)
    w_y_bot = smoothstep(proj_params["y_chin_m"] - 0.068, proj_params["y_chin_m"] - 0.015, Y)
    w_bounds = (
        smoothstep(182.0, 224.0, px)
        * (1.0 - smoothstep(576.0, 618.0, px))
        * smoothstep(140.0, 200.0, py)
        * (1.0 - smoothstep(840.0, 885.0, py))
    )

    blend = np.clip(w_angle * w_nz * w_y_top * w_y_bot * w_bounds, 0.0, 1.0)
    base_rgb = side_skin * (1.0 - blend[..., None]) + photo_rgb * blend[..., None]

    # Subtle scalp darkening right under hair crown so roots look natural
    hair_crown = smoothstep(proj_params["y_eye_m"] + 0.084, proj_params["y_eye_m"] + 0.114, Y)
    base_rgb = base_rgb * (1.0 - 0.22 * hair_crown[..., None])

    base_img = Image.fromarray(np.clip(base_rgb, 0.0, 255.0).astype(np.uint8), mode="RGB")

    # ---- Metallic-Roughness Map (G = Roughness, B = Metallic = 0) ----
    rough = np.full((tex_size, tex_size), 0.62, dtype=np.float32)
    t_nose = np.exp(-((X / 0.022) ** 2 + ((Y - proj_params["y_nose_tip_m"]) / 0.032) ** 2)) * (Z > 0.05)
    t_forehead = np.exp(-((X / 0.048) ** 2 + ((Y - (proj_params["y_eye_m"] + 0.042)) / 0.024) ** 2)) * (Z > 0.05)
    rough -= 0.12 * np.clip(t_nose + 0.7 * t_forehead, 0.0, 1.0)

    lip_mask = np.exp(-((X / 0.025) ** 2 + ((Y - proj_params["y_mouth_m"]) / 0.010) ** 2)) * (Z > 0.06)
    rough = rough * (1.0 - lip_mask) + 0.36 * lip_mask

    eye_mask = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        ex = sx * proj_params["ipd_half_m"]
        ey = proj_params["y_eye_m"]
        em = np.exp(-(((X - ex) / 0.0125) ** 2 + ((Y - ey) / 0.0052) ** 2)) * (Z > 0.05)
        eye_mask = np.maximum(eye_mask, em)
    rough = rough * (1.0 - eye_mask) + 0.08 * eye_mask

    brow_mask = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        bx = sx * (proj_params["ipd_half_m"] + 0.004)
        by = proj_params["y_eye_m"] + 0.019
        bm = np.exp(-(((X - bx) / 0.024) ** 2 + ((Y - by) / 0.0065) ** 2)) * (Z > 0.05)
        brow_mask = np.maximum(brow_mask, bm)
    rough = rough * (1.0 - brow_mask) + 0.80 * brow_mask

    rough = np.clip(rough + micro_var * 0.004, 0.06, 0.92)
    mr_arr = np.zeros((tex_size, tex_size, 3), dtype=np.uint8)
    mr_arr[..., 0] = 255
    mr_arr[..., 1] = np.clip(rough * 255.0, 0, 255).astype(np.uint8)
    mr_arr[..., 2] = 0
    mr_img = Image.fromarray(mr_arr, mode="RGB")

    # ---- Micro Skin-Pore + Feature Detail Normal Map ----
    rng_n = np.random.default_rng(2026)
    pore_lo = np.array(
        Image.fromarray(rng_n.integers(0, 255, (tex_size // 4, tex_size // 4), dtype=np.uint8))
        .resize((tex_size, tex_size), Image.Resampling.BICUBIC)
    ).astype(np.float32) / 255.0
    pore_hi = rng_n.normal(0.5, 0.14, (tex_size, tex_size)).astype(np.float32)
    pore_hi = np.array(
        Image.fromarray(np.clip(pore_hi * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    ).astype(np.float32) / 255.0

    pore_amp = 1.0 - 0.85 * eye_mask - 0.45 * lip_mask
    height = (0.55 * pore_lo + 0.45 * pore_hi) * pore_amp * 0.20

    lum_tex = (0.299 * base_rgb[..., 0] + 0.587 * base_rgb[..., 1] + 0.114 * base_rgb[..., 2]) / 255.0
    height += (1.0 - lum_tex) * brow_mask * 0.30

    dx = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    dy = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    strength = 1.4
    nx, ny, nz = -dx * strength, -dy * strength, np.ones_like(height)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([
        (nx * inv_len * 0.5 + 0.5) * 255.0,
        (ny * inv_len * 0.5 + 0.5) * 255.0,
        (nz * inv_len * 0.5 + 0.5) * 255.0,
    ], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")

    if debug_dir is not None:
        base_img.resize((1024, 1024), Image.Resampling.LANCZOS).save(debug_dir / "04_baked_head_basecolor.png")

    return base_img, nrm_img, mr_img


def make_ear_texture(base_skin: np.ndarray, size: int = 256) -> Image.Image:
    """Warm peach skin texture with realistic subtle concha AO shadow for the sculpted 3D ears."""
    yy, xx = np.indices((size, size), dtype=np.float32)
    # Ear UV: v=0 front center (concha), v=0.5 outer helix rim, v=1 back center
    v = yy / (size - 1)
    u = xx / (size - 1)
    ear_base = base_skin * np.array([1.01, 0.94, 0.92])
    # Slightly darker warm ambient shadow deep inside concha bowl (v < 0.25)
    concha_ao = np.exp(-((v - 0.08) / 0.14) ** 2) * 0.22
    # Slightly rosier translucency along helix outer rim (v ~ 0.48)
    helix_glow = np.exp(-((v - 0.48) / 0.12) ** 2)
    arr = np.zeros((size, size, 3), dtype=np.float32)
    for c, boost in enumerate((1.03, 0.98, 0.97)):
        arr[..., c] = ear_base[c] * (1.0 - concha_ao) * (1.0 + (boost - 1.0) * helix_glow)
    rng = np.random.default_rng(9)
    arr += rng.normal(0.0, 1.5, arr.shape)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")


def make_hair_textures(size: int = 512) -> tuple[Image.Image, Image.Image]:
    """Rich jet-charcoal directional hair-strand baseColor & normalMap matching hau-hero-v4.png."""
    rng = np.random.default_rng(13)
    fine_cols = rng.normal(0.0, 0.85, (size // 12, size)).astype(np.float32)
    streaks = np.array(
        Image.fromarray(np.clip((fine_cols * 42 + 128), 0, 255).astype(np.uint8))
        .resize((size, size), Image.Resampling.BILINEAR)
    ).astype(np.float32) / 255.0
    # Add fine multi-frequency strand grooves along U
    xx = np.linspace(0, 1, size, dtype=np.float32)[None, :]
    micro = 0.5 + 0.3 * np.sin(xx * 2.0 * np.pi * 64.0) + 0.2 * np.sin(xx * 2.0 * np.pi * 137.0 + 1.1)
    streaks = 0.62 * streaks + 0.38 * micro

    # True deep natural Vietnamese black hair (#0d0f13 .. #1e2127)
    base = np.zeros((size, size, 3), dtype=np.float32)
    base[..., 0] = 11.0 + streaks * 17.0
    base[..., 1] = 12.0 + streaks * 18.0
    base[..., 2] = 14.5 + streaks * 20.0
    vv = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    sheen = np.exp(-((vv - 0.38) / 0.25) ** 2) * 5.0
    base = np.clip(base + sheen, 0, 255)
    base_img = Image.fromarray(base.astype(np.uint8), mode="RGB")

    dx = np.roll(streaks, -1, axis=1) - np.roll(streaks, 1, axis=1)
    dy = np.roll(streaks, -1, axis=0) - np.roll(streaks, 1, axis=0)
    nx, ny, nz = -dx * 3.4, -dy * 0.4, np.ones_like(streaks)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([(nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (nz * inv * 0.5 + 0.5) * 255], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")
    return base_img, nrm_img


def make_fabric_textures(
    base_rgb: tuple[int, int, int],
    kind: str = "cotton",
    size: int = 512,
    seed: int = 31,
) -> tuple[Image.Image, Image.Image]:
    """Generate tactile fabric baseColor + normalMap ('cotton', 'suede', 'rib_knit', 'denim')."""
    rng = np.random.default_rng(seed)
    yy, xx = np.indices((size, size), dtype=np.float32)

    if kind == "rib_knit":
        rib = 0.5 + 0.5 * np.cos(xx * (2.0 * np.pi * 46.0 / size))
        stitch = 0.5 + 0.5 * np.sin(yy * (2.0 * np.pi * 92.0 / size) + np.sin(xx * (2.0 * np.pi * 46.0 / size)) * 1.4)
        grain = rng.normal(0.0, 0.06, (size, size)).astype(np.float32)
        h = 0.65 * rib + 0.25 * stitch + grain
        col_mod = (rib - 0.5) * 24.0 + (stitch - 0.5) * 9.0 + grain * 20.0
        strength = 3.2
    elif kind == "suede":
        coarse = np.array(
            Image.fromarray(rng.integers(0, 255, (size // 8, size // 8), dtype=np.uint8))
            .resize((size, size), Image.Resampling.BICUBIC)
        ).astype(np.float32) / 255.0
        mid = np.array(
            Image.fromarray(rng.integers(0, 255, (size // 3, size // 3), dtype=np.uint8))
            .resize((size, size), Image.Resampling.BICUBIC)
        ).astype(np.float32) / 255.0
        fine = rng.normal(0.5, 0.14, (size, size)).astype(np.float32)
        h = 0.45 * coarse + 0.35 * mid + 0.20 * fine
        col_mod = (coarse - 0.5) * 30.0 + (mid - 0.5) * 15.0 + (fine - 0.5) * 7.0
        strength = 1.9
    elif kind == "denim":
        twill = 0.5 + 0.5 * np.sin((xx + yy * 0.6) * (2.0 * np.pi * 80.0 / size))
        slub = np.array(
            Image.fromarray(rng.integers(0, 255, (size // 4, size // 6), dtype=np.uint8))
            .resize((size, size), Image.Resampling.BILINEAR)
        ).astype(np.float32) / 255.0
        h = 0.55 * twill + 0.45 * slub
        col_mod = (slub - 0.5) * 14.0 + (twill - 0.5) * 6.0
        strength = 1.6
    else:
        weave = (np.sin(xx * (2.0 * np.pi * 110.0 / size)) * np.sin(yy * (2.0 * np.pi * 110.0 / size))) * 0.5 + 0.5
        heather = np.array(
            Image.fromarray(rng.integers(0, 255, (size // 4, size // 4), dtype=np.uint8))
            .resize((size, size), Image.Resampling.BICUBIC)
        ).astype(np.float32) / 255.0
        h = 0.45 * weave + 0.55 * heather
        col_mod = (heather - 0.5) * 10.0 + (weave - 0.5) * 4.0
        strength = 1.1

    c_arr = np.zeros((size, size, 3), dtype=np.float32)
    for ch in range(3):
        c_arr[..., ch] = np.clip(base_rgb[ch] + col_mod, 0, 255)
    base_img = Image.fromarray(c_arr.astype(np.uint8), mode="RGB")

    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx, ny, nz = -dx * strength, -dy * strength, np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([(nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (nz * inv * 0.5 + 0.5) * 255], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")
    return base_img, nrm_img
