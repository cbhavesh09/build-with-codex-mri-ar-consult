"""Run a local MONAI BraTS experiment and score a supplied reference mask."""

import argparse
import json
from pathlib import Path
from time import perf_counter

import nibabel as nib
import numpy as np
import torch
from monai.inferers import sliding_window_inference
from monai.networks.nets import SegResNet
from monai.transforms import NormalizeIntensity


def run(weights, scans, reference, output, roi, threads):
    torch.set_num_threads(threads)
    images = [nib.as_closest_canonical(nib.load(path)) for path in (*scans, reference)]
    grid = images[0]
    if len(grid.shape) != 3 or not np.allclose(nib.affines.voxel_sizes(grid.affine), 1, atol=0.01):
        raise ValueError("The model expects a 3D MRI grid at 1 mm isotropic spacing")
    if any(image.shape != grid.shape or not np.allclose(image.affine, grid.affine) for image in images):
        raise ValueError("The four input sequences and reference mask must share the same grid")
    voxels = np.stack([image.get_fdata(dtype=np.float32) for image in images[:4]])
    if not np.isfinite(voxels).all() or any(not np.any(channel) for channel in voxels):
        raise ValueError("Each MRI sequence must contain finite, nonzero data")
    model = SegResNet(
        spatial_dims=3, in_channels=4, out_channels=3, init_filters=16,
        blocks_down=(1, 2, 2, 4), blocks_up=(1, 1, 1), dropout_prob=0.2,
    )
    state = torch.load(weights, map_location="cpu", weights_only=True)
    model.load_state_dict(state["model"] if "model" in state else state)
    model.eval()
    normalized = NormalizeIntensity(nonzero=True, channel_wise=True)(voxels)
    started = perf_counter()
    with torch.inference_mode():
        logits = sliding_window_inference(normalized.unsqueeze(0), roi, 1, model, overlap=0.5)
        core, whole, enhancing = (logits[0] > 0).cpu().numpy()
    prediction = np.where(enhancing, 4, np.where(core, 1, np.where(whole, 2, 0))).astype(np.uint8)
    observed = prediction > 0
    expected = np.asarray(images[-1].dataobj) > 0
    intersection = np.count_nonzero(observed & expected)
    denom = np.count_nonzero(observed) + np.count_nonzero(expected)
    output.mkdir(parents=True, exist_ok=True)
    nib.save(nib.Nifti1Image(prediction, grid.affine), output / "prediction.nii.gz")
    result = {
        "comparison": "whole-tumor union, one public sample",
        "dice": 2 * intersection / denom if denom else None,
        "predicted_voxels": int(np.count_nonzero(observed)),
        "reference_voxels": int(np.count_nonzero(expected)),
        "overlap_voxels": int(intersection),
        "inference_seconds": round(perf_counter() - started, 1),
        "roi": roi,
    }
    (output / "metrics.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("weights", "t1c", "t1", "t2", "flair", "reference", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--roi", type=int, nargs=3, default=(128, 128, 96))
    parser.add_argument("--threads", type=int, default=4)
    args = parser.parse_args()
    if any(size < 16 or size % 8 for size in args.roi) or args.threads < 1:
        parser.error("ROI dimensions must be multiples of eight and at least 16; threads must be positive")
    run(args.weights, (args.t1c, args.t1, args.t2, args.flair), args.reference, args.output, args.roi, args.threads)
