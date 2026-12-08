# Brain Scan Viewer

The first prototype uses a synthetic model to test interactive 3D and tabletop AR. See the [project plan](docs/project-plan.md) and [Codex evidence pack](docs/codex-evidence.md).

## Run locally

With Node.js and pnpm installed, run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the localhost URL printed by Vite. Drag to rotate and scroll or pinch to zoom. Click the orange marker or use **Inspect sample marker** to see its coordinates on the synthetic scan grid. Run `pnpm test` (Node.js 24) for the coordinate tests and `pnpm build` for a type check and a static build in `dist/`.

## Redmi Note 9 Pro smoke test

Use the app's HTTPS URL in Chrome with Google Play Services for AR installed and enabled. Select **View in AR**, allow camera access, aim at a table until the placement ring appears, and tap. Walk around the model to check that it stays in place and that the orange marker stays on it. Tap another detected location to reposition. Exit AR and verify that drag and zoom work in the browser again.

Physical phone verification is pending.

## Publish the HTTPS preview

In the public GitHub repository, choose **Settings → Pages → Build and deployment → GitHub Actions**. Push to `main` or run **Test and publish viewer** from the Actions tab. The deployment job links to the HTTPS preview. Pull requests run the install, tests, and build without publishing.
