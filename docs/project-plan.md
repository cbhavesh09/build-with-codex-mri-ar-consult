# AR brain scan viewer

## Understand

A doctor explaining an annotated brain finding needs to connect a location on an MRI slice to the patient's mental picture of the brain. A patient needs to follow that explanation and revisit it. This demo tests whether a shared 3D view, linked source slices, and plain-language narration support that conversation.

- Doctor workflow. Open the sample case, select the finding, verify its location in the axial, coronal, and sagittal views, and show its annotation source.
- Patient workflow. Open the same finding in consultation mode, read or listen to the explanation, and bookmark the view on the device.
- Android workflow. Preview and place the model on a tabletop, rotate or scale it, then select the same finding. The regular browser viewer is the fallback.

## Plan

Use React, TypeScript, and Vite for the static app. Three.js renders the GLB meshes in browser and WebXR modes. NiiVue displays the NIfTI scan and segmentation. Prepare assets locally with 3D Slicer and Python. Ship reviewed text with the case and use browser speech when a device voice is available. Deploy to GitHub Pages with GitHub Actions.

The case manifest carries the scan, mesh, and annotation provenance, finding IDs, scan-space points in millimetres, and explicit voxel-to-scan and scan-to-mesh transforms. A shared finding ID drives the slice and model selections. The AR pose is applied to the model and its markers together.

### Acceptance criteria

- The public demo opens without sign-in and loads a published, attributed sample case. Verify redistribution terms for each included volume, segmentation, derivative mesh, and reference brain.
- Selecting a finding jumps to the designated point in all three scan planes. Verify orientation with an asymmetric landmark and confirm the point is inside the intended segmentation.
- On a supported Android phone, place and reset the tabletop model. Verify markers follow rotation and scaling and the selected finding remains selected when returning to slices.
- Without AR, the browser supports model rotation and zoom, linked cross-sections, the annotation source, and the side-by-side reference brain.
- Switching to consultation mode preserves the finding. The transcript is always visible there, playback is optional, and a saved local bookmark restores the selection and camera angle.
- Public GitHub Actions validates the case bundle, runs tests, and deploys the demo. Verify the published link signed out and document local setup.

### First case and open checks

The preferred MRI source is [TCIA UCSF-PDGM](https://www.cancerimagingarchive.net/collection/ucsf-pdgm/). TCIA lists the MRI and annotations under CC BY 4.0. The primary download is collection-sized, so use a per-case download where available and verify the exact files and source version. Check that the chosen MRI and supplied mask align, record attribution and mesh derivation, and publish only the needed assets. The reference brain is a separate asset choice with its own license check.

Workshop attendance was 2 December 2026. The one-month submission deadline is 2 January 2027. The [challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code) gives the deadline relative to attendance and does not specify a cutoff time.

The primary AR test phone is the Xiaomi Redmi Note 9 Pro. It appears in [Google's ARCore supported device list](https://developers.google.com/ar/devices). Use Chrome and Google Play Services for AR for the physical test. Require WebXR hit testing for tabletop placement and keep depth optional. Record whether the phone starts an immersive session, finds a table, and keeps a placed object stable. Marker selection and alignment follow once the viewer is in place.

Local CT preparation, registered overlays, longitudinal comparisons, and AR cross-sections follow the first end-to-end case.
