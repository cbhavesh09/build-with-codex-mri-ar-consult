# BrainLens AR

BrainLens AR is an MRI and CT consultation viewer. Clinicians can show how a finding relates to the original scan. Patients and caregivers can explore the same sample and read or listen to an explanation. See the [project plan](docs/project-plan.md) and [Codex evidence pack](docs/codex-evidence.md).

[Open the live demo](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/)

## Screenshots

**Interactive MRI model**

![BrainLens AR home page with a rotatable 3D brain and a highlighted finding](docs/screenshots/overview.png)

**Linked MRI slices**

![Three MRI planes with crosshairs aligned to the highlighted finding](docs/screenshots/mri-slices.png)

**Real head CT sample**

![The CT sample viewer showing the 3D skull above its linked scan panel](docs/screenshots/head-ct.png)

## Judge walkthrough

1. Open the [live demo](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/) and select **Explore the MRI case**, then **Inspect annotated finding**. The crosshair lands inside the highlighted region in all three MRI planes.
2. Select **Read the finding explanation** in the MRI viewer and try **Read aloud**.
3. Beside the 3D brain, try **Compare reference** for anatomy context or **Show inside** to reveal the supplied tumor annotation.
4. On a supported Android phone, select **View in AR**, place the model, swipe to rotate, and tap the yellow marker. Switch among the three MRI planes while the model stays placed.
5. Under **CT sample library**, open the real head CT or synthetic CT to explore the skull and its linked slices in 3D or AR.

**Quick guide** walks through the main controls and can be skipped at any step. In the MRI slice panel, **Try bundled AI prediction** opens a precomputed research mask for the included case. Visitors can switch between it and the original annotation in slices, 3D, and AR.

Use **Consultation summary** after opening the finding to review the sample source, active overlay, and any selected atlas region. **Print or save PDF** opens the browser's print dialog. The viewer does not upload or store the summary.

The demo uses a publicly licensed MRI with an existing tumor annotation and a generated CT phantom. The viewer is designed for reviewing and explaining findings.

## Import CT locally

To try the upload workflow, open **Advanced local scan tools → Download practice files** in the live demo. The download cards show which file goes in each picker. Choose the scan, skull, and manifest from the same CT card for linked slices and AR.

Start with a complete conventional single-frame CT DICOM series. At present the importer expects parallel slices on a regular grid and uncompressed pixel data with linear Hounsfield-unit conversion. It rejects mixed geometry, gaps, and in-plane shifts. For folders with multiple series, use the series UID shown by the importer.

```sh
python -m pip install nibabel==5.5.0 numpy==2.5.5 pydicom==3.0.2
python scripts/import_ct.py path/to/dicom-slices local-ct.nii.gz
python -m unittest discover -s tests -p 'test_import_ct.py'
```

Under **CT viewer**, choose **Open local CT (.nii.gz)** and select the converted volume. The browser uses a local file URL. It also includes a synthetic CT phantom generated from the DICOM test fixture.

## Open an MRI locally

The **Annotated MRI** download card provides the public sample volume, mask, both surfaces, and checksummed manifest. The optional simulated prior is a smoothed, intensity-adjusted copy of that same MRI on the same grid. Use it to try the blend control.

Under **Local MRI viewer**, choose a 3D NIfTI volume in `.nii` or `.nii.gz` format and select **Open local MRI**. An optional NIfTI annotation must match the scan dimensions and orientation. A mismatch leaves the scan open without the annotation.

To include 3D, run the case exporter on a skull-stripped MRI and matching annotation using the preparation dependencies below. Keep any personal files and generated surfaces in `case-input/`.

```sh
python scripts/prepare_case.py case-input/skull-stripped.nii.gz case-input/annotation.nii.gz case-input/local-mri-export
```

In **Local MRI viewer**, select the exported scan and mask. Expand **Add 3D surfaces from the same export**, then choose `brain.glb` and optionally `tumor.glb`. To enable the linked marker and tabletop AR, select all four files and the same export's `case.json`. Regenerate older exports to include SHA-256 checksums. The viewer verifies the four files against the manifest before enabling the marker. Select **View local MRI in AR** on a supported phone, then place and swipe the model. Tap the yellow marker and choose **View local MRI slices** to inspect the finding.

The local export was exercised with two [UCSF-PDGM](https://www.cancerimagingarchive.net/collection/ucsf-pdgm/) cases, 0004 and 0005. The second case can be reproduced with the T1c volume and tumor mask from the [pinned per-case mirror](https://huggingface.co/datasets/MedOtter/UCSF-PDGM/tree/e9372219cf1cd2fdd52260cd45f7514b4aa7638e/UCSF-PDGM-0005). The deployed sample continues to be case 0004.

To compare a follow-up scan, add **Prior MRI** under **Compare with a prior MRI** before opening the pair. Switch between **Current MRI** and **Prior MRI** to keep the same crosshair in all three planes. Select **Blend scans** and adjust **Prior visibility** to check alignment at anatomical landmarks. The supplied local annotation appears only in **Current MRI**. The viewer checks the grids.

## Align a prior MRI automatically

For two 3D NIfTI scans of the same person with overlapping anatomy, run this on your computer. It estimates a rigid transform and resamples the prior scan onto the current scan's grid. The inputs stay local. Use new output paths.

```sh
python -m pip install SimpleITK==2.5.8 numpy==2.5.5
python scripts/align_mri.py case-input/current.nii.gz case-input/prior.nii.gz case-input/prior-aligned.nii.gz --transform case-input/current-to-prior.tfm
```

Open the original current MRI and `prior-aligned.nii.gz` in the viewer. Check agreement at recognizable anatomy in all three planes. Rigid alignment estimates rotation and translation. Differences in anatomy and scan coverage can still affect the result.

## Consultation explanation

**Read the finding explanation** opens the sample transcript, narration, questions to bring to a consultation, and a guide to the three MRI planes. The published demo includes these resources in the app and works without an API key.

The earlier Groq experiment paraphrased the public demo description. Its [generation code](scripts/demo-ai.ts) remains available as project evidence. The Pages workflow now publishes the consultation content directly.

## Real head CT reconstruction

To inspect the result, use **Open local CT (.nii.gz)** for the exported volume and **Open local CT surface (.glb)** for its 3D mesh. The surface follows a bone threshold. The CT sample is already distributed as NIfTI, so this example exercises reconstruction while the DICOM fixture exercises raw import.

On a supported Android phone, select **View local CT in AR** after opening the exported skull surface. Place it on a table, swipe to rotate, and use the zoom controls. The CT surface is available in the browser even on devices without AR.

To link a tap to the CT crosshairs, select `scan.nii.gz`, `skull.glb`, and `ct-case.json` from the same export. The app checks both files against the manifest. Tap the skull in 3D or AR. In AR, choose **View tapped point on CT** to return to the slices. Regenerate older CT exports to create the manifest.

The default public real CT sample shows the bone captured across the full source scan. It includes the eye sockets and nasal opening. The scan ends above the lower jaw. The export subsamples the volume, retains thresholded bone, removes soft tissue and header metadata, and generates a linked mesh. The 1400 threshold applies to this source's stored intensity scale. To reproduce from `PhantomCT.nii` (published MD5 `0a8c91e1b9bffc07ffbda2cb800ef9eb`), use the case preparation dependencies below. [Hunold, Güllmar, and Haueisen (2019), CT Dataset of a Human Head, CC BY 4.0](https://zenodo.org/records/3374839)

```sh
python scripts/prepare_ct_surface.py case-input/PhantomCT.nii case-input/head-ct --full-skull --threshold 1400
```

### Local MRI segmentation experiment

The research script runs the [MONAI BraTS SegResNet bundle](https://huggingface.co/MONAI/brats_mri_segmentation/tree/370f7f9d062745fbac445e7fe6d6616d35df04ec) on four co-registered, skull-stripped MRI sequences at 1 mm isotropic spacing. Use the model checkpoint from that revision and the T1c, T1, T2, FLAIR and segmentation volumes for UCSF-PDGM-0004. Store the inputs and outputs in `case-input/`.

```sh
python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install monai==1.6.2 nibabel==5.5.0 numpy==2.5.5
python scripts/segment_mri_experiment.py case-input/brats-model.pt case-input/UCSF-PDGM-0004_T1c.nii.gz case-input/UCSF-PDGM-0004_T1.nii.gz case-input/UCSF-PDGM-0004_T2.nii.gz case-input/UCSF-PDGM-0004_FLAIR.nii.gz case-input/UCSF-PDGM-0004_tumor_segmentation.nii.gz case-input/mri-experiment --threads 6
```

The CPU run produced `prediction.nii.gz` and `metrics.json`. On this single case, whole-tumor Dice was **0.911** against the supplied reference, with 35,592 predicted voxels, 41,919 reference voxels, and 35,297 overlapping voxels. Inference took 63.5 seconds with a 128 × 128 × 96 sliding window. The public viewer starts with the supplied annotation and includes this precomputed output for optional comparison. The model checkpoint remains external. See the [MONAI bundle license](https://huggingface.co/MONAI/brats_mri_segmentation/blob/370f7f9d062745fbac445e7fe6d6616d35df04ec/LICENSE).

The same configuration on UCSF-PDGM-0005 produced **0.809** Dice in 62.9 seconds, with 20,047 predicted voxels, 28,419 reference voxels, and 19,599 overlapping voxels. These two cases show that the pipeline runs and that overlap varies by case. They do not establish clinical performance.

To inspect the experiment, run the app in development mode with `npm run dev`, choose **Inspect annotated finding**, then choose **Open local AI prediction** and select the generated file. Switch between **Original annotation** and **AI prediction** in the slice panel. The crosshair stays in place when you switch. The selected surface and marker update in the 3D viewer and carry over into AR. The prediction file and surface stay in the browser.

## Run locally

With Node.js and pnpm installed, run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the localhost URL printed by Vite. Drag to rotate and scroll or pinch to zoom. Tap the yellow marker or use **Inspect annotated finding** to open the axial, coronal, and sagittal MRI views centered on the finding. The orange 3D surface and the warm-colored slice overlay come from the same supplied annotation. Run `pnpm test` (Node.js 24) for the coordinate tests and `pnpm build` for a type check and a static build in `dist/`.

## Redmi Note 9 Pro smoke test

Use the app's HTTPS URL in Chrome with Google Play Services for AR installed and enabled. Select **View in AR**, allow camera access, aim at a table until the placement ring appears, and tap. Walk around the model and tap empty space to check that it stays put. Use **Reposition** to place it again. Tap the yellow marker and choose **View MRI slices** to return to the linked scan. On browsers without an AR overlay, tapping the marker returns directly to the scan.

On phones with the AR overlay, tap the brain surface or yellow marker to see the axial slice from the bundled MRI while the brain stays on the table. Use **Axi**, **Cor**, and **Sag** to switch among the axial, coronal, and sagittal views at the same crosshair. Tap a different spot to update the preview, or close it with **×**.

In **CT sample library**, choose **Open real head CT** or **Open synthetic CT**. Tap the skull in 3D to jump to its CT slices, or tap it in AR to see the scan planes with the model still placed. The phantom comes from [the synthetic generator](scripts/prepare_synthetic_head.py). **Advanced local scan tools** contains optional MRI and CT imports.

The entrant verified placement lock and the marker-to-slices flow on a Redmi Note 9 Pro. The automated suite also checks the bundled scan and segmentation grids and confirms the finding lies inside the supplied mask.

In AR, swipe left or right to turn the model and up or down to tilt it. **Zoom out** and **Zoom in** adjust its scale. Tap the yellow marker or open **View MRI slices** to inspect the linked scan.

Select **Cutaway** and move **Cut height** to remove part of the brain shell while keeping the selected tumor surface visible. This reveals where the finding sits under the outer anatomy. Use **View MRI slices** for the original image planes and overlay.

## Identify a brain region

Tap the MRI brain surface in the browser or after placing it in AR. The viewer shows the nearest named CerebrA region within 6 mm in atlas space. Tapping the yellow finding marker still opens the linked MRI. The region name is an approximate atlas lookup based on a whole-brain affine fit. Points without a nearby atlas label stay unnamed.

Select **View tapped region on MRI** to center the three crosshairs on the surface point you tapped. The crosshairs follow the case coordinates. The displayed region name is looked up separately in the atlas.

The demo plays bundled English audio on a region tap, so it does not depend on an installed voice. **Read region** replays it when required by the browser. The overlap uses the supplied annotation even when the experimental AI prediction is selected. The on-screen transcript is always available.

The bundled English narrator uses Piper's Mike voice at a measured pace. The clips come from the demo's fixed text and play without device voices or an external service. The model card lists CC0 training data. To regenerate with Node.js 24, Python 3.12, and FFmpeg installed, run the following commands. [Pinned voice model card](https://huggingface.co/rhasspy/piper-voices/blob/cf910fb/en/en_US/mike/medium/MODEL_CARD) · [Piper package](https://pypi.org/project/piper-tts/1.9.0/)

```sh
mkdir -p case-input/speech-tools
python -m pip install piper-tts==1.9.0
voice_url=https://huggingface.co/rhasspy/piper-voices/resolve/cf910fb/en/en_US/mike/medium
curl -fL "$voice_url/en_US-mike-medium.onnx" -o case-input/speech-tools/en_US-mike-medium.onnx
curl -fL "$voice_url/en_US-mike-medium.onnx.json" -o case-input/speech-tools/en_US-mike-medium.onnx.json
node scripts/prepare_narration.mjs
```

The labels come from Manera, Dadar, Fonov, and Collins, [CerebrA](https://doi.org/10.12751/g-node.be5e62), CC0 1.0, distributed via [TemplateFlow MNI152NLin2009cSym](https://www.templateflow.org/templates/MNI152NLin2009cSym/). The matching MNI mask is used for fitting and its [copyright notice](public/reference/mni152/LICENSE.txt) accompanies the project. The public atlas label grid is subsampled to 2 mm. See [prepare_regions.py](scripts/prepare_regions.py) for the affine fit and export.

## Compare anatomy

Choose **Compare reference brain** in the browser to show the annotated case alongside the MNI152 average adult brain. The viewer applies the inverse of the case-to-CerebrA affine fit to the reference. Tap either brain to place matching purple dots on both models and show the approximate region name. Choose **View tapped region on MRI** to see the corresponding case point.

Use **Show inside** to switch the MRI brain between a translucent view of the orange tumor annotation and an opaque view of the outer surface. Select the finding to verify its location on the MRI slices.

The aligned reference uses the [ICBM152 nonlinear symmetric template](https://www.templateflow.org/templates/MNI152NLin2009cSym/), which shares the CerebrA coordinates. The registration aligns overall anatomy. Fine boundaries can still differ from the sample, especially near a finding. The [MNI license and copyright notice](public/reference/mni152/LICENSE.txt) accompany the reference surfaces.

With the preparation dependencies and the symmetric TemplateFlow inputs used by `prepare_regions.py`, regenerate the reference mesh in the atlas grid:

```sh
python scripts/prepare_reference.py case-input/tpl-MNI152NLin2009cSym_res-1_desc-brain_mask.nii.gz public/reference/mni152/symmetric-atlas-grid.glb --atlas-volume case-input/tpl-MNI152NLin2009cSym_atlas-CerebrA_res-1_dseg.nii.gz
```

## Sample provenance and preparation

UCSF Preoperative Diffuse Glioma MRI (UCSF-PDGM), case UCSF-PDGM-0004, from the University of California, San Francisco, via The Cancer Imaging Archive, [DOI 10.7937/tcia.bdgf-8v37](https://doi.org/10.7937/tcia.bdgf-8v37). The images and annotations are distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

We used the T1c volume and supplied segmentation from the [pinned UCSF-PDGM v5 mirror](https://huggingface.co/datasets/MedOtter/UCSF-PDGM/tree/e9372219cf1cd2fdd52260cd45f7514b4aa7638e/UCSF-PDGM-0004). The volumes are copied as provided. The viewer uses derived GLB surfaces from the skull-stripped MRI foreground and the union of the segmentation labels. The surfaces are smoothed and intended for visual orientation. The original voxel mask remains the source for slices.

To reproduce the export, download those two NIfTI files and run the preprocessing script locally:

```sh
python -m pip install nibabel==5.5.0 numpy==2.5.5 scipy==1.18.1 scikit-image==0.26.0 trimesh==5.2.2
python scripts/prepare_case.py case-input/UCSF-PDGM-0004_T1c.nii.gz case-input/UCSF-PDGM-0004_tumor_segmentation.nii.gz public/cases/ucsf-0004
```

## Publish the HTTPS preview

In the public GitHub repository, choose **Settings → Pages → Build and deployment → GitHub Actions**. Push to `main` or run **Test and publish viewer** from the Actions tab. The deployment job links to the HTTPS preview. Pull requests run the install, tests, and build without publishing.
