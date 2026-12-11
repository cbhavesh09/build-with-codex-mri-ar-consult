"""Generate a CT phantom without reading any source scan."""

from pathlib import Path
from tempfile import TemporaryDirectory

import nibabel as nib
import numpy as np

from prepare_ct_surface import export_vault


def main():
    x, y, z = np.ogrid[-64:64, -76:84, -88:72]

    def ellipsoid(cx, cy, cz, rx, ry, rz):
        return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1

    cranium = ellipsoid(0, -11, 13, 52, 58, 54)
    interior = ellipsoid(0, -11, 15, 46, 52, 47)
    midface = ellipsoid(0, 28, -21, 43, 35, 32)
    jaw = ellipsoid(0, 19, -47, 38, 42, 29)
    jaw_interior = ellipsoid(0, 15, -35, 30, 34, 31)
    # Connect the jaw at the sides while leaving space for the mouth in front.
    cheek = ellipsoid(np.sign(x) * 37, 18, -24, 11, 28, 30)
    orbit = ellipsoid(np.sign(x) * 23, 49, -6, 16, 25, 15)
    nose = ellipsoid(0, 55, -24, 11, 23, 17)
    mouth = ellipsoid(0, 49, -45, 29, 26, 7)
    bone = ((cranium & ~interior) | midface | (jaw & ~jaw_interior) | cheek) & ~(orbit | nose | mouth)
    tissue = ellipsoid(0, -7, 11, 57, 64, 59) | ellipsoid(0, 21, -31, 48, 50, 49)
    values = np.full(bone.shape, -1000, dtype=np.int16)
    values[tissue & ~(orbit | nose | mouth)] = 35
    values[bone] = 950
    # Offset cavity makes it possible to verify left/right orientation in the demo.
    cavity = ((x - 18) / 9) ** 2 + (y / 16) ** 2 + ((z - 10) / 12) ** 2
    values[cavity < 1] = 5
    affine = np.eye(4)
    affine[:3, 3] = [-64, -76, -88]
    output = Path(__file__).resolve().parents[1] / "public/cases/synthetic-head-ct"
    with TemporaryDirectory() as directory:
        source = Path(directory) / "phantom.nii"
        nib.save(nib.Nifti1Image(values, affine), source)
        export_vault(source, output, superior_slices=values.shape[2], threshold=350)


if __name__ == "__main__":
    main()
