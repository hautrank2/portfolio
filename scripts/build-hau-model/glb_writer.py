"""Pure-Python glTF 2.0 binary (.glb) exporter using numpy + Pillow."""
from __future__ import annotations

import io
import json
import struct
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image


@dataclass
class MaterialSpec:
    name: str
    base_color_factor: tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)
    metallic_factor: float = 0.0
    roughness_factor: float = 0.7
    base_color_image: Optional[Image.Image] = None
    normal_image: Optional[Image.Image] = None
    normal_scale: float = 1.0
    metallic_roughness_image: Optional[Image.Image] = None
    alpha_mode: str = "OPAQUE"  # OPAQUE | MASK | BLEND
    alpha_cutoff: float = 0.5
    double_sided: bool = False
    image_format: str = "PNG"  # PNG | JPEG
    jpeg_quality: int = 92


@dataclass
class MeshData:
    name: str
    positions: np.ndarray  # (N, 3) float32
    normals: np.ndarray  # (N, 3) float32
    uvs: np.ndarray  # (N, 2) float32
    indices: np.ndarray  # (M,) uint32
    material_index: int


@dataclass
class NodeSpec:
    name: str
    mesh_index: Optional[int] = None
    translation: Optional[tuple[float, float, float]] = None
    rotation: Optional[tuple[float, float, float, float]] = None
    scale: Optional[tuple[float, float, float]] = None
    children: list[int] = field(default_factory=list)


def compute_smooth_normals(positions: np.ndarray, indices: np.ndarray) -> np.ndarray:
    """Area-weighted smooth vertex normals."""
    tris = indices.reshape(-1, 3)
    v0 = positions[tris[:, 0]]
    v1 = positions[tris[:, 1]]
    v2 = positions[tris[:, 2]]
    face_n = np.cross(v1 - v0, v2 - v0)
    normals = np.zeros_like(positions, dtype=np.float64)
    np.add.at(normals, tris[:, 0], face_n)
    np.add.at(normals, tris[:, 1], face_n)
    np.add.at(normals, tris[:, 2], face_n)
    lengths = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = normals / np.maximum(lengths, 1e-12)
    return normals.astype(np.float32)


def merge_meshes(parts: list[tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]]) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Merge list of (positions, normals, uvs, indices) tuples into one geometry."""
    pos_list, nrm_list, uv_list, idx_list = [], [], [], []
    offset = 0
    for pos, nrm, uv, idx in parts:
        pos_list.append(pos.astype(np.float32))
        nrm_list.append(nrm.astype(np.float32))
        uv_list.append(uv.astype(np.float32))
        idx_list.append(idx.astype(np.uint32) + offset)
        offset += len(pos)
    return (
        np.concatenate(pos_list, axis=0),
        np.concatenate(nrm_list, axis=0),
        np.concatenate(uv_list, axis=0),
        np.concatenate(idx_list, axis=0),
    )


class GlbBuilder:
    def __init__(self) -> None:
        self.bin_data = bytearray()
        self.buffer_views: list[dict] = []
        self.accessors: list[dict] = []
        self.images: list[dict] = []
        self.textures: list[dict] = []
        self.materials: list[dict] = []
        self.meshes: list[dict] = []
        self.nodes: list[dict] = []
        self.root_nodes: list[int] = []

    def _pad4(self) -> None:
        rem = len(self.bin_data) % 4
        if rem:
            self.bin_data.extend(b"\x00" * (4 - rem))

    def _add_buffer_view(self, raw: bytes, target: Optional[int] = None) -> int:
        self._pad4()
        offset = len(self.bin_data)
        self.bin_data.extend(raw)
        bv: dict = {
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(raw),
        }
        if target is not None:
            bv["target"] = target
        idx = len(self.buffer_views)
        self.buffer_views.append(bv)
        return idx

    def _add_texture(self, img: Image.Image, fmt: str = "PNG", quality: int = 92) -> int:
        buf = io.BytesIO()
        if fmt.upper() == "JPEG":
            img.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
            mime = "image/jpeg"
        else:
            img.save(buf, format="PNG", optimize=True)
            mime = "image/png"
        bv_idx = self._add_buffer_view(buf.getvalue())
        img_idx = len(self.images)
        self.images.append({"bufferView": bv_idx, "mimeType": mime})
        tex_idx = len(self.textures)
        self.textures.append({"sampler": 0, "source": img_idx})
        return tex_idx

    def add_material(self, spec: MaterialSpec) -> int:
        pbr: dict = {
            "baseColorFactor": list(spec.base_color_factor),
            "metallicFactor": float(spec.metallic_factor),
            "roughnessFactor": float(spec.roughness_factor),
        }
        if spec.base_color_image is not None:
            tex_idx = self._add_texture(spec.base_color_image, spec.image_format, spec.jpeg_quality)
            pbr["baseColorTexture"] = {"index": tex_idx}
        if spec.metallic_roughness_image is not None:
            tex_idx = self._add_texture(spec.metallic_roughness_image, "PNG")
            pbr["metallicRoughnessTexture"] = {"index": tex_idx}

        mat: dict = {
            "name": spec.name,
            "pbrMetallicRoughness": pbr,
            "doubleSided": spec.double_sided,
        }
        if spec.alpha_mode != "OPAQUE":
            mat["alphaMode"] = spec.alpha_mode
            if spec.alpha_mode == "MASK":
                mat["alphaCutoff"] = float(spec.alpha_cutoff)
        if spec.normal_image is not None:
            tex_idx = self._add_texture(spec.normal_image, "PNG")
            mat["normalTexture"] = {"index": tex_idx, "scale": float(spec.normal_scale)}

        idx = len(self.materials)
        self.materials.append(mat)
        return idx

    def add_mesh(self, mesh: MeshData) -> int:
        pos = np.ascontiguousarray(mesh.positions, dtype=np.float32)
        nrm = np.ascontiguousarray(mesh.normals, dtype=np.float32)
        uv = np.ascontiguousarray(mesh.uvs, dtype=np.float32)
        idx_arr = np.ascontiguousarray(mesh.indices, dtype=np.uint32)

        pos_bv = self._add_buffer_view(pos.tobytes(), target=34962)
        nrm_bv = self._add_buffer_view(nrm.tobytes(), target=34962)
        uv_bv = self._add_buffer_view(uv.tobytes(), target=34962)
        idx_bv = self._add_buffer_view(idx_arr.tobytes(), target=34963)

        pos_acc = len(self.accessors)
        self.accessors.append({
            "bufferView": pos_bv,
            "componentType": 5126,  # FLOAT
            "count": int(len(pos)),
            "type": "VEC3",
            "min": [float(v) for v in pos.min(axis=0)],
            "max": [float(v) for v in pos.max(axis=0)],
        })
        nrm_acc = len(self.accessors)
        self.accessors.append({
            "bufferView": nrm_bv,
            "componentType": 5126,
            "count": int(len(nrm)),
            "type": "VEC3",
        })
        uv_acc = len(self.accessors)
        self.accessors.append({
            "bufferView": uv_bv,
            "componentType": 5126,
            "count": int(len(uv)),
            "type": "VEC2",
        })
        idx_acc = len(self.accessors)
        self.accessors.append({
            "bufferView": idx_bv,
            "componentType": 5125,  # UNSIGNED_INT
            "count": int(len(idx_arr)),
            "type": "SCALAR",
        })

        mesh_idx = len(self.meshes)
        self.meshes.append({
            "name": mesh.name,
            "primitives": [
                {
                    "attributes": {
                        "POSITION": pos_acc,
                        "NORMAL": nrm_acc,
                        "TEXCOORD_0": uv_acc,
                    },
                    "indices": idx_acc,
                    "material": mesh.material_index,
                }
            ],
        })
        return mesh_idx

    def add_node(self, spec: NodeSpec, is_root: bool = False) -> int:
        node: dict = {"name": spec.name}
        if spec.mesh_index is not None:
            node["mesh"] = spec.mesh_index
        if spec.translation is not None:
            node["translation"] = [float(v) for v in spec.translation]
        if spec.rotation is not None:
            node["rotation"] = [float(v) for v in spec.rotation]
        if spec.scale is not None:
            node["scale"] = [float(v) for v in spec.scale]
        if spec.children:
            node["children"] = list(spec.children)
        idx = len(self.nodes)
        self.nodes.append(node)
        if is_root:
            self.root_nodes.append(idx)
        return idx

    def save(self, out_path: Path) -> int:
        self._pad4()
        gltf: dict = {
            "asset": {
                "version": "2.0",
                "generator": "HauTran-AnatomicalSculpt-GLBBuilder",
            },
            "scene": 0,
            "scenes": [{"name": "HauAvatarScene", "nodes": self.root_nodes}],
            "nodes": self.nodes,
            "meshes": self.meshes,
            "materials": self.materials,
            "accessors": self.accessors,
            "bufferViews": self.buffer_views,
            "buffers": [{"byteLength": len(self.bin_data)}],
        }
        if self.textures:
            gltf["samplers"] = [
                {
                    "magFilter": 9729,  # LINEAR
                    "minFilter": 9987,  # LINEAR_MIPMAP_LINEAR
                    "wrapS": 10497,     # REPEAT
                    "wrapT": 10497,
                }
            ]
            gltf["images"] = self.images
            gltf["textures"] = self.textures

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(json_bytes) % 4 != 0:
            json_bytes += b" "

        total_length = 12 + 8 + len(json_bytes) + 8 + len(self.bin_data)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_length))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(self.bin_data), 0x004E4942))
            f.write(self.bin_data)
        return total_length
