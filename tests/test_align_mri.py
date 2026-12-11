import sys
import unittest
from pathlib import Path

import numpy as np
import SimpleITK as sitk

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from align_mri import align_mri


class MriAlignmentTest(unittest.TestCase):
    def test_recovers_known_shift_and_rotation_on_the_current_grid(self):
        z, y, x = np.mgrid[:48, :52, :56]
        phantom = np.exp(-((x - 20) ** 2 / 115 + (y - 25) ** 2 / 65 + (z - 21) ** 2 / 80))
        phantom += 0.75 * np.exp(-((x - 35) ** 2 / 36 + (y - 32) ** 2 / 54 + (z - 30) ** 2 / 42))
        phantom += 0.60 * np.exp(-((x - 32) ** 2 / 28 + (y - 16) ** 2 / 62 + (z - 16) ** 2 / 33))
        current = sitk.GetImageFromArray(phantom.astype(np.float32))
        current.SetSpacing((1.0, 1.0, 1.3))
        transform = sitk.Euler3DTransform((28, 26, 31), 0.04, -0.05, 0.09, (4, -3, 3))
        prior = sitk.Resample(current, current, transform.GetInverse(), sitk.sitkLinear, 0.0)
        result, recovered = align_mri(current, prior)
        np.testing.assert_array_equal(result.GetSize(), current.GetSize())
        np.testing.assert_allclose(result.GetOrigin() + result.GetDirection() + result.GetSpacing(),
                                   current.GetOrigin() + current.GetDirection() + current.GetSpacing())
        for point in [(20, 25, 27), (35, 32, 39), (32, 16, 21)]:
            np.testing.assert_allclose(recovered.TransformPoint(point), transform.TransformPoint(point), atol=1.5)

    def test_rejects_empty_input(self):
        empty = sitk.Image([16, 16, 16], sitk.sitkFloat32)
        with self.assertRaisesRegex(ValueError, "varying intensities"):
            align_mri(empty, empty)
