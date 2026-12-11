const mriFiles = [
  ['MRI volume', 'scan.nii.gz'],
  ['Annotation', 'mask.nii.gz'],
  ['Brain surface', 'brain.glb'],
  ['Finding surface', 'tumor.glb'],
  ['Case manifest for linked AR', 'case.json'],
  ['Prior MRI (simulated)', 'prior-demo.nii.gz'],
];

const ctFiles = [
  ['Open local CT', 'scan.nii.gz'],
  ['Open local CT surface', 'skull.glb'],
  ['CT manifest for linked slices', 'ct-case.json'],
];

function DownloadFields({ directory, files, prefix = '' }: {
  directory: string; files: string[][]; prefix?: string;
}) {
  return <dl>{files.map(([field, name]) => (
    <div key={name}>
      <dt>{field}</dt>
      <dd><a download={prefix + name} href={`${import.meta.env.BASE_URL}cases/${directory}/${name}?v=practice-1`}>{prefix + name}</a></dd>
    </div>
  ))}</dl>;
}

export function AdvancedDownloads() {
  return (
    <section className="advanced-downloads" id="sample-downloads" aria-labelledby="download-heading">
      <h2 id="download-heading">Download practice files</h2>
      <p>Use these built-in samples to try the file pickers below. Open the main MRI viewer or CT library to explore the cases directly.</p>
      <div className="sample-grid">
        <article className="sample-card">
          <h3>Annotated MRI</h3>
          <p>Choose the volume, annotation, both surfaces, and manifest together for linked AR. The simulated prior lets you practice the blend control.</p>
          <DownloadFields directory="ucsf-0004" files={mriFiles} />
        </article>
        <article className="sample-card">
          <h3>Synthetic CT</h3>
          <p>Choose all three matching files for skull-to-slice navigation.</p>
          <DownloadFields directory="synthetic-head-ct" files={ctFiles} prefix="synthetic-" />
        </article>
        <article className="sample-card">
          <h3>Real head CT</h3>
          <p>Choose the three matching files from this bone-only sample.</p>
          <DownloadFields directory="head-ct" files={ctFiles} prefix="real-" />
        </article>
      </div>
    </section>
  );
}
