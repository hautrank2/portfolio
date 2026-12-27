"""Hand-painted velvety Pixar PBR skin textures & expressive glossy Pixar eye textures for Hậu Trần."""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

from mh_textures import rasterize_uv_attributes


def _smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _gauss3(x: np.ndarray, y: np.ndarray, z: np.ndarray, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float) -> np.ndarray:
    return np.exp(-0.5 * (((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2))


def bake_pixar_skin_textures(
    mpfb_data_dir: Path,
    positions: np.ndarray,
    normals: np.ndarray,
    uvs: np.ndarray,
    indices: np.ndarray,
    lm: dict[str, float],
    tex_size: int = 2048,
    debug_dir: Path | None = None,
) -> tuple[Image.Image, Image.Image, Image.Image]:
    """Paint clean, warm, velvety Pixar subsurface skin onto MakeHuman's canonical 2048x2048 UV!

    Zero uncanny raw-photo paste: pure appealing stylized skin matched to Hậu's warm honey-peach
    complexion with rosy cheek/nose/ear blush, clean soft lips, warm socket/chin AO & micro-velvet pores!
    """
    pos_map, nrm_map, valid = rasterize_uv_attributes(positions, normals, uvs, indices, tex_size=tex_size)
    X, Y, Z = pos_map[..., 0], pos_map[..., 1], pos_map[..., 2]
    NX, NY, NZ = nrm_map[..., 0], nrm_map[..., 1], nrm_map[..., 2]

    y_eye = lm["y_eye"]
    ipd_h = lm["ipd_half"]
    eye_z = lm["eye_z"]
    y_ntip = lm["y_nose_tip"]
    nose_z = lm["nose_z"]
    y_mouth = lm["y_mouth"]
    y_chin = lm["y_chin_bot"]
    ear_x = lm["ear_x"]
    ear_y = lm["ear_y"]
    ear_z = lm["ear_z"]

    # Base warm Vietnamese honey-peach Pixar skin tone + natural healthy rosy-terracotta lips (matching avt.jpg!)
    base_col = np.array([234.0, 178.0, 144.0], dtype=np.float32)
    blush_col = np.array([224.0, 138.0, 118.0], dtype=np.float32)
    warm_ao_col = np.array([158.0, 102.0, 78.0], dtype=np.float32)
    lip_upper_col = np.array([186.0, 116.0, 104.0], dtype=np.float32)
    lip_lower_col = np.array([208.0, 138.0, 124.0], dtype=np.float32)
    highlight_col = np.array([246.0, 206.0, 178.0], dtype=np.float32)

    rgb = np.ones((tex_size, tex_size, 3), dtype=np.float32) * base_col[None, None, :]

    # Ultra-subtle warm organic color variation (keeps Pixar skin velvety, never flat plastic!)
    rng = np.random.default_rng(2026)
    soft_var = np.array(
        Image.fromarray(np.clip(128 + rng.normal(0, 10, (tex_size // 16, tex_size // 16)), 0, 255).astype(np.uint8))
        .resize((tex_size, tex_size), Image.Resampling.BICUBIC)
    ).astype(np.float32) - 128.0
    rgb += soft_var[..., None] * 0.14

    is_head = _smoothstep(y_chin - 0.14, y_chin - 0.05, Y)

    # 1. Soft Pixar Forehead, Nose Bridge & Cheekbone Golden Glow (subtle studio luminosity)
    fore_glow = _gauss3(X, Y, Z, 0.0, y_eye + 0.058, nose_z - 0.015, 0.055, 0.036, 0.055) * (Z > 0.04)
    nose_glow = _gauss3(X, Y, Z, 0.0, y_ntip + 0.014, nose_z, 0.014, 0.026, 0.032) * (Z > 0.06)
    chin_glow = _gauss3(X, Y, Z, 0.0, y_chin + 0.020, nose_z - 0.022, 0.026, 0.016, 0.036) * (Z > 0.04)
    glow = np.clip(0.32 * fore_glow + 0.30 * nose_glow + 0.20 * chin_glow, 0.0, 0.45) * is_head
    rgb = rgb * (1.0 - glow[..., None]) + highlight_col[None, None, :] * glow[..., None]

    # 2. Classic Pixar Rosy Subsurface Blush (warm healthy vitality on cheeks, nose tip, ears!)
    blush = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        blush += 0.28 * _gauss3(X, Y, Z, sx * (ipd_h + 0.022), y_ntip + 0.004, nose_z - 0.032, 0.040, 0.027, 0.044)
        blush += 0.30 * _gauss3(X, Y, Z, sx * (ear_x + 0.004), ear_y, ear_z, 0.022, 0.038, 0.032)
    blush += 0.24 * _gauss3(X, Y, Z, 0.0, y_ntip - 0.002, nose_z, 0.024, 0.015, 0.026)
    blush = np.clip(blush, 0.0, 0.40) * is_head
    rgb = rgb * (1.0 - blush[..., None]) + blush_col[None, None, :] * blush[..., None]

    # 3. Clean Warm Ambient Occlusion (eye sockets, upper eyelid crease, nostrils, ear concha, under-chin neck!)
    ao = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        # Warm depth in orbital socket & upper eyelid crease
        ao += 0.28 * _gauss3(X, Y, Z, sx * ipd_h, y_eye + 0.014, eye_z + 0.020, 0.026, 0.010, 0.024)
        # Inner corner / nasal bridge soft warm shadow
        ao += 0.24 * _gauss3(X, Y, Z, sx * (ipd_h * 0.52), y_eye + 0.003, eye_z + 0.022, 0.014, 0.014, 0.022)
        # Deep nostril underside shadow
        ao += 0.55 * _gauss3(X, Y, Z, sx * 0.013, y_ntip - 0.012, nose_z - 0.018, 0.0065, 0.0055, 0.012) * (NY < 0.1)
        # Ear concha bowl warm shadow
        ao += 0.36 * _gauss3(X, Y, Z, sx * (ear_x - 0.004), ear_y - 0.002, ear_z + 0.004, 0.012, 0.016, 0.014)
        # Subtle warm smile corner dimple
        ao += 0.26 * _gauss3(X, Y, Z, sx * 0.036, y_mouth + 0.002, nose_z - 0.025, 0.0075, 0.0065, 0.016)
    # Soft under-chin / neck shadow gradient (gives crisp Pixar jaw separation!)
    neck_shadow = (
        _smoothstep(y_chin + 0.015, y_chin - 0.025, Y)
        * (1.0 - _smoothstep(y_chin - 0.075, y_chin - 0.130, Y))
        * _smoothstep(-0.02, 0.06, Z)
    )
    ao += 0.26 * neck_shadow
    # Soft mentolabial shadow right below lower lip
    ao += 0.20 * _gauss3(X, Y, Z, 0.0, y_mouth - 0.018, nose_z - 0.018, 0.022, 0.006, 0.018)

    ao = np.clip(ao, 0.0, 0.65)
    rgb = rgb * (1.0 - ao[..., None]) + warm_ao_col[None, None, :] * ao[..., None]

    # 4. Crisp Dark Warm Lash-Line Rim + Subtle Double-Eyelid Fold Crease (bright friendly Pixar eye!)
    for sx in (-1.0, 1.0):
        ex = sx * ipd_h
        d_eye = np.sqrt(((X - ex) / 0.022) ** 2 + ((Y - y_eye) / 0.0125) ** 2)
        inner_rim = (d_eye < 1.08) & (Z < eye_z + 0.025) & (Z > eye_z - 0.008)
        upper_liner = (
            np.exp(-(((X - ex) / 0.021) ** 2 + ((Y - (y_eye + 0.0094)) / 0.0022) ** 2))
            * (Z > eye_z + 0.014)
        )
        lid_crease = (
            np.exp(-(((X - ex) / 0.020) ** 2 + ((Y - (y_eye + 0.0148)) / 0.0018) ** 2))
            * (Z > eye_z + 0.015)
        )
        rgb = np.where(inner_rim[..., None], rgb * 0.62 + np.array([78.0, 46.0, 42.0]) * 0.38, rgb)
        rgb = rgb * (1.0 - 0.56 * upper_liner[..., None]) + np.array([26.0, 18.0, 17.0])[None, None, :] * (0.56 * upper_liner[..., None])
        rgb = rgb * (1.0 - 0.22 * lid_crease[..., None]) + warm_ao_col[None, None, :] * (0.22 * lid_crease[..., None])

    # 5. Clean Soft Natural Hậu Lips — compute EXACT lip midline directly from MakeHuman's UV lip mask (0.0mm drift!)
    lip_mask_path = mpfb_data_dir / "textures/mpfb_lips.jpg"
    if lip_mask_path.exists():
        lip_m = np.array(Image.open(lip_mask_path).convert("L").resize((tex_size, tex_size), Image.Resampling.BILINEAR)).astype(np.float32) / 255.0
        lip_m = np.array(Image.fromarray((lip_m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.5))).astype(np.float32) / 255.0
    else:
        lip_m = np.exp(-((X / 0.032) ** 2 + ((Y - y_mouth) / 0.012) ** 2)) * (Z > 0.06)

    # Measure TRUE geometric center Y of the sculpted lips from valid lip pixels near midline X=0!
    lip_mid_sel = valid & (lip_m > 0.55) & (np.abs(X) < 0.014)
    y_lip_true = float(np.median(Y[lip_mid_sel])) if np.any(lip_mid_sel) else y_mouth
    # Subtle warm Pixar lip tint (natural healthy coral-peach, NEVER lipstick-heavy!)
    is_upper_lip = _smoothstep(y_lip_true - 0.0012, y_lip_true + 0.0042, Y)
    lip_col = lip_lower_col[None, None, :] * (1.0 - is_upper_lip[..., None]) + lip_upper_col[None, None, :] * is_upper_lip[..., None]
    rgb = rgb * (1.0 - lip_m[..., None] * 0.54) + lip_col * (lip_m[..., None] * 0.54)

    # Soft mouth parting seam strictly INSIDE the lip mask (`lip_m > 0.20`) so it NEVER draws on skin above upper lip!
    y_smile_curve = y_lip_true + 0.0038 * ((np.clip(np.abs(X) / 0.032, 0.0, 1.0)) ** 2.2)
    mouth_line = np.exp(-(((Y - y_smile_curve) / 0.0016) ** 2)) * _smoothstep(0.15, 0.45, lip_m) * (Z > 0.06)
    corner_dots = np.zeros_like(mouth_line)
    for sx in (-1.0, 1.0):
        corner_dots = np.maximum(
            corner_dots,
            np.exp(-(((X - sx * 0.032) / 0.0034) ** 2 + ((Y - (y_lip_true + 0.0036)) / 0.0024) ** 2)) * (Z > 0.06),
        )
    seam_col = np.array([124.0, 74.0, 66.0], dtype=np.float32)
    seam_w = np.clip(0.42 * mouth_line + 0.28 * corner_dots, 0.0, 0.52)
    rgb = rgb * (1.0 - seam_w[..., None]) + seam_col[None, None, :] * seam_w[..., None]

    # 6. Soft relaxed eyebrow base tint aligned with our raised friendly feathered 3D brows!
    brow_shadow = np.zeros((tex_size, tex_size), dtype=np.float32)
    for sx in (-1.0, 1.0):
        bx = X - sx * (ipd_h + 0.004)
        by = Y - (y_eye + 0.0340) + 0.0030 * ((bx / 0.030) ** 2)
        brow_shadow = np.maximum(brow_shadow, np.exp(-0.5 * ((bx / 0.028) ** 2 + (by / 0.0045) ** 2)) * (Z > 0.05))
    rgb = rgb * (1.0 - 0.30 * brow_shadow[..., None]) + np.array([56.0, 44.0, 38.0])[None, None, :] * (0.30 * brow_shadow[..., None])

    # 7. Clean subtle fingernails on MakeHuman hands
    nail_path = mpfb_data_dir / "textures/mpfb_fingernails.jpg"
    if nail_path.exists():
        nail_m = np.array(Image.open(nail_path).convert("L").resize((tex_size, tex_size), Image.Resampling.BILINEAR)).astype(np.float32) / 255.0
        nail_col = np.array([242.0, 212.0, 202.0], dtype=np.float32)
        rgb = rgb * (1.0 - nail_m[..., None] * 0.55) + nail_col[None, None, :] * (nail_m[..., None] * 0.55)

    # Softly tint scalp top under sculpted hair so hair parting looks softly rooted
    scalp_root = _smoothstep(y_eye + 0.088, y_eye + 0.130, Y) * (1.0 - _smoothstep(0.05, 0.11, Z) * _smoothstep(0.06, 0.01, np.abs(X)))
    rgb = rgb * (1.0 - 0.42 * scalp_root[..., None])

    base_img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")

    # --- Metallic-Roughness Map (velvety Pixar skin ~0.54, satin lips ~0.32, soft nose/cheek sheen ~0.44!) ---
    rough = np.full((tex_size, tex_size), 0.54, dtype=np.float32)
    rough -= 0.10 * np.clip(fore_glow + nose_glow, 0.0, 1.0)
    rough = rough * (1.0 - lip_m * 0.85) + 0.32 * (lip_m * 0.85)
    rough = np.clip(rough, 0.24, 0.80)
    mr_arr = np.zeros((tex_size, tex_size, 3), dtype=np.uint8)
    mr_arr[..., 0] = 255
    mr_arr[..., 1] = np.clip(rough * 255.0, 0, 255).astype(np.uint8)
    mr_arr[..., 2] = 0
    mr_img = Image.fromarray(mr_arr, mode="RGB")

    # --- Subtle Velvety Micro-Skin Normal Map (clean Pixar finish — NO harsh noisy pores!) ---
    rng_n = np.random.default_rng(88)
    velvet = np.array(
        Image.fromarray(np.clip(rng_n.normal(128, 22, (tex_size // 2, tex_size // 2)), 0, 255).astype(np.uint8))
        .filter(ImageFilter.GaussianBlur(0.8))
        .resize((tex_size, tex_size), Image.Resampling.BILINEAR)
    ).astype(np.float32) / 255.0
    dx = np.roll(velvet, -1, axis=1) - np.roll(velvet, 1, axis=1)
    dy = np.roll(velvet, -1, axis=0) - np.roll(velvet, 1, axis=0)
    nx, ny, nz = -dx * 0.65, -dy * 0.65, np.ones_like(velvet)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([(nx * inv_l * 0.5 + 0.5) * 255, (ny * inv_l * 0.5 + 0.5) * 255, (nz * inv_l * 0.5 + 0.5) * 255], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")

    if debug_dir is not None:
        debug_dir.mkdir(parents=True, exist_ok=True)
        base_img.resize((1024, 1024), Image.Resampling.LANCZOS).save(debug_dir / "pixar_skin_basecolor.png")

    return base_img, nrm_img, mr_img


def make_pixar_eye_texture(size: int = 1024) -> Image.Image:
    """Rich, warm, expressive Pixar dark espresso-chestnut eyeball texture with caustic lower glow & bright catchlights!"""
    yy, xx = np.indices((size, size), dtype=np.float32)
    u = xx / (size - 1) - 0.5
    v = yy / (size - 1) - 0.5  # v < 0 is TOP of eye, v > 0 is BOTTOM of eye!
    r = np.sqrt(u * u + v * v)
    ang = np.arctan2(v, u)

    # Clean warm Pixar ivory sclera with subtle top-lid ambient gradient
    sclera = np.zeros((size, size, 3), dtype=np.float32)
    sclera[..., 0] = 248.0 - 20.0 * np.clip((r - 0.22) / 0.26, 0.0, 1.0)
    sclera[..., 1] = 244.0 - 26.0 * np.clip((r - 0.22) / 0.26, 0.0, 1.0)
    sclera[..., 2] = 240.0 - 28.0 * np.clip((r - 0.22) / 0.26, 0.0, 1.0)

    # Bright, expressive Pixar iris leaving crisp clean white sclera visible on BOTH inner & outer eye corners!
    r_iris = 0.210
    r_pupil = 0.096

    # Smooth silky radial Pixar iris fibers
    fibers = (
        0.50 * np.sin(ang * 48.0 + np.sin(r * 65.0) * 0.8)
        + 0.30 * np.sin(ang * 88.0 - r * 32.0 + 0.5)
        + 0.20 * np.cos(ang * 22.0 + r * 80.0)
    ) * 0.5 + 0.5

    # Luminous warm chestnut-amber Pixar iris (clearly readable warm brown ring around crisp deep black pupil!)
    lower_caustic = (
        np.exp(-((r - 0.150) / 0.044) ** 2)
        * _smoothstep(-0.04, 0.13, v)
    )
    limbal = _smoothstep(r_iris - 0.036, r_iris - 0.004, r)
    upper_iris_sh = _smoothstep(0.02, -0.16, v) * 0.32

    iris = np.zeros((size, size, 3), dtype=np.float32)
    iris[..., 0] = (92.0 + fibers * 44.0 + lower_caustic * 96.0 - limbal * 68.0) * (1.0 - upper_iris_sh)
    iris[..., 1] = (56.0 + fibers * 28.0 + lower_caustic * 64.0 - limbal * 40.0) * (1.0 - upper_iris_sh)
    iris[..., 2] = (36.0 + fibers * 18.0 + lower_caustic * 32.0 - limbal * 26.0) * (1.0 - upper_iris_sh)

    # Crisp deep black pupil (clear contrast against warm chestnut iris!)
    pupil_w = 1.0 - _smoothstep(r_pupil - 0.008, r_pupil + 0.008, r)
    iris = iris * (1.0 - pupil_w[..., None]) + np.array([6.0, 5.0, 7.0]) * pupil_w[..., None]

    # Blend iris smoothly into luminous warm-ivory sclera
    iris_w = 1.0 - _smoothstep(r_iris - 0.009, r_iris + 0.008, r)
    eye = sclera * (1.0 - iris_w[..., None]) + iris * iris_w[..., None]

    # Gentle upper-eyelid shadow across top rim of eyeball
    top_ao = _smoothstep(-0.05, -0.22, v) * 0.22
    eye = eye * (1.0 - top_ao[..., None])

    # Crisp Pixar dual studio catchlights (warm sparkle without crowding the pupil!)
    c1 = 1.0 - _smoothstep(0.022, 0.030, np.sqrt((u - 0.068) ** 2 + (v + 0.062) ** 2))
    c2 = 1.0 - _smoothstep(0.010, 0.014, np.sqrt((u + 0.056) ** 2 + (v - 0.056) ** 2))
    catch = np.clip(c1 * 0.96 + c2 * 0.65, 0.0, 1.0)
    eye = eye * (1.0 - catch[..., None]) + np.array([255.0, 253.0, 248.0]) * catch[..., None]

    return Image.fromarray(np.clip(eye, 0.0, 255.0).astype(np.uint8), mode="RGB")


def make_pixar_hair_textures(size: int = 512) -> tuple[Image.Image, Image.Image]:
    """Silky dark espresso-charcoal Pixar sculpted hair baseColor + smooth directional sheen normalMap!"""
    rng = np.random.default_rng(71)
    xx = np.linspace(0.0, 1.0, size, dtype=np.float32)[None, :]
    yy = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None]

    # Smooth silky multi-frequency hair strand waves (clean Pixar stylized sheen, NOT grainy noise!)
    strands = (
        0.42 * (0.5 + 0.5 * np.sin(xx * 2.0 * np.pi * 24.0 + np.sin(yy * 4.0) * 0.4))
        + 0.33 * (0.5 + 0.5 * np.sin(xx * 2.0 * np.pi * 52.0 + 1.2))
        + 0.25 * (0.5 + 0.5 * np.cos(xx * 2.0 * np.pi * 96.0 - 0.7))
    )
    soft_noise = np.array(
        Image.fromarray(rng.integers(0, 255, (16, size // 2), dtype=np.uint8))
        .resize((size, size), Image.Resampling.BICUBIC)
    ).astype(np.float32) / 255.0
    h = 0.72 * strands + 0.28 * soft_noise

    # Rich deep silky espresso-black (#0c0b0c .. #1d1a19 — looks lush jet-black with warm golden specular rim, NOT dusty gray!)
    root_grad = 0.76 + 0.24 * _smoothstep(0.0, 0.28, yy)
    sheen_band = np.exp(-((yy - 0.36) / 0.18) ** 2) * 9.0
    base = np.zeros((size, size, 3), dtype=np.float32)
    base[..., 0] = (11.5 + h * 15.0 + sheen_band) * root_grad
    base[..., 1] = (10.5 + h * 13.5 + sheen_band * 0.90) * root_grad
    base[..., 2] = (11.0 + h * 13.5 + sheen_band * 0.84) * root_grad
    base_img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), mode="RGB")

    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx, ny, nz = -dx * 2.6, -dy * 0.4, np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_arr = np.stack([(nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (nz * inv * 0.5 + 0.5) * 255], axis=-1)
    nrm_img = Image.fromarray(np.clip(n_arr, 0, 255).astype(np.uint8), mode="RGB")
    return base_img, nrm_img
