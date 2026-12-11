import { useEffect, useState } from 'react';
import type { Point3 } from './coordinates';
import { LocalCaseSurface } from './local-case-surface';
import { Slices } from './slices';
import { Icon } from './icon';

const sampleFiles = ['scan.nii.gz', 'skull.glb', 'ct-case.json'];
const sampleRevision = 'ct-anatomy-2';
const realWindow = [1250, 2850] as const;
const phantomWindow = [0, 1100] as const;

export function CtSample({ real = false }: { real?: boolean }) {
  const title = real ? 'Real head CT' : 'Synthetic CT';
  const directory = real ? 'head-ct' : 'synthetic-head-ct';
  const ctWindow = real ? realWindow : phantomWindow;
  const [attempt, setAttempt] = useState(0);
  const [files, setFiles] = useState<File[]>();
  const [error, setError] = useState(false);
  const [selection, setSelection] = useState<{ point: Point3; count: number }>();

  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    void Promise.all(sampleFiles.map(async (name) => {
      const response = await fetch(`${import.meta.env.BASE_URL}cases/${directory}/${name}?v=${sampleRevision}`, { signal: controller.signal });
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
      <h3 className="icon-label"><Icon name="cube" />{title}</h3>
      <p>{real ? 'Bone from the full scan, including the eye sockets and nasal opening. The scan ends above the lower jaw.' : 'A generated skull with eye sockets, cheekbones, and a jaw for testing linked CT slices.'}</p>
      {!files && <button disabled={!!attempt && !error} onClick={() => {
        setError(false);
        setAttempt((value) => value + 1);
      }}>{error ? 'Retry sample' : real ? 'Open real head CT' : 'Open synthetic CT'}</button>}
      {!!attempt && !files && <p role="status">{error ? 'The CT sample could not load.' : 'Loading CT…'}</p>}
      {files && (
        <>
          <button onClick={() => {
            setFiles(undefined);
            setSelection(undefined);
            setAttempt(0);
          }}>Close sample</button>
          {real && <p>Hunold, Güllmar, and Haueisen (2019). Subsampled, bone-only CT and a threshold-derived skull mesh. <a href="https://zenodo.org/records/3374839">Source and CC BY 4.0 license</a>.</p>}
          <LocalCaseSurface sample ctWindow={ctWindow} ct={files[1]} ctScan={files[0]} ctManifest={files[2]} onFinding={(point) => {
            setSelection((previous) => ({ point, count: (previous?.count ?? 0) + 1 }));
          }} />
          <Slices ctWindow={ctWindow} ctSource={files[0]} focus={selection?.point} selection={selection?.count} />
        </>
      )}
    </section>
  );
}
