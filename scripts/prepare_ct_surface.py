"""Export a linked CT volume and bone-threshold surface for display."""

import argparse
import hashlib
import json
from pathlib import Path

import nibabel as nib
import numpy as np
from scipy.ndimage import label

from prepare_case import surface


def export_vault(scan_path, output, superior_slices, threshold, *, bone_only=False, in_plane_step=2):
    scan = nib.as_closest_canonical(nib.load(scan_path))
    if len(scan.shape) == 4 and scan.shape[3] == 1:
        scan = nib.funcs.squeeze_image(scan)
    if len(scan.shape) != 3:
        raise ValueError("Expected a three-dimensional CT volume")
    if superior_slices is None:
        superior_slices = scan.shape[2]
    if not 3 <= superior_slices <= scan.shape[2]:
        raise ValueError("The requested crop must fit a three-dimensional CT volume")
    crop = scan.slicer[::in_plane_step, ::in_plane_step, -superior_slices::2]
    values = np.asarray(crop.dataobj, dtype=np.float32)
    components, count = label(values >= threshold)
    if count == 0:
        raise ValueError("The crop contains no voxels above the bone threshold")
    sizes = np.bincount(components.ravel())
    sizes[0] = 0
    # Preserve separate jaw and facial bone components in the full-skull export.
    bone = sizes[components] >= 100 if bone_only else components == sizes.argmax()
    ras_to_mesh = np.array([
        [0.001, 0, 0, 0],
        [0, 0, 0.001, 0],
        [0, -0.001, 0, 0],
        [0, 0, 0, 1],
    ])
    mesh = surface(bone, ras_to_mesh @ crop.affine, 1)
    bounds = mesh.bounds
    shift = -np.array([bounds[:, 0].mean(), bounds[0, 1], bounds[:, 2].mean()])
    mesh.apply_translation(shift)
    ras_to_mesh[:3, 3] = shift
    output.mkdir(parents=True, exist_ok=True)
    mesh.export(output / "skull.glb")
    # Write a fresh header and store just the sampled voxels and spatial transform.
    # The public bone-only sample preserves the selected voxels and removes soft tissue.
    display_values = np.where(bone, values, -1000) if bone_only else values
    volume = nib.Nifti1Image(np.rint(display_values).astype(np.int16), crop.affine)
    volume.header.set_xyzt_units("mm")
    nib.save(volume, output / "scan.nii.gz")
    metadata = {
        "modality": "CT",
        "voxelToScan": volume.affine.flatten().tolist(),
        "scanToMesh": ras_to_mesh.flatten().tolist(),
        "sha256": {
            name: hashlib.sha256((output / name).read_bytes()).hexdigest()
            for name in ("scan.nii.gz", "skull.glb")
        },
    }
    (output / "ct-case.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {volume.shape} CT voxels and a surface with {len(mesh.faces)} triangles")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scan", type=Path)
    parser.add_argument("output", type=Path)
    extent = parser.add_mutually_exclusive_group(required=True)
    extent.add_argument("--superior-slices", type=int)
    extent.add_argument("--full-skull", action="store_true", help="Export all source slices with bone voxels only")
    parser.add_argument("--threshold", type=float, default=350)
    args = parser.parse_args()
    export_vault(args.scan, args.output, args.superior_slices, args.threshold,
                 bone_only=args.full_skull, in_plane_step=3 if args.full_skull else 2)
