"""Export a centered GLB surface from the MNI reference brain mask."""

import argparse
from pathlib import Path

import nibabel as nib
import numpy as np

from prepare_case import surface


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mask", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--atlas-volume", type=Path, help="Export in the subsampled label grid for browser alignment")
    args = parser.parse_args()
    image = nib.load(args.mask)
    scan_to_mesh = np.array([
        [0.001, 0, 0, 0],
        [0, 0, 0.001, 0],
        [0, -0.001, 0, 0],
        [0, 0, 0, 1],
    ])
    if args.atlas_volume:
        atlas = nib.load(args.atlas_volume).slicer[::2, ::2, ::2]
        image = image.slicer[::2, ::2, ::2]
        mesh = surface(np.asarray(image.dataobj) > 0, np.linalg.inv(atlas.affine) @ image.affine, 1)
    else:
        mesh = surface(np.asarray(image.dataobj) > 0, scan_to_mesh @ image.affine, 1)
        bounds = mesh.bounds
        mesh.apply_translation(-np.array([bounds[:, 0].mean(), bounds[0, 1], bounds[:, 2].mean()]))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(args.output)
    print(f"Reference mesh: {len(mesh.vertices)} vertices, bounds {mesh.bounds.tolist()}")
