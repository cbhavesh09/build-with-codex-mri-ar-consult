import { useEffect, useState } from 'react';
import type { Point3 } from './coordinates';
import { LocalCaseSurface } from './local-case-surface';
import { Slices } from './slices';

const sampleFiles = ['scan.nii.gz', 'skull.glb', 'ct-case.json'];

export function CtSample() {
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<File[]>();
  const [error, setError] = useState(false);
  const [selection, setSelection] = useState<{ point: Point3; count: number }>();

  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    void Promise.all(sampleFiles.map(async (name) => {
      const response = await fetch(`${import.meta.env.BASE_URL}cases/synthetic-head-ct/${name}`, { signal: controller.signal });
      if (!response.ok) throw new Error('CT download failed.');
      return new File([await response.arrayBuffer()], name);
    })).then((result) => {
      if (!controller.signal.aborted) setFiles(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section aria-label="Head CT demo">
      {!files && <button disabled={!!attempt && !error} onClick={() => {
        setError(false);
        setAttempt((value) => value + 1);
      }}>{error ? 'Retry head CT demo' : 'Open head CT demo'}</button>}
      {!!attempt && !files && <p role="status">{error ? 'Head CT could not load.' : 'Loading head CT…'}</p>}
      {files && (
        <>
          <button onClick={() => {
            setFiles(undefined);
            setSelection(undefined);
            setAttempt(0);
          }}>Close head CT demo</button>
          <p>Generated head CT phantom for testing skull-to-slice navigation.</p>
          <LocalCaseSurface sample ct={files[1]} ctScan={files[0]} ctManifest={files[2]} onFinding={(point) => {
            setSelection((previous) => ({ point, count: (previous?.count ?? 0) + 1 }));
          }} />
          <Slices ctSource={files[0]} focus={selection?.point} selection={selection?.count} />
        </>
      )}
    </section>
  );
}
