import { useState, type FormEvent } from 'react';
import { Slices } from './slices';
import { LocalSurface } from './local-surface';

type LocalMriFiles = { scan: File; mask?: File; brain?: File; finding?: File };

export function LocalMri() {
  const [files, setFiles] = useState<LocalMriFiles>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const scan = data.get('scan');
    const mask = data.get('annotation');
    const brainInput = data.get('brain');
    const findingInput = data.get('finding');
    if (!(scan instanceof File) || !scan.size || !/\.nii(\.gz)?$/i.test(scan.name)) {
      setError('Choose an MRI volume in .nii or .nii.gz format.');
      return;
    }
    const annotation = mask instanceof File && mask.size ? mask : undefined;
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
    setError('');
    setFiles({ scan, mask: annotation, brain, finding });
    setRevision((value) => value + 1);
  }

  return (
    <section aria-labelledby="local-mri-heading">
      <h2 id="local-mri-heading">Local MRI viewer</h2>
      <p>Open a 3D NIfTI scan and, optionally, an annotation on the same spatial grid. Both files stay on this device.</p>
      <form onSubmit={open}>
        <div className="actions">
          <label>MRI volume <input name="scan" type="file" accept=".nii,.gz" required /></label>
          <label>Annotation (optional) <input name="annotation" type="file" accept=".nii,.gz" /></label>
        </div>
        <details>
          <summary>Add 3D surfaces from the same export</summary>
          <div className="actions">
            <label>Brain surface <input name="brain" type="file" accept=".glb" /></label>
            <label>Finding surface (optional) <input name="finding" type="file" accept=".glb" /></label>
          </div>
        </details>
        <div className="actions">
          <button type="submit">Open local MRI</button>
          {files && <button type="reset" onClick={() => { setFiles(undefined); setError(''); }}>Close local MRI</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {files?.brain && (
        <LocalSurface key={`surface-${revision}`} title="Local MRI 3D surfaces" file={files.brain} finding={files.finding} />
      )}
      {files && <Slices key={revision} localMri={files} />}
    </section>
  );
}
