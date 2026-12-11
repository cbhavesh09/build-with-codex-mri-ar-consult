import { useState, type FormEvent } from 'react';
import { Slices } from './slices';
import { LocalSurface } from './local-surface';
import { LocalCaseSurface } from './local-case-surface';
import type { LocalCaseFiles } from './local-case';
import type { Point3 } from './coordinates';

type LocalMriFiles = { scan: File; prior?: File; mask?: File; brain?: File; finding?: File; linked?: LocalCaseFiles };

export function LocalMri() {
  const [files, setFiles] = useState<LocalMriFiles>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [focus, setFocus] = useState<Point3>();
  const [selection, setSelection] = useState(0);

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const scan = data.get('scan');
    const mask = data.get('annotation');
    const priorInput = data.get('prior');
    const brainInput = data.get('brain');
    const findingInput = data.get('finding');
    const manifestInput = data.get('manifest');
    if (!(scan instanceof File) || !scan.size || !/\.nii(\.gz)?$/i.test(scan.name)) {
      setError('Choose an MRI volume in .nii or .nii.gz format.');
      return;
    }
    const annotation = mask instanceof File && mask.size ? mask : undefined;
    const prior = priorInput instanceof File && priorInput.size ? priorInput : undefined;
    if (prior && !/\.nii(\.gz)?$/i.test(prior.name)) {
      setError('Choose a prior MRI in .nii or .nii.gz format.');
      return;
    }
    if (annotation && !/\.nii(\.gz)?$/i.test(annotation.name)) {
      setError('Choose a NIfTI annotation or leave the annotation field empty.');
      return;
    }
    const brain = brainInput instanceof File && brainInput.size ? brainInput : undefined;
    const finding = findingInput instanceof File && findingInput.size ? findingInput : undefined;
    if ([brain, finding].some((file) => file && !/\.glb$/i.test(file.name))) {
      setError('Choose self-contained GLB files for the surfaces.');
      return;
    }
    if (finding && !brain) {
      setError('Choose the matching brain surface alongside the finding surface.');
      return;
    }
    const manifest = manifestInput instanceof File && manifestInput.size ? manifestInput : undefined;
    if (manifest && (!brain || !finding || !annotation)) {
      setError('To use case.json, select the MRI, annotation, brain, and finding files from the same export.');
      return;
    }
    const linked = manifest && brain && finding && annotation
      ? { scan, mask: annotation, brain, finding, manifest }
      : undefined;
    setError('');
    setFocus(undefined);
    setFiles({ scan, prior, mask: annotation, brain, finding, linked });
    setRevision((value) => value + 1);
  }

  return (
    <section aria-labelledby="local-mri-heading">
      <h2 id="local-mri-heading">Local MRI viewer</h2>
      <p>Open a 3D NIfTI scan and, optionally, an annotation on the same spatial grid. Both files stay on this device.</p>
      <form onSubmit={open}>
        <div className="file-fields">
          <label>MRI volume <input name="scan" type="file" accept=".nii,.gz" required /></label>
          <label>Annotation (optional) <input name="annotation" type="file" accept=".nii,.gz" /></label>
        </div>
        <details>
          <summary>Compare with a prior MRI</summary>
          <p>Choose a prior scan on the current scan’s grid. If the scans are unaligned,
            use the <a href="https://github.com/cbhavesh09/build-with-codex-mri-ar-consult#align-a-prior-mri-automatically">local automatic alignment command</a> first.
          </p>
          <div className="file-fields">
            <label>Prior MRI <input name="prior" type="file" accept=".nii,.gz" /></label>
          </div>
        </details>
        <details>
          <summary>Add 3D surfaces from the same export</summary>
          <div className="file-fields">
            <label>Brain surface <input name="brain" type="file" accept=".glb" /></label>
            <label>Finding surface (optional) <input name="finding" type="file" accept=".glb" /></label>
            <label>Case manifest for linked AR (optional) <input name="manifest" type="file" accept=".json" /></label>
          </div>
        </details>
        <div className="actions">
          <button type="submit">Open local MRI</button>
          {files && <button type="reset" onClick={() => { setFiles(undefined); setError(''); }}>Close local MRI</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {files?.linked && (
        <LocalCaseSurface key={`ar-${revision}`} files={files.linked} onFinding={(point) => {
          setFocus(point);
          setSelection((value) => value + 1);
        }} />
      )}
      {files?.brain && !files.linked && (
        <LocalSurface key={`surface-${revision}`} title="Local MRI 3D surfaces" file={files.brain} finding={files.finding} />
      )}
      {files && <Slices key={revision} localMri={files} focus={focus} selection={selection} />}
    </section>
  );
}
