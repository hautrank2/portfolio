"""Build Hậu Trần's stylized Pixar 3D character avatar (5.4-head proportions, 3 outfits) into public/models/hau-avatar-v1.glb.

Style inspired by Hậu's Pixar/Disney 3D avatar reference + Hậu's real photos in this repo:
  - Charming 5.4-head Pixar proportions built on MakeHuman HM08 CC0 sculpted topology (Catmull-Clark subdivided!)
  - Velvety hand-painted warm subsurface skin (rosy cheek/nose/ear blush, clean smile, soft AO — zero uncanny photo paste!)
  - Large expressive glossy dark-brown Pixar 3D eyeballs with warm lower iris caustic glow & dual catchlights
  - Sculpted 3D thick male eyebrows & crisp dark upper lash liner
  - Silky sculpted solid Pixar hair recreating Hậu's exact 7/3 Korean side-swept textured bangs + signature thin gold wire glasses
  - 3 Crisp Tailored Outfits:
      1. Smart Blazer (charcoal-navy tailored blazer + white tee + slim ankle trousers + crisp white sneakers)
      2. Studio (matte black crewneck long-sleeve + slim dark trousers + crisp white sneakers)
      3. Đà Lạt (ochre ribbed knit beanie + brown suede moto jacket + white tee + crossbody bag + wide denim + white sneakers)

Usage:
  python scripts/build-hau-model/build.py
  python scripts/build-hau-model/build.py --qa <output_dir>
"""
from __future__ import annotations

import argparse
from pathlib import Path
import time
import numpy as np
from PIL import Image, ImageDraw

from glb_writer import GlbBuilder, MaterialSpec, MeshData, NodeSpec
from mh_loader import MakeHumanRiggedMesh, catmull_clark_subdivide, quads_to_gl_mesh
from pixar_body import (
    build_pixar_dalat_jacket,
    build_pixar_inner_tee,
    build_pixar_smart_blazer,
    build_pixar_studio_sweater,
    build_pixar_trousers,
    build_pixar_white_sneakers,
    load_bone_vertex_sets,
)
from pixar_head import (
    apply_pixar_proportions,
    build_pixar_beanie,
    build_pixar_brows_and_lash_rim,
    build_pixar_eyeballs,
    build_pixar_glasses,
    build_pixar_sculpted_hair,
)
from pixar_skin import (
    bake_pixar_skin_textures,
    make_pixar_eye_texture,
    make_pixar_hair_textures,
)
from preview_render import render_turntable_view
from textures import make_fabric_textures

REPO_ROOT = Path(__file__).resolve().parents[2]
MPFB_DATA = REPO_ROOT / ".cache/local-3d/mpfb2/src/mpfb/data"
DEFAULT_OUT = REPO_ROOT / "public/models/hau-avatar-v1.glb"


def _shift_mesh(geom: tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray], dy: float) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    pos = geom[0].copy()
    pos[:, 1] += dy
    return pos, geom[1], geom[2], geom[3]


def _measure_pixar_landmarks(mh: MakeHumanRiggedMesh) -> dict[str, float]:
    bv = mh.verts[sorted({vi for f in mh.groups_faces["body"] for vi, _ in f})]
    l_eye = mh.group_center("helper-l-eye")
    r_eye = mh.group_center("helper-r-eye")
    y_eye = float(0.5 * (l_eye[1] + r_eye[1]))
    ipd_half = float(0.5 * (l_eye[0] - r_eye[0]))
    eye_z = float(0.5 * (l_eye[2] + r_eye[2]))

    head_v = bv[bv[:, 1] > y_eye - 0.18]
    nose_band = head_v[(np.abs(head_v[:, 0]) < 0.010) & (head_v[:, 1] > y_eye - 0.085) & (head_v[:, 1] < y_eye - 0.015)]
    ntip = nose_band[np.argmax(nose_band[:, 2])]

    chin_band = head_v[(np.abs(head_v[:, 0]) < 0.018) & (head_v[:, 2] > 0.04) & (head_v[:, 1] < y_eye - 0.10)]
    chin_bot = chin_band[np.argmin(chin_band[:, 1])]

    ear_pts = head_v[(head_v[:, 0] > 0.088) & (head_v[:, 1] > y_eye - 0.070) & (head_v[:, 1] < y_eye + 0.035)]
    ear_x = float(np.percentile(ear_pts[:, 0], 70)) if len(ear_pts) else 0.112
    ear_y = float(ear_pts[:, 1].mean()) if len(ear_pts) else y_eye - 0.022
    ear_z = float(ear_pts[:, 2].mean()) if len(ear_pts) else -0.012

    neck_c = mh.group_center("joint-neck")
    pelvis_c = mh.group_center("joint-pelvis")
    hand_l = mh.group_center("joint-l-hand")
    hand_r = mh.group_center("joint-r-hand")

    mouth_c = mh.group_center("joint-mouth")
    y_mouth_meas = float(mouth_c[1]) if float(mouth_c[1]) > 0.5 else (y_eye - 0.082)

    return {
        "y_eye": y_eye,
        "ipd_half": ipd_half,
        "eye_z": eye_z,
        "y_nose_tip": float(ntip[1]),
        "nose_z": float(ntip[2]),
        "y_mouth": y_mouth_meas,
        "y_chin_bot": float(chin_bot[1]),
        "ear_x": ear_x,
        "ear_y": ear_y,
        "ear_z": ear_z,
        "y_neck": float(neck_c[1]) - 0.035,
        "y_waist": float(pelvis_c[1]) + 0.085,
        "y_wrist": float(min(hand_l[1], hand_r[1])) + 0.035,
    }


def build_avatar(out_path: Path, qa_dir: Path | None = None) -> None:
    t0 = time.monotonic()
    print("1/6 Building Pixar-proportioned MakeHuman Asian male base & charismatic pose...")
    mh = MakeHumanRiggedMesh(MPFB_DATA)

    # Pixar-stylized Hậu Trần morph stack (friendly soft cheeks, big expressive eyes, warm closed smile, slim tailored body!)
    targets = [
        ("macrodetails/universal-male-young-averagemuscle-averageweight.target.gz", 1.0),
        ("macrodetails/asian-male-young.target.gz", 1.0),
        ("macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions.target.gz", 0.45),
        # Slim sleek tailored body proportions (matching reference silhouette!)
        ("neck/neck-scale-horiz-decr.target.gz", 0.42),
        ("neck/neck-scale-depth-decr.target.gz", 0.36),
        ("torso/measure-waist-circ-decr.target.gz", 0.32),
        ("torso/measure-hips-circ-decr.target.gz", 0.24),
        ("legs/l-upperleg-fat-decr.target.gz", 0.38),
        ("legs/r-upperleg-fat-decr.target.gz", 0.38),
        ("arms/l-upperarm-fat-decr.target.gz", 0.35),
        ("arms/r-upperarm-fat-decr.target.gz", 0.35),
        # Hậu's balanced youthful soft-U / gentle square masculine jawline (NO brick jaw, appealing Pixar contour!)
        ("head/head-square.target.gz", 0.34),
        ("head/head-scale-horiz-incr.target.gz", 0.06),
        ("chin/chin-bones-incr.target.gz", 0.16),
        ("chin/chin-width-incr.target.gz", 0.20),
        ("chin/chin-height-decr.target.gz", 0.14),
        ("chin/chin-prominent-decr.target.gz", 0.10),
        ("cheek/l-cheek-volume-incr.target.gz", 0.26),
        ("cheek/r-cheek-volume-incr.target.gz", 0.26),
        ("cheek/l-cheek-bones-incr.target.gz", 0.24),
        ("cheek/r-cheek-bones-incr.target.gz", 0.24),
        ("cheek/l-cheek-inner-incr.target.gz", 0.12),
        ("cheek/r-cheek-inner-incr.target.gz", 0.12),
        # Compact clean Asian nose with soft rounded tip & nostrils (avt.jpg + img-2452.webp!)
        ("nose/nose-hump-decr.target.gz", 0.52),
        ("nose/nose-scale-vert-decr.target.gz", 0.20),
        ("nose/nose-scale-depth-decr.target.gz", 0.12),
        ("nose/nose-point-width-incr.target.gz", 0.30),
        ("nose/nose-nostrils-width-incr.target.gz", 0.28),
        ("nose/nose-flaring-incr.target.gz", 0.12),
        ("nose/nose-point-up.target.gz", 0.20),
        # Bright, warm, alert & friendly Pixar almond eyes (clearly visible sclera, ZERO sleepy squint or bug-eye!)
        ("eyes/l-eye-scale-incr.target.gz", 0.62),
        ("eyes/r-eye-scale-incr.target.gz", 0.62),
        ("eyes/l-eye-height1-incr.target.gz", 0.28),
        ("eyes/r-eye-height1-incr.target.gz", 0.28),
        ("eyes/l-eye-height2-incr.target.gz", 0.42),
        ("eyes/r-eye-height2-incr.target.gz", 0.42),
        ("eyes/l-eye-height3-incr.target.gz", 0.30),
        ("eyes/r-eye-height3-incr.target.gz", 0.30),
        ("eyes/l-eye-corner2-up.target.gz", 0.14),
        ("eyes/r-eye-corner2-up.target.gz", 0.14),
        ("eyes/l-eye-bag-incr.target.gz", 0.22),
        ("eyes/r-eye-bag-incr.target.gz", 0.22),
        # Genuine warm, sleek, relaxed Pixar closed smile (clean slender lips, gentle warm corner lift!)
        ("mouth/mouth-scale-horiz-incr.target.gz", 0.28),
        ("mouth/mouth-scale-depth-decr.target.gz", 0.18),
        ("mouth/mouth-upperlip-height-decr.target.gz", 0.18),
        ("mouth/mouth-lowerlip-height-decr.target.gz", 0.14),
        ("mouth/mouth-lowerlip-volume-incr.target.gz", 0.08),
        ("mouth/mouth-upperlip-volume-decr.target.gz", 0.08),
        ("mouth/mouth-cupidsbow-incr.target.gz", 0.22),
        ("mouth/mouth-angles-up.target.gz", 0.42),
        ("expression/units/asian/mouth-corner-puller.target.gz", 0.34),
        ("expression/units/asian/mouth-retraction.target.gz", 0.10),
    ]
    for rel, w in targets:
        mh.apply_target(rel, w)

    # Confident relaxed charismatic Pixar pose matching media_1798294478129_57263c14.jpg!
    pose = {
        "clavicle_l": (0.0, 0.0, -4.0),
        "clavicle_r": (0.0, 0.0, 4.0),
        # Character's left arm (+X, viewer's right): elbow gently out & left hand poised smoothly by left hip pocket!
        "upperarm_l": (6.0, 0.0, -24.0),
        "lowerarm_l": (-4.0, 0.0, -14.0),
        "hand_l": (0.0, -22.0, -6.0),
        # Character's right arm (-X, viewer's left): hangs naturally straight down beside right thigh (palm softly inward)!
        "upperarm_r": (2.0, 0.0, 32.0),
        "lowerarm_r": (-3.0, 0.0, -2.0),
        "hand_r": (0.0, 22.0, 2.0),
        # Sleek narrow confident Pixar stance (heels closer together than MakeHuman's wide A-pose, feet flat!)
        "thigh_l": (0.0, 0.0, -4.2),
        "thigh_r": (0.0, 0.0, 4.2),
        "foot_l": (0.0, 0.0, 4.2),
        "foot_r": (0.0, 0.0, -4.2),
        # Naturally curled relaxed Pixar fingers!
        "index_01_l": (0, 0, -14), "index_02_l": (0, 0, -18), "index_03_l": (0, 0, -10),
        "middle_01_l": (0, 0, -17), "middle_02_l": (0, 0, -22), "middle_03_l": (0, 0, -12),
        "ring_01_l": (0, 0, -20), "ring_02_l": (0, 0, -25), "ring_03_l": (0, 0, -14),
        "pinky_01_l": (0, 0, -22), "pinky_02_l": (0, 0, -27), "pinky_03_l": (0, 0, -16),
        "index_01_r": (0, 0, 14), "index_02_r": (0, 0, 18), "index_03_r": (0, 0, 10),
        "middle_01_r": (0, 0, 17), "middle_02_r": (0, 0, 22), "middle_03_r": (0, 0, 12),
        "ring_01_r": (0, 0, 20), "ring_02_r": (0, 0, 25), "ring_03_r": (0, 0, 14),
        "pinky_01_r": (0, 0, 22), "pinky_02_r": (0, 0, 27), "pinky_03_r": (0, 0, 16),
    }
    mh.pose_skeleton(pose)
    mh.normalize_to_meters(1.700)
    apply_pixar_proportions(mh, head_scale=1.38)
    lm = _measure_pixar_landmarks(mh)
    waist_y = lm["y_waist"]
    head_pivot_y = lm["y_neck"] + 0.020
    print("   Pixar landmarks:", {k: round(v, 4) for k, v in lm.items()})

    print("2/6 Subdividing Pixar Head+Neck & Hands (Catmull-Clark)...")
    vh, uvh, fh = mh.extract_quad_mesh("body", face_filter=lambda pts: pts[:, 1].mean() > lm["y_neck"] - 0.06)
    vh2, fh2, uvh2 = catmull_clark_subdivide(vh, fh, list(uvh))
    head_mesh_w = quads_to_gl_mesh(vh2, fh2, uvh2)

    # Exposed hands + 3cm tucked wrist overlap inside cuffs (exact bone weights!) + ankles above sneakers
    bsets = load_bone_vertex_sets(mh)
    hand_vids = bsets["hand"]
    arm_vids = bsets["arm"]
    p_hl = mh.group_center("joint-l-hand")
    p_hr = mh.group_center("joint-r-hand")
    raw_body = mh.groups_faces["body"]
    used_body = sorted({vi for f in raw_body for vi, _ in f})
    vi_map_b = {old: new for new, old in enumerate(used_body)}
    vhand = mh.verts[used_body].copy()
    fhand: list[list[int]] = []
    uvhand: list[list[np.ndarray]] = []
    for f in raw_body:
        vids = [vi for vi, _ in f]
        pts = mh.verts[vids]
        center = pts.mean(axis=0)
        is_hand = any(vi in hand_vids for vi in vids)
        is_wrist_tuck = any(vi in arm_vids for vi in vids) and (
            float(np.linalg.norm(center - p_hl)) < 0.085 or float(np.linalg.norm(center - p_hr)) < 0.085
        )
        is_ankle = 0.055 < float(center[1]) < 0.115
        if is_hand or is_wrist_tuck or is_ankle:
            fhand.append([vi_map_b[vi] for vi in vids])
            uvhand.append([mh.uvs_raw[ti] for _, ti in f])
    vhand2, fhand2, uvhand2 = catmull_clark_subdivide(vhand, fhand, uvhand)
    hands_mesh_w = quads_to_gl_mesh(vhand2, fhand2, uvhand2)

    print("3/6 Painting velvety Pixar subsurface skin, glossy Pixar eyes & silky hair maps...")
    skin_base_img, skin_nrm_hi, skin_mr_hi = bake_pixar_skin_textures(
        MPFB_DATA, head_mesh_w[0], head_mesh_w[1], head_mesh_w[2], head_mesh_w[3], lm, tex_size=2048, debug_dir=qa_dir
    )
    skin_nrm_img = skin_nrm_hi.resize((1024, 1024), Image.Resampling.LANCZOS)
    skin_mr_img = skin_mr_hi.resize((1024, 1024), Image.Resampling.LANCZOS)

    eye_base_img = make_pixar_eye_texture(1024)
    hair_base_img, hair_nrm_img = make_pixar_hair_textures(512)

    # Rich deep luxury tailored palette matching media_1798294478129_57263c14.jpg & Hậu's outfits!
    blazer_img, blazer_nrm = make_fabric_textures((26, 30, 39), kind="cotton", size=256, seed=15)
    smart_pants_img, smart_pants_nrm = make_fabric_textures((24, 28, 37), kind="denim", size=256, seed=18)
    studio_top_img, studio_top_nrm = make_fabric_textures((18, 19, 23), kind="cotton", size=256, seed=31)
    beanie_img, beanie_nrm = make_fabric_textures((204, 126, 44), kind="rib_knit", size=256, seed=21)
    dalat_jacket_img, dalat_jacket_nrm = make_fabric_textures((124, 86, 56), kind="suede", size=256, seed=51)
    white_tee_img, white_tee_nrm = make_fabric_textures((245, 243, 239), kind="cotton", size=128, seed=61)
    dalat_pants_img, dalat_pants_nrm = make_fabric_textures((25, 31, 43), kind="denim", size=256, seed=71)
    bag_img, bag_nrm = make_fabric_textures((22, 24, 29), kind="cotton", size=128, seed=81)

    print("4/6 Sculpting Pixar eyes, 3D brows/lashes, silky 7/3 hair, beanie & gold wire glasses...")
    eyeballs_w = build_pixar_eyeballs(mh)
    brows_lashes_w = build_pixar_brows_and_lash_rim(mh, lm)
    hair_studio_w = build_pixar_sculpted_hair(mh, lm)
    beanie_w, underhair_w = build_pixar_beanie(mh, lm)
    g_frame_w, g_lenses_w, g_tips_w = build_pixar_glasses(lm)

    print("5/6 Tailoring Smart Blazer, Studio Crewneck, Đà Lạt Jacket+Bag, Trousers & Crisp White Sneakers...")
    inner_tee_w = build_pixar_inner_tee(mh, lm["y_neck"], waist_y)
    blazer_w, blazer_btn_w = build_pixar_smart_blazer(mh, lm["y_neck"], waist_y, lm["y_wrist"])
    studio_top_w = build_pixar_studio_sweater(mh, lm["y_neck"], waist_y, lm["y_wrist"])
    dalat_jacket_w, dalat_bag_w, dalat_hw_w = build_pixar_dalat_jacket(mh, lm["y_neck"], waist_y, lm["y_wrist"])
    slim_pants_w = build_pixar_trousers(mh, waist_y, wide_leg=False)
    dalat_pants_w = build_pixar_trousers(mh, waist_y, wide_leg=True)
    sn_upper_w, sn_sole_w, sn_tan_w = build_pixar_white_sneakers(mh)

    print("6/6 Assembling hierarchical Pixar glTF 2.0 binary (.glb)...")
    glb = GlbBuilder()

    m_skin = glb.add_material(MaterialSpec(
        name="Head_Skin_PBR",
        base_color_image=skin_base_img,
        normal_image=skin_nrm_img,
        normal_scale=0.22,
        metallic_roughness_image=skin_mr_img,
        metallic_factor=0.0,
        roughness_factor=1.0,
        image_format="JPEG",
        jpeg_quality=94,
    ))
    m_eyes = glb.add_material(MaterialSpec(
        name="Eyes_Pixar_PBR",
        base_color_image=eye_base_img,
        metallic_factor=0.0,
        roughness_factor=0.04,
        image_format="JPEG",
        jpeg_quality=95,
    ))
    m_brows = glb.add_material(MaterialSpec(
        name="Brows_Lashes_Dark",
        base_color_factor=(0.072, 0.060, 0.054, 1.0),
        metallic_factor=0.0,
        roughness_factor=0.68,
    ))
    m_hair = glb.add_material(MaterialSpec(
        name="Hair_Pixar_Silky",
        base_color_image=hair_base_img,
        normal_image=hair_nrm_img,
        normal_scale=0.42,
        metallic_factor=0.04,
        roughness_factor=0.40,
        image_format="JPEG",
        jpeg_quality=92,
    ))
    m_beanie = glb.add_material(MaterialSpec(
        name="Beanie_Ochre_Knit",
        base_color_image=beanie_img,
        normal_image=beanie_nrm,
        normal_scale=0.85,
        metallic_factor=0.0,
        roughness_factor=0.86,
        image_format="JPEG",
        jpeg_quality=90,
    ))
    m_glasses_metal = glb.add_material(MaterialSpec(
        name="Glasses_ChampagneGold",
        base_color_factor=(0.64, 0.56, 0.38, 1.0),
        metallic_factor=0.90,
        roughness_factor=0.22,
    ))
    m_glasses_tips = glb.add_material(MaterialSpec(
        name="Glasses_TempleTips",
        base_color_factor=(0.24, 0.26, 0.22, 1.0),
        metallic_factor=0.05,
        roughness_factor=0.40,
    ))
    m_glasses_lens = glb.add_material(MaterialSpec(
        name="Glasses_ClearLens",
        base_color_factor=(0.90, 0.96, 1.0, 0.11),
        metallic_factor=0.05,
        roughness_factor=0.04,
        alpha_mode="BLEND",
        double_sided=True,
    ))
    m_blazer = glb.add_material(MaterialSpec(
        name="Smart_CharcoalBlazer",
        base_color_image=blazer_img,
        normal_image=blazer_nrm,
        normal_scale=0.45,
        metallic_factor=0.0,
        roughness_factor=0.78,
        image_format="JPEG",
        jpeg_quality=90,
    ))
    m_slim_pants = glb.add_material(MaterialSpec(
        name="Smart_SlimTrousers",
        base_color_image=smart_pants_img,
        normal_image=smart_pants_nrm,
        normal_scale=0.42,
        metallic_factor=0.0,
        roughness_factor=0.80,
        image_format="JPEG",
        jpeg_quality=90,
    ))
    m_studio_top = glb.add_material(MaterialSpec(
        name="Studio_BlackSweater",
        base_color_image=studio_top_img,
        normal_image=studio_top_nrm,
        normal_scale=0.52,
        metallic_factor=0.0,
        roughness_factor=0.84,
        image_format="JPEG",
        jpeg_quality=88,
    ))
    m_white_tee = glb.add_material(MaterialSpec(
        name="Inner_CrispWhiteTee",
        base_color_image=white_tee_img,
        normal_image=white_tee_nrm,
        normal_scale=0.35,
        metallic_factor=0.0,
        roughness_factor=0.82,
        image_format="JPEG",
        jpeg_quality=90,
    ))
    m_dalat_jacket = glb.add_material(MaterialSpec(
        name="Dalat_BrownSuedeJacket",
        base_color_image=dalat_jacket_img,
        normal_image=dalat_jacket_nrm,
        normal_scale=0.72,
        metallic_factor=0.0,
        roughness_factor=0.84,
        image_format="JPEG",
        jpeg_quality=90,
    ))
    m_dalat_pants = glb.add_material(MaterialSpec(
        name="Dalat_WideDarkDenim",
        base_color_image=dalat_pants_img,
        normal_image=dalat_pants_nrm,
        normal_scale=0.58,
        metallic_factor=0.0,
        roughness_factor=0.85,
        image_format="JPEG",
        jpeg_quality=88,
    ))
    m_bag = glb.add_material(MaterialSpec(
        name="Dalat_CrossbodyBag",
        base_color_image=bag_img,
        normal_image=bag_nrm,
        normal_scale=0.50,
        metallic_factor=0.06,
        roughness_factor=0.64,
        image_format="JPEG",
        jpeg_quality=88,
    ))
    m_hw_metal = glb.add_material(MaterialSpec(
        name="Hardware_DarkMetal",
        base_color_factor=(0.30, 0.28, 0.26, 1.0),
        metallic_factor=0.80,
        roughness_factor=0.32,
    ))
    m_sn_white = glb.add_material(MaterialSpec(
        name="Sneaker_CrispWhiteLeather",
        base_color_factor=(0.95, 0.95, 0.94, 1.0),
        metallic_factor=0.0,
        roughness_factor=0.48,
    ))
    m_sn_sole = glb.add_material(MaterialSpec(
        name="Sneaker_PureWhiteSole",
        base_color_factor=(0.98, 0.98, 0.97, 1.0),
        metallic_factor=0.0,
        roughness_factor=0.52,
    ))
    m_sn_tan = glb.add_material(MaterialSpec(
        name="Sneaker_WarmTanAccent",
        base_color_factor=(0.82, 0.62, 0.36, 1.0),
        metallic_factor=0.0,
        roughness_factor=0.62,
    ))

    def add_mesh_node(name: str, geom: tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray], mat_idx: int) -> int:
        m_i = glb.add_mesh(MeshData(name=name, positions=geom[0], normals=geom[1], uvs=geom[2], indices=geom[3], material_index=mat_idx))
        return glb.add_node(NodeSpec(name=name, mesh_index=m_i))

    # --- Head Pivot (local space dy = -head_pivot_y) ---
    n_head = add_mesh_node("Head_Neck", _shift_mesh(head_mesh_w, -head_pivot_y), m_skin)
    n_eyes = add_mesh_node("Eyes_3D", _shift_mesh(eyeballs_w, -head_pivot_y), m_eyes)
    n_brows = add_mesh_node("Brows_Lashes", _shift_mesh(brows_lashes_w, -head_pivot_y), m_brows)
    n_hair_studio = add_mesh_node("Hair_Studio", _shift_mesh(hair_studio_w, -head_pivot_y), m_hair)

    n_beanie = add_mesh_node("Beanie_Dalat", _shift_mesh(beanie_w, -head_pivot_y), m_beanie)
    n_under_hair = add_mesh_node("Hair_Dalat_Under", _shift_mesh(underhair_w, -head_pivot_y), m_hair)
    n_head_dalat = glb.add_node(NodeSpec(name="Headwear_Dalat", children=[n_beanie, n_under_hair]))

    n_g_frame = add_mesh_node("Glasses_Frame", _shift_mesh(g_frame_w, -head_pivot_y), m_glasses_metal)
    n_g_tips = add_mesh_node("Glasses_Tips", _shift_mesh(g_tips_w, -head_pivot_y), m_glasses_tips)
    n_g_lenses = add_mesh_node("Glasses_Lenses", _shift_mesh(g_lenses_w, -head_pivot_y), m_glasses_lens)
    n_glasses = glb.add_node(NodeSpec(name="Glasses_Group", children=[n_g_frame, n_g_tips, n_g_lenses]))

    n_head_pivot = glb.add_node(NodeSpec(
        name="Head_Pivot",
        translation=(0.0, head_pivot_y - waist_y, 0.0),
        children=[n_head, n_eyes, n_brows, n_hair_studio, n_head_dalat, n_glasses],
    ))

    # --- UpperBody Pivot (local space dy = -waist_y) ---
    n_inner_tee = add_mesh_node("Shared_InnerWhiteTee", _shift_mesh(inner_tee_w, -waist_y), m_white_tee)
    n_blazer_mesh = add_mesh_node("Smart_Blazer_Shell", _shift_mesh(blazer_w, -waist_y), m_blazer)
    n_blazer_btn = add_mesh_node("Smart_Blazer_Button", _shift_mesh(blazer_btn_w, -waist_y), m_hw_metal)
    n_smart_top = glb.add_node(NodeSpec(name="Outfit_Smart_Top", children=[n_blazer_mesh, n_blazer_btn, n_inner_tee]))

    n_studio_top = add_mesh_node("Outfit_Studio_Top", _shift_mesh(studio_top_w, -waist_y), m_studio_top)

    n_d_jac = add_mesh_node("Dalat_Jacket", _shift_mesh(dalat_jacket_w, -waist_y), m_dalat_jacket)
    n_d_tee = add_mesh_node("Dalat_InnerTee", _shift_mesh(inner_tee_w, -waist_y), m_white_tee)
    n_d_bag = add_mesh_node("Dalat_CrossbodyBag", _shift_mesh(dalat_bag_w, -waist_y), m_bag)
    n_d_hw = add_mesh_node("Dalat_Hardware", _shift_mesh(dalat_hw_w, -waist_y), m_hw_metal)
    n_dalat_top = glb.add_node(NodeSpec(name="Outfit_Dalat_Top", children=[n_d_jac, n_d_tee, n_d_bag, n_d_hw]))

    n_hands = add_mesh_node("Hands_Skin", _shift_mesh(hands_mesh_w, -waist_y), m_skin)

    n_upper_pivot = glb.add_node(NodeSpec(
        name="UpperBody_Pivot",
        translation=(0.0, waist_y, 0.0),
        children=[n_head_pivot, n_smart_top, n_studio_top, n_dalat_top, n_hands],
    ))

    # --- LowerBody (world space grounded at Y=0) ---
    n_slim_pants = add_mesh_node("Outfit_Slim_Pants", slim_pants_w, m_slim_pants)
    n_dalat_pants = add_mesh_node("Outfit_Dalat_Pants", dalat_pants_w, m_dalat_pants)
    n_sn_u = add_mesh_node("Sneakers_Upper", sn_upper_w, m_sn_white)
    n_sn_s = add_mesh_node("Sneakers_Midsole", sn_sole_w, m_sn_sole)
    n_sn_t = add_mesh_node("Sneakers_Accent", sn_tan_w, m_sn_tan)
    n_sneakers = glb.add_node(NodeSpec(name="Sneakers_Group", children=[n_sn_u, n_sn_s, n_sn_t]))

    glb.add_node(NodeSpec(
        name="HauAvatarRoot",
        children=[n_upper_pivot, n_slim_pants, n_dalat_pants, n_sneakers],
    ), is_root=True)

    size_bytes = glb.save(out_path)
    print(f"Saved {out_path} ({size_bytes / (1024 * 1024):.2f} MB) in {time.monotonic() - t0:.2f}s!")

    if qa_dir is not None:
        qa_dir.mkdir(parents=True, exist_ok=True)
        eye_base_img.save(qa_dir / "pixar_eye.png")
        print("Rendering Pixar v3 QA Contact Sheet...")
        skin_tex = np.array(skin_base_img.resize((1024, 1024))).astype(np.float32) / 255.0
        eye_tex = np.array(eye_base_img.resize((512, 512))).astype(np.float32) / 255.0
        hair_tex = np.array(hair_base_img.resize((256, 256))).astype(np.float32) / 255.0
        beanie_tex = np.array(beanie_img).astype(np.float32) / 255.0
        bl_tex = np.array(blazer_img).astype(np.float32) / 255.0
        sp_tex = np.array(smart_pants_img).astype(np.float32) / 255.0
        st_tex = np.array(studio_top_img).astype(np.float32) / 255.0
        dj_tex = np.array(dalat_jacket_img).astype(np.float32) / 255.0
        dp_tex = np.array(dalat_pants_img).astype(np.float32) / 255.0

        def ent(g, **kw):
            return {"positions": g[0], "normals": g[1], "uvs": g[2], "indices": g[3], **kw}

        head_common = [
            ent(head_mesh_w, tex_arr=skin_tex, roughness=0.52),
            ent(eyeballs_w, tex_arr=eye_tex, roughness=0.05),
            ent(brows_lashes_w, color=(0.08, 0.065, 0.06), roughness=0.68),
            ent(g_frame_w, color=(0.86, 0.76, 0.52), metallic=0.92, roughness=0.18),
            ent(g_tips_w, color=(0.24, 0.26, 0.22), roughness=0.40),
            ent(g_lenses_w, color=(0.90, 0.96, 1.0), alpha=0.10, roughness=0.04, double_sided=True),
        ]
        body_common = [
            ent(hands_mesh_w, tex_arr=skin_tex, roughness=0.54),
            ent(sn_upper_w, color=(0.95, 0.95, 0.94), roughness=0.48),
            ent(sn_sole_w, color=(0.98, 0.98, 0.97), roughness=0.52),
            ent(sn_tan_w, color=(0.82, 0.62, 0.36), roughness=0.62),
        ]
        smart_scene = head_common + body_common + [
            ent(hair_studio_w, tex_arr=hair_tex, roughness=0.38),
            ent(inner_tee_w, color=(0.95, 0.94, 0.92), roughness=0.82),
            ent(blazer_w, tex_arr=bl_tex, roughness=0.78),
            ent(blazer_btn_w, color=(0.25, 0.24, 0.24), metallic=0.7, roughness=0.35),
            ent(slim_pants_w, tex_arr=sp_tex, roughness=0.80),
        ]
        studio_scene = head_common + body_common + [
            ent(hair_studio_w, tex_arr=hair_tex, roughness=0.38),
            ent(studio_top_w, tex_arr=st_tex, roughness=0.84),
            ent(slim_pants_w, tex_arr=sp_tex, roughness=0.80),
        ]
        dalat_scene = head_common + body_common + [
            ent(beanie_w, tex_arr=beanie_tex, roughness=0.86),
            ent(underhair_w, tex_arr=hair_tex, roughness=0.42),
            ent(inner_tee_w, color=(0.95, 0.94, 0.92), roughness=0.82),
            ent(dalat_jacket_w, tex_arr=dj_tex, roughness=0.84),
            ent(dalat_bag_w, color=(0.12, 0.13, 0.15), roughness=0.65),
            ent(dalat_hw_w, color=(0.35, 0.32, 0.28), metallic=0.85, roughness=0.30),
            ent(dalat_pants_w, tex_arr=dp_tex, roughness=0.85),
        ]

        ey = lm["y_eye"]
        views = [
            ("Pixar Face Front", smart_scene, (0.0, ey, 0.92), (0.0, ey - 0.015, 0.01), 26.0, False),
            ("Pixar Face 3/4", smart_scene, (0.52, ey + 0.01, 0.78), (0.0, ey - 0.015, 0.01), 26.0, False),
            ("Pixar Face Side", smart_scene, (-0.92, ey, 0.01), (0.0, ey - 0.015, 0.01), 26.0, False),
            ("Pixar Smart Full", smart_scene, (0.28, 0.96, 3.60), (0.0, 0.85, 0.0), 27.0, False),
            ("Pixar Smart 3/4", smart_scene, (1.95, 1.00, 3.05), (0.0, 0.85, 0.0), 27.0, False),
            ("Pixar Studio Full", studio_scene, (0.28, 0.96, 3.60), (0.0, 0.85, 0.0), 27.0, False),
            ("Pixar Dalat Full", dalat_scene, (-1.45, 0.98, 3.30), (0.0, 0.85, 0.0), 27.0, False),
            ("Clay Pixar 3/4", smart_scene, (0.52, ey + 0.01, 0.78), (0.0, ey - 0.015, 0.01), 26.0, True),
        ]
        W, H = 360, 480
        sheet = Image.new("RGB", (W * 4, H * 2), (20, 20, 22))
        draw = ImageDraw.Draw(sheet)
        for i, (lbl, sc, cp, tg, fov, clay) in enumerate(views):
            im = render_turntable_view(sc, cp, tg, fov_deg=fov, width=W, height=H, bg_rgb=(20, 20, 22), clay_mode=clay)
            r, c = divmod(i, 4)
            sheet.paste(im, (c * W, r * H))
            draw.text((c * W + 10, r * H + 10), lbl, fill=(245, 225, 165))
        sheet.save(qa_dir / "pixar_v3_qa.png")
        print(f"Saved {qa_dir / 'pixar_v3_qa.png'} in {time.monotonic() - t0:.2f}s total!")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--qa", type=Path, default=None)
    args = parser.parse_args()
    build_avatar(args.output.resolve(), args.qa.resolve() if args.qa else None)


if __name__ == "__main__":
    main()
