"""Export a matching skull-stripped NIfTI scan and segmentation for the viewer."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil

import nibabel as nib
import numpy as np
from scipy.ndimage import binary_fill_holes, gaussian_filter, distance_transform_edt
from skimage.measure import marching_cubes
import trimesh


def surface(mask, voxel_to_mesh, step):
    field = gaussian_filter(np.pad(mask.astype(np.float32), 1), 0.85)
    vertices, faces, _, _ = marching_cubes(field, level=0.45, step_size=step)
    mesh = trimesh.Trimesh(vertices=vertices - 1, faces=faces, process=False)
    mesh.apply_transform(voxel_to_mesh)
    mesh.fix_normals()
    return mesh


def prepare(scan_path, mask_path, output):
    scan, label = nib.load(scan_path), nib.load(mask_path)
    if len(scan.shape) != 3 or scan.shape != label.shape or not np.allclose(scan.affine, label.affine):
        raise ValueError("Scan and segmentation must share one three-dimensional voxel grid")
    brain = np.asarray(scan.dataobj) > 0
    tumor = np.asarray(label.dataobj) > 0
    if not tumor.any() or not brain.any():
        raise ValueError("Brain and tumor must both contain foreground voxels")

    voxel_to_scan = scan.affine
    scan_to_mesh = np.array([
        [0.001, 0, 0, 0],
        [0, 0, 0.001, 0],
        [0, -0.001, 0, 0],
        [0, 0, 0, 1],
    ])
    voxel_to_mesh = scan_to_mesh @ voxel_to_scan
    brain_mesh = surface(binary_fill_holes(brain), voxel_to_mesh, 2)
    tumor_mesh = surface(tumor, voxel_to_mesh, 1)
    bounds = brain_mesh.bounds
    origin = np.array([bounds[:, 0].mean(), bounds[0, 1], bounds[:, 2].mean()])
    for mesh in (brain_mesh, tumor_mesh):
        mesh.apply_translation(-origin)
    scan_to_mesh[:3, 3] = -origin

    interior = distance_transform_edt(tumor, sampling=nib.affines.voxel_sizes(voxel_to_scan))
    finding_voxel = np.unravel_index(interior.argmax(), tumor.shape)
    finding = nib.affines.apply_affine(voxel_to_scan, finding_voxel)
    output.mkdir(parents=True, exist_ok=True)
    for path, name in ((scan_path, "scan.nii.gz"), (mask_path, "mask.nii.gz")):
        shutil.copyfile(path, output / name)
    brain_mesh.export(output / "brain.glb")
    tumor_mesh.export(output / "tumor.glb")
    metadata = {
        "finding": finding.tolist(),
        "voxelToScan": voxel_to_scan.flatten().tolist(),
        "scanToMesh": scan_to_mesh.flatten().tolist(),
        "sha256": {
            name: hashlib.sha256((output / name).read_bytes()).hexdigest()
            for name in ("scan.nii.gz", "mask.nii.gz", "brain.glb", "tumor.glb")
        },
    }
    (output / "case.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Verified shared grid {scan.shape}; finding voxel {tuple(map(int, finding_voxel))}, label {label.dataobj[finding_voxel]}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("scan", "mask", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    prepare(args.scan, args.mask, args.output)
