# Build with Codex challenge

Apply these instructions to each project request through submission. Use the checklist relevant to the current work and keep outstanding items visible. The entrant builds individually, starts a new project within the challenge window, and submits within one month of their workshop attendance date. Use the confirmed workshop date to set the deadline.

## Project scope

- Build a browser-based brain scan and findings viewer for doctor-patient consultations. Use React, TypeScript, Vite, Three.js, WebXR, NiiVue, and local case preparation with 3D Slicer and Python.
- Start with one annotated MRI sample. Link original scan slices to finding markers in the browser and Android AR. Use existing annotations for findings and reviewed text for patient explanations.
- Target a free GitHub Pages release with a regular browser viewer for devices without AR. Keep scan preparation local and the deployed demo independent of live AI APIs.
- Check redistribution terms for scans, segmentations, and reference atlases before publishing. Exclude confidential employer code, customer or private patient data, and credentials from the repository, demo, and evidence pack.

## Lifecycle and evidence

Keep `docs/codex-evidence.md` current as project work progresses. For meaningful Codex use, record the task, capability, model and reasoning effort when known, why the choice fit, and the resulting artifact or verification. Report unknown settings as unknown. Preserve meaningful commit history and link evidence to commits, tests, reviews, and deployment runs where available.

| Stage | Expected evidence |
| --- | --- |
| Understand | Problem statement and doctor and patient workflows. |
| Plan | Scope, architecture decisions, and acceptance criteria. |
| Build | Working case preparation and viewer changes with commit history. |
| Test | Automated checks for case bundles and coordinate transforms, plus physical Android AR and browser fallback verification. |
| Review | Review findings and fixes, including scan orientation and marker alignment. |
| Document | Setup and demo instructions, case provenance, and supported devices. |
| Ship | Public demo URL or runnable release and verification that a judge can open it. |
| Automate | GitHub Actions test, case validation, and deployment workflow with run evidence. |

## Submission checklist

- Public GitHub repository with source code, commit history, `AGENTS.md`, and tests.
- Accessible Codex evidence pack link covering all eight stages, capabilities, and models used.
- Live project URL or runnable release with clear setup instructions.
- Submission form details include the entrant's name, email, registered Codex account email, workshop attendance date, project title, and the three links above.

[Official challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code) · [Submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform)
