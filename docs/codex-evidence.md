# Codex evidence pack

**BrainLens AR** is an MRI and CT consultation viewer. The public demo opens with an interactive MRI preview, two built-in CT samples, and an optional quick guide. The submission deadline is **2 January 2027**, one month from the confirmed workshop date of 2 December 2026.

| Stage | Evidence |
| --- | --- |
| Understand | [Doctor and patient workflows](project-plan.md#understand) |
| Plan | [Architecture, coordinate conventions, and acceptance criteria](project-plan.md#plan) |
| Build | [Viewer and case-preparation source](../README.md#run-locally) and [commit history](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/commits/main/) |
| Test | [Automated case and coordinate tests](../tests/mri-case.test.ts) and [Redmi and browser verification](#submission-verification) |
| Review | [Orientation and marker placement review](#review-and-document) and [CT coverage review](#ct-model-coverage-and-phantom-anatomy) |
| Document | [Judge walkthrough, setup, and data provenance](../README.md) |
| Ship | [Public HTTPS demo](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/) and [CT sample release](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/commit/d4e0d04) |
| Automate | [GitHub Actions workflow](../.github/workflows/pages.yml) and [passing release run](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48732463233) |

## Understand and Plan

- Task. Define the doctor and patient workflows, choose a deployment architecture, convert it into release criteria, and identify a candidate MRI case.
- Capability and fit. Used Codex chat for scope and architecture decisions, web lookup to check official challenge, deployment, and dataset sources, and workspace editing to preserve the decisions for implementation.
- Model and reasoning effort. The exact settings used for this work are unknown.
- Evidence. [Repository instructions](../AGENTS.md), [project plan and acceptance criteria](project-plan.md), and [TCIA MRI and annotation source](https://www.cancerimagingarchive.net/collection/ucsf-pdgm/).
- Status. Workshop attendance was 2 December 2026 and the submission deadline is 2 January 2027. Codex checked Google's [ARCore supported device list](https://developers.google.com/ar/devices) for the Redmi Note 9 Pro. Case provenance and physical Android placement results are documented below.

## Build and Test

- Task. Build a synthetic WebXR placement prototype before bringing in scan assets.
- Capability and fit. Used Codex workspace editing to implement one shared Three.js scene and shell tooling to install dependencies, check types, and build the static bundle.
- Model and reasoning effort. Unknown.
- Evidence. [Viewer code](../src/viewer.ts) and [run and device smoke-test steps](../README.md).
- Verification. The TypeScript check and Vite production build passed. Browser interaction and physical Android placement still need runtime verification.

### Finding coordinates

- Task. Use one synthetic scan-space finding for both its mesh marker and its location on a scan grid.
- Capability and fit. Codex used workspace editing to share the transform code with the viewer and Node tests to check an axis reflection, axis reordering, and a singular transform.
- Model and reasoning effort. Unknown.
- Evidence. [Coordinate mapping](../src/coordinates.ts) and [automated tests](../tests/coordinates.test.ts).
- Verification scope. The tests cover the transform math with synthetic inputs. Real MRI alignment and device interaction remain pending.

## Automate

- Task. Prepare pull-request checks and GitHub Pages publishing for the Android HTTPS preview.
- Capability and fit. Codex checked GitHub's deployment documentation, authored the workflow, and used shell commands to verify the equivalent test and build steps locally.
- Model and reasoning effort. Unknown.
- Evidence. [GitHub Actions workflow](../.github/workflows/pages.yml) and [Pages setup](../README.md#publish-the-https-preview).
- Verification. GitHub Actions passed the frozen install, coordinate tests, production build, and Pages deployment in [run 48064087385](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48064087385).

## Ship

- Published the synthetic placement prototype from commit `ee31948` to the [public HTTPS preview](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/) and verified an unauthenticated HTTP 200 response.
- The annotated MRI and in-AR axial preview are live. The Pages check fetched both the viewer bundle and bundled MRI without signing in. [Axial preview deployment](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48728712671).

### Android startup follow-up

- The user reported that AR briefly opened and closed on a Redmi Note 9 Pro in Chrome and Brave with permissions granted.
- Codex inspected the installed Three.js source and found that it requested `local-floor` by default, although the app had not negotiated that feature. The viewer now explicitly uses `local`; tabletop placement still uses the hit-test pose.
- The browser now identifies the failing startup stage if AR cannot open. The user confirmed that the [updated preview](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/?check=6695040) worked on their Redmi Note 9 Pro after commit `6695040`. The retest was reported by the user. Individual placement and marker interaction steps were not reported separately. Model and reasoning effort are unknown.

### First annotated MRI case

- Task. Prepare a publishable MRI case, derive brain and tumor meshes, and link the 3D finding to the source slices.
- Capability and fit. Codex used web lookup for provenance, shell tools to fetch the pinned sample and verify its NIfTI geometry, and workspace editing to integrate NiiVue and retain Three.js WebXR.
- Model and reasoning effort. Unknown.
- Evidence. [Case provenance](../README.md#sample-provenance-and-preparation), [export script](../scripts/prepare_case.py), and [slice view](../src/slices.tsx).
- Verification. The 240 × 240 × 155 MRI and mask share an affine. The selected voxel (164, 151, 107) is inside label 1. Coordinate tests, TypeScript, and the production build passed. The subsequent Redmi checks are recorded below.

### Consultation mode and bookmarks

- Task. Preserve the selected finding while presenting a plain-language transcript and optional read-aloud, and allow the browser camera to be restored later.
- Capability and fit. Codex edited the viewer and used shell verification. The explanation is fixed and grounded in the included annotation. Browser speech uses an installed English device voice and bookmarks use local storage.
- Model and reasoning effort. Unknown.
- Evidence. [Consultation panel](../src/consultation.tsx), [bookmark storage](../src/bookmark.ts), and [successful Pages deployment](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48515532786).
- Physical test. On 10 December 2026 the entrant confirmed testing the consultation and saved-view update on their phone, previously identified as the Redmi Note 9 Pro. Individual speech, marker alignment, and annotated AR steps were not reported separately.

### AR placement and selection follow-up

- The entrant reported that immersive AR hid the viewer controls and taps moved the placed model.
- Codex reviewed the XR event flow and separated placement from finding selection. It added an optional DOM overlay with explicit Reposition and MRI slice controls, plus a direct return to the scan when the marker is selected on devices without the overlay.
- Model and reasoning effort are unknown. The entrant confirmed on their Redmi Note 9 Pro that tapping empty space leaves the model in place and tapping the marker lets them open the MRI slices. [Deployment tested](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48517127513).

### Case-bundle regression check

- Task. Verify the published scan, annotation, and case transform together before each deployment.
- Capability and fit. Codex inspected the NIfTI headers and added a Node test that runs in the existing GitHub Actions workflow. It compares the scan and mask dimensions and sforms, checks the manifest affine, and samples the corresponding annotation voxel.
- Model and reasoning effort. Unknown.
- Evidence. [MRI case test](../tests/mri-case.test.ts). The test verifies asset geometry and the mask lookup. The entrant also confirmed that the rendered crosshair lands inside the highlighted region in all three slice views.

### AR exit and model controls

- The entrant reported that the 3D view needed a tap to reappear after opening the MRI slices from AR, and that AR lacked rotation and zoom.
- Codex read the installed Three.js teardown code and restored the browser camera and redrew after the renderer's session-end event. The camera overlay now has rotation and zoom controls for the placed model. The original marker stays attached as the model changes.
- Model and reasoning effort are unknown. The entrant confirmed on the Redmi Note 9 Pro that the 3D model appears immediately after opening the MRI slices and that rotation and zoom work in AR. [Deployment tested](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48519009657).

### Reference brain comparison

- Task. Add a side-by-side anatomy reference to the browser viewer.
- Capability and fit. Codex checked the template's redistribution terms, used shell and Python tooling to derive a shareable surface, and wired it into the existing Three.js scene so both brains share the browser camera. The reference stays outside tabletop AR.
- Model and reasoning effort. Unknown.
- Evidence. [Comparison and provenance](../README.md#compare-anatomy), [reference export script](../scripts/prepare_reference.py), and [MNI license](../public/reference/mni152/LICENSE.txt).
- Physical review. The entrant confirmed side-by-side rendering on the Redmi Note 9 Pro and reported that the case surface was too faint, the reference color distracted, and the visual difference was unclear.
- Follow-up. Codex increased the case surface opacity, used a neutral reference color, added a legend, and provided a toggle between solid and translucent case surfaces. The entrant confirmed improved surface and tumor visibility on the Redmi.
- The entrant verified horizontal and vertical swipes on the Redmi Note 9 Pro and confirmed that tapping the yellow marker still opens the MRI slices. Codex implemented the two-axis gesture and retained short taps for selecting findings. Model and reasoning effort are unknown.

## Review and Document

- Task. Review the assets shipped in the public demo and document how a judge can verify the finding.
- Capability and fit. Codex reviewed the packaged case and the existing Actions test entry point, then added a regression check for the published GLB files and the required reference copyright notice. This catches missing or truncated mesh exports and a missing notice before Pages publication.
- Model and reasoning effort. Unknown.
- Evidence. [Release asset checks](../tests/mri-case.test.ts), [judge walkthrough](../README.md#judge-walkthrough), and [deployment pipeline](../.github/workflows/pages.yml).

### Local CT import

- Task. Convert a standard CT series locally and open the resulting volume in the browser. Use a generated phantom until a real CT series is cleared for redistribution.
- Capability and fit. Codex checked data and model sources, implemented DICOM geometry and intensity conversion with Python, reused the browser slice renderer, and added automated checks for reverse file order, Hounsfield units, orientation, and missing slices.
- Model and reasoning effort. Unknown.
- Evidence. [Importer](../scripts/import_ct.py), [synthetic DICOM fixture and tests](../tests/test_import_ct.py), and [local CT instructions](../README.md#import-ct-locally).
- Status. The synthetic fixture checks DICOM import. The separate real CT source is already in NIfTI format.

### Real head CT reconstruction

- Task. Reconstruct a surface from a real, redistribution-permitted head CT.
- Capability and fit. Codex verified the source license and checksum, used Python to crop the superior skull and derive a bone-threshold mesh, and added a local file picker for the interactive surface. The export produced 256 × 256 × 35 voxels and a 94,924-triangle surface.
- Model and reasoning effort. Unknown.
- Evidence. [Source and reproduction steps](../README.md#real-head-ct-reconstruction) and [surface exporter](../scripts/prepare_ct_surface.py). The real scan and derived assets are kept in local ignored storage. The annotated MRI remains the tumor example.

### CPU MRI segmentation experiment

- Task. Check whether a free pretrained model can segment one annotated MRI locally.
- Capability and fit. Codex inspected the official MONAI bundle, implemented its channel order and nonzero per-sequence normalization, ran a CPU sliding-window experiment, and compared the thresholded prediction with the supplied mask.
- Model and reasoning effort. The Codex model and reasoning effort are unknown. The imaging model was MONAI BraTS SegResNet, checkpoint revision `370f7f9d062745fbac445e7fe6d6616d35df04ec`.
- Evidence. [Reproduction and metrics](../README.md#local-mri-segmentation-experiment) and [experiment script](../scripts/segment_mri_experiment.py). Whole-tumor Dice was 0.911 on UCSF-PDGM-0004. The 63.5-second CPU run is a one-case feasibility check.
- Viewer follow-up. Codex added a local-file overlay comparison that checks the prediction's spatial grid before display and toggles opacity in the existing slice viewer so the crosshair is preserved. The entrant confirmed the switch on a Redmi Note 9 Pro. The generated prediction remains local.
- 3D and AR follow-up. Codex used the same NiiVue grid and scan-to-mesh transform to generate a surface and a marker from positive voxels in the local prediction. The actual local mask produced 18,636 triangles and a marker inside the prediction. The entrant verified on a Redmi Note 9 Pro that the AI prediction switches in both 3D and AR and that its marker opens the correct MRI slices. [Surface generation](../src/prediction-surface.ts) · [Regression test](../tests/mri-case.test.ts). The model and reasoning effort are unknown.

### Tabletop cutaway

- Task. Add a movable cross-section to the placed 3D case, including whichever finding surface is selected.
- Capability and fit. Codex wired the model-local clipping plane into the shared Three.js renderer and reused the WebXR overlay for the slider. The render loop transforms the plane with the model, and AR exit restores the full browser model.
- Model and reasoning effort. Unknown.
- Evidence. [Viewer](../src/viewer.ts) and [AR walkthrough](../README.md#redmi-note-9-pro-smoke-test). The entrant confirmed the AR cutaway worked on the Redmi Note 9 Pro.

### Surface anatomy labels

- Task. Show an anatomical name after the user taps either the browser or tabletop model.
- Capability and fit. Codex verified the atlas release terms, fit the MRI outline to the matching MNI template, and used the existing ray picker to map the hit to the closest nearby atlas label. Marker taps retain priority.
- Model and reasoning effort. Unknown.
- Evidence. [Atlas attribution and interaction](../README.md#identify-a-brain-region) and [registration and export](../scripts/prepare_regions.py). Whole-brain outline Dice was 0.955. The automated check verifies left and right atlas labels and a distant unlabeled point. Outline overlap does not verify individual anatomical boundaries. The entrant confirmed region names appear in AR on the Redmi Note 9 Pro.
- Narration follow-up. Codex mapped the supplied tumor mask into atlas space to identify overlapping regions and reused device speech to read explanations on tap. Explanations remain visible, and replay is available in both modes. The Codex model and reasoning effort are unknown. Physical verification of automatic playback is pending.
- Redmi feedback. The browser reported no English device voice, and the entrant asked why the cutaway hid part of the tumor and what a region without overlap meant. Codex generated bundled English clips with eSpeak NG, clarified the transcript, and scoped clipping to the anatomical brain shell so the finding remains visible. [Audio generation](../scripts/prepare_narration.mjs) · [AR walkthrough](../README.md#redmi-note-9-pro-smoke-test). The Codex model and reasoning effort are unknown. Physical retest is pending.
- Linked region slices. Codex added the inverse scan-to-mesh transform so a 3D or AR surface hit can set the source MRI crosshair. The lookup uses the case coordinates independently of the approximate atlas name. An automated round-trip assertion checks the bundled case transform. The entrant verified on a Redmi Note 9 Pro that the crosshairs go to the tapped point. Model and reasoning effort are unknown.
- Aligned comparison. Codex exported the symmetric MNI template surface in the CerebrA label grid and applied the existing inverse affine in the browser. Taps on either brain now share one comparison point and one region lookup. The reference geometry itself contains only the public template. [Comparison instructions and limitations](../README.md#compare-anatomy). Model and reasoning effort are unknown. Physical verification is pending.

### Printable consultation summary

- Task. Provide a local summary for discussing the sample. Include the supplied annotation source, the active overlay, and the approximate atlas region and scan point when selected.
- Capability and fit. Codex reused the viewer and consultation state and used print CSS so the browser produces a text summary without a backend.
- Model and reasoning effort. Unknown.
- Evidence. [Summary component](../src/consultation-summary.tsx) and [judge walkthrough](../README.md#judge-walkthrough). Phone print verification is pending.

### Local MRI files

- Task. Let users inspect a different MRI volume and a matching optional annotation without sending files to a server.
- Capability and fit. Codex reused NiiVue and the existing grid check. The viewer opens a local file URL, rejects mismatched annotation geometry, and separates local files from the prepared demonstration case.
- Model and reasoning effort. Unknown.
- Evidence. [Local controls](../src/local-mri.tsx), [slice loader](../src/slices.tsx), and [setup instructions](../README.md#open-an-mri-locally). Browser and phone runtime verification are pending.
- Local 3D follow-up. Codex generalized the existing CT surface renderer, kept local GLB resources self-contained, and connected the MRI export script to optional brain and finding surfaces. The two meshes retain their exported spatial relationship. Model and reasoning effort are unknown. [Local MRI 3D walkthrough](../README.md#open-an-mri-locally).

### Imported-case AR and optional Gemini

- Task. Reuse tabletop placement and marker navigation for a locally prepared case, exercise the export on a second sample, and offer an optional Gemini explanation of the bundled case.
- Capability and fit. Codex added file checksums to the exporter, reused the shared Three.js WebXR viewer, prepared UCSF-PDGM-0005 locally, and tested the fixed-text Gemini request using a mocked response. Imported files are not sent in the Gemini request.
- Model and reasoning effort. Codex model and reasoning effort are unknown. The optional text model is Gemini 3.5 Flash-Lite. MONAI remains the separate local segmentation model.
- Evidence. [Local AR walkthrough](../README.md#open-an-mri-locally) · [Viewer tests](../tests/mri-case.test.ts). The imported-case Redmi interaction is pending.
- Verification. Both local exports passed the four-file checksum check. The second case's marked point is voxel (88, 138, 86) in label 2. MONAI yielded whole-tumor Dice 0.809 in 62.9 seconds on CPU for case 0005. Google accepted the Pages origin and key header on a credential-free CORS preflight. The browser test used a mocked generation response.
- Credential handling follow-up. Codex removed the visitor key form and moved the optional API call to a Pages build step authenticated by an Actions secret. The browser only reads a generated explanation file. The fixed explanation is available without any external API. Model and reasoning effort are unknown.
- Deployment verification. GitHub Actions received the masked repository secret, but Google rejected generation with HTTP 403. The [diagnostic build](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48624286866) published the built-in fallback. The browser has no key input. The deployment logs report the HTTP status and only allowlisted reason codes.
- Provider change. The entrant reported that Google required a paid plan. Codex moved the deployment-only request to Groq's GPT-OSS 20B and checked the fixed-text request shape with a mock response. The build uses low model reasoning effort for a short paraphrase. Codex model and reasoning effort are unknown. The public viewer still uses the built-in explanation until Groq generation succeeds. [Groq setup](../README.md#groq-explanation-for-the-demo).
- Live Groq verification. After the entrant configured the repository secret, Codex dispatched [run 48714968338](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48714968338) and verified that the public explanation identifies Groq and GPT-OSS 20B and contains generated text. The public Consultation bundle contains the Groq explanation control and no provider request or key prompt.
- The entrant confirmed on a Redmi Note 9 Pro that Consultation mode displays the Groq explanation without asking for a key.

### Local follow-up scan comparison

- Task. Let the user switch between a current and a prior MRI at the same crosshair position.
- Capability and fit. Codex reused NiiVue's grid check and volume stack so both scans stay local and share the same viewport. The comparison requires prealigned files. The optional annotation appears only on the current scan.
- Model and reasoning effort. Unknown.
- Evidence. [Local MRI walkthrough](../README.md#open-an-mri-locally) and [slice viewer](../src/slices.tsx). The entrant verified current/prior switching on a Redmi Note 9 Pro.

### Automatic local MRI alignment

- Task. Estimate alignment of a prior and current MRI and export the prior on the grid required by the comparison viewer.
- Capability and fit. Codex verified SimpleITK's transform direction, implemented multi-resolution rigid registration locally, and added tests with a known physical transform and invalid input. The generated prior can be opened by the existing browser viewer.
- Model and reasoning effort. Unknown.
- Evidence. [Alignment instructions](../README.md#align-a-prior-mri-automatically), [script](../scripts/align_mri.py), and [registration tests](../tests/test_align_mri.py).
- Verification. Codex ran the command on a rotated, shifted, and cropped copy of the public sample. The result matched the current grid. Three landmarks were within 0.42 mm of the known transform. This check used simulated motion on one sample. The imported output still needs a phone check.
- Visual alignment follow-up. Codex added a **Blend scans** control using the existing registered volume stack. The annotation is hidden during blending so the anatomy is visible. The entrant confirmed on Redmi that the slider works and the crosshair stays in place. Model and reasoning effort are unknown.

### Local CT tabletop AR

- Task. Show an exported CT skull surface in tabletop AR while keeping the GLB local.
- Capability and fit. Codex reused the imported-MRI AR controls and made the finding marker optional for unannotated surfaces. The same local file works in the ordinary 3D view.
- Model and reasoning effort. Unknown.
- Evidence. [CT instructions](../README.md#real-head-ct-reconstruction) and [local AR viewer](../src/local-case-surface.tsx). The entrant verified CT tabletop placement, swipe rotation, and zoom on the Redmi Note 9 Pro.
- Linked CT follow-up. Codex exported a checksummed CT manifest and reused surface ray picking and the inverse scan-to-mesh transform to center CT slices. The entrant confirmed on Redmi that tapping the CT skull in AR opens the correct slices. Model and reasoning effort are unknown. [Exporter](../scripts/prepare_ct_surface.py) · [CT mapping and mismatch checks](../tests/mri-case.test.ts).

### Axial MRI preview in tabletop AR

- Task. Keep the tabletop model visible while showing the axial image at the tapped point. Keep the public demo usable without setup files.
- Capability and fit. Codex reused the WebXR DOM overlay, NiiVue's reoriented voxel grid, and the existing scan-to-mesh mapping. The preview uses the bundled MRI. The prediction picker is available in development builds, and local scan tools sit under a collapsed section.
- Model and reasoning effort. Unknown.
- Evidence. The production build and 11 tests passed. Decoding the bundled MRI mapped the finding to slice 108 in the display and produced a 240 × 240 image. The Redmi overlay retest is pending. [AR preview](../src/ar-axial.tsx) · [Axial coordinate test](../tests/mri-case.test.ts) · [Android test steps](../README.md#redmi-note-9-pro-smoke-test).

### Three-plane AR and setup-free CT demo

- Task. Complete the three scan planes in AR and provide a browser and tabletop CT demo that loads without setup files.
- Capability and fit. Codex extended slice sampling to the coronal and sagittal planes and reused the checksummed CT linker with a generated phantom. The generator uses geometric shapes and reads no source scan. The public MRI demo continues to use the supplied annotation. Research inference remains reproducible through the development workflow.
- Model and reasoning effort. Unknown.
- Evidence. The coordinate tests cover shared scan points across planes. The CT bundle test checks the NIfTI header and verifies scan and mesh checksums through the normal CT loader. The new AR controls and phantom still need a physical Redmi pass. [Generator](../scripts/prepare_synthetic_head.py) · [Tests](../tests/mri-case.test.ts) · [Demo steps](../README.md#redmi-note-9-pro-smoke-test).

## Submission links

- [Public repository and commit history](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult)
- [Codex evidence pack](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/blob/main/docs/codex-evidence.md)
- [Live viewer](https://cbhavesh09.github.io/build-with-codex-mri-ar-consult/) and [setup instructions](../README.md#run-locally)
- The form requires the entrant's name, email, registered Codex account email, workshop date of 2 December 2026, project title, and the links above. [Challenge instructions](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)

## Judge-ready samples and walkthrough

- The entrant confirmed that all three scan planes worked in AR on the Redmi Note 9 Pro for the MRI and synthetic CT.
- Codex verified the original public CT file against Zenodo's published MD5 and the derived assets against their case manifest. After the entrant explicitly approved publication, a new review allowed staging the cropped CT, its skull mesh, and the segmentation-only research prediction for the existing public MRI. [CT source and license](https://zenodo.org/records/3374839) · [MRI source](https://www.cancerimagingarchive.net/collection/ucsf-pdgm/) · [MONAI bundle license](https://huggingface.co/MONAI/brats_mri_segmentation/blob/370f7f9d062745fbac445e7fe6d6616d35df04ec/LICENSE).
- Codex added an on-demand CT sample library, used the existing overlay pipeline to make the MRI comparison available without an upload, and built a skippable and replayable walkthrough. Model and reasoning effort are unknown. [Walkthrough](../src/walkthrough.tsx) · [Case checks](../tests/mri-case.test.ts).
- Verification. All 15 viewer tests and the production build passed. Headless Chrome at a 393 px mobile viewport verified guide progression, skip persistence, replay, bundled MRI overlay switching, and real CT loading. The redesigned release and real CT AR still need a physical Redmi pass.

### CT model coverage and phantom anatomy

- The entrant asked to replace the upper-skull crop and make the oval phantom more recognizable. Codex inspected front and side depth projections of the generated volumes. The real scan includes the orbits and nasal opening and ends above the lower jaw. The geometric phantom now has eye sockets, cheekbones, a nasal opening, and a jaw.
- Codex retained all available scan levels in a subsampled bone-only derivative, omitted soft tissue, and used a fresh NIfTI header. Publication review approved staging the updated derivative. The demo uses sample-specific CT windows, and the AR preview applies physical voxel spacing to its display aspect ratio. Model and reasoning effort are unknown. [CT source](https://zenodo.org/records/3374839) · [Exporter](../scripts/prepare_ct_surface.py) · [Phantom generator](../scripts/prepare_synthetic_head.py) · [Bundle tests](../tests/mri-case.test.ts).

## Submission verification

- The entrant confirmed on the Redmi Note 9 Pro that the updated real and synthetic CT samples work in AR and that tapping the skull opens the linked slices. The entrant previously confirmed axial, coronal, and sagittal previews for MRI and synthetic CT on the same phone.
- Headless Chrome verified the mobile layout, guide skip and replay, bundled MRI overlay switching, and real CT loading in the browser viewer. The public CT volumes and meshes matched the checksums in the released case manifests. [Judge walkthrough](../README.md#judge-walkthrough) · [CT release](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/commit/d4e0d04).
- The release passed 15 viewer tests, four Python case-preparation tests, the production build, and the GitHub Pages deployment. Codex used shell automation, browser verification, repository editing, and release checks. The model and reasoning effort were unavailable to verify. [Release workflow](https://github.com/cbhavesh09/build-with-codex-mri-ar-consult/actions/runs/48732463233).

### First-visit design review

- Entrant feedback identified unclear purpose and audience, inconsistent spacing, and a dark first screen with few visual cues. Codex redesigned the first visit around a live 3D MRI preview, direct actions for reviewing and explaining findings, and a browsable workflow. The guide opens on demand, and the primary viewer and CT samples remain available without setup.
- Codex edited React and responsive CSS. Chrome verified desktop and mobile layouts, the guide, MRI reference comparison, bundled prediction, focus on the patient explanation, print layout, and real CT loading. Model and reasoning effort are unknown. [Judge walkthrough](../README.md#judge-walkthrough) · [Viewer](../src/main.tsx) · [Guide](../src/walkthrough.tsx).

### Scan contrast and consultation feedback

- The entrant supplied screenshots showing that scan labels and controls became difficult to read after loading MRI or CT. Codex traced this to NiiVue applying black to its canvas parent and isolated it in a dedicated image frame. The surrounding controls keep their light theme, and slice orientation labels use a brighter color.
- Codex styled native file selectors and added consistent action icons and a favicon. The Groq text paraphrased the public case description, so Codex replaced its UI with a guide to the scan planes and removed its Pages generation step. The research prediction remains available. Model and reasoning effort are unknown. [Slice viewer](../src/slices.tsx) · [Consultation](../src/consultation.tsx) · [Pages workflow](../.github/workflows/pages.yml).

### Consultation narration

- The entrant requested a voice with a calmer consultation delivery. Codex replaced the synthesized region and consultation clips with local Piper narration from the same demo text, using a measured rate and pauses. The public app plays the finished MP3s in Chrome without an installed voice or API. Model and reasoning effort are unknown. [Voice provenance](https://huggingface.co/rhasspy/piper-voices/blob/cf910fb/en/en_US/mike/medium/MODEL_CARD) · [Rendering script](../scripts/render_narration.py).
- Codex rendered 104 clips, passed all 15 viewer tests, and verified start and stop playback of the new consultation audio in headless Chrome.

### Practice downloads for advanced scan tools

- Codex mapped the existing public MRI and CT assets to the file pickers and added a checksummed MRI manifest for linked AR. A simulated prior on the same MRI grid demonstrates blending. It uses a smoothed, intensity-adjusted copy of the published sample. Model and reasoning effort are unknown. [Download cards](../src/advanced-downloads.tsx) · [Local setup](../README.md#open-an-mri-locally) · [Case tests](../tests/mri-case.test.ts).
- All 16 viewer tests passed. Headless Chrome verified the direct section link, all 12 downloads, the full MRI import, the prior blend control, and the linked synthetic CT import.

- Documentation follow-up. Codex captured and reviewed three browser screenshots of the production build using the bundled public cases. The images show the MRI landing page, linked slices, and the real CT model. Model and reasoning effort are unknown. [README screenshots](../README.md#screenshots).
