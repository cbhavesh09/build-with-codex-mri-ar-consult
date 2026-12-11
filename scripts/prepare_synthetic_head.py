"""Generate a CT phantom without reading any source scan."""

from pathlib import Path
from tempfile import TemporaryDirectory

import nibabel as nib
import numpy as np

from prepare_ct_surface import export_vault


def main():
    x, y, z = np.ogrid[-64:64, -72:72, -64:64]
    skull = (x / 54) ** 2 + (y / 64) ** 2 + (z / 55) ** 2
    interior = (x / 49) ** 2 + (y / 59) ** 2 + (z / 50) ** 2
    tissue = (x / 58) ** 2 + (y / 68) ** 2 + (z / 59) ** 2
    values = np.full(skull.shape, -1000, dtype=np.int16)
    values[tissue < 1] = 35
    values[(skull < 1) & (interior >= 1)] = 950
    # Offset cavity makes it possible to verify left/right orientation in the demo.
    cavity = ((x - 18) / 9) ** 2 + (y / 16) ** 2 + ((z - 10) / 12) ** 2
    values[cavity < 1] = 5
    affine = np.eye(4)
    affine[:3, 3] = [-64, -72, -64]
    output = Path(__file__).resolve().parents[1] / "public/cases/synthetic-head-ct"
    with TemporaryDirectory() as directory:
        source = Path(directory) / "phantom.nii"
        nib.save(nib.Nifti1Image(values, affine), source)
        export_vault(source, output, superior_slices=values.shape[2], threshold=350)


if __name__ == "__main__":
    main()
