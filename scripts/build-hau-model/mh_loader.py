"""MakeHuman HM08 CC0 mesh loader, morph target applier, 53-bone skeletal poser & Catmull-Clark subdivider."""
from __future__ import annotations

import gzip
import json
from pathlib import Path
import numpy as np

from glb_writer import compute_smooth_normals


def _rot_matrix(axis: str, deg: float) -> np.ndarray:
    rad = np.deg2rad(deg)
    c, s = np.cos(rad), np.sin(rad)
    if axis == "x":
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)
    if axis == "y":
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)


def _euler_xyz(rx: float, ry: float, rz: float) -> np.ndarray:
    return _rot_matrix("z", rz) @ _rot_matrix("y", ry) @ _rot_matrix("x", rx)


class MakeHumanRiggedMesh:
    """Loads HM08 base.obj, applies CC0 morph targets, poses skeleton, and extracts clean submeshes."""

    def __init__(self, mpfb_data_dir: Path) -> None:
        self.data_dir = mpfb_data_dir
        self.verts_raw: np.ndarray
        self.uvs_raw: np.ndarray
        self.groups_faces: dict[str, list[list[tuple[int, int]]]] = {}
        self.vertex_groups: dict[str, list[int]] = {}
        self._load_obj()
        self.verts = self.verts_raw.copy()

    def _load_obj(self) -> None:
        verts = []
        uvs = []
        cur_g = "default"
        for line in (self.data_dir / "3dobjs/base.obj").read_text(encoding="utf-8").splitlines():
            if line.startswith("v "):
                parts = line.split()
                verts.append([float(parts[1]), float(parts[2]), float(parts[3])])
            elif line.startswith("vt "):
                parts = line.split()
                uvs.append([float(parts[1]), 1.0 - float(parts[2])])  # flip V for glTF top-left origin
            elif line.startswith("g "):
                cur_g = line.split()[1]
            elif line.startswith("f "):
                face = []
                for tok in line.split()[1:]:
                    segs = tok.split("/")
                    vi = int(segs[0]) - 1
                    ti = int(segs[1]) - 1 if len(segs) > 1 and segs[1] else 0
                    face.append((vi, ti))
                self.groups_faces.setdefault(cur_g, []).append(face)
        self.verts_raw = np.array(verts, dtype=np.float64)
        self.uvs_raw = np.array(uvs, dtype=np.float64)
        vg_json = json.loads((self.data_dir / "mesh_metadata/basemesh_vertex_groups.json").read_text(encoding="utf-8"))
        # Convert range pairs [[a, b], ...] into flat vertex index lists
        for name, ranges in vg_json.items():
            idxs = []
            for item in ranges:
                if isinstance(item, list) and len(item) == 2:
                    idxs.extend(range(int(item[0]), int(item[1]) + 1))
                elif isinstance(item, int):
                    idxs.append(item)
            self.vertex_groups[name] = idxs

    def apply_target(self, rel_path: str, weight: float = 1.0) -> None:
        """Apply a MakeHuman .target or .target.gz morph offset to self.verts."""
        if abs(weight) < 1e-6:
            return
        full_path = self.data_dir / "targets" / rel_path
        if not full_path.exists():
            print(f"[warn] missing target: {rel_path}")
            return
        opener = gzip.open if full_path.suffix == ".gz" else open
        with opener(full_path, "rt", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                parts = line.split()
                if len(parts) >= 4:
                    idx = int(parts[0])
                    self.verts[idx, 0] += float(parts[1]) * weight
                    self.verts[idx, 1] += float(parts[2]) * weight
                    self.verts[idx, 2] += float(parts[3]) * weight

    def group_center(self, group_name: str) -> np.ndarray:
        """Mean 3D position of all vertices referenced by a face group (e.g. 'joint-l-eye')."""
        faces = self.groups_faces.get(group_name, [])
        if faces:
            idxs = sorted({vi for f in faces for vi, _ in f})
            return self.verts[idxs].mean(axis=0)
        idxs = self.vertex_groups.get(group_name, [])
        if idxs:
            return self.verts[idxs].mean(axis=0)
        return np.zeros(3, dtype=np.float64)

    def pose_skeleton(self, bone_rotations_deg: dict[str, tuple[float, float, float]]) -> None:
        """Pose self.verts in-place using MakeHuman's 53-bone game_engine rig + artist-painted weights."""
        rig = json.loads((self.data_dir / "rigs/standard/rig.game_engine.json").read_text(encoding="utf-8"))
        weights_raw = json.loads((self.data_dir / "rigs/standard/weights.game_engine.json").read_text(encoding="utf-8"))["weights"]

        # Compute each bone's actual rest head position directly from the morphed mesh!
        bone_head: dict[str, np.ndarray] = {}
        for bname, binfo in rig.items():
            h = binfo["head"]
            strat = h.get("strategy", "")
            if strat == "CUBE" and h.get("cube_name") in self.groups_faces:
                bone_head[bname] = self.group_center(h["cube_name"])
            elif strat == "MEAN" and h.get("vertex_indices"):
                bone_head[bname] = self.verts[h["vertex_indices"]].mean(axis=0)
            elif strat == "VERTEX" and "vertex_index" in h:
                bone_head[bname] = self.verts[int(h["vertex_index"])].copy()
            else:
                # Fallback: Blender Z-up -> MakeHuman Y-up (x, z, -y) * 10
                dp = h.get("default_position", [0.0, 0.0, 0.0])
                bone_head[bname] = np.array([dp[0] * 10.0, dp[2] * 10.0, -dp[1] * 10.0], dtype=np.float64)

        # Topological order (parent before child)
        ordered: list[str] = []
        visited: set[str] = set()

        def visit(b: str) -> None:
            if b in visited or b not in rig:
                return
            p = rig[b].get("parent", "")
            if p and p in rig:
                visit(p)
            visited.add(b)
            ordered.append(b)

        for b in rig:
            visit(b)

        # Compute world 4x4 delta transform M_b for each bone in rest-to-posed space:
        # P_world = M_parent @ T(head) @ R_local @ T(-head)
        world_mat: dict[str, np.ndarray] = {}
        for b in ordered:
            p = rig[b].get("parent", "")
            mp = world_mat[p] if p and p in world_mat else np.eye(4, dtype=np.float64)
            rx, ry, rz = bone_rotations_deg.get(b, (0.0, 0.0, 0.0))
            if rx == 0.0 and ry == 0.0 and rz == 0.0:
                world_mat[b] = mp
            else:
                hp = bone_head[b]
                t_to = np.eye(4, dtype=np.float64)
                t_to[:3, 3] = hp
                t_back = np.eye(4, dtype=np.float64)
                t_back[:3, 3] = -hp
                r_mat = np.eye(4, dtype=np.float64)
                r_mat[:3, :3] = _euler_xyz(rx, ry, rz)
                world_mat[b] = mp @ t_to @ r_mat @ t_back

        # Linear Blend Skinning across all 19,158 vertices!
        n_v = len(self.verts)
        accum = np.zeros((n_v, 3), dtype=np.float64)
        w_sum = np.zeros(n_v, dtype=np.float64)
        v_hom = np.hstack([self.verts, np.ones((n_v, 1), dtype=np.float64)])

        for b, pairs in weights_raw.items():
            if not pairs or b not in world_mat:
                continue
            mat = world_mat[b]
            idxs = np.array([int(p[0]) for p in pairs], dtype=np.int64)
            ws = np.array([float(p[1]) for p in pairs], dtype=np.float64)
            transformed = (v_hom[idxs] @ mat.T)[:, :3]
            accum[idxs] += transformed * ws[:, None]
            w_sum[idxs] += ws

        has_w = w_sum > 1e-6
        new_verts = self.verts.copy()
        new_verts[has_w] = accum[has_w] / w_sum[has_w, None]
        self.verts = new_verts

    def normalize_to_meters(self, target_height_m: float = 1.720) -> dict[str, np.ndarray]:
        """Scale decimeter mesh cleanly to exact target_height_m with feet soles grounded at Y=0 and centered X."""
        body_vids = sorted({vi for f in self.groups_faces["body"] for vi, _ in f})
        bv = self.verts[body_vids]
        y_min = float(bv[:, 1].min())
        y_max = float(bv[:, 1].max())
        scale = target_height_m / (y_max - y_min)
        # Center strictly on anatomical spine/head midline (NOT asymmetric posed arms!)
        head_c_raw = self.group_center("joint-head")
        x_center = float(head_c_raw[0])

        self.verts[:, 0] = (self.verts[:, 0] - x_center) * scale
        self.verts[:, 1] = (self.verts[:, 1] - y_min) * scale
        self.verts[:, 2] = self.verts[:, 2] * scale

        # Compute useful anatomical reference centers in meters
        l_eye = self.group_center("helper-l-eye")
        r_eye = self.group_center("helper-r-eye")
        head_c = self.group_center("joint-head")
        neck_c = self.group_center("joint-neck")
        # Shift Z so head center axis sits near Z=0 for comfortable OrbitControls framing!
        z_shift = float(head_c[2])
        self.verts[:, 2] -= z_shift
        l_eye[2] -= z_shift
        r_eye[2] -= z_shift
        head_c[2] -= z_shift
        neck_c[2] -= z_shift

        return {
            "l_eye": l_eye,
            "r_eye": r_eye,
            "head": head_c,
            "neck": neck_c,
            "scale": np.array([scale]),
        }

    def extract_quad_mesh(
        self,
        group_name: str,
        face_filter=None,
    ) -> tuple[np.ndarray, np.ndarray, list[list[int]]]:
        """Extract compact (verts, uvs, quad_faces) for a group with UV-seam-aware vertex splitting."""
        raw_faces = self.groups_faces[group_name]
        # Keep topology indexed by unique (vi, ti) pairs? For Catmull-Clark, we want geometric welding
        # so positions don't crack along UV seams! Return (geom_verts, uv_per_corner, quad_faces_by_vi).
        used_vis = sorted({vi for f in raw_faces for vi, _ in f})
        vi_map = {old: new for new, old in enumerate(used_vis)}
        verts = self.verts[used_vis].copy()

        quads_vi: list[list[int]] = []
        quads_uv: list[list[np.ndarray]] = []
        for f in raw_faces:
            if face_filter is not None:
                pts = self.verts[[vi for vi, _ in f]]
                if not face_filter(pts):
                    continue
            quads_vi.append([vi_map[vi] for vi, _ in f])
            quads_uv.append([self.uvs_raw[ti] for _, ti in f])
        return verts, np.array(quads_uv, dtype=object), quads_vi


def catmull_clark_subdivide(
    verts: np.ndarray,
    faces: list[list[int]],
    face_uvs: list[list[np.ndarray]],
) -> tuple[np.ndarray, list[list[int]], list[list[np.ndarray]]]:
    """One level of exact Catmull-Clark quad/ngon subdivision preserving UV seams cleanly!"""
    n_v = len(verts)
    n_f = len(faces)

    # 1. Face points (average of face vertices)
    face_pts = np.zeros((n_f, 3), dtype=np.float64)
    face_uv_center = []
    for fi, (f, fuv) in enumerate(zip(faces, face_uvs)):
        face_pts[fi] = verts[f].mean(axis=0)
        face_uv_center.append(np.mean(fuv, axis=0))

    # 2. Edge adjacency
    edge_faces: dict[tuple[int, int], list[int]] = {}
    vert_faces: list[list[int]] = [[] for _ in range(n_v)]
    vert_edges: list[set[tuple[int, int]]] = [set() for _ in range(n_v)]

    for fi, f in enumerate(faces):
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            e = (a, b) if a < b else (b, a)
            edge_faces.setdefault(e, []).append(fi)
            vert_faces[a].append(fi)
            vert_edges[a].add(e)
            vert_edges[b].add(e)

    # 3. Edge points
    edge_list = list(edge_faces.keys())
    edge_to_idx: dict[tuple[int, int], int] = {}
    edge_pts = np.zeros((len(edge_list), 3), dtype=np.float64)
    for ei, e in enumerate(edge_list):
        edge_to_idx[e] = n_v + n_f + ei
        a, b = e
        adj_f = edge_faces[e]
        if len(adj_f) == 2:
            edge_pts[ei] = 0.25 * (verts[a] + verts[b] + face_pts[adj_f[0]] + face_pts[adj_f[1]])
        else:
            edge_pts[ei] = 0.5 * (verts[a] + verts[b])

    # 4. Updated original vertices (Catmull-Clark rule with boundary crease preservation!)
    new_orig = verts.copy()
    for vi in range(n_v):
        adj_edges = list(vert_edges[vi])
        if not adj_edges:
            continue
        boundary_edges = [e for e in adj_edges if len(edge_faces[e]) == 1]
        if len(boundary_edges) == 2:
            # Smooth boundary curve rule
            other = [e[1] if e[0] == vi else e[0] for e in boundary_edges]
            new_orig[vi] = 0.75 * verts[vi] + 0.125 * (verts[other[0]] + verts[other[1]])
        elif len(boundary_edges) > 2:
            new_orig[vi] = verts[vi]
        else:
            adj_f = vert_faces[vi]
            n = len(adj_f)
            if n < 3:
                continue
            F = face_pts[adj_f].mean(axis=0)
            mids = np.array([0.5 * (verts[e[0]] + verts[e[1]]) for e in adj_edges])
            R = mids.mean(axis=0)
            new_orig[vi] = (F + 2.0 * R + (n - 3.0) * verts[vi]) / n

    all_verts = np.vstack([new_orig, face_pts, edge_pts])

    # 5. Build subdivided quad faces & exact per-corner subdivided UVs (zero UV seam stretch!)
    new_faces: list[list[int]] = []
    new_uvs: list[list[np.ndarray]] = []
    for fi, (f, fuv) in enumerate(zip(faces, face_uvs)):
        k = len(f)
        fp_idx = n_v + fi
        uv_c = face_uv_center[fi]
        for i in range(k):
            v_cur = f[i]
            v_next = f[(i + 1) % k]
            v_prev = f[(i - 1) % k]
            e_next = (v_cur, v_next) if v_cur < v_next else (v_next, v_cur)
            e_prev = (v_cur, v_prev) if v_cur < v_prev else (v_prev, v_cur)

            uv_cur = np.asarray(fuv[i], dtype=np.float64)
            uv_next = 0.5 * (uv_cur + np.asarray(fuv[(i + 1) % k], dtype=np.float64))
            uv_prev = 0.5 * (uv_cur + np.asarray(fuv[(i - 1) % k], dtype=np.float64))

            new_faces.append([v_cur, edge_to_idx[e_next], fp_idx, edge_to_idx[e_prev]])
            new_uvs.append([uv_cur, uv_next, uv_c, uv_prev])

    return all_verts, new_faces, new_uvs


def quads_to_gl_mesh(
    verts: np.ndarray,
    faces: list[list[int]],
    face_uvs: list[list[np.ndarray]],
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Convert (verts, faces, per-corner UVs) to seam-split smooth-normal GL triangles."""
    # Compute smooth normals on geometrically welded vertices FIRST so UV seams never show shading cracks!
    weld_tris = []
    for f in faces:
        for i in range(1, len(f) - 1):
            weld_tris.append([f[0], f[i], f[i + 1]])
    weld_idx = np.array(weld_tris, dtype=np.uint32).reshape(-1)
    weld_nrms = compute_smooth_normals(verts, weld_idx)

    # Deduplicate (vi, quantized_uv) pairs cleanly
    key_to_idx: dict[tuple[int, int, int], int] = {}
    out_pos: list[np.ndarray] = []
    out_nrm: list[np.ndarray] = []
    out_uv: list[np.ndarray] = []
    out_tris: list[list[int]] = []

    def get_v(vi: int, uv: np.ndarray) -> int:
        key = (vi, int(round(float(uv[0]) * 100000)), int(round(float(uv[1]) * 100000)))
        idx = key_to_idx.get(key)
        if idx is None:
            idx = len(out_pos)
            key_to_idx[key] = idx
            out_pos.append(verts[vi])
            out_nrm.append(weld_nrms[vi])
            out_uv.append(uv)
        return idx

    for f, fuv in zip(faces, face_uvs):
        c_idxs = [get_v(vi, np.asarray(uv, dtype=np.float64)) for vi, uv in zip(f, fuv)]
        for i in range(1, len(c_idxs) - 1):
            out_tris.append([c_idxs[0], c_idxs[i], c_idxs[i + 1]])

    return (
        np.array(out_pos, dtype=np.float32),
        np.array(out_nrm, dtype=np.float32),
        np.array(out_uv, dtype=np.float32),
        np.array(out_tris, dtype=np.uint32).reshape(-1),
    )
