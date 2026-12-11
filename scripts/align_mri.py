"""Rigidly align a prior MRI to the current MRI's spatial grid, locally."""

import argparse
from pathlib import Path

import numpy as np
import SimpleITK as sitk


def validate_volume(image, role):
    if image.GetDimension() != 3 or image.GetNumberOfComponentsPerPixel() != 1 or min(image.GetSize()) < 8:
        raise ValueError(f"The {role} scan must be a scalar 3D volume with at least eight voxels along each axis")
    voxels = sitk.GetArrayViewFromImage(image)
    if not np.isfinite(voxels).all() or voxels.min() == voxels.max():
        raise ValueError(f"The {role} scan must contain finite, varying intensities")


def align_mri(current, prior):
    validate_volume(current, "current")
    validate_volume(prior, "prior")
    fixed, moving = (sitk.Cast(image, sitk.sitkFloat32) for image in (current, prior))
    initial = sitk.CenteredTransformInitializer(
        fixed, moving, sitk.Euler3DTransform(), sitk.CenteredTransformInitializerFilter.GEOMETRY,
    )
    registration = sitk.ImageRegistrationMethod()
    registration.SetMetricAsMattesMutualInformation(numberOfHistogramBins=50)
    registration.SetMetricSamplingStrategy(registration.REGULAR)
    registration.SetMetricSamplingPercentage(0.20, seed=42)
    registration.SetInterpolator(sitk.sitkLinear)
    registration.SetShrinkFactorsPerLevel([4, 2, 1])
    registration.SetSmoothingSigmasPerLevel([2, 1, 0])
    registration.SmoothingSigmasAreSpecifiedInPhysicalUnitsOn()
    registration.SetOptimizerAsRegularStepGradientDescent(
        learningRate=2.0, minStep=0.02, numberOfIterations=160, relaxationFactor=0.5,
    )
    registration.SetOptimizerScalesFromPhysicalShift()
    registration.SetInitialTransform(initial, inPlace=False)
    transform = registration.Execute(fixed, moving)
    if registration.GetMetricNumberOfValidPoints() < 100:
        raise ValueError("Too little valid overlap for alignment")
    # SimpleITK resampling maps each current-grid point back into the prior scan.
    aligned = sitk.Resample(moving, fixed, transform, sitk.sitkLinear, 0.0, sitk.sitkFloat32)
    validate_volume(aligned, "aligned prior")
    return aligned, transform


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("current", type=Path, help="Current MRI in NIfTI format")
    parser.add_argument("prior", type=Path, help="Prior MRI of the same person in NIfTI format")
    parser.add_argument("output", type=Path, help="Aligned prior output (.nii.gz)")
    parser.add_argument("--transform", type=Path, help="Optional current-to-prior physical transform (.tfm)")
    args = parser.parse_args()
    if not args.output.name.endswith(".nii.gz") or (args.transform and args.transform.suffix != ".tfm"):
        parser.error("Use .nii.gz for the aligned scan and .tfm for the optional transform")
    outputs = [args.output] + ([args.transform] if args.transform else [])
    if any(path.exists() for path in outputs):
        parser.error("Choose new output paths to preserve existing files")
    try:
        current, prior = (sitk.ReadImage(str(path)) for path in (args.current, args.prior))
        aligned, transform = align_mri(current, prior)
        sitk.WriteImage(aligned, str(args.output))
        if args.transform:
            sitk.WriteTransform(transform, str(args.transform))
    except (ValueError, RuntimeError, OSError) as error:
        parser.exit(1, f"MRI alignment failed: {error}\n")
    print(f"Saved the prior MRI on the current scan grid: {args.output}")


if __name__ == "__main__":
    main()
