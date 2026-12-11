"""Export a superior skull CT crop and a bone-threshold surface for display."""

import argparse
import hashlib
import json
from pathlib import Path

import nibabel as nib
import numpy as np
from scipy.ndimage import label

from prepare_case import surface


def export_vault(scan_path, output, superior_slices, threshold):
    scan = nib.as_closest_canonical(nib.load(scan_path))
    if len(scan.shape) == 4 and scan.shape[3] == 1:
        scan = nib.funcs.squeeze_image(scan)
    if len(scan.shape) != 3 or not 3 <= superior_slices <= scan.shape[2]:
        raise ValueError("The requested crop must fit a three-dimensional CT volume")
    # Keep the superior vault only. The import here assumes the input is in HU.
    crop = scan.slicer[::2, ::2, -superior_slices::2]
    values = np.asarray(crop.dataobj, dtype=np.float32)
    components, count = label(values >= threshold)
    if count == 0:
        raise ValueError("The crop contains no voxels above the bone threshold")
    sizes = np.bincount(components.ravel())
    sizes[0] = 0
    bone = components == sizes.argmax()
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
    volume = nib.Nifti1Image(np.rint(values).astype(np.int16), crop.affine)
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
    parser.add_argument("--superior-slices", type=int, required=True)
    parser.add_argument("--threshold", type=float, default=350)
    args = parser.parse_args()
    export_vault(args.scan, args.output, args.superior_slices, args.threshold)
