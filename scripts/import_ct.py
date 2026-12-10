"""Convert one conventional CT DICOM series to a local NIfTI volume in HU."""

import argparse
from collections import defaultdict
from pathlib import Path

import nibabel as nib
import numpy as np
import pydicom
from pydicom.uid import CTImageStorage


def import_ct(directory, series_uid=None):
    series = defaultdict(list)
    for path in directory.rglob("*"):
        if not path.is_file():
            continue
        try:
            header = pydicom.dcmread(path, stop_before_pixels=True)
        except pydicom.errors.InvalidDicomError:
            continue
        if header.get("SOPClassUID") != CTImageStorage or header.get("Modality") != "CT":
            continue
        if "LOCALIZER" not in header.get("ImageType", []):
            series[header.SeriesInstanceUID].append((path, header))

    if series_uid is None:
        if len(series) != 1:
            choices = ", ".join(sorted(series)) or "none"
            raise ValueError(f"Specify one conventional CT series with --series. Available series: {choices}")
        series_uid = next(iter(series))
    items = series.get(series_uid, [])
    if len(items) < 3:
        raise ValueError("The selected series must contain at least three CT slices")

    first = items[0][1]
    spacing = np.asarray(first.PixelSpacing, dtype=float)
    orientation = np.asarray(first.ImageOrientationPatient, dtype=float)
    row, column = orientation.reshape(2, 3)
    if (
        not np.isfinite(spacing).all() or np.any(spacing <= 0)
        or not np.allclose(np.linalg.norm([row, column], axis=1), 1, atol=1e-4)
        or not np.isclose(row @ column, 0, atol=1e-4)
    ):
        raise ValueError("Invalid CT pixel spacing or orientation")
    normal = np.cross(row, column)
    shape = (first.Rows, first.Columns)
    slices = []
    for path, header in items:
        if (
            (header.Rows, header.Columns) != shape
            or header.get("FrameOfReferenceUID") != first.get("FrameOfReferenceUID")
            or not np.allclose(header.PixelSpacing, spacing, atol=1e-4, rtol=0)
            or not np.allclose(header.ImageOrientationPatient, orientation, atol=1e-4, rtol=0)
        ):
            raise ValueError("CT slices do not share one geometry")
        position = np.asarray(header.ImagePositionPatient, dtype=float)
        if not np.isfinite(position).all():
            raise ValueError("Invalid CT slice position")
        slices.append((float(position @ normal), position, path))
    slices.sort(key=lambda item: item[0])
    positions = np.stack([item[1] for item in slices])
    offsets = np.array([item[0] for item in slices])
    steps = np.diff(offsets)
    step = np.median(steps)
    expected = positions[0] + (offsets - offsets[0])[:, None] * normal
    if step <= 0 or not np.allclose(steps, step, atol=0.05, rtol=0) or not np.allclose(
        positions, expected, atol=0.05, rtol=0
    ):
        raise ValueError("CT slices contain gaps, duplicates, or in-plane shifts")

    planes = []
    for _, _, path in slices:
        image = pydicom.dcmread(path)
        if image.get("RescaleType", "HU") != "HU" or "ModalityLUTSequence" in image:
            raise ValueError("Expected a linear Hounsfield-unit conversion")
        slope = float(image.RescaleSlope)
        intercept = float(image.RescaleIntercept)
        if not np.isfinite([slope, intercept]).all() or slope == 0:
            raise ValueError("Invalid CT rescale slope or intercept")
        planes.append(image.pixel_array.T.astype(np.float32) * slope + intercept)

    voxel_to_lps = np.eye(4)
    voxel_to_lps[:3, :3] = np.column_stack((row * spacing[1], column * spacing[0], normal * step))
    voxel_to_lps[:3, 3] = positions[0]
    voxel_to_ras = np.diag([-1, -1, 1, 1]) @ voxel_to_lps
    result = nib.Nifti1Image(np.stack(planes, axis=2), voxel_to_ras)
    result.header.set_xyzt_units("mm")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--series", help="SeriesInstanceUID when the folder contains multiple CT series")
    args = parser.parse_args()
    if not args.output.name.endswith(".nii.gz"):
        parser.error("output must end in .nii.gz")
    try:
        result = import_ct(args.directory, args.series)
        nib.save(result, args.output)
    except (ValueError, AttributeError, RuntimeError, OSError) as error:
        parser.exit(1, f"CT import failed: {error}\n")
    print(f"Saved {result.shape} CT voxels in Hounsfield units to {args.output}")
