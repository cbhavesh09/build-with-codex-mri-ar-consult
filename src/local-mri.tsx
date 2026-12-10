import { useState, type FormEvent } from 'react';
import { Slices } from './slices';

type LocalMriFiles = { scan: File; mask?: File };

export function LocalMri() {
  const [files, setFiles] = useState<LocalMriFiles>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const scan = data.get('scan');
    const mask = data.get('annotation');
    if (!(scan instanceof File) || !scan.size || !/\.nii(\.gz)?$/i.test(scan.name)) {
      setError('Choose an MRI volume in .nii or .nii.gz format.');
      return;
    }
    const annotation = mask instanceof File && mask.size ? mask : undefined;
    if (annotation && !/\.nii(\.gz)?$/i.test(annotation.name)) {
      setError('Choose a NIfTI annotation or leave the annotation field empty.');
      return;
    }
    setError('');
    setFiles({ scan, mask: annotation });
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
        <div className="actions">
          <button type="submit">Open local MRI</button>
          {files && <button type="reset" onClick={() => { setFiles(undefined); setError(''); }}>Close local MRI</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {files && <Slices key={revision} localMri={files} />}
    </section>
  );
}
