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
    args = parser.parse_args()
    image = nib.load(args.mask)
    scan_to_mesh = np.array([
        [0.001, 0, 0, 0],
        [0, 0, 0.001, 0],
        [0, -0.001, 0, 0],
        [0, 0, 0, 1],
    ])
    mesh = surface(np.asarray(image.dataobj) > 0, scan_to_mesh @ image.affine, 1)
    bounds = mesh.bounds
    mesh.apply_translation(-np.array([bounds[:, 0].mean(), bounds[0, 1], bounds[:, 2].mean()]))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(args.output)
    print(f"Reference mesh: {len(mesh.vertices)} vertices, bounds {mesh.bounds.tolist()}")
