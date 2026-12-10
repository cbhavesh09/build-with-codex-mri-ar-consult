"""Fit the sample brain outline to CerebrA template space for approximate labels."""

import argparse
import csv
import gzip
import json
from pathlib import Path

import nibabel as nib
import numpy as np
from scipy.ndimage import affine_transform, binary_erosion, binary_fill_holes, distance_transform_edt, map_coordinates
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation


def outline(path):
    image = nib.as_closest_canonical(nib.load(path)).slicer[::2, ::2, ::2]
    mask = binary_fill_holes(np.asarray(image.dataobj) > 0)
    edge = np.argwhere(mask & ~binary_erosion(mask))
    points = nib.affines.apply_affine(image.affine, edge)
    distance = distance_transform_edt(~mask, sampling=image.header.get_zooms()[:3])
    distance -= distance_transform_edt(mask, sampling=image.header.get_zooms()[:3])
    return image.affine, mask, points, distance


def fit(scan, template):
    scan_affine, scan_mask, source, source_distance = outline(scan)
    atlas_affine, atlas_mask, target, target_distance = outline(template)
    centers = [np.median(points, axis=0) for points in (source, target)]
    source_inverse, target_inverse = map(np.linalg.inv, (scan_affine, atlas_affine))
    source_points = source[::4]
    target_points = target[::4]

    def transform(parameters):
        matrix = np.eye(4)
        matrix[:3, :3] = Rotation.from_rotvec(parameters[:3]).as_matrix() @ np.diag(np.exp(parameters[3:6]))
        matrix[:3, 3] = centers[1] + parameters[6:] - matrix[:3, :3] @ centers[0]
        return matrix

    def residual(parameters):
        matrix = transform(parameters)
        in_atlas = nib.affines.apply_affine(target_inverse @ matrix, source_points)
        in_source = nib.affines.apply_affine(source_inverse @ np.linalg.inv(matrix), target_points)
        return np.concatenate([
            map_coordinates(target_distance, in_atlas.T, order=1, mode="constant", cval=30),
            map_coordinates(source_distance, in_source.T, order=1, mode="constant", cval=30),
        ])

    rigid = least_squares(residual, np.zeros(9), diff_step=0.001, loss="soft_l1", max_nfev=50)
    matrix = transform(rigid.x)
    to_source = source_inverse @ np.linalg.inv(matrix) @ atlas_affine
    fitted = affine_transform(scan_mask, to_source[:3, :3], offset=to_source[:3, 3],
                              output_shape=atlas_mask.shape, order=0)
    dice = float(2 * np.count_nonzero(fitted & atlas_mask) / (fitted.sum() + atlas_mask.sum()))
    if not np.isfinite(dice) or dice < 0.8:
        raise ValueError(f"Template outline overlap is too low ({dice:.3f})")
    return matrix, dice


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("scan", "finding_mask", "template_mask", "atlas", "label_table", "case_manifest", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    atlas = nib.load(args.atlas).slicer[::2, ::2, ::2]
    voxels = np.asarray(atlas.dataobj)
    if voxels.min() < 0 or voxels.max() > 255:
        raise ValueError("Expected atlas labels to fit in one byte")
    with args.label_table.open(encoding="utf-8") as table:
        names = {
            int(row["index"]): f"{ {'L': 'Left', 'R': 'Right'}.get(row['hemisphere'], '')} {row['name']}".strip()
            for row in csv.DictReader(table, delimiter="\t")
        }
    if set(np.unique(voxels)) - {0} - names.keys():
        raise ValueError("Atlas has labels missing from its name table")
    scan_to_template, dice = fit(args.scan, args.template_mask)
    finding_mask = nib.load(args.finding_mask)
    scan = nib.load(args.scan)
    if finding_mask.shape != scan.shape or not np.allclose(finding_mask.affine, scan.affine):
        raise ValueError("The finding mask must match the scan grid")
    foreground = np.argwhere(np.asarray(finding_mask.dataobj) > 0)
    atlas_indices = np.rint(nib.affines.apply_affine(
        np.linalg.inv(atlas.affine) @ scan_to_template @ finding_mask.affine, foreground,
    )).astype(int)
    inside = atlas_indices[((atlas_indices >= 0) & (atlas_indices < atlas.shape)).all(axis=1)]
    annotated_ids = sorted(set(map(int, voxels[tuple(inside.T)])) - {0})
    scan_to_mesh = np.array(json.loads(args.case_manifest.read_text())["scanToMesh"]).reshape(4, 4)
    mesh_to_atlas = np.linalg.inv(atlas.affine) @ scan_to_template @ np.linalg.inv(scan_to_mesh)
    args.output.mkdir(parents=True, exist_ok=True)
    metadata = {
        "dimensions": atlas.shape,
        "names": names,
        "annotatedRegions": [names[index] for index in annotated_ids],
        "meshToAtlas": mesh_to_atlas.flatten().tolist(),
        "outlineDice": dice,
    }
    (args.output / "regions.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    (args.output / "regions.bin.gz").write_bytes(gzip.compress(voxels.astype(np.uint8).tobytes(order="F"), mtime=0))
    print(f"Case-to-template outline Dice: {dice:.3f}. Exported {len(names)} region names.")
