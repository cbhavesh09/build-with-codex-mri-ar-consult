import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, generate_uid

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from import_ct import import_ct


def write_phantom(directory, indices=range(32)):
    series_uid, study_uid, frame_uid = (generate_uid() for _ in range(3))
    y, x = np.indices((64, 64))
    for index in indices:
        radius = ((x - 31) / 24) ** 2 + ((y - 33) / 27) ** 2 + ((index - 15) / 15) ** 2
        hu = np.select([radius < 0.81, radius < 1], [35, 700], default=-1000)
        hu[(x < 29) & (radius < 0.3)] = 55
        path = directory / f"slice-{99 - index:02}.dcm"
        uid = generate_uid()
        meta = FileMetaDataset()
        meta.TransferSyntaxUID = ExplicitVRLittleEndian
        meta.MediaStorageSOPClassUID = CTImageStorage
        meta.MediaStorageSOPInstanceUID = uid
        ds = FileDataset(path, {}, file_meta=meta, preamble=b"\0" * 128)
        ds.SOPClassUID, ds.SOPInstanceUID = CTImageStorage, uid
        ds.StudyInstanceUID, ds.SeriesInstanceUID, ds.FrameOfReferenceUID = study_uid, series_uid, frame_uid
        ds.Modality = "CT"
        ds.ImageType = ["ORIGINAL", "PRIMARY", "AXIAL"]
        ds.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
        ds.ImagePositionPatient = [10, 20, 30 + 3 * index]
        ds.PixelSpacing = [2, 2.5]
        ds.Rows = ds.Columns = 64
        ds.SamplesPerPixel = 1
        ds.PhotometricInterpretation = "MONOCHROME2"
        ds.BitsAllocated = ds.BitsStored = 16
        ds.HighBit = 15
        ds.PixelRepresentation = 1
        ds.RescaleSlope, ds.RescaleIntercept = 1, -1024
        ds.RescaleType = "HU"
        ds.PixelData = (hu + 1024).astype("<i2").tobytes()
        ds.save_as(path, enforce_file_format=True)


class CTImportTest(unittest.TestCase):
    def test_orders_by_position_and_preserves_hounsfield_units(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            write_phantom(path)
            scan = import_ct(path)
            self.assertEqual(scan.shape, (64, 64, 32))
            np.testing.assert_array_equal(
                scan.affine, [[-2.5, 0, 0, -10], [0, -2, 0, -20], [0, 0, 3, 30], [0, 0, 0, 1]]
            )
            self.assertEqual(scan.dataobj[31, 33, 15], 35)
            self.assertEqual(scan.dataobj[31, 33, 0], -1000)

    def test_rejects_irregular_slice_spacing(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            write_phantom(path, [0, 1, 3, 4])
            with self.assertRaisesRegex(ValueError, "gaps"):
                import_ct(path)


if __name__ == "__main__":
    unittest.main()
