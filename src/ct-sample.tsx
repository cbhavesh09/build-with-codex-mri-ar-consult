import { useEffect, useState } from 'react';
import type { Point3 } from './coordinates';
import { LocalCaseSurface } from './local-case-surface';
import { Slices } from './slices';

const sampleFiles = ['scan.nii.gz', 'skull.glb', 'ct-case.json'];

export function CtSample({ real = false }: { real?: boolean }) {
  const title = real ? 'Real head CT' : 'Synthetic CT';
  const directory = real ? 'head-ct' : 'synthetic-head-ct';
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<File[]>();
  const [error, setError] = useState(false);
  const [selection, setSelection] = useState<{ point: Point3; count: number }>();

  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    void Promise.all(sampleFiles.map(async (name) => {
      const response = await fetch(`${import.meta.env.BASE_URL}cases/${directory}/${name}`, { signal: controller.signal });
      if (!response.ok) throw new Error('CT download failed.');
      return new File([await response.arrayBuffer()], name);
    })).then((result) => {
      if (!controller.signal.aborted) setFiles(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt, directory]);

  return (
    <section className="sample-card" aria-label={title}>
      <h3>{title}</h3>
      <p>{real ? 'A cropped scan of the upper skull from a public dataset.' : 'A generated head phantom for testing skull-to-slice navigation.'}</p>
      {!files && <button disabled={!!attempt && !error} onClick={() => {
        setError(false);
        setAttempt((value) => value + 1);
      }}>{error ? 'Retry sample' : `Open ${title.toLowerCase()}`}</button>}
      {!!attempt && !files && <p role="status">{error ? 'The CT sample could not load.' : 'Loading CT…'}</p>}
      {files && (
        <>
          <button onClick={() => {
            setFiles(undefined);
            setSelection(undefined);
            setAttempt(0);
          }}>Close sample</button>
          {real && <p>Hunold, Güllmar, and Haueisen (2019). Cropped and subsampled CT, plus a threshold-derived skull mesh. <a href="https://zenodo.org/records/3374839">Source and CC BY 4.0 license</a>.</p>}
          <LocalCaseSurface sample ct={files[1]} ctScan={files[0]} ctManifest={files[2]} onFinding={(point) => {
            setSelection((previous) => ({ point, count: (previous?.count ?? 0) + 1 }));
          }} />
          <Slices ctSource={files[0]} focus={selection?.point} selection={selection?.count} />
        </>
      )}
    </section>
  );
}
